# apps/codesense-api-gateway/app/review/diff.py
import re
from dataclasses import dataclass

# Maximum diff input size (100KB) to prevent ReDoS attacks
MAX_DIFF_SIZE = 100 * 1024


@dataclass
class DiffLine:
    type: str  # "add", "delete", "context"
    content: str
    old_line_num: int | None = None
    new_line_num: int | None = None


@dataclass
class DiffChunk:
    old_start: int
    old_lines: int
    new_start: int
    new_lines: int
    lines: list[DiffLine]


@dataclass
class FileDiff:
    filename: str
    old_path: str | None = None
    new_path: str | None = None
    chunks: list[DiffChunk] = None
    is_binary: bool = False
    is_new: bool = False
    is_deleted: bool = False
    is_renamed: bool = False
    similarity_index: int | None = None

    def __post_init__(self):
        if self.chunks is None:
            self.chunks = []


def _parse_file_header(line: str) -> tuple[str, str] | None:
    """Parse 'diff --git a/old b/new' and return (old_path, new_path)."""
    match = re.match(r"diff --git a/(.+) b/(.+)", line)
    if not match:
        return None
    return match.group(1), match.group(2)


def _parse_file_metadata(
    lines: list[str], start_idx: int, file_diff: FileDiff
) -> int:
    """Parse file metadata (mode, new/deleted/renamed). Returns new index."""
    i = start_idx
    while i < len(lines):
        line = lines[i]
        if line.startswith(("--- ", "+++ ")):
            break
        if line.startswith("new file mode"):
            file_diff.is_new = True
        elif line.startswith("deleted file mode"):
            file_diff.is_deleted = True
        elif line.startswith("similarity index"):
            match = re.match(r"similarity index (\d+)%", line)
            if match:
                file_diff.similarity_index = int(match.group(1))
                file_diff.is_renamed = True
        elif line.startswith("Binary files"):
            file_diff.is_binary = True
        i += 1
    return i


def _parse_hunk_header(line: str) -> tuple[int, int, int, int] | None:
    """Parse '@@ -old_start,old_lines +new_start,new_lines @@'."""
    match = re.match(r"@@ -(\d+),?(\d*) \+(\d+),?(\d*) @@", line)
    if not match:
        return None
    old_start = int(match.group(1))
    old_lines = int(match.group(2)) if match.group(2) else 1
    new_start = int(match.group(3))
    new_lines = int(match.group(4)) if match.group(4) else 1
    return old_start, old_lines, new_start, new_lines


def _parse_hunk_lines(
    lines: list[str], start_idx: int, old_start: int, new_start: int
) -> tuple[list[DiffLine], int]:
    """Parse hunk lines. Returns (diff_lines, new_index)."""
    diff_lines = []
    i = start_idx
    old_line = old_start
    new_line = new_start

    while i < len(lines):
        line = lines[i]
        if line.startswith(("@@", "diff --git")):
            break

        if line.startswith(" "):
            # Context line
            diff_lines.append(DiffLine(
                type="context",
                content=line[1:],
                old_line_num=old_line,
                new_line_num=new_line,
            ))
            old_line += 1
            new_line += 1
        elif line.startswith("+"):
            # Added line
            diff_lines.append(DiffLine(
                type="add",
                content=line[1:],
                old_line_num=None,
                new_line_num=new_line,
            ))
            new_line += 1
        elif line.startswith("-"):
            # Deleted line
            diff_lines.append(DiffLine(
                type="delete",
                content=line[1:],
                old_line_num=old_line,
                new_line_num=None,
            ))
            old_line += 1
        # Empty line or unexpected format - skip

        i += 1

    return diff_lines, i


def parse_diff(diff_text: str) -> list[FileDiff]:
    """Parse a unified diff and return a list of FileDiff objects."""
    # Input size limit to prevent ReDoS attacks
    if len(diff_text.encode('utf-8')) > MAX_DIFF_SIZE:
        raise ValueError(f"Diff input exceeds maximum size of {MAX_DIFF_SIZE} bytes")

    files = []
    lines = diff_text.splitlines()
    i = 0

    while i < len(lines):
        line = lines[i]

        # Skip until we find a diff header
        if not line.startswith("diff --git"):
            i += 1
            continue

        # Parse diff header
        header = _parse_file_header(line)
        if not header:
            i += 1
            continue

        old_path, new_path = header
        filename = new_path if new_path != "/dev/null" else old_path

        file_diff = FileDiff(
            filename=filename,
            old_path=old_path if old_path != "a/" + filename else None,
            new_path=new_path if new_path != "b/" + filename else None,
        )

        i += 1

        # Parse file metadata
        i = _parse_file_metadata(lines, i, file_diff)

        if file_diff.is_binary:
            files.append(file_diff)
            continue

        # Parse --- and +++ lines
        if i < len(lines) and lines[i].startswith("--- "):
            i += 1
        if i < len(lines) and lines[i].startswith("+++ "):
            i += 1

        # Parse hunks
        while i < len(lines):
            line = lines[i]
            if line.startswith("diff --git"):
                break
            if not line.startswith("@@"):
                i += 1
                continue

            # Parse hunk header
            hunk = _parse_hunk_header(line)
            if not hunk:
                i += 1
                continue

            old_start, old_lines, new_start, new_lines = hunk

            chunk = DiffChunk(
                old_start=old_start,
                old_lines=old_lines,
                new_start=new_start,
                new_lines=new_lines,
                lines=[],
            )

            i += 1

            # Parse hunk lines
            diff_lines, i = _parse_hunk_lines(lines, i, old_start, new_start)
            chunk.lines = diff_lines

            file_diff.chunks.append(chunk)

        files.append(file_diff)

    return files
