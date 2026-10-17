"""
Independent Python Validator for Government Portal PDF Artifacts
Uses pypdf and pymupdf to verify zero /ObjStm, presence of classical xref, /ID array, and valid page trees.
"""

import os
import sys
import glob

try:
    import pypdf
    import pymupdf
except ImportError as e:
    print(f"Missing test dependency: {e}")
    sys.exit(1)

TEST_DIR = os.path.join(os.getcwd(), "temp-gov-test-artifacts")

def inspect_pdf_file(filepath):
    filename = os.path.basename(filepath)
    print(f"\n--- [Python Independent Audit] {filename} ---")
    
    with open(filepath, "rb") as f:
        raw_bytes = f.read()

    # 1. Byte-level structural checks
    has_header = raw_bytes.startswith(b"%PDF-")
    has_eof = b"%%EOF" in raw_bytes[-1024:]
    has_classical_xref = b"\nxref\n" in raw_bytes or b"\r\nxref\r\n" in raw_bytes
    has_obj_stm = b"/ObjStm" in raw_bytes
    has_xref_stream = b"/Type /XRef" in raw_bytes
    has_trailer = b"trailer" in raw_bytes
    has_id_array = b"/ID [" in raw_bytes or b"/ID[" in raw_bytes

    print(f"  * Size: {len(raw_bytes)} bytes")
    print(f"  * Valid %PDF- header: {has_header}")
    print(f"  * Valid %%EOF termination: {has_eof}")
    print(f"  * Classical ASCII xref table: {has_classical_xref}")
    print(f"  * Trailer dictionary: {has_trailer}")
    print(f"  * Mandatory ISO 32000-1 /ID array: {has_id_array}")
    print(f"  * Binary Object Streams (/ObjStm): {has_obj_stm} (Must be False for legacy gov portal compatibility)")
    print(f"  * Binary XRef Streams (/Type /XRef): {has_xref_stream} (Must be False for legacy gov portal compatibility)")

    # 2. pypdf Validation
    try:
        reader = pypdf.PdfReader(filepath)
        page_count_pypdf = len(reader.pages)
        print(f"  * pypdf parse SUCCESS: {page_count_pypdf} page(s) found.")
    except Exception as e:
        print(f"  * pypdf parse FAILED: {e}")
        return False

    # 3. pymupdf Validation
    try:
        doc = pymupdf.open(filepath)
        page_count_fitz = len(doc)
        print(f"  * pymupdf parse SUCCESS: {page_count_fitz} page(s) enumerated.")
        for page_idx in range(page_count_fitz):
            page = doc.load_page(page_idx)
            pix = page.get_pixmap(dpi=72)
            assert pix.width > 0 and pix.height > 0
        print(f"  * pymupdf render SUCCESS: All {page_count_fitz} page(s) rendered to pixmaps.")
        doc.close()
    except Exception as e:
        print(f"  * pymupdf parse/render FAILED: {e}")
        return False

    # 4. Strict assertions for government portal acceptance
    if not has_header:
        print("  [X] REJECTED: Missing %PDF- header")
        return False
    if not has_classical_xref:
        print("  [X] REJECTED: Missing classical ASCII xref table")
        return False
    if has_obj_stm:
        print("  [X] REJECTED: Contains /ObjStm object stream (fails legacy portal parsers)")
        return False
    if not has_id_array:
        print("  [X] REJECTED: Missing /ID array in trailer")
        return False

    print("  [OK] FULL GOVERNMENT PORTAL COMPLIANCE CONFIRMED")
    return True

def main():
    dirs = [
        os.path.join(os.getcwd(), "temp-gov-test-artifacts"),
        os.path.join(os.getcwd(), "temp-controlled-artifacts"),
    ]
    pdf_files = []
    for d in dirs:
        if os.path.exists(d):
            found = sorted(glob.glob(os.path.join(d, "*.pdf")))
            # Exclude deliberate negative test input
            filtered = [f for f in found if not f.endswith("A_original_input_modern_objstm.pdf")]
            pdf_files.extend(filtered)

    if not pdf_files:
        print(f"No PDF files found to validate.")
        sys.exit(1)

    all_passed = True
    print(f"Auditing {len(pdf_files)} PDF artifact(s) independently with pypdf {pypdf.__version__} and pymupdf {pymupdf.__version__}...")
    for pdf in pdf_files:
        ok = inspect_pdf_file(pdf)
        if not ok:
            all_passed = False

    print("\n" + "=" * 60)
    if all_passed:
        print("ALL AUDITED ARTIFACTS PASSED INDEPENDENT PYPDF + FITZ VALIDATION!")
        print("=" * 60)
        sys.exit(0)
    else:
        print("SOME ARTIFACTS FAILED VALIDATION!")
        print("=" * 60)
        sys.exit(1)

if __name__ == "__main__":
    main()
