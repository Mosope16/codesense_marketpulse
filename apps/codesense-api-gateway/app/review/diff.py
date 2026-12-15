# apps/codesense-api-gateway/app/review/diff.py
from dataclasses import dataclass
from typing import List, Optional
import re


@dataclass
class DiffLine:
    type: str  # "add", "delete", "context"
    content: str
    old_line_num: Optional[int] = None
    new_line_num: Optional[int] = None


@dataclass
class DiffChunk:
    old_start: int
    old_lines: int
    new_start: int
    new_lines: int
    lines: List[DiffLine]


@dataclass
class FileDiff:
    filename: str
    old_path: Optional[str] = None
    new_path: Optional[str] = None
    chunks: List[DiffChunk] = None
    is_binary: bool = False
    is_new: bool = False
    is_deleted: bool = False
    is_renamed: bool = False
    similarity_index: Optional[int] = None

    def __post_init__(self):
        if self.chunks is None:
            self.chunks = []


def parse_diff(diff_text: str) -> List[FileDiff]:
    """Parse a unified diff and return a list of FileDiff objects."""
    files = []
    lines = diff_text.splitlines()
    i = 0

    while i < len(lines):
        line = lines[i]

        # Skip until we find a diff header
        if not line.startswith("diff --git"):
            i += 1
            continue

        # Parse diff header: diff --git a/file b/file
        match = re.match(r"diff --git a/(.+) b/(.+)", line)
        if not match:
            i += 1
            continue

        old_path = match.group(1)
        new_path = match.group(2)
        filename = new_path if new_path != "/dev/null" else old_path

        file_diff = FileDiff(
            filename=filename,
            old_path=old_path if old_path != "a/" + filename else None,
            new_path=new_path if new_path != "b/" + filename else None,
        )

        i += 1

        # Parse file metadata (mode, new/deleted/renamed)
        while i < len(lines):
            line = lines[i]
            if line.startswith("--- ") or line.startswith("+++ "):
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
            if line.startswith("diff --git") or line.startswith("@@") is False:
                # Check if it's a new file diff
                if line.startswith("diff --git"):
                    break
                i += 1
                continue

            # Parse hunk header: @@ -old_start,old_lines +new_start,new_lines @@
            match = re.match(r"@@ -(\d+),?(\d*) \+(\d+),?(\d*) @@", line)
            if not match:
                i += 1
                continue

            old_start = int(match.group(1))
            old_lines = int(match.group(2)) if match.group(2) else 1
            new_start = int(match.group(3))
            new_lines = int(match.group(4)) if match.group(4) else 1

            chunk = DiffChunk(
                old_start=old_start,
                old_lines=old_lines,
                new_start=new_start,
                new_lines=new_lines,
                lines=[],
            )

            i += 1
            old_line = old_start
            new_line = new_start

            # Parse hunk lines
            while i < len(lines):
                line = lines[i]
                if line.startswith("@@") or line.startswith("diff --git"):
                    break

                if line.startswith(" "):
                    # Context line
                    chunk.lines.append(DiffLine(
                        type="context",
                        content=line[1:],
                        old_line_num=old_line,
                        new_line_num=new_line,
                    ))
                    old_line += 1
                    new_line += 1
                elif line.startswith("+"):
                    # Added line
                    chunk.lines.append(DiffLine(
                        type="add",
                        content=line[1:],
                        old_line_num=None,
                        new_line_num=new_line,
                    ))
                    new_line += 1
                elif line.startswith("-"):
                    # Deleted line
                    chunk.lines.append(DiffLine(
                        type="delete",
                        content=line[1:],
                        old_line_num=old_line,
                        new_line_num=None,
                    ))
                    old_line += 1
                else:
                    # Empty line or unexpected format
                    pass

                i += 1

            file_diff.chunks.append(chunk)

        files.append(file_diff)

    return files