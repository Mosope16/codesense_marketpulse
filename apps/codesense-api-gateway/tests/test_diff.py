# apps/codesense-api-gateway/tests/test_diff.py
import pytest
from app.review.diff import parse_diff, FileDiff, DiffChunk, DiffLine


def test_parse_simple_diff():
    diff_text = """diff --git a/test.py b/test.py
index 1234567..abcdefg 100644
--- a/test.py
+++ b/test.py
@@ -1,3 +1,4 @@
 def hello():
+    print("world")
     return "hello"
"""
    result = parse_diff(diff_text)
    assert len(result) == 1
    assert result[0].filename == "test.py"
    assert len(result[0].chunks) == 1
    chunk = result[0].chunks[0]
    assert chunk.old_start == 1
    assert chunk.new_start == 1
    # Check added line
    added_lines = [l for l in chunk.lines if l.type == "add"]
    assert len(added_lines) == 1
    assert added_lines[0].content == '    print("world")'


def test_parse_deleted_file():
    diff_text = """diff --git a/old.py b/old.py
deleted file mode 100644
--- a/old.py
+++ /dev/null
@@ -1,2 +0,0 @@
-def unused():
-    pass
"""
    result = parse_diff(diff_text)
    assert len(result) == 1
    assert result[0].filename == "old.py"
    # All lines should be deletions
    for chunk in result[0].chunks:
        for line in chunk.lines:
            assert line.type == "delete"