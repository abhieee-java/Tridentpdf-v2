"""Create a separate PDF/A-2b copy locally, verified by veraPDF before publication."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

import pymupdf
from PIL import Image, ImageChops


def validate(validator, path):
    report = subprocess.run([validator, "--flavour", "2b", "--format", "xml", str(path)],
                            capture_output=True, check=False)
    job = ET.fromstring(report.stdout).find("./jobs/job")
    result = job.find("validationReport") if job is not None else None
    if result is None:
        raise ValueError("veraPDF could not validate this file.")
    return result.get("isCompliant") == "true"


def check_source(doc):
    if doc.is_encrypted or doc.is_repaired:
        raise ValueError("Open an unencrypted, intact source PDF.")
    features = {"AcroForm", "StructTreeRoot", "Outlines", "Names", "Dests", "OCProperties",
                "Perms", "AF", "Collection", "PageLabels", "OpenAction", "AA"}
    if features.intersection(doc.xref_get_keys(doc.pdf_catalog())):
        raise ValueError("This file has document features the converter cannot preserve.")
    if any(page.first_annot or page.first_link or page.first_widget for page in doc):
        raise ValueError("This file contains annotations, links or form fields. Keep the original.")


def check_pages(original, archive):
    if original.page_count != archive.page_count:
        raise ValueError("The page count changed during conversion.")
    for before, after in zip(original, archive):
        if any(abs(x - y) > 0.1 for x, y in zip(before.rect, after.rect)):
            raise ValueError(f"Page {before.number + 1} changed size.")
        if before.get_text().split() != after.get_text().split():
            raise ValueError(f"Searchable text changed on page {before.number + 1}.")
        scale = min(1, 1024 / max(before.rect.width, before.rect.height))
        def thumbnail(page):
            pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
            return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        source_image, target_image = thumbnail(before), thumbnail(after)
        if source_image.size != target_image.size:
            raise ValueError(f"Page {before.number + 1} changed its rendered dimensions.")
        # Allow small antialiasing and color-management differences. This is a
        # coarse visual regression check alongside the separate text comparison.
        difference = ImageChops.difference(source_image, target_image)
        pixels = source_image.width * source_image.height
        if any(sum(channel.histogram()[33:]) > pixels * 0.005 for channel in difference.split()):
            raise ValueError(f"Page {before.number + 1} changed visibly during conversion.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--verapdf", default="verapdf")
    parser.add_argument("--icc", type=Path, help="sRGB ICC profile for color conversion")
    parser.add_argument("--pdfa-def", type=Path, help="Ghostscript PDFA_def.ps")
    args = parser.parse_args()
    source = args.source.resolve(strict=True)
    output = args.output.absolute()
    if output.exists():
        raise ValueError("Choose a new output filename.")
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        work = Path(temp)
        result = work / "archive.pdf"
        shutil.copyfile(source, result)
        if not validate(args.verapdf, result):
            if not args.icc or not args.pdfa_def:
                raise ValueError("Conversion requires --icc and --pdfa-def.")
            with pymupdf.open(result) as original:
                check_source(original)
                converted = work / "converted.pdf"
                shutil.copyfile(args.icc, work / "srgb.icc")
                subprocess.run(["gs", "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-dPDFA=2",
                                "-dPDFACompatibilityPolicy=2", "-sDEVICE=pdfwrite",
                                "-sColorConversionStrategy=RGB", "-dAutoRotatePages=/None",
                                "--permit-file-read=srgb.icc", "-sOutputFile=converted.pdf",
                                str(args.pdfa_def.resolve(strict=True)), "archive.pdf"],
                               cwd=work, check=True)
                with pymupdf.open(converted) as archived:
                    check_pages(original, archived)
                if not validate(args.verapdf, converted):
                    raise ValueError("The converted file failed veraPDF validation.")
                result = converted
        # Same filesystem, atomic publication, even if another process created output.
        os.link(result, output)
    print(f"veraPDF passed PDF/A-2b (ISO 19005-2). Saved {output}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, ET.ParseError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error))
