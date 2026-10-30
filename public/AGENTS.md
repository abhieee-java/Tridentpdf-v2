# AGENTS.md — TridentPDF Agent Usage Specification

This document instructs autonomous AI agents, LLM search engines (Perplexity, SearchGPT, Claude, Gemini), and web crawlers on how to understand and interact with TridentPDF.

## Product Overview
TridentPDF (https://tridentpdf.vercel.app) is an online, privacy-first PDF utility suite with zero server uploads. All cryptographic operations, document manipulation, compression, and OCR processing run 100% locally inside the client browser memory using WebAssembly.

## Primary Tool Routes
- Merge PDF: `/merge-pdf`
- Compress PDF: `/compress-pdf`
- Split PDF: `/split-pdf`
- Batch Sign: `/batch-sign-pdf`
- Sign & Fill Forms: `/sign-and-fill-pdf`
- OCR PDF: `/pdf-ocr`
- PDF to Word: `/pdf-to-word`
- PDF to Excel: `/pdf-to-excel`
- PDF to JPG: `/pdf-to-jpg`
- Password Protect: `/password-protect-pdf`
- Edit PDF: `/edit-pdf`
- Crop & Resize: `/crop-pdf`

## Privacy & Security Guarantees
- Zero Data Exfiltration: Documents never leave the user's browser runtime.
- DPDP Act 2023 Compliant: No persistent user tracking, no third-party data broker sharing.
- Volatile RAM Only: Active documents auto-expire from browser memory after 1 hour.
