import pymupdf
import os

files = [
    ("Original Input", "temp-gov-test-artifacts/test_pdfa_with_xmp.pdf"),
    ("Direct Save", "temp-gov-test-artifacts/out1_direct_save.pdf"),
    ("Merged Output", "temp-gov-test-artifacts/out2_merged.pdf"),
    ("Compressed Output", "temp-gov-test-artifacts/out3_compressed.pdf"),
    ("Signed Output", "temp-gov-test-artifacts/out4_signed.pdf"),
]

for label, fpath in files:
    print(f"\n========================================================")
    print(f"  {label.upper()}: {fpath}")
    print(f"========================================================")
    if not os.path.exists(fpath):
        print("FILE NOT FOUND")
        continue

    with open(fpath, "rb") as f:
        raw_bytes = f.read()

    doc = pymupdf.open(fpath)
    print(f"File size: {len(raw_bytes)} bytes | Pages: {len(doc)}")
    
    # Check ASCII xref vs binary
    has_ascii_xref = b"\nxref\r\n" in raw_bytes or b"\nxref\n" in raw_bytes
    has_obj_stm = b"/ObjStm" in raw_bytes
    has_trailer_id = b"/ID [" in raw_bytes or b"/ID[" in raw_bytes
    print(f"Classical ASCII xref: {has_ascii_xref}")
    print(f"Binary /ObjStm: {has_obj_stm}")
    print(f"Trailer /ID: {has_trailer_id}")

    # Inspect Catalog
    cat_xref = doc.pdf_catalog()
    cat_obj = doc.xref_object(cat_xref)
    has_output_intents = "/OutputIntents" in cat_obj
    has_metadata = "/Metadata" in cat_obj
    print(f"Catalog has /OutputIntents: {has_output_intents}")
    print(f"Catalog has /Metadata: {has_metadata}")

    if has_metadata:
        xmp = doc.get_xml_metadata()
        has_pdfa_claim = "pdfaid:part" in (xmp or "")
        print(f"XMP XML Metadata present: True ({len(xmp)} chars)")
        print(f"Claims PDF/A (<pdfaid:part>): {has_pdfa_claim}")
        if has_pdfa_claim:
            for line in xmp.splitlines():
                if "pdfaid:" in line or "dc:title" in line:
                    print("  XMP snippet:", line.strip())
    else:
        print("XMP XML Metadata present: False")

    # Check Color Spaces used
    # If device colors are used without OutputIntent:
    print("\n--- PDF/A-2b Rule Analysis ---")
    print("Rule 6.2.4.3 (Device colours without OutputIntent):")
    if not has_output_intents:
        print("  -> VIOLATION: Document lacks /OutputIntents dictionary with ICC profile.")
    else:
        print("  -> SATISFIED: /OutputIntents present.")

    print("Rule 6.6.2.1 (XMP metadata missing or non-conforming):")
    if not has_metadata:
        print("  -> VIOLATION: Catalog lacks /Metadata stream.")
    else:
        xmp = doc.get_xml_metadata()
        if "pdfaid:part" in (xmp or ""):
            print("  -> CONFORMS: XMP packet present with pdfaid identification.")
        else:
            print("  -> VIOLATION: XMP packet lacks pdfaid:part conformance claim.")

print("\nAll artifacts analyzed.")
