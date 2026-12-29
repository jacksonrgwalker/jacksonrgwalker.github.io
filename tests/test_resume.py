"""Regression test the repository's JSON-to-Pages pipeline in a fresh directory."""
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


class ResumeBuild(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source = self.root / "resume"
        self.source.mkdir()
        original = Path(__file__).resolve().parents[1] / "resume"
        for entry in ["build.py", "build.py.lock", "resume.json", "schema", "template"]:
            src = original / entry
            (shutil.copytree if src.is_dir() else shutil.copy2)(src, self.source / entry)
        self.data = json.loads((self.source / "resume.json").read_text(encoding="utf-8"))
        self.public_json = self.root / "docs/resume.json"
        self.pdf = self.root / "docs/assets/pdf/Jackson Walker's Resume.pdf"

    def build(self, failure=None):
        (self.source / "resume.json").write_text(json.dumps(self.data), encoding="utf-8")
        result = subprocess.run(
            ["uv", "run", "--locked", "resume/build.py"], cwd=self.root,
            capture_output=True, text=True, timeout=180
        )
        log = result.stdout + result.stderr
        if failure:
            self.assertNotEqual(result.returncode, 0, log)
            self.assertIn(failure, log)
        else:
            self.assertEqual(result.returncode, 0, log)
            self.assertIn("Verified one tagged page", log)
            self.assertEqual(self.public_json.read_bytes(), (self.source / "resume.json").read_bytes())

    def test_json_changes_rebuild_exports_and_errors_preserve_previous_pdf(self):
        self.build()
        self.assertTrue(self.pdf.read_bytes().startswith(b"%PDF"))
        baseline = self.pdf.read_bytes()

        # Make a short test edit without changing the public filename.
        self.data["basics"]["label"] = "Example | AI"
        self.build()
        good = self.pdf.read_bytes()
        good_json = self.public_json.read_bytes()
        self.assertNotEqual(good, baseline)
        for ext in ("md", "txt"):
            text = (self.source / f"Jackson Walker Resume.{ext}").read_text(encoding="utf-8")
            self.assertIn("Example", text)
        with ZipFile(self.source / "Jackson Walker Resume.docx") as doc:
            self.assertIn(b">Example<", doc.read("word/document.xml"))

        job = self.data["work"][0]
        date = job["startDate"]
        job["startDate"] = "invalid"
        self.build(failure="startDate")
        self.assertEqual(self.pdf.read_bytes(), good)
        self.assertEqual(self.public_json.read_bytes(), good_json)
        job["startDate"] = date
        job["highlights"] = ["Test line to force a second page."] * 60
        self.build(failure="Layout overflowed")
        self.assertEqual(self.pdf.read_bytes(), good)
        self.assertEqual(self.public_json.read_bytes(), good_json)


if __name__ == "__main__":
    unittest.main()
