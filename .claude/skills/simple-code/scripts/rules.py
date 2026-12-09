"""Settings and individual checks for the simple-code rules."""

import ast
import io
import json
import re
import shutil
import subprocess
import tokenize
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from pathlib import Path

# Edit these settings to fit the repository.
MAX_COMMENT_WORDS = 12
MAX_CODE_LINES = 300
MAX_MARKDOWN_WORDS = 700
ALLOWED_SHORT_NAMES = {"id", "url", "api"}
EXEMPT_NAMES = {"self", "_"}
SMALL_WORDS = {
    "a", "an", "as", "at", "be", "by", "do", "go", "if", "in", "is",
    "it", "me", "my", "no", "of", "on", "or", "so", "to", "up", "we",
}
CORE_FOLDER_NAMES = {"core"}
CORE_FORBIDDEN_IMPORTS = {
    "sqlite3", "requests", "httpx", "urllib", "socket", "subprocess",
    "shutil", "pyodbc", "psycopg2", "sqlalchemy", "boto3", "random",
}
CORE_FORBIDDEN_CALLS = {"open", "print", "input"}
CORE_FORBIDDEN_METHODS = {"now", "today", "utcnow"}
SKIPPED_FOLDERS = {
    ".git", ".venv", "venv", "node_modules", "__pycache__", "dist",
    "build", "target", "coverage", "playwright-report", "test-results",
    "vendor", "worktrees", "mockups",
}
# The merge gate's list names every code file, by language.
PROJECT_CONFIG = Path(__file__).resolve().parents[3] / "project.json"
SUFFIXES_BY_LANGUAGE = json.loads(PROJECT_CONFIG.read_text(encoding="utf-8"))["reviews"]["codeSuffixes"]
CODE_SUFFIXES = frozenset(suffix for language in SUFFIXES_BY_LANGUAGE.values() for suffix in language)
PYTHON_SUFFIXES = frozenset(SUFFIXES_BY_LANGUAGE["python"])
RUFF_CONFIG = Path(__file__).resolve().parent.parent / "ruff.toml"
BANNED_WORDS_FILE = Path(__file__).resolve().parent.parent / "banned_words.json"
BANNED_WORDS = frozenset(json.loads(BANNED_WORDS_FILE.read_text(encoding="utf-8")))
WORD_PATTERN = re.compile(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+")


class Severity(Enum):
    """Whether a finding fails the check or only warns."""

    FAIL = "FAIL"
    WARN = "WARN"


@dataclass(frozen=True)
class Finding:
    """One rule violation at a file location."""

    path: str
    line: int
    rule: str
    message: str
    severity: Severity

    def render(self) -> str:
        """Format the finding as one report line."""
        location = f"{self.path}:{self.line}"
        return f"{self.severity.value} {location} [{self.rule}] {self.message}"


# Lints one project's files: executable, project folder, paths.
LintProject = Callable[[str, Path, list[str]], list[Finding]]


def check_comment_words(path: str, comments: list[tuple[int, str]]) -> list[Finding]:
    """Fail any (line, text) comment longer than the word limit."""
    findings = []
    for line, text in comments:
        word_count = len(text.split())
        if word_count > MAX_COMMENT_WORDS:
            message = f"comment has {word_count} words; limit is {MAX_COMMENT_WORDS}"
            findings.append(Finding(path, line, "comment-length", message, Severity.FAIL))
    return findings


def check_comment_length(path: str, source: str) -> list[Finding]:
    """Fail any hash comment longer than the word limit."""
    tokens = tokenize.generate_tokens(io.StringIO(source).readline)
    comments = [(token.start[0], token.string.lstrip("#")) for token in tokens if token.type == tokenize.COMMENT]
    return check_comment_words(path, comments)


def check_file_length(path: str, source: str) -> list[Finding]:
    """Warn when a code file runs past the line limit."""
    line_count = len(source.splitlines())
    if line_count <= MAX_CODE_LINES:
        return []
    message = f"file has {line_count} lines; consider splitting past {MAX_CODE_LINES}"
    return [Finding(path, 1, "file-length", message, Severity.WARN)]


def find_linter(linter: str, path: str) -> tuple[str, Path] | None:
    """Return the project's linter executable and folder, searching upward."""
    for folder in Path(path).resolve().parents:
        binary_folder = folder / "node_modules" / ".bin"
        executable = shutil.which(linter, path=str(binary_folder)) if binary_folder.is_dir() else None
        if executable:
            return executable, folder
    return None


def run_linter(linter: str, paths: list[str], lint_project: LintProject) -> list[Finding]:
    """Run a linter once per project folder and collect its findings."""
    projects: dict[tuple[str, Path], list[str]] = {}
    findings = []
    for path in paths:
        located = find_linter(linter, path)
        if located is None:
            message = f"{linter} is not installed; lint checks skipped"
            findings.append(Finding(path, 1, linter, message, Severity.WARN))
        else:
            projects.setdefault(located, []).append(path)
    for (executable, project_folder), project_paths in projects.items():
        findings += lint_project(executable, project_folder, project_paths)
    return findings


def resolved_paths(paths: list[str]) -> dict[str, str]:
    """Each path, keyed by the absolute form linters report."""
    return {str(Path(path).resolve()): path for path in paths}


def could_not_run(linter: str, path: str, stderr: str) -> list[Finding]:
    """The finding for a linter that failed to run."""
    return [Finding(path, 1, linter, f"{linter} could not run: {stderr.strip()[:200]}", Severity.FAIL)]


def check_docstring_length(path: str, tree: ast.Module) -> list[Finding]:
    """Fail any docstring longer than the word limit."""
    findings = []
    documented = (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)
    for node in ast.walk(tree):
        if not isinstance(node, documented):
            continue
        docstring = ast.get_docstring(node)
        if docstring and len(docstring.split()) > MAX_COMMENT_WORDS:
            line = node.body[0].lineno
            message = f"docstring has {len(docstring.split())} words; limit is {MAX_COMMENT_WORDS}"
            findings.append(Finding(path, line, "docstring-length", message, Severity.FAIL))
    return findings


def check_docstring_presence(path: str, tree: ast.Module) -> list[Finding]:
    """Fail public module-level functions and classes without a docstring."""
    findings = []
    definitions = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
    for node in tree.body:
        if not isinstance(node, definitions) or node.name.startswith("_"):
            continue
        if ast.get_docstring(node) is None:
            message = f"public '{node.name}' needs one short docstring"
            findings.append(Finding(path, node.lineno, "docstring-missing", message, Severity.FAIL))
    return findings


def is_self_attribute(node: ast.AST) -> bool:
    """Return true when the node assigns an attribute on self."""
    return isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id == "self"


def defined_name(node: ast.AST) -> str | None:
    """Return the name this node defines, if the author chose one."""
    if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
        return node.name
    if isinstance(node, ast.arg):
        return node.arg
    if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
        return node.id
    if is_self_attribute(node) and isinstance(node.ctx, ast.Store):
        return node.attr
    if isinstance(node, ast.ExceptHandler):
        return node.name
    if isinstance(node, ast.alias):
        return node.asname
    return None


def word_problem(word: str, word_count: int) -> str | None:
    """Explain why one word inside a name is not descriptive."""
    if word in ALLOWED_SHORT_NAMES:
        return None
    if word in BANNED_WORDS:
        return f"'{word}' is a short form; spell it out"
    if word in SMALL_WORDS and word_count > 1:
        return None
    if len(word) < 3:
        return f"'{word}' is too short to be descriptive"
    return None


def name_problem(name: str) -> str | None:
    """Explain why a name breaks the naming rule, or return None."""
    if name in EXEMPT_NAMES or (name.startswith("__") and name.endswith("__")):
        return None
    words = [word.lower() for word in WORD_PATTERN.findall(name) if not word.isdigit()]
    for word in words:
        problem = word_problem(word, len(words))
        if problem:
            return problem
    return None


def check_names(path: str, tree: ast.Module) -> list[Finding]:
    """Fail names that are abbreviated or too short."""
    findings = []
    reported = set()
    for node in ast.walk(tree):
        name = defined_name(node)
        if not name or name in reported:
            continue
        problem = name_problem(name)
        if problem:
            reported.add(name)
            line = getattr(node, "lineno", 1)
            findings.append(Finding(path, line, "naming", f"'{name}': {problem}", Severity.FAIL))
    return findings


def forbidden_call(call: ast.Call) -> str | None:
    """Return the side-effecting call name, if this call has one."""
    function = call.func
    if isinstance(function, ast.Name) and function.id in CORE_FORBIDDEN_CALLS:
        return function.id
    if isinstance(function, ast.Attribute) and function.attr in CORE_FORBIDDEN_METHODS:
        return function.attr
    is_clock = isinstance(function, ast.Attribute) and function.attr == "time"
    if is_clock and isinstance(function.value, ast.Name) and function.value.id == "time":
        return "time.time"
    return None


def imported_modules(node: ast.AST) -> list[str]:
    """Return top-level module names imported by this node."""
    if isinstance(node, ast.Import):
        return [alias.name.split(".")[0] for alias in node.names]
    if isinstance(node, ast.ImportFrom) and node.module:
        return [node.module.split(".")[0]]
    return []


def check_core_purity(path: str, tree: ast.Module) -> list[Finding]:
    """Fail input, output, clock, or randomness inside core folders."""
    if not CORE_FOLDER_NAMES & set(Path(path).parts):
        return []
    findings = []
    for node in ast.walk(tree):
        for module in imported_modules(node):
            if module in CORE_FORBIDDEN_IMPORTS:
                message = f"core code imports '{module}'; move it to the shell"
                findings.append(Finding(path, node.lineno, "core-purity", message, Severity.FAIL))
        call_name = forbidden_call(node) if isinstance(node, ast.Call) else None
        if call_name:
            message = f"core code calls '{call_name}'; pass the result in instead"
            findings.append(Finding(path, node.lineno, "core-purity", message, Severity.FAIL))
    return findings


def run_ruff(path: str) -> list[Finding]:
    """Run ruff with the kit configuration and convert its findings."""
    ruff_executable = shutil.which("ruff")
    if ruff_executable is None:
        return [Finding(path, 1, "ruff", "ruff is not installed; ruff checks skipped", Severity.WARN)]
    command = [ruff_executable, "check", "--config", str(RUFF_CONFIG), "--no-cache"]
    command += ["--output-format", "json", "--exit-zero", path]
    result = subprocess.run(command, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        message = f"ruff could not run: {result.stderr.strip()[:200]}"
        return [Finding(path, 1, "ruff", message, Severity.FAIL)]
    findings = []
    for violation in json.loads(result.stdout or "[]"):
        line = violation["location"]["row"]
        rule = f"ruff {violation['code']}"
        findings.append(Finding(path, line, rule, violation["message"], Severity.FAIL))
    return findings
