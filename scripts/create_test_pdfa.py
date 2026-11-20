from pathlib import Path

import pymupdf
from PIL import ImageCms

def create_sample_pdfa():
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    page.draw_rect(pymupdf.Rect(50, 50, 200, 200), color=(0, 0, 0), fill=(0.2, 0.4, 0.8))
    page.insert_font(fontname="FixtureFont", fontbuffer=pymupdf.Font("helv").buffer)
    page.insert_text((50, 250), "Official Tender Document - Irrigation Cons", fontsize=14, fontname="FixtureFont")

    xmp = (
        '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>\n'
        '<x:xmpmeta xmlns:x="adobe:ns:meta/">\n'
        ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n'
        '  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">\n'
        '   <pdfaid:part>2</pdfaid:part>\n'
        '   <pdfaid:conformance>B</pdfaid:conformance>\n'
        '  </rdf:Description>\n'
        '  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        '   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">IRRIGATION_CONS_TENDER</rdf:li></rdf:Alt></dc:title>\n'
        '  </rdf:Description>\n'
        ' </rdf:RDF>\n'
        '</x:xmpmeta>\n'
        '<?xpacket end="w"?>'
    )
    profile = doc.get_new_xref()
    doc.update_object(profile, "<< /N 3 >>")
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    doc.update_stream(profile, icc)
    intent = doc.get_new_xref()
    doc.update_object(intent, f"<< /Type /OutputIntent /S /GTS_PDFA1 /OutputConditionIdentifier (sRGB) /DestOutputProfile {profile} 0 R >>")
    doc.xref_set_key(doc.pdf_catalog(), "OutputIntents", f"[{intent} 0 R]")
    doc.set_xml_metadata(xmp)
    Path("temp-gov-test-artifacts").mkdir(exist_ok=True)
    doc.save("temp-gov-test-artifacts/test_pdfa_with_xmp.pdf")
    print("Created temp-gov-test-artifacts/test_pdfa_with_xmp.pdf successfully.")

if __name__ == "__main__":
    create_sample_pdfa()
