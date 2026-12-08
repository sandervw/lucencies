"""CSS checks for the simple-code rules."""

import json
import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from rules import MAX_CODE_LINES, MAX_COMMENT_WORDS, Finding, Severity, name_problem
from typescript_rules import line_at, skip_string

CSS_SUFFIXES = {".css"}
STYLELINT_CONFIG = Path(__file__).resolve().parent.parent / "stylelint.config.mjs"
# Classes that libraries add to the page themselves.
LIBRARY_CLASSES = frozenset({"ProseMirror", "is-editor-empty"})
SOURCE_SUFFIXES = {".ts", ".tsx"}
QUOTES = {"'", '"'}
PRELUDE_PATTERN = re.compile(r"[^;{}]*\{")
CLASS_PATTERN = re.compile(r"\.(-?[A-Za-z_][\w-]*)")
CUSTOM_PROPERTY_PATTERN = re.compile(r"(?<![\w-])--[A-Za-z_][\w-]*")
NAMED_AT_RULE_PATTERN = re.compile(r"@(?:keyframes|layer)\s+([^{;]+)")
TOKEN_PATTERN = re.compile(r"[\w-]+")


def blank(text: str) -> str:
    """Replace every character but newlines with a space."""
    return re.sub(r"[^\n]", " ", text)


def split_comments(source: str) -> tuple[str, list[tuple[int, str]]]:
    """Return the source with comments and strings blanked, and the comments."""
    code = []
    comments = []
    position = 0
    while position < len(source):
        if source.startswith("/*", position):
            close = source.find("*/", position + 2)
            end = len(source) if close == -1 else close + 2
            comments.append((line_at(source, position), source[position + 2 : end].removesuffix("*/")))
        elif source[position] in QUOTES:
            end = skip_string(source, position)
        else:
            end = position + 1
            code.append(source[position])
            position = end
            continue
        code.append(blank(source[position:end]))
        position = end
    return "".join(code), comments


def check_comment_length(path: str, comments: list[tuple[int, str]]) -> list[Finding]:
    """Fail any comment longer than the word limit."""
    findings = []
    for line, text in comments:
        word_count = len(text.replace("*", " ").split())
        if word_count > MAX_COMMENT_WORDS:
            message = f"comment has {word_count} words; limit is {MAX_COMMENT_WORDS}"
            findings.append(Finding(path, line, "comment-length", message, Severity.FAIL))
    return findings


def defined_classes(code: str) -> dict[str, int]:
    """Map each class in a selector to the line it first appears."""
    classes: dict[str, int] = {}
    for prelude in PRELUDE_PATTERN.finditer(code):
        if prelude.group().lstrip().startswith("@"):
            continue
        for match in CLASS_PATTERN.finditer(code, prelude.start(), prelude.end()):
            classes.setdefault(match.group(1), line_at(code, match.start()))
    return classes


def defined_names(code: str) -> dict[str, int]:
    """Map custom property, keyframes, and layer names to their first line."""
    names: dict[str, int] = {}
    for match in CUSTOM_PROPERTY_PATTERN.finditer(code):
        names.setdefault(match.group(), line_at(code, match.start()))
    for match in NAMED_AT_RULE_PATTERN.finditer(code):
        for name in re.split(r"[\s,.]+", match.group(1).strip()):
            names.setdefault(name, line_at(code, match.start()))
    return names


def check_names(path: str, names: dict[str, int]) -> list[Finding]:
    """Fail class and other names that are abbreviated or too short."""
    findings = []
    for name, line in names.items():
        problem = name_problem(name.lstrip("-"))
        if problem:
            findings.append(Finding(path, line, "naming", f"'{name}': {problem}", Severity.FAIL))
    return findings


@dataclass(frozen=True)
class SourceTokens:
    """Whole tokens in TypeScript source, and prefixes it builds names from."""

    whole: frozenset[str]
    prefixes: tuple[str, ...]


@cache
def source_tokens(source_folder: Path) -> SourceTokens:
    """Read every TypeScript file under the folder once per run."""
    tokens: set[str] = set()
    for folder, _, file_names in os.walk(source_folder):
        for file_name in file_names:
            if Path(file_name).suffix in SOURCE_SUFFIXES:
                text = Path(folder, file_name).read_text(encoding="utf-8")
                tokens.update(TOKEN_PATTERN.findall(text))
    prefixes = tuple(token for token in tokens if token[0].isalpha() and token.endswith("-"))
    return SourceTokens(frozenset(tokens), prefixes)


def is_used(class_name: str, tokens: SourceTokens) -> bool:
    """Say whether code names this class or builds it from a prefix."""
    if class_name in tokens.whole or class_name in LIBRARY_CLASSES:
        return True
    return any(class_name.startswith(prefix) for prefix in tokens.prefixes)


def check_unused_classes(path: str, classes: dict[str, int]) -> list[Finding]:
    """Fail classes no TypeScript file under the nearest src names."""
    source_folder = next((folder for folder in Path(path).resolve().parents if folder.name == "src"), None)
    if source_folder is None:
        return []
    tokens = source_tokens(source_folder)
    findings = []
    for class_name, line in classes.items():
        if not is_used(class_name, tokens):
            message = f"'.{class_name}' appears in no .ts or .tsx file under src; delete it"
            findings.append(Finding(path, line, "unused-class", message, Severity.FAIL))
    return findings


def check_css(path: str, source: str) -> list[Finding]:
    """Run every CSS check except stylelint on one file's source."""
    code, comments = split_comments(source)
    classes = defined_classes(code)
    findings = check_comment_length(path, comments)
    findings += check_names(path, classes | defined_names(code))
    findings += check_unused_classes(path, classes)
    line_count = len(source.splitlines())
    if line_count > MAX_CODE_LINES:
        message = f"file has {line_count} lines; consider splitting past {MAX_CODE_LINES}"
        findings.append(Finding(path, 1, "file-length", message, Severity.WARN))
    return findings


def find_stylelint(path: str) -> tuple[str, Path] | None:
    """Return the project's stylelint executable and folder, searching upward."""
    for folder in Path(path).resolve().parents:
        binary_folder = folder / "node_modules" / ".bin"
        executable = shutil.which("stylelint", path=str(binary_folder)) if binary_folder.is_dir() else None
        if executable:
            return executable, folder
    return None


def run_stylelint(paths: list[str]) -> list[Finding]:
    """Run stylelint once per project folder and convert its findings."""
    projects: dict[tuple[str, Path], list[str]] = {}
    findings = []
    for path in paths:
        located = find_stylelint(path)
        if located is None:
            message = "stylelint is not installed; lint checks skipped"
            findings.append(Finding(path, 1, "stylelint", message, Severity.WARN))
        else:
            projects.setdefault(located, []).append(path)
    for (executable, project_folder), project_paths in projects.items():
        findings += lint_project(executable, project_folder, project_paths)
    return findings


def convert_report(path: str, report: dict) -> list[Finding]:
    """Turn one stylelint file report into findings."""
    findings = []
    for option_warning in report["invalidOptionWarnings"]:
        findings.append(Finding(path, 1, "stylelint", option_warning["text"], Severity.FAIL))
    for warning in report["warnings"]:
        severity = Severity.FAIL if warning["severity"] == "error" else Severity.WARN
        rule = f"stylelint {warning['rule']}"
        findings.append(Finding(path, warning["line"], rule, warning["text"], severity))
    return findings


def lint_project(executable: str, project_folder: Path, paths: list[str]) -> list[Finding]:
    """Run stylelint once from one project folder over its files."""
    linted = {str(Path(path).resolve()): path for path in paths}
    command = [executable, "--config", str(STYLELINT_CONFIG), "--formatter", "json", *linted]
    result = subprocess.run(command, capture_output=True, text=True, check=False, cwd=project_folder)
    if result.returncode not in (0, 2):
        message = f"stylelint could not run: {result.stderr.strip()[:200]}"
        return [Finding(paths[0], 1, "stylelint", message, Severity.FAIL)]
    try:
        reports = json.loads(result.stderr or "[]")
    except json.JSONDecodeError:
        message = f"stylelint gave no JSON report: {result.stderr.strip()[:200]}"
        return [Finding(paths[0], 1, "stylelint", message, Severity.FAIL)]
    findings = []
    for report in reports:
        findings += convert_report(linted.get(report["source"], report["source"]), report)
    return findings
