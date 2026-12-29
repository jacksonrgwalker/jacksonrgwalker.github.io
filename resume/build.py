# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["jsonschema==4.26.0", "python-docx==1.2.0", "pypdf==6.21.4"]
# ///
"""Build the local exports and Jekyll assets with uv run --locked resume/build.py."""
from __future__ import annotations

import calendar
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from docx import Document
from docx.opc.constants import RELATIONSHIP_TYPE as RT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor
from docx.text.hyperlink import Hyperlink
from docx.text.run import Run
from jsonschema import Draft7Validator, FormatChecker
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent
# Keep the public URLs stable even if the display name in the JSON changes.
SITE_JSON = ROOT.parent / "docs" / "resume.json"
SITE_PDF = ROOT.parent / "docs" / "assets" / "pdf" / "Jackson Walker's Resume.pdf"
LOCAL = ROOT / "Jackson Walker Resume"
INLINE = re.compile(r"\*\*(.+?)\*\*|\[([^]]+)\]\((https?://[^\s)]+)\)")


def load_resume(source):
    data = json.loads(source.decode("utf-8"))
    schema = json.loads((ROOT / "schema/schema.json").read_text(encoding="utf-8"))
    validator = Draft7Validator(schema, format_checker=FormatChecker())
    errors = [f"{e.json_path} — {e.message}" for e in validator.iter_errors(data)]
    if errors:
        raise ValueError("\n".join(errors))
    for field in ("basics", "work", "projects", "skills", "education"):
        if not data.get(field):
            raise ValueError(f"Missing {field} for this layout.")
    for i, job in enumerate(data["work"]):
        if job.get("endDate", "9999") < job["startDate"]:
            raise ValueError(f"Check work[{i}] dates.")
        promotion(job)
    return data


def date_label(iso, full=False):
    parts = iso.split("-")
    if len(parts) == 1:
        return iso
    names = calendar.month_name if full else calendar.month_abbr
    return f"{names[int(parts[1])]} {parts[0]}"


def promotion(job):
    extra = job.get("custom", {})
    count = extra.get("promotionCount", 0)
    when = extra.get("latestPromotionDate")
    if not count and not when:
        return ""
    if type(count) is not int or count < 1 or not re.fullmatch(r"\d{4}-(0[1-9]|1[012])", when or ""):
        raise ValueError("Set a positive promotionCount and a YYYY-MM latestPromotionDate.")
    if not job["startDate"][:7] <= when <= job.get("endDate", "9999")[:7]:
        raise ValueError(f"Promotion falls outside the dates for {job['name']}.")
    if count == 1:
        return "Promoted in " + date_label(when, True)
    times = "twice" if count == 2 else f"{count} times"
    return f"Promoted {times}, most recently in {date_label(when, True)}"


def separator(p, narrow=False):
    p.add_run(" | " if narrow else "  |  ", "Separator").bold = False


def web_label(url):
    return re.sub(r"^https?://(www\.)?", "", url).rstrip("/")


def link(p, text, url, emphasis=False):
    if urlsplit(url).scheme not in {"mailto", "tel", "https", "http"}:
        raise ValueError(f"Unsupported link scheme for {text}")
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), p.part.relate_to(url, RT.HYPERLINK, is_external=True))
    run = Run(OxmlElement("w:r"), p)
    run.style = "Link"
    run.text = text
    run.bold = emphasis
    run.font.size = Pt(11 if emphasis else 9.5 if p.style.name == "Contact" else 10)
    h.append(run._r)
    p._p.append(h)


def prose(p, text):
    """Render emphasis and inline product links in descriptions and highlights."""
    offset = 0
    for match in INLINE.finditer(text):
        if match.start() > offset:
            p.add_run(text[offset:match.start()])
        if match[1]:
            p.add_run(match[1]).bold = True
        else:
            link(p, match[2], match[3], True)
        offset = match.end()
    if offset < len(text):
        p.add_run(text[offset:])


def document(data):
    doc = Document(ROOT / "template/layout.docx")
    if doc.paragraphs or doc.tables:
        raise ValueError("The layout file should contain only styles and page settings.")
    add = doc.add_paragraph
    b = data["basics"]
    props = doc.core_properties
    props.author = props.last_modified_by = b["name"]
    props.title = b["name"] + " - " + b["label"].split("|")[0].strip()
    props.subject = "Resume"
    props.created = props.modified = datetime.now(timezone.utc)
    add(b["name"], "Title")
    p = add("", "Subtitle")
    for i, label in enumerate(b["label"].split("|")):
        if i:
            separator(p)
        r = p.add_run(label.strip())
        if i:
            r.bold = False
            r.font.color.rgb = RGBColor.from_string("414D56")
    p = add("", "Contact")
    link(p, b["email"], "mailto:" + b["email"])
    separator(p, True)
    digits = re.sub(r"\D", "", b["phone"])
    if len(digits) == 10 and not b["phone"].startswith("+"):
        digits = "1" + digits
    link(p, b["phone"], "tel:+" + digits)
    for url in [b["url"]] + [profile["url"] for profile in b.get("profiles", [])]:
        separator(p, True)
        link(p, web_label(url), url)
    if b.get("summary"):
        prose(add("", "Normal"), b["summary"])

    add("EXPERIENCE", "Heading 1")
    for i, job in enumerate(data["work"]):
        p = add(job["name"], "Heading 2")
        if i == 0:
            p.paragraph_format.space_before = Pt(0)
        separator(p)
        end = date_label(job["endDate"]) if job.get("endDate") else "Present"
        p.add_run(date_label(job["startDate"]) + " - " + end, "Tenure").bold = False
        if job.get("description"):
            separator(p)
            p.add_run(job["description"], "Company description").bold = False
        p = add("", "Position")
        p.add_run(job["position"]).bold = True
        if note := promotion(job):
            separator(p)
            p.add_run(note, "Promotion")
        if job.get("summary"):
            prose(add("", "Normal"), job["summary"])
        for highlight in job.get("highlights", []):
            p = add("", "Achievement")
            p.add_run("•\t")
            prose(p, highlight)

    add("SELECTED AI PROJECTS", "Heading 1")
    for i, project in enumerate(data["projects"]):
        p = add(project["name"], "Project")
        if i == 0:
            p.paragraph_format.space_before = Pt(0)
        if project.get("description"):
            separator(p)
            p.add_run(project["description"], "Company description").bold = False
        if project.get("url"):
            separator(p)
            link(p, web_label(project["url"]), project["url"])
        if project.get("summary"):
            prose(add("", "Normal"), project["summary"])
        for text in project.get("highlights", []):
            prose(add("", "Normal"), text)

    add("TECHNICAL SKILLS", "Heading 1")
    for group in data["skills"]:
        p = add("", "Skills")
        p.add_run(group["name"]).bold = True
        separator(p)
        p.add_run(", ".join(group["keywords"]))

    add("EDUCATION", "Heading 1")
    for ed in data["education"]:
        p = add("", "Degree")
        degree = ed["studyType"]
        joiner = " of " if degree in ("Master", "Bachelor", "Doctor") else " in "
        p.add_run(degree + joiner + ed["area"]).bold = True
        separator(p, True)
        p.add_run(ed["institution"])
        if ed.get("summary"):
            separator(p, True)
            prose(p, ed["summary"])
        separator(p, True)
        p.add_run(date_label(ed["endDate"]), "Secondary")
    return doc


def text_outputs(doc):
    """Derive text and Markdown from the same paragraphs as the DOCX."""
    plain, markdown = [], []
    previous = None
    headings = {"Title": "# ", "Heading 1": "## ", "Heading 2": "### ", "Project": "### "}
    for p in doc.paragraphs:
        kind = p.style.name
        if previous and (kind in ("Heading 1", "Heading 2", "Project") or
                         (previous == "Heading 1" and kind not in ("Skills", "Degree"))):
            plain.append("")
        plain.append(" ".join(p.text.replace("•\t", "- ").split()))
        if previous and not previous == kind == "Achievement":
            markdown.append("")
        chunks = []
        for i, item in enumerate(p.iter_inner_content()):
            text = item.text
            if isinstance(item, Hyperlink):
                text = f"<{text}>" if item.url == "mailto:" + text else f"[{text}]({item.url})"
                if any(r.bold for r in item.runs):
                    text = f"**{text}**"
            elif item.style.name == "Company description":
                text = f"*{text}*"
            elif item.style.name == "Separator":
                text = " | "
            elif item.bold or (kind == "Subtitle" and not i):
                text = f"**{text}**"
            chunks.append(text)
        markdown.append(headings.get(kind, "") + "".join(chunks).replace("•\t", "- "))
        previous = kind
    return "\n".join(plain) + "\n", "\n".join(markdown) + "\n"


def export(docx, folder):
    office = os.environ.get("SOFFICE") or shutil.which("soffice") or shutil.which("libreoffice")
    if not office:
        office = "/Applications/LibreOffice.app/Contents/MacOS/soffice"
    if not Path(office).is_file():
        raise ValueError("Install LibreOffice or set SOFFICE to the soffice executable.")
    profile = (folder / "profile").as_uri()
    subprocess.run(
        [office, "-env:UserInstallation=" + profile, "--headless", "--convert-to",
         'pdf:writer_pdf_Export:{"UseTaggedPDF":{"type":"boolean","value":"true"}}',
         "--outdir", str(folder), str(docx)],
        check=True, timeout=90, stdout=subprocess.PIPE
    )
    return docx.with_suffix(".pdf")


def verify(pdf, doc, plain):
    reader = PdfReader(pdf, strict=True)
    if len(reader.pages) != 1:
        raise ValueError(f"Layout overflowed to {len(reader.pages)} pages. Shorten the text and retry.")
    if reader.attachments or not reader.root_object.get("/MarkInfo", {}).get("/Marked"):
        raise ValueError("Expected a tagged PDF without attachments.")
    page = reader.pages[0]
    if page.extract_text().replace("•", "-").split() != plain.split():
        raise ValueError("PDF text differs from the plain text. Check font and line breaks.")
    expected = {r.target_ref for r in doc.part.rels.values() if r.is_external}
    actual = {a.get_object()["/A"]["/URI"] for a in page.get("/Annots", [])
              if a.get_object().get("/A", {}).get("/S") == "/URI"}
    if expected != actual:
        raise ValueError("The exported PDF links differ from the DOCX links.")
    print(f"Verified one tagged page, full text in reading order and {len(actual)} links.")


def main():
    source = (ROOT / "resume.json").read_bytes()
    data = load_resume(source)
    doc = document(data)
    plain, markdown = text_outputs(doc)
    with TemporaryDirectory(dir=ROOT) as tmp:
        folder = Path(tmp)
        docx = folder / LOCAL.with_suffix(".docx").name
        doc.save(docx)
        pdf = export(docx, folder)
        verify(pdf, doc, plain)
        # Preview the exact validated input at /resume.json in local Jekyll.
        website_json = folder / "resume.json"
        website_json.write_bytes(source)
        docx.with_suffix(".md").write_text(markdown, encoding="utf-8")
        docx.with_suffix(".txt").write_text(plain, encoding="utf-8")
        SITE_PDF.parent.mkdir(parents=True, exist_ok=True)
        for suffix in (".docx", ".md", ".txt"):
            docx.with_suffix(suffix).replace(LOCAL.with_suffix(suffix))
        pdf.replace(SITE_PDF)
        website_json.replace(SITE_JSON)
    print("Built DOCX, Markdown and text in", ROOT)
    print("Website PDF:", SITE_PDF)
    print("Website JSON:", SITE_JSON)


if __name__ == "__main__":
    try:
        main()
    except (KeyError, ValueError, OSError, subprocess.SubprocessError) as exc:
        sys.exit(f"Build failed — {exc}")
