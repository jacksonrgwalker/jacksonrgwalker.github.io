# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["pypdf==6.21.4"]
# ///
"""Make one private application copy without rebuilding or modifying the public PDF."""
import argparse
import json
import re
import secrets
from io import BytesIO
from pathlib import Path
from urllib.parse import urlencode

from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, TextStringObject

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/assets/pdf/Jackson Walker's Resume.pdf"
OUTPUT = ROOT / "output/pdf"
BASE = "https://jwalk.io/"
GAMES = ("knewit", "subtext", "sorted")
DESTINATIONS = {BASE: "website", **{f"https://{game}.jwalk.io/": game for game in GAMES}}


def links(campaign, source):
    result = {}
    for name in DESTINATIONS.values():
        path = "" if name == "website" else f"play/{name}/"
        query = urlencode(dict(utm_source=source, utm_medium="referral",
                               utm_campaign=campaign, utm_content=name))
        result[name] = BASE + path + "?" + query
    return result


def actions(pdf):
    for page in pdf.pages:
        for ref in page.get("/Annots", []):
            annotation = ref.get_object()
            if annotation.get("/Subtype") == "/Link" and "/A" in annotation:
                action = annotation["/A"]
                if action.get("/S") == "/URI":
                    yield action


def generate(source, campaign, output=OUTPUT):
    if not re.fullmatch(r"p[0-9a-f]{12}", campaign):
        raise ValueError("Use the generated campaign ID, without company or applicant details.")
    original = PdfReader(source, strict=True)
    if len(original.pages) != 1 or original.attachments or original.get_fields():
        raise ValueError("Expected a one-page résumé without attachments or form fields.")
    urls = [action["/URI"] for action in actions(original)]
    if missing := DESTINATIONS.keys() - set(urls):
        raise ValueError(f"Missing résumé links: {sorted(missing)}")

    resume = links(campaign, "resume")
    expected = [resume[DESTINATIONS[url]] if url in DESTINATIONS else url for url in urls]
    writer = PdfWriter(clone_from=original)
    for action, url in zip(actions(writer), expected, strict=True):
        if action["/URI"] != url:
            action[NameObject("/URI")] = TextStringObject(url)

    folder = output / campaign
    path = folder / "Jackson Walker Resume.pdf"
    if path.resolve() == source.resolve():
        raise ValueError("Refusing to replace the source résumé.")
    folder.mkdir(parents=True, exist_ok=True)
    # Validate before replacing an existing private copy.
    buffer = BytesIO()
    writer.write(buffer)
    copy = PdfReader(buffer, strict=True)
    if ([a["/URI"] for a in actions(copy)] != expected or len(copy.pages) != 1
            or copy.pages[0].extract_text() != original.pages[0].extract_text()
            or not copy.root_object.get("/MarkInfo", {}).get("/Marked")):
        raise ValueError("PDF verification failed.")
    path.write_bytes(buffer.getvalue())
    return dict(campaign=campaign, pdf=str(path), form=links(campaign, "form"), resume=resume)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--pdf", type=Path, default=SOURCE, help="Current untagged résumé PDF")
    cli.add_argument("--id", help="Reuse an existing campaign ID only for the same application")
    args = cli.parse_args()
    print(json.dumps(generate(args.pdf, args.id or "p" + secrets.token_hex(6)), indent=2))
