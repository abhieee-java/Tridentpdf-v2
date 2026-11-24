# TridentPDF

TridentPDF provides browser-based PDF tools, with optional remote AI, OCR and webpage rendering.

## Processing and limitations

Many PDF operations run locally. Active documents may be cached in IndexedDB with a one-hour expiry; cleanup happens while the app runs or on reload. Downloaded copies are not deleted. AI requests send extracted text to the server and configured Groq or Google Gemini models. Optional Unlimited-OCR sends rendered page images to an inference endpoint; default Tesseract OCR runs locally. Webpage rendering sends URLs and settings to Browserless on Vercel. Authentication, analytics, advertising, diagnostics and support may contact remote services. Provider retention is not independently verified.

AI requests currently have a 10-request limit per 24 hours. Review all generated results. Conversion can change document layout and editing a PDF may invalidate cryptographic signatures. No independent legal compliance, security certification or guaranteed retention period for remote services is claimed.

## Tools

- [Merge PDF](https://tridentpdf.vercel.app/merge-pdf)
- [Split PDF](https://tridentpdf.vercel.app/split-pdf)
- [Compress PDF](https://tridentpdf.vercel.app/compress-pdf)
- [PDF to JSON](https://tridentpdf.vercel.app/pdf-to-json)
- [PDF to Word](https://tridentpdf.vercel.app/pdf-to-word)
- [OCR PDF](https://tridentpdf.vercel.app/pdf-ocr)
- [Ask questions about a PDF](https://tridentpdf.vercel.app/ask-ai-pdf)

## Documentation

- Processing, limitations and verification: https://tridentpdf.vercel.app/transparency.html
- Tools and current canonical routes: https://tridentpdf.vercel.app/sitemap.xml
- Support: ad4064773@gmail.com
