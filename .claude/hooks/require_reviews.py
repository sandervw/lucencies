"""Block `gh pr merge` until review verdicts cover the PR's head commit."""

# Verdicts are PR comments the CTO posts after a reviewer passes.
# Only comments from the owner, members, and collaborators count.
# A Simplicity or Architecture PASS holds while no code file changes.
# A Security PASS must name the head commit.
# Paths and suffixes come from the reviews block of .claude/project.json.
# Fails closed: any error blocks the call with exit code 2.

import json
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

MERGE_COMMAND = re.compile(r"\bgh\s+pr\s+merge\b(?P<rest>[^;&|]*)")
TRUSTED_AUTHORS = frozenset({"OWNER", "MEMBER", "COLLABORATOR"})


@dataclass(frozen=True)
class ReviewSettings:
    """Which changed paths need which reviews."""

    code_suffixes: tuple[str, ...]
    security_paths: tuple[str, ...]


def review_settings() -> ReviewSettings:
    """Parse the reviews block of the project config."""
    root = Path(os.environ.get("CLAUDE_PROJECT_DIR", "."))
    config = json.loads((root / ".claude" / "project.json").read_text(encoding="utf-8"))
    reviews = config["reviews"]
    suffixes = tuple(suffix for language in reviews["codeSuffixes"].values() for suffix in language)
    return ReviewSettings(suffixes, tuple(reviews["securityPaths"]))


def required_reviews(paths: list[str], settings: ReviewSettings) -> list[str]:
    """Name the reviews a PR with these changed paths needs."""
    reviews = []
    if any(path.endswith(settings.code_suffixes) for path in paths):
        reviews.extend(["Simplicity", "Architecture"])
    if any(path.startswith(settings.security_paths) for path in paths):
        reviews.append("Security")
    return reviews


def passed_commits(review: str, comments: list[str]) -> list[str]:
    """List the short commits this review's PASS comments name."""
    verdict = re.compile(rf"{review} review: PASS \(([0-9a-f]{{7}})\)")
    return [commit for comment in comments for commit in verdict.findall(comment)]


def has_same_code(commit: str, head: str, settings: ReviewSettings) -> bool:
    """Say whether no code file differs between a commit and the head."""
    diff = subprocess.run(
        ["git", "diff", "--name-only", commit, head],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    if diff.returncode != 0:
        print(f"Cannot compare {commit} with {head[:7]}: {diff.stderr.strip()}", file=sys.stderr)
        return False
    return not any(path.endswith(settings.code_suffixes) for path in diff.stdout.splitlines())


def is_covered(review: str, comments: list[str], head: str, settings: ReviewSettings) -> bool:
    """Say whether a PASS comment of this review covers the head commit."""
    commits = passed_commits(review, comments)
    if head[:7] in commits:
        return True
    return review != "Security" and any(has_same_code(commit, head, settings) for commit in commits)


def target_in(rest: str) -> str | None:
    """Take the PR number, URL, or branch from the merge arguments."""
    return next((word for word in rest.split() if not word.startswith("-")), None)


def github(command: list[str]) -> str:
    """Run a gh command and return its output, raising on failure."""
    return subprocess.run(command, capture_output=True, text=True, encoding="utf-8", check=True).stdout


def merge_problem(command: str) -> str | None:
    """Explain why this command may not run, or None if it may."""
    match = MERGE_COMMAND.search(command)
    if match is None:
        return None
    target = target_in(match.group("rest"))
    view = ["gh", "pr", "view"] if target is None else ["gh", "pr", "view", target]
    details = json.loads(github([*view, "--json", "number,headRefOid,files,comments"]))
    number = details["number"]
    head = details["headRefOid"]
    paths = [file["path"] for file in details["files"]]
    comments = [
        comment["body"]
        for comment in details["comments"]
        if comment["authorAssociation"] in TRUSTED_AUTHORS
    ]
    settings = review_settings()
    missing = [
        review
        for review in required_reviews(paths, settings)
        if not is_covered(review, comments, head, settings)
    ]
    if not missing:
        return None
    names = " and ".join(f"{review.lower()}-reviewer" for review in missing)
    verdicts = ", ".join(f'"{review} review: PASS ({head[:7]})"' for review in missing)
    return (
        f"Merge blocked: PR #{number} needs {names} on commit {head[:7]}. "
        f"Run each, fix every FAIL, then post {verdicts} with gh pr comment {number}."
    )


def main() -> None:
    """Read the Bash call from stdin and block it when needed."""
    try:
        problem = merge_problem(json.load(sys.stdin)["tool_input"]["command"])
    except (ValueError, KeyError, TypeError, OSError, subprocess.CalledProcessError) as error:
        problem = f"Merge gate error, call blocked: {error!r}"
    if problem is not None:
        print(problem, file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
