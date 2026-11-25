import { AppTool } from '../types';

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface GeoAnswerData {
  whatIsIt: string;
  whatItDoes: string;
  howItWorks: string;
  supportedFormats: string;
  howToUseSteps: string[];
  isFreeAndPrivate: string;
  whatHappensToFiles: string;
  outputGenerated: string;
}

export interface SeoPageConfig {
  path: string;
  toolId: AppTool;
  title: string;
  metaDescription: string;
  h1Title: string;
  subtitle: string;
  categoryName: string;
  targetFormat?: string;
  geoAnswer: GeoAnswerData;
  faqs: SeoFaqItem[];
  relatedToolIds: AppTool[];
  keywords: string[];
}

export const BRAND_ENTITY = {
  name: 'TridentPDF',
  publisher: 'TridentPDF',
  websiteUrl: 'https://tridentpdf.vercel.app',
  logoUrl: 'https://tridentpdf.vercel.app/assets/logo.png',
  contactEmail: 'ad4064773@gmail.com',
  description: 'PDF tools for browser-based document processing, with optional server-based AI and webpage rendering.',
};

export const SEO_PAGES_REGISTRY: Record<string, SeoPageConfig> = {
  "/": {
    "path": "/",
    "toolId": "home",
    "title": "Free Private PDF Tools Online in Browser",
    "metaDescription": "Merge, split, compress, convert, sign, edit, and extract PDFs in your browser with local processing and optional AI document tools.",
    "h1Title": "PDF tools online",
    "subtitle": "Merge, split, compress, convert, sign, edit and extract PDF content using a collection of browser tools and optional remote AI services.",
    "categoryName": "Core PDF Suite",
    "geoAnswer": {
      "whatIsIt": "PDF tools online is a TridentPDF utility.",
      "whatItDoes": "Merge, split, compress, convert, sign, edit and extract PDF content using a collection of browser tools and optional remote AI services.",
      "howItWorks": "Select a tool to see its processing method.",
      "supportedFormats": "See the individual tool's supported formats.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose a tool from the directory; follow its instructions and review the result.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "Many PDF tools run in your browser. Active documents may be cached in IndexedDB for up to one hour. AI tools send extracted text to configured AI providers; webpage rendering sends URLs to a remote service. Optional remote OCR sends page images to an inference endpoint.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Tools have different processing requirements. Check the relevant tool's instructions and limitations."
      },
      {
        "question": "Where is my data processed?",
        "answer": "Many PDF tools run in your browser. Active documents may be cached in IndexedDB for up to one hour. AI tools send extracted text to configured AI providers; webpage rendering sends URLs to a remote service. Optional remote OCR sends page images to an inference endpoint."
      }
    ],
    "relatedToolIds": [
      "split",
      "merge",
      "compress",
      "convert",
      "sign-fill",
      "ocr"
    ],
    "keywords": [
      "pdf tools",
      "free pdf tools online",
      "private pdf editor",
      "pdf suite no upload",
      "split pdf",
      "merge pdf",
      "compress pdf to 100kb",
      "convert pdf to word",
      "client side pdf tools",
      "dpdp compliant pdf tools",
      "browser pdf editor"
    ]
  },
  "/pdf-to-word": {
    "path": "/pdf-to-word",
    "toolId": "convert",
    "targetFormat": "word",
    "title": "PDF to Word (DOCX) Online",
    "metaDescription": "Reconstruct editable document content from extracted PDF text and layout. Complex formatting may change. Process in your browser.",
    "h1Title": "PDF to Word (DOCX)",
    "subtitle": "Reconstruct editable document content from extracted PDF text and layout. Complex formatting may change.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to Word (DOCX) is a TridentPDF utility.",
      "whatItDoes": "Reconstruct editable document content from extracted PDF text and layout. Complex formatting may change.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output Word (DOCX).",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select Word (DOCX) as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Word (DOCX) file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "ocr",
      "extract",
      "ai-extract",
      "edit"
    ],
    "keywords": [
      "pdf to word",
      "convert pdf to word free",
      "pdf to docx online",
      "editable word from pdf",
      "convert pdf to word without losing formatting",
      "pdf to word converter free",
      "private pdf to word",
      "browser pdf to word docx",
      "pdf to word converter no sign up"
    ]
  },
  "/pdf-to-excel": {
    "path": "/pdf-to-excel",
    "toolId": "convert",
    "targetFormat": "excel",
    "title": "PDF to Excel (XLSX) Online",
    "metaDescription": "Extract tabular PDF content into a spreadsheet. Check rows, columns and numeric values. Process in your browser.",
    "h1Title": "PDF to Excel (XLSX)",
    "subtitle": "Extract tabular PDF content into a spreadsheet. Check rows, columns and numeric values.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to Excel (XLSX) is a TridentPDF utility.",
      "whatItDoes": "Extract tabular PDF content into a spreadsheet. Check rows, columns and numeric values.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output Excel (XLSX).",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select Excel (XLSX) as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Excel (XLSX) file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "ai-extract",
      "extract",
      "edit"
    ],
    "keywords": [
      "pdf to excel",
      "convert pdf to excel free",
      "pdf to xlsx online",
      "bank statement pdf to excel",
      "extract tables from pdf to excel",
      "pdf to excel converter free",
      "private pdf to excel",
      "table extraction from pdf",
      "pdf to spreadsheet converter"
    ]
  },
  "/pdf-to-jpg": {
    "path": "/pdf-to-jpg",
    "toolId": "convert",
    "targetFormat": "jpg",
    "title": "PDF to JPG Online",
    "metaDescription": "Render PDF pages as JPEG images. Resolution and compression affect output quality. Process in your browser.",
    "h1Title": "PDF to JPG",
    "subtitle": "Render PDF pages as JPEG images. Resolution and compression affect output quality.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to JPG is a TridentPDF utility.",
      "whatItDoes": "Render PDF pages as JPEG images. Resolution and compression affect output quality.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output JPG.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select JPG as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "JPG file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "crop",
      "watermark"
    ],
    "keywords": [
      "pdf to jpg",
      "convert pdf to jpg free",
      "pdf to jpg 300 dpi",
      "save pdf as jpg",
      "pdf to image converter",
      "extract images from pdf",
      "high quality pdf to jpg",
      "batch pdf to jpg converter",
      "free pdf to jpg online"
    ]
  },
  "/pdf-to-png": {
    "path": "/pdf-to-png",
    "toolId": "convert",
    "targetFormat": "png",
    "title": "PDF to PNG Online",
    "metaDescription": "Render PDF pages as PNG images. This does not preserve editable vector content. Process in your browser.",
    "h1Title": "PDF to PNG",
    "subtitle": "Render PDF pages as PNG images. This does not preserve editable vector content.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to PNG is a TridentPDF utility.",
      "whatItDoes": "Render PDF pages as PNG images. This does not preserve editable vector content.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output PNG.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select PNG as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "PNG file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "crop"
    ],
    "keywords": [
      "pdf to png",
      "convert pdf to png online",
      "pdf to png transparent",
      "lossless pdf to png",
      "pdf to high res png",
      "extract pages as png",
      "save pdf as png free",
      "browser pdf to png"
    ]
  },
  "/pdf-to-text": {
    "path": "/pdf-to-text",
    "toolId": "convert",
    "targetFormat": "txt",
    "title": "PDF to plain text (TXT) Online",
    "metaDescription": "Extract readable PDF text into a text file. Scanned pages may require OCR. Process in your browser.",
    "h1Title": "PDF to plain text (TXT)",
    "subtitle": "Extract readable PDF text into a text file. Scanned pages may require OCR.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to plain text (TXT) is a TridentPDF utility.",
      "whatItDoes": "Extract readable PDF text into a text file. Scanned pages may require OCR.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output plain text (TXT).",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select plain text (TXT) as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "plain text (TXT) file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "ocr",
      "convert",
      "extract"
    ],
    "keywords": [
      "pdf to text",
      "convert pdf to txt online",
      "extract text from pdf free",
      "pdf text ripper",
      "plain text from pdf",
      "fast pdf to text converter",
      "browser pdf to text"
    ]
  },
  "/split-pdf": {
    "path": "/split-pdf",
    "toolId": "split",
    "title": "Split PDF Online Free — Extract & Cut Pages",
    "metaDescription": "Split PDF files online for free. Save selected pages, extract ranges, or divide multi-page PDFs directly inside your browser.",
    "h1Title": "Split PDF",
    "subtitle": "Save selected PDF pages or divide a PDF into separate files.",
    "categoryName": "Core & Split",
    "geoAnswer": {
      "whatIsIt": "Split PDF is a TridentPDF utility.",
      "whatItDoes": "Save selected PDF pages or divide a PDF into separate files.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose page ranges or a splitting mode and export the selected pages.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may change document-level features. Existing cryptographic signatures can become invalid."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "merge",
      "organize",
      "compress",
      "crop"
    ],
    "keywords": [
      "split pdf",
      "split pdf online free",
      "cut pdf pages",
      "separate pdf pages",
      "split pdf into 2 equal parts",
      "split pdf page ranges",
      "extract pages from pdf",
      "free pdf splitter",
      "private pdf splitter",
      "burst pdf into single pages"
    ]
  },
  "/merge-pdf": {
    "path": "/merge-pdf",
    "toolId": "merge",
    "title": "Merge PDF files Online",
    "metaDescription": "Combine selected PDFs into one file in the chosen order. Process in your browser.",
    "h1Title": "Merge PDF files",
    "subtitle": "Combine selected PDFs into one file in the chosen order.",
    "categoryName": "Core & Split",
    "geoAnswer": {
      "whatIsIt": "Merge PDF files is a TridentPDF utility.",
      "whatItDoes": "Combine selected PDFs into one file in the chosen order.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select PDFs, arrange their order and export the merged file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may not preserve bookmarks, forms, accessibility tags or existing cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "organize",
      "compress"
    ],
    "keywords": [
      "merge pdf",
      "combine pdf files free",
      "join pdfs online",
      "merge multiple pdf files",
      "combine 2 pdf files into 1 without watermark",
      "stitch pdf documents",
      "free pdf merger",
      "drag and drop pdf merger",
      "private pdf merger"
    ]
  },
  "/compress-pdf": {
    "path": "/compress-pdf",
    "toolId": "compress",
    "title": "Compress PDF Online",
    "metaDescription": "Reduce PDF file size using compression settings or a target size. Process in your browser.",
    "h1Title": "Compress PDF",
    "subtitle": "Reduce PDF file size using compression settings or a target size.",
    "categoryName": "Core & Split",
    "geoAnswer": {
      "whatIsIt": "Compress PDF is a TridentPDF utility.",
      "whatItDoes": "Reduce PDF file size using compression settings or a target size.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose a compression setting or target size, then compare the resulting file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A target size is not guaranteed. Compression may reduce image quality and invalidate cryptographic signatures; inspect the output."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "merge",
      "organize"
    ],
    "keywords": [
      "compress pdf",
      "reduce pdf size",
      "compress pdf to 100kb",
      "shrink pdf online free",
      "compress pdf under 200kb",
      "pdf compressor for upsc",
      "compress pdf 500kb",
      "extreme pdf compression",
      "free private pdf compressor",
      "client side pdf compressor"
    ]
  },
  "/pdf-ocr": {
    "path": "/pdf-ocr",
    "toolId": "ocr",
    "title": "OCR PDF Online Free — Extract Text from Scans",
    "metaDescription": "Recognize text in scanned PDFs using local Tesseract OCR or an optional remote inference engine. Review recognition accuracy.",
    "h1Title": "OCR PDF",
    "subtitle": "Recognize text in scanned PDF pages using local or optional remote OCR.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "OCR PDF is a TridentPDF utility.",
      "whatItDoes": "Recognize text in scanned PDF pages using local or optional remote OCR.",
      "howItWorks": "Tesseract runs in the browser; optional Unlimited-OCR submits page images to an inference endpoint.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a scanned PDF, run recognition and review the text or searchable output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "The default Tesseract engine processes pages on your device. Optional Unlimited-OCR sends rendered page images to the configured inference endpoint or server bridge. Use the local engine for sensitive files. Active documents may be cached in IndexedDB for up to one hour.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Recognition accuracy depends on image clarity, language and layout. Verify extracted text."
      },
      {
        "question": "Where is my data processed?",
        "answer": "The default Tesseract engine processes pages on your device. Optional Unlimited-OCR sends rendered page images to the configured inference endpoint or server bridge. Use the local engine for sensitive files. Active documents may be cached in IndexedDB for up to one hour."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "ai-summarize"
    ],
    "keywords": [
      "ocr pdf",
      "extract text from scanned pdf",
      "scanned pdf to text online",
      "pdf ocr free",
      "make pdf searchable",
      "tesseract ocr online free",
      "read text from scanned document",
      "private ocr tool",
      "image to searchable pdf"
    ]
  },
  "/batch-sign-pdf": {
    "path": "/batch-sign-pdf",
    "toolId": "sign",
    "title": "Batch sign PDF Online",
    "metaDescription": "Place a visible signature across selected PDF pages. Process in your browser.",
    "h1Title": "Batch sign PDF",
    "subtitle": "Place a visible signature across selected PDF pages.",
    "categoryName": "Sign & Forms",
    "geoAnswer": {
      "whatIsIt": "Batch sign PDF is a TridentPDF utility.",
      "whatItDoes": "Place a visible signature across selected PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Create a signature, choose placement and export a signed copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A visible electronic signature is not necessarily a certificate-based digital signature or proof of legal validity."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign-fill",
      "forms",
      "edit"
    ],
    "keywords": [
      "batch sign pdf",
      "sign all pages pdf",
      "stamp signature on every page",
      "batch e-sign pdf free",
      "sign 100 page pdf at once",
      "digital signature stamp online",
      "private pdf signature",
      "batch sign contract pdf"
    ]
  },
  "/sign-and-fill-pdf": {
    "path": "/sign-and-fill-pdf",
    "toolId": "sign-fill",
    "title": "Sign and fill PDF Online",
    "metaDescription": "Add text, checkmarks and visible signatures to PDF pages. Process in your browser.",
    "h1Title": "Sign and fill PDF",
    "subtitle": "Add text, checkmarks and visible signatures to PDF pages.",
    "categoryName": "Sign & Forms",
    "geoAnswer": {
      "whatIsIt": "Sign and fill PDF is a TridentPDF utility.",
      "whatItDoes": "Add text, checkmarks and visible signatures to PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Place the required marks and text, then review and save the copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Visible signatures and marks are not necessarily certificate-based digital signatures. Check the recipient's requirements."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign",
      "forms",
      "edit"
    ],
    "keywords": [
      "sign and fill pdf",
      "fill and sign pdf free",
      "draw signature on pdf online",
      "fill out pdf form online free",
      "add text to pdf",
      "free online pdf signer",
      "sign pdf without account",
      "private pdf form filler"
    ]
  },
  "/camera-pdf-scanner": {
    "path": "/camera-pdf-scanner",
    "toolId": "scanner",
    "title": "Scan documents to PDF Online",
    "metaDescription": "Capture or select document images and assemble them into a PDF. Process in your browser.",
    "h1Title": "Scan documents to PDF",
    "subtitle": "Capture or select document images and assemble them into a PDF.",
    "categoryName": "Convert & Scan",
    "geoAnswer": {
      "whatIsIt": "Scan documents to PDF is a TridentPDF utility.",
      "whatItDoes": "Capture or select document images and assemble them into a PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Captured or selected images; PDF output.",
      "howToUseSteps": [
        "Open the tool.",
        "Capture pages, adjust the crop or appearance, and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Capture quality depends on lighting, camera and page positioning."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "ocr",
      "convert",
      "compress"
    ],
    "keywords": [
      "camera pdf scanner",
      "scan to pdf online",
      "phone camera to pdf scanner",
      "camscanner free online",
      "auto edge detection scanner",
      "scan receipts to pdf",
      "mobile document scanner browser",
      "photo to pdf scanner"
    ]
  },
  "/webpage-to-pdf": {
    "path": "/webpage-to-pdf",
    "toolId": "webpage-pdf",
    "title": "Webpage to PDF Online",
    "metaDescription": "Render a website URL to a PDF or screenshot using a remote browser service. Uses remote webpage rendering.",
    "h1Title": "Webpage to PDF",
    "subtitle": "Render a website URL to a PDF or screenshot using a remote browser service.",
    "categoryName": "Convert & Scan",
    "geoAnswer": {
      "whatIsIt": "Webpage to PDF is a TridentPDF utility.",
      "whatItDoes": "Render a website URL to a PDF or screenshot using a remote browser service.",
      "howItWorks": "A remote browser renders the submitted URL.",
      "supportedFormats": "Public webpage URL; PDF or screenshot output.",
      "howToUseSteps": [
        "Open the tool.",
        "Enter a public URL and choose the output settings before conversion.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "The URL and rendering options are sent to TridentPDF's server and, on Vercel, to Browserless to render the webpage. Do not submit private or token-bearing URLs.",
      "outputGenerated": "PDF or screenshot."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Dynamic or authenticated pages may not render correctly; provider availability and limits apply."
      },
      {
        "question": "Where is my data processed?",
        "answer": "The URL and rendering options are sent to TridentPDF's server and, on Vercel, to Browserless to render the webpage. Do not submit private or token-bearing URLs."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract"
    ],
    "keywords": [
      "webpage to pdf",
      "convert url to pdf online",
      "save website as pdf",
      "full page screenshot",
      "html to pdf online free",
      "article to pdf converter",
      "website snapshot to pdf",
      "high resolution url to pdf"
    ]
  },
  "/password-protect-pdf": {
    "path": "/password-protect-pdf",
    "toolId": "security",
    "title": "Password protect PDF Online",
    "metaDescription": "Add password protection or unlock a PDF using an authorized password. Process in your browser.",
    "h1Title": "Password protect PDF",
    "subtitle": "Add password protection or unlock a PDF using an authorized password.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Password protect PDF is a TridentPDF utility.",
      "whatItDoes": "Add password protection or unlock a PDF using an authorized password.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose protect or unlock, enter the required password and save the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A password is required for protected files when applicable. PDF permissions are not an absolute security guarantee."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "redact",
      "watermark",
      "metadata"
    ],
    "keywords": [
      "password protect pdf",
      "encrypt pdf online",
      "256-bit aes pdf encryption",
      "lock pdf with password free",
      "secure pdf document",
      "private pdf encrypter",
      "set pdf owner password",
      "restrict pdf permissions"
    ]
  },
  "/redact-pdf": {
    "path": "/redact-pdf",
    "toolId": "redact",
    "title": "Redact PDF Online",
    "metaDescription": "Mark sensitive regions or text for removal from an exported PDF. Process in your browser.",
    "h1Title": "Redact PDF",
    "subtitle": "Mark sensitive regions or text for removal from an exported PDF.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Redact PDF is a TridentPDF utility.",
      "whatItDoes": "Mark sensitive regions or text for removal from an exported PDF.",
      "howItWorks": "The redaction engine rasterizes affected pages and burns selected boxes into the rendered pixels; verify the exported file.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the sensitive content, apply redactions and inspect the exported copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Affected pages are rasterized with redaction boxes burned into the pixels. Check exported pages and extracted text before sharing. Redaction does not remove copies of the original file; no forensic guarantee is made."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "security",
      "ai-redact",
      "metadata"
    ],
    "keywords": [
      "redact pdf",
      "blackout text in pdf free",
      "permanently redact pdf online",
      "sanitize pdf pii",
      "censor pdf text",
      "remove sensitive information from pdf",
      "private pdf redactor",
      "true redaction tool"
    ]
  },
  "/ai-pdf-summarizer": {
    "path": "/ai-pdf-summarizer",
    "toolId": "ai-summarize",
    "title": "AI PDF summarizer Online",
    "metaDescription": "Generate an AI summary from extracted PDF text. Uses remote AI processing.",
    "h1Title": "AI PDF summarizer",
    "subtitle": "Generate an AI summary from extracted PDF text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF summarizer is a TridentPDF utility.",
      "whatItDoes": "Generate an AI summary from extracted PDF text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF and request a summary, then compare it with the original.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-chat",
      "ocr",
      "ai-extract"
    ],
    "keywords": [
      "ai pdf summarizer",
      "summarize pdf with ai online",
      "executive summary pdf generator",
      "ai document summary free",
      "bullet point pdf summary",
      "summarize research paper pdf",
      "fast ai pdf summarizer"
    ]
  },
  "/ask-ai-pdf": {
    "path": "/ask-ai-pdf",
    "toolId": "ai-chat",
    "title": "Ask Questions to PDF Online",
    "metaDescription": "Ask questions about your PDF text, review AI answers and check citations against the original. Free access subject to a daily AI request limit.",
    "h1Title": "Ask Questions to PDF",
    "subtitle": "Ask an AI assistant questions about extracted PDF text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "Ask an AI assistant questions about the contents of a readable PDF.",
      "whatItDoes": "Enter a question about a document, such as a definition, summary of a clause or explanation of a passage. Check the answer against the original PDF.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF, enter a document question and check the answer against the original.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "Can I trust AI page citations?",
        "answer": "Treat citations as suggestions and verify them against the original PDF. The service sends extracted text and your question to a remote AI model."
      },
      {
        "question": "What questions can I ask about a PDF?",
        "answer": "Try asking for the meaning of a specific paragraph, a summary of a section or the location of a statement. Questions should relate to the document; answers can be inaccurate or incomplete."
      },
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-summarize",
      "ocr",
      "ai-translate"
    ],
    "keywords": [
      "ask ai pdf",
      "chat with pdf free",
      "chatgpt for pdf online",
      "interactive pdf assistant",
      "ask questions to pdf",
      "ai document question answering",
      "pdf chatbot with page citations",
      "free chat with pdf"
    ]
  },
  "/compress-jpg": {
    "path": "/compress-jpg",
    "toolId": "compress-jpg",
    "title": "Compress JPG Online",
    "metaDescription": "Adjust JPEG compression settings to reduce image file size. Process in your browser.",
    "h1Title": "Compress JPG",
    "subtitle": "Adjust JPEG compression settings to reduce image file size.",
    "categoryName": "Convert & Scan",
    "geoAnswer": {
      "whatIsIt": "Compress JPG is a TridentPDF utility.",
      "whatItDoes": "Adjust JPEG compression settings to reduce image file size.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "JPEG input and output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a JPEG, choose the settings and compare the result.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Lossy compression may affect image detail; output size varies."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "crop",
      "watermark"
    ],
    "keywords": [
      "compress jpg",
      "reduce jpg file size online",
      "compress jpeg to 100kb",
      "shrink jpg image free",
      "compress photo for upsc",
      "jpg compressor no upload",
      "side by side image compression",
      "lossless jpg compression"
    ]
  },
  "/organize-pdf": {
    "path": "/organize-pdf",
    "toolId": "organize",
    "title": "Organize PDF pages Online",
    "metaDescription": "Reorder, rotate, duplicate or remove pages from a PDF. Process in your browser.",
    "h1Title": "Organize PDF pages",
    "subtitle": "Reorder, rotate, duplicate or remove pages from a PDF.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Organize PDF pages is a TridentPDF utility.",
      "whatItDoes": "Reorder, rotate, duplicate or remove pages from a PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the document, adjust the page arrangement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may alter document-level features and invalidate cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "merge",
      "crop",
      "edit"
    ],
    "keywords": [
      "organize pdf",
      "reorder pdf pages online free",
      "rotate pdf pages 90 degrees",
      "delete pages from pdf",
      "rearrange pdf pages thumbnail grid",
      "sort pdf pages",
      "private pdf organizer",
      "duplicate pages in pdf"
    ]
  },
  "/rotate-pdf": {
    "path": "/rotate-pdf",
    "toolId": "organize",
    "title": "Rotate PDF pages Online",
    "metaDescription": "Rotate selected PDF pages using the page organizer. Process in your browser.",
    "h1Title": "Rotate PDF pages",
    "subtitle": "Rotate selected PDF pages using the page organizer.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Rotate PDF pages is a TridentPDF utility.",
      "whatItDoes": "Rotate selected PDF pages using the page organizer.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the document, adjust the page arrangement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may alter document-level features and invalidate cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "split",
      "crop"
    ],
    "keywords": [
      "rotate pdf",
      "rotate pdf pages online free",
      "rotate upside down pdf",
      "turn pdf 90 degrees",
      "permanent pdf rotation",
      "fix orientation scanned pdf",
      "rotate all pages pdf",
      "free pdf rotator"
    ]
  },
  "/pdf-converter": {
    "path": "/pdf-converter",
    "toolId": "convert",
    "title": "PDF converter Online",
    "metaDescription": "Convert supported PDF and document formats with the browser conversion tool. Process in your browser.",
    "h1Title": "PDF converter",
    "subtitle": "Convert supported PDF and document formats with the browser conversion tool.",
    "categoryName": "Convert & Scan",
    "geoAnswer": {
      "whatIsIt": "PDF converter is a TridentPDF utility.",
      "whatItDoes": "Convert supported PDF and document formats with the browser conversion tool.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "See the individual tool's supported formats.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the input file and desired output format, convert and review the result.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "extract",
      "ocr",
      "edit"
    ],
    "keywords": [
      "pdf converter",
      "free pdf converter online",
      "convert pdf to all formats",
      "pdf to office converter",
      "client side pdf converter",
      "private pdf converter",
      "pdf to docx xlsx pptx",
      "high quality pdf conversion"
    ]
  },
  "/edit-pdf": {
    "path": "/edit-pdf",
    "toolId": "edit",
    "title": "Edit and annotate PDF Online",
    "metaDescription": "Add visible annotations, text or drawings to PDF pages. Process in your browser.",
    "h1Title": "Edit and annotate PDF",
    "subtitle": "Add visible annotations, text or drawings to PDF pages.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Edit and annotate PDF is a TridentPDF utility.",
      "whatItDoes": "Add visible annotations, text or drawings to PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF, add annotations and save a new copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Annotations do not necessarily replace underlying PDF text. Use redaction for sensitive information."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "sign-fill",
      "watermark"
    ],
    "keywords": [
      "edit pdf",
      "free pdf editor online no watermark",
      "edit pdf without sign up",
      "add text to pdf free",
      "highlight text in pdf",
      "draw on pdf online",
      "annotate pdf in browser",
      "private pdf editor"
    ]
  },
  "/ocr-pdf": {
    "path": "/ocr-pdf",
    "toolId": "ocr",
    "title": "OCR PDF Online",
    "metaDescription": "Recognize text in scanned PDFs using local Tesseract OCR or an optional remote inference engine. Review recognition accuracy.",
    "h1Title": "OCR PDF",
    "subtitle": "Recognize text in scanned PDF pages using local or optional remote OCR.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "OCR PDF is a TridentPDF utility.",
      "whatItDoes": "Recognize text in scanned PDF pages using local or optional remote OCR.",
      "howItWorks": "Tesseract runs in the browser; optional Unlimited-OCR submits page images to an inference endpoint.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a scanned PDF, run recognition and review the text or searchable output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "The default Tesseract engine processes pages on your device. Optional Unlimited-OCR sends rendered page images to the configured inference endpoint or server bridge. Use the local engine for sensitive files. Active documents may be cached in IndexedDB for up to one hour.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Recognition accuracy depends on image clarity, language and layout. Verify extracted text."
      },
      {
        "question": "Where is my data processed?",
        "answer": "The default Tesseract engine processes pages on your device. Optional Unlimited-OCR sends rendered page images to the configured inference endpoint or server bridge. Use the local engine for sensitive files. Active documents may be cached in IndexedDB for up to one hour."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "ai-summarize"
    ],
    "keywords": [
      "ocr scanner online",
      "free ocr pdf",
      "convert scanned document to searchable text",
      "tesseract browser ocr",
      "optical character recognition online",
      "scan to searchable pdf",
      "private document ocr"
    ]
  },
  "/pdf-security": {
    "path": "/pdf-security",
    "toolId": "security",
    "title": "PDF security tools Online",
    "metaDescription": "Protect a PDF with a password or unlock an authorized PDF. Process in your browser.",
    "h1Title": "PDF security tools",
    "subtitle": "Protect a PDF with a password or unlock an authorized PDF.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "PDF security tools is a TridentPDF utility.",
      "whatItDoes": "Protect a PDF with a password or unlock an authorized PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose protect or unlock, enter the required password and save the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A password is required for protected files when applicable. PDF permissions are not an absolute security guarantee."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "redact",
      "watermark",
      "metadata"
    ],
    "keywords": [
      "pdf security",
      "encrypt and unlock pdf",
      "secure confidential pdf",
      "remove pdf restrictions",
      "256 bit aes encryption pdf",
      "private pdf security tools",
      "pdf permissions manager"
    ]
  },
  "/watermark-pdf": {
    "path": "/watermark-pdf",
    "toolId": "watermark",
    "title": "Watermark PDF Online",
    "metaDescription": "Add a text or image watermark to PDF pages. Process in your browser.",
    "h1Title": "Watermark PDF",
    "subtitle": "Add a text or image watermark to PDF pages.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Watermark PDF is a TridentPDF utility.",
      "whatItDoes": "Add a text or image watermark to PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose watermark settings, review the placement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Watermarks are not access control and may be removable."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "security",
      "redact",
      "edit"
    ],
    "keywords": [
      "watermark pdf",
      "add watermark to pdf online free",
      "add draft confidential watermark",
      "stamp company logo on pdf",
      "custom watermark opacity angle",
      "batch watermark pdf",
      "private pdf watermarker"
    ]
  },
  "/crop-pdf": {
    "path": "/crop-pdf",
    "toolId": "crop",
    "title": "Crop and resize PDF Online",
    "metaDescription": "Adjust page margins or page dimensions. Process in your browser.",
    "h1Title": "Crop and resize PDF",
    "subtitle": "Adjust page margins or page dimensions.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Crop and resize PDF is a TridentPDF utility.",
      "whatItDoes": "Adjust page margins or page dimensions.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose crop or resize settings and inspect the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Cropping may hide rather than remove underlying content. Use redaction for sensitive data."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "split",
      "edit"
    ],
    "keywords": [
      "crop pdf",
      "trim pdf margins online",
      "resize pdf to a4 letter",
      "crop white borders from pdf",
      "visual crop bounding box pdf",
      "adjust pdf page dimensions",
      "free pdf cropping tool"
    ]
  },
  "/compare-pdf": {
    "path": "/compare-pdf",
    "toolId": "compare",
    "title": "Compare PDF files Online",
    "metaDescription": "Compare two PDF documents using the comparison interface. Process in your browser.",
    "h1Title": "Compare PDF files",
    "subtitle": "Compare two PDF documents using the comparison interface.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Compare PDF files is a TridentPDF utility.",
      "whatItDoes": "Compare two PDF documents using the comparison interface.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select two PDFs and review the displayed differences.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Review differences manually; the tool is not proof that documents are identical."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "edit",
      "ai-summarize"
    ],
    "keywords": [
      "compare pdf",
      "compare 2 pdf documents side by side",
      "pdf diff checker online free",
      "find differences between two pdfs",
      "visual revision comparison pdf",
      "highlight text changes pdf",
      "private pdf comparison"
    ]
  },
  "/pdf-forms": {
    "path": "/pdf-forms",
    "toolId": "forms",
    "title": "Fill PDF forms Online",
    "metaDescription": "Fill supported interactive PDF form fields. Process in your browser.",
    "h1Title": "Fill PDF forms",
    "subtitle": "Fill supported interactive PDF form fields.",
    "categoryName": "Sign & Forms",
    "geoAnswer": {
      "whatIsIt": "Fill PDF forms is a TridentPDF utility.",
      "whatItDoes": "Fill supported interactive PDF form fields.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Open a PDF form, enter the required values and review the saved file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Not every form type or field is supported; check the saved document."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign-fill",
      "sign",
      "edit"
    ],
    "keywords": [
      "pdf form filler",
      "fill pdf forms online free",
      "acroform builder online",
      "add text fields to pdf form",
      "fill and save tax form pdf",
      "flatten pdf form fields",
      "private pdf form editor"
    ]
  },
  "/pdf-metadata": {
    "path": "/pdf-metadata",
    "toolId": "metadata",
    "title": "Edit PDF metadata Online",
    "metaDescription": "View or modify supported PDF metadata fields. Process in your browser.",
    "h1Title": "Edit PDF metadata",
    "subtitle": "View or modify supported PDF metadata fields.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Edit PDF metadata is a TridentPDF utility.",
      "whatItDoes": "View or modify supported PDF metadata fields.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Open a PDF, review its metadata and save the desired changes.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Metadata editing does not guarantee removal of every hidden object or sensitive item."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "redact",
      "security",
      "watermark"
    ],
    "keywords": [
      "pdf metadata editor",
      "view pdf metadata online",
      "remove author info from pdf",
      "wipe exif data from pdf",
      "edit pdf title author subject",
      "sanitize pdf properties",
      "clean pdf metadata privacy"
    ]
  },
  "/extract-pdf": {
    "path": "/extract-pdf",
    "toolId": "extract",
    "title": "Extract PDF content Online",
    "metaDescription": "Extract text, images or tables using the PDF extraction tool. Process in your browser.",
    "h1Title": "Extract PDF content",
    "subtitle": "Extract text, images or tables using the PDF extraction tool.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "Extract PDF content is a TridentPDF utility.",
      "whatItDoes": "Extract text, images or tables using the PDF extraction tool.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose an extraction mode and review the exported content.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Extraction depends on PDF structure and may miss or misorder content."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "ocr",
      "ai-extract",
      "convert"
    ],
    "keywords": [
      "extract pdf",
      "extract images from pdf online free",
      "rip photos from pdf",
      "extract embedded tables from pdf",
      "save all pictures from pdf",
      "pdf content ripper",
      "private pdf extractor"
    ]
  },
  "/ai-summarize-pdf": {
    "path": "/ai-summarize-pdf",
    "toolId": "ai-summarize",
    "title": "AI PDF summarizer Online",
    "metaDescription": "Generate an AI summary from extracted PDF text. Uses remote AI processing.",
    "h1Title": "AI PDF summarizer",
    "subtitle": "Generate an AI summary from extracted PDF text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF summarizer is a TridentPDF utility.",
      "whatItDoes": "Generate an AI summary from extracted PDF text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF and request a summary, then compare it with the original.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-chat",
      "ocr",
      "ai-extract"
    ],
    "keywords": [
      "summarize pdf with ai",
      "ai pdf summary generator free",
      "executive brief pdf",
      "bullet point summary from pdf",
      "ai research paper summarizer",
      "tldr pdf generator",
      "fast ai document summary"
    ]
  },
  "/ai-chat-pdf": {
    "path": "/ai-chat-pdf",
    "toolId": "ai-chat",
    "title": "Ask questions about a PDF Online",
    "metaDescription": "Ask an AI assistant questions about extracted PDF text. Uses remote AI processing.",
    "h1Title": "Ask questions about a PDF",
    "subtitle": "Ask an AI assistant questions about extracted PDF text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "Ask questions about a PDF is a TridentPDF utility.",
      "whatItDoes": "Ask an AI assistant questions about extracted PDF text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF, enter a document question and check the answer against the original.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-summarize",
      "ocr",
      "ai-translate"
    ],
    "keywords": [
      "chat with pdf ai",
      "ask questions to pdf online",
      "ai pdf chatbot free",
      "interactive document qa",
      "chatgpt pdf reader",
      "pdf question answering assistant",
      "private ai chat with pdf"
    ]
  },
  "/ai-redact-pdf": {
    "path": "/ai-redact-pdf",
    "toolId": "ai-redact",
    "title": "AI sensitive text detection Online",
    "metaDescription": "Use pattern matching and AI to identify potentially sensitive text. Uses remote AI processing.",
    "h1Title": "AI sensitive text detection",
    "subtitle": "Use pattern matching and AI to identify potentially sensitive text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI sensitive text detection is a TridentPDF utility.",
      "whatItDoes": "Use pattern matching and AI to identify potentially sensitive text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Request detection, review the suggestions and verify any redacted export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "redact",
      "security",
      "ai-summarize"
    ],
    "keywords": [
      "ai redact pdf",
      "ai pii redaction online",
      "auto detect ssn in pdf",
      "batch redact sensitive emails",
      "automatic pdf blackout ai",
      "gdpr dpdp pdf redaction",
      "private smart pdf redactor"
    ]
  },
  "/ai-translate-pdf": {
    "path": "/ai-translate-pdf",
    "toolId": "ai-translate",
    "title": "AI PDF text translator Online",
    "metaDescription": "Translate extracted PDF text using an AI provider. Uses remote AI processing.",
    "h1Title": "AI PDF text translator",
    "subtitle": "Translate extracted PDF text using an AI provider.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF text translator is a TridentPDF utility.",
      "whatItDoes": "Translate extracted PDF text using an AI provider.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF and target language, then review the translated text.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-summarize",
      "ai-chat",
      "ocr"
    ],
    "keywords": [
      "ai translate pdf",
      "translate pdf online free",
      "pdf document translation ai",
      "translate pdf to spanish french german",
      "multilingual pdf translator",
      "translate pdf preserve layout",
      "private ai pdf translator"
    ]
  },
  "/ai-extract-pdf": {
    "path": "/ai-extract-pdf",
    "toolId": "ai-extract",
    "title": "AI PDF data extraction Online",
    "metaDescription": "Use AI to identify structured information in extracted PDF text. Uses remote AI processing.",
    "h1Title": "AI PDF data extraction",
    "subtitle": "Use AI to identify structured information in extracted PDF text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF data extraction is a TridentPDF utility.",
      "whatItDoes": "Use AI to identify structured information in extracted PDF text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Request extraction and verify the returned data against the document.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "extract",
      "convert",
      "ai-summarize"
    ],
    "keywords": [
      "ai invoice extractor",
      "extract invoice to excel csv",
      "ai table extractor pdf",
      "parse bank statements with ai",
      "receipt data extractor online",
      "ocr invoice parser free",
      "private invoice data extraction"
    ]
  },
  "/pdf-to-ppt": {
    "path": "/pdf-to-ppt",
    "toolId": "convert",
    "targetFormat": "ppt",
    "title": "PDF to PowerPoint (PPTX) Online",
    "metaDescription": "Convert PDF page content into a presentation. Layout and editability may vary. Process in your browser.",
    "h1Title": "PDF to PowerPoint (PPTX)",
    "subtitle": "Convert PDF page content into a presentation. Layout and editability may vary.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to PowerPoint (PPTX) is a TridentPDF utility.",
      "whatItDoes": "Convert PDF page content into a presentation. Layout and editability may vary.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output PowerPoint (PPTX).",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select PowerPoint (PPTX) as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "PowerPoint (PPTX) file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "edit",
      "organize"
    ],
    "keywords": [
      "pdf to ppt",
      "convert pdf to powerpoint free",
      "pdf to pptx online",
      "editable powerpoint from pdf",
      "convert presentation pdf to pptx",
      "pdf to slides converter",
      "private pdf to powerpoint"
    ]
  },
  "/pdf-to-csv": {
    "path": "/pdf-to-csv",
    "toolId": "convert",
    "targetFormat": "csv",
    "title": "PDF to CSV Online",
    "metaDescription": "Export detected tabular content as CSV. Review the rows and columns. Process in your browser.",
    "h1Title": "PDF to CSV",
    "subtitle": "Export detected tabular content as CSV. Review the rows and columns.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to CSV is a TridentPDF utility.",
      "whatItDoes": "Export detected tabular content as CSV. Review the rows and columns.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output CSV.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select CSV as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "CSV file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "ai-extract",
      "extract"
    ],
    "keywords": [
      "pdf to csv",
      "convert pdf to csv free",
      "extract tables to spreadsheet csv",
      "bank statement pdf to csv",
      "convert pdf table to csv online",
      "free pdf to csv tool",
      "private pdf to csv converter"
    ]
  },
  "/pdf-to-html": {
    "path": "/pdf-to-html",
    "toolId": "convert",
    "targetFormat": "html",
    "title": "PDF to HTML Online",
    "metaDescription": "Convert extracted PDF content to HTML. Review layout and reading order. Process in your browser.",
    "h1Title": "PDF to HTML",
    "subtitle": "Convert extracted PDF content to HTML. Review layout and reading order.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to HTML is a TridentPDF utility.",
      "whatItDoes": "Convert extracted PDF content to HTML. Review layout and reading order.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output HTML.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select HTML as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "HTML file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "webpage-pdf"
    ],
    "keywords": [
      "pdf to html",
      "convert pdf to webpage online",
      "pdf to html5 code free",
      "embed pdf as html",
      "publish pdf as web page",
      "semantic pdf to html",
      "private pdf to html converter"
    ]
  },
  "/pdf-to-markdown": {
    "path": "/pdf-to-markdown",
    "toolId": "convert",
    "targetFormat": "markdown",
    "title": "PDF to Markdown Online",
    "metaDescription": "Export extracted document text as Markdown. Complex layouts may not transfer. Process in your browser.",
    "h1Title": "PDF to Markdown",
    "subtitle": "Export extracted document text as Markdown. Complex layouts may not transfer.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to Markdown is a TridentPDF utility.",
      "whatItDoes": "Export extracted document text as Markdown. Complex layouts may not transfer.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output Markdown.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select Markdown as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Markdown file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "ocr",
      "ai-summarize"
    ],
    "keywords": [
      "pdf to markdown",
      "convert pdf to md free",
      "pdf to markdown online",
      "extract markdown from pdf",
      "pdf to obsidian notion format",
      "clean text to markdown",
      "private pdf to markdown converter"
    ]
  },
  "/pdf-to-json": {
    "path": "/pdf-to-json",
    "toolId": "convert",
    "targetFormat": "json",
    "title": "PDF to JSON Converter Online Free",
    "metaDescription": "Convert PDF to JSON online. Extract page text and detected tables into a JSON file in your browser, inspect the output, or download JSONL for data pipelines.",
    "h1Title": "PDF to JSON Converter",
    "subtitle": "Extract page text and detected tables from PDFs into structured JSON for scripts, applications and data pipelines.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "Convert a text-based PDF into a page-by-page JSON document without installing conversion software.",
      "whatItDoes": "Export the document title, page count, extracted lines and detected table rows as a JSON file. After conversion, you can also export one JSON object per page as JSONL.",
      "howItWorks": "PDF.js reads the text layer. TridentPDF groups text fragments by vertical position, sorts them horizontally and estimates table rows. This is heuristic extraction, not a layout or field recognition guarantee.",
      "supportedFormats": "Input: PDF. Output: JSON (.json) or page-based JSON Lines (.jsonl).",
      "howToUseSteps": [
        "Select a PDF with a readable text layer.",
        "Keep JSON selected as the output format and convert the document.",
        "Inspect the JSON preview, then download JSON or page-based JSONL."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "JSON document; optional JSONL export with one record per page."
    },
    "faqs": [
      {
        "question": "What fields are included in the JSON output?",
        "answer": "The JSON object contains documentTitle (derived from the filename), totalPages, extractedAt and a pages array. Each page includes pageNumber, lineCount, lines and tables. Tables are nested arrays of text strings, not automatically typed database records."
      },
      {
        "question": "Can I convert PDF to JSONL?",
        "answer": "Yes. Convert the PDF to JSON, then choose Download JSONL. Each line is a standalone JSON object containing documentTitle, totalPages, extractedAt and that page's fields."
      },
      {
        "question": "Can I convert scanned PDF files to JSON?",
        "answer": "Image-only pages may produce empty or incomplete text. Run local OCR first, save the searchable PDF, then convert it to JSON and check recognition accuracy."
      },
      {
        "question": "Will all tables and columns be extracted correctly?",
        "answer": "Table detection uses text fragments positioned on the same line. Complex tables, merged cells and multiple columns may be misidentified. Verify rows and columns before importing data."
      },
      {
        "question": "Does the export contain font metadata or text coordinates?",
        "answer": "The current JSON export contains page numbers, lines and detected tables. It does not export font metadata, bounding boxes or a complete PDF object tree."
      },
      {
        "question": "Is an API key or account required?",
        "answer": "The browser PDF to JSON converter does not need an AI API key. This page documents the browser utility, not a hosted conversion API."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "ai-extract",
      "extract",
      "metadata"
    ],
    "keywords": [
      "pdf to json",
      "pdf to json converter",
      "online pdf to json converter",
      "convert pdf to json",
      "pdf to jsonl",
      "pdf json file format"
    ]
  },
  "/pdf-to-xml": {
    "path": "/pdf-to-xml",
    "toolId": "convert",
    "targetFormat": "xml",
    "title": "PDF to XML Online",
    "metaDescription": "Export document title, page numbers, text lines and detected tables as XML. Process in your browser.",
    "h1Title": "PDF to XML",
    "subtitle": "Export document title, page numbers, text lines and detected tables as XML.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to XML is a TridentPDF utility.",
      "whatItDoes": "Export document title, page numbers, text lines and detected tables as XML.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output XML.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select XML as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "XML file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "metadata"
    ],
    "keywords": [
      "pdf to xml",
      "convert pdf to xml online free",
      "pdf structure to xml tags",
      "xml schema from pdf",
      "extract document tree xml",
      "private pdf to xml"
    ]
  },
  "/pdf-to-webp": {
    "path": "/pdf-to-webp",
    "toolId": "convert",
    "targetFormat": "webp",
    "title": "PDF to WebP Online",
    "metaDescription": "Render PDF pages as WebP images. Browser format support and settings affect output. Process in your browser.",
    "h1Title": "PDF to WebP",
    "subtitle": "Render PDF pages as WebP images. Browser format support and settings affect output.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to WebP is a TridentPDF utility.",
      "whatItDoes": "Render PDF pages as WebP images. Browser format support and settings affect output.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output WebP.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select WebP as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "WebP file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "crop"
    ],
    "keywords": [
      "pdf to webp",
      "convert pdf to webp online",
      "lightweight pdf image format",
      "high compression pdf to webp",
      "batch convert pdf to webp",
      "private pdf to webp"
    ]
  },
  "/pdf-to-tiff": {
    "path": "/pdf-to-tiff",
    "toolId": "convert",
    "targetFormat": "tiff",
    "title": "PDF to TIFF Online",
    "metaDescription": "Export rendered PDF pages as TIFF images. Review resolution and compatibility. Process in your browser.",
    "h1Title": "PDF to TIFF",
    "subtitle": "Export rendered PDF pages as TIFF images. Review resolution and compatibility.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to TIFF is a TridentPDF utility.",
      "whatItDoes": "Export rendered PDF pages as TIFF images. Review resolution and compatibility.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output TIFF.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select TIFF as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "TIFF file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "ocr"
    ],
    "keywords": [
      "pdf to tiff",
      "convert pdf to tiff online free",
      "multi page tiff from pdf",
      "high resolution archival tiff",
      "rasterize pdf to tiff 300 dpi",
      "private pdf to tiff"
    ]
  },
  "/pdf-to-bmp": {
    "path": "/pdf-to-bmp",
    "toolId": "convert",
    "targetFormat": "bmp",
    "title": "PDF to BMP Online",
    "metaDescription": "Export rendered PDF pages as BMP images. File sizes may be large. Process in your browser.",
    "h1Title": "PDF to BMP",
    "subtitle": "Export rendered PDF pages as BMP images. File sizes may be large.",
    "categoryName": "PDF Conversion",
    "geoAnswer": {
      "whatIsIt": "PDF to BMP is a TridentPDF utility.",
      "whatItDoes": "Export rendered PDF pages as BMP images. File sizes may be large.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Input PDF; output BMP.",
      "howToUseSteps": [
        "Choose a PDF file.",
        "Select BMP as the output format.",
        "Run conversion and review the downloaded result."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "BMP file."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Conversion may change layout, fonts, images or tables. Review the output before relying on it."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "convert",
      "extract",
      "crop"
    ],
    "keywords": [
      "pdf to bmp",
      "convert pdf to bmp online",
      "uncompressed bitmap from pdf",
      "lossless bitmap image pdf",
      "raw raster graphics pdf",
      "private pdf to bmp"
    ]
  },
  "/unlock-pdf": {
    "path": "/unlock-pdf",
    "toolId": "security",
    "title": "Unlock PDF Online",
    "metaDescription": "Remove password protection from an authorized PDF using the required password. Process in your browser.",
    "h1Title": "Unlock PDF",
    "subtitle": "Remove password protection from an authorized PDF using the required password.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Unlock PDF is a TridentPDF utility.",
      "whatItDoes": "Remove password protection from an authorized PDF using the required password.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose protect or unlock, enter the required password and save the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A password is required for protected files when applicable. PDF permissions are not an absolute security guarantee."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "security",
      "redact",
      "metadata"
    ],
    "keywords": [
      "unlock pdf",
      "remove password from pdf online free",
      "decrypt pdf in browser",
      "remove pdf printing restrictions",
      "unlock password protected pdf",
      "wipe pdf security password",
      "private pdf unlocker"
    ]
  },
  "/crop-resize-pdf": {
    "path": "/crop-resize-pdf",
    "toolId": "crop",
    "title": "Crop and resize PDF Online",
    "metaDescription": "Adjust page margins or page dimensions. Process in your browser.",
    "h1Title": "Crop and resize PDF",
    "subtitle": "Adjust page margins or page dimensions.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Crop and resize PDF is a TridentPDF utility.",
      "whatItDoes": "Adjust page margins or page dimensions.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose crop or resize settings and inspect the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Cropping may hide rather than remove underlying content. Use redaction for sensitive data."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "split",
      "edit"
    ],
    "keywords": [
      "crop resize pdf",
      "adjust pdf page size online",
      "change pdf dimensions a4 letter",
      "trim margins from pdf pages",
      "scale pdf page dimensions",
      "private pdf resizing tool"
    ]
  },
  "/organize-pdf-pages": {
    "path": "/organize-pdf-pages",
    "toolId": "organize",
    "title": "Organize PDF pages Online",
    "metaDescription": "Reorder, rotate, duplicate or remove pages from a PDF. Process in your browser.",
    "h1Title": "Organize PDF pages",
    "subtitle": "Reorder, rotate, duplicate or remove pages from a PDF.",
    "categoryName": "Organize & Edit",
    "geoAnswer": {
      "whatIsIt": "Organize PDF pages is a TridentPDF utility.",
      "whatItDoes": "Reorder, rotate, duplicate or remove pages from a PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the document, adjust the page arrangement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may alter document-level features and invalidate cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "merge",
      "crop",
      "edit"
    ],
    "keywords": [
      "organize pdf pages",
      "sort pdf pages visually",
      "duplicate pdf page online",
      "delete specific pages from pdf",
      "rearrange multi page pdf",
      "free page organizer"
    ]
  },
  "/pdf-metadata-editor": {
    "path": "/pdf-metadata-editor",
    "toolId": "metadata",
    "title": "Edit PDF metadata Online",
    "metaDescription": "View or modify supported PDF metadata fields. Process in your browser.",
    "h1Title": "Edit PDF metadata",
    "subtitle": "View or modify supported PDF metadata fields.",
    "categoryName": "Security & Redact",
    "geoAnswer": {
      "whatIsIt": "Edit PDF metadata is a TridentPDF utility.",
      "whatItDoes": "View or modify supported PDF metadata fields.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Open a PDF, review its metadata and save the desired changes.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Metadata editing does not guarantee removal of every hidden object or sensitive item."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "redact",
      "security",
      "watermark"
    ],
    "keywords": [
      "pdf metadata editor",
      "clean document properties online",
      "update pdf author title",
      "remove hidden metadata pdf",
      "wipe pdf creation date",
      "private metadata cleaner"
    ]
  },
  "/extract-pdf-content": {
    "path": "/extract-pdf-content",
    "toolId": "extract",
    "title": "Extract PDF content Online",
    "metaDescription": "Extract text, images or tables using the PDF extraction tool. Process in your browser.",
    "h1Title": "Extract PDF content",
    "subtitle": "Extract text, images or tables using the PDF extraction tool.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "Extract PDF content is a TridentPDF utility.",
      "whatItDoes": "Extract text, images or tables using the PDF extraction tool.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose an extraction mode and review the exported content.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Extraction depends on PDF structure and may miss or misorder content."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "ocr",
      "ai-extract",
      "convert"
    ],
    "keywords": [
      "extract pdf content",
      "rip images and text from pdf",
      "extract vector graphics pdf",
      "download embedded photos from pdf",
      "extract raw data streams pdf",
      "private pdf asset extractor"
    ]
  },
  "/extract-text-from-pdf": {
    "path": "/extract-text-from-pdf",
    "toolId": "extract",
    "title": "Extract text from PDF Online",
    "metaDescription": "Extract readable text from PDFs; scanned pages may require OCR. Process in your browser.",
    "h1Title": "Extract text from PDF",
    "subtitle": "Extract readable text from PDFs; scanned pages may require OCR.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "Extract text from PDF is a TridentPDF utility.",
      "whatItDoes": "Extract readable text from PDFs; scanned pages may require OCR.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose an extraction mode and review the exported content.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Extraction depends on PDF structure and may miss or misorder content."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "ocr",
      "convert",
      "extract"
    ],
    "keywords": [
      "extract text from pdf",
      "get text from pdf online free",
      "copy all text from pdf",
      "fast pdf text extractor",
      "rip plain text from pdf",
      "private text extraction pdf"
    ]
  },
  "/extract-images-from-pdf": {
    "path": "/extract-images-from-pdf",
    "toolId": "extract",
    "title": "Extract images from PDF Online",
    "metaDescription": "Extract supported embedded images from a PDF. Process in your browser.",
    "h1Title": "Extract images from PDF",
    "subtitle": "Extract supported embedded images from a PDF.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "Extract images from PDF is a TridentPDF utility.",
      "whatItDoes": "Extract supported embedded images from a PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose an extraction mode and review the exported content.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Extraction depends on PDF structure and may miss or misorder content."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "extract",
      "convert",
      "crop"
    ],
    "keywords": [
      "extract images from pdf",
      "rip photos from pdf online free",
      "save all images in pdf",
      "download high resolution photos pdf",
      "extract embedded graphics from pdf",
      "private pdf image ripper"
    ]
  },
  "/extract-tables-from-pdf": {
    "path": "/extract-tables-from-pdf",
    "toolId": "extract",
    "title": "Extract tables from PDF Online",
    "metaDescription": "Extract detected tables from a PDF; verify the rows and columns. Process in your browser.",
    "h1Title": "Extract tables from PDF",
    "subtitle": "Extract detected tables from a PDF; verify the rows and columns.",
    "categoryName": "Extract & OCR",
    "geoAnswer": {
      "whatIsIt": "Extract tables from PDF is a TridentPDF utility.",
      "whatItDoes": "Extract detected tables from a PDF; verify the rows and columns.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose an extraction mode and review the exported content.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Extraction depends on PDF structure and may miss or misorder content."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "extract",
      "ai-extract",
      "convert"
    ],
    "keywords": [
      "extract tables from pdf",
      "pdf table extractor online free",
      "convert pdf tables to excel",
      "export pdf data to csv",
      "bank statement table parser",
      "private table extractor"
    ]
  },
  "/ai-pii-redactor": {
    "path": "/ai-pii-redactor",
    "toolId": "ai-redact",
    "title": "AI sensitive text detection Online",
    "metaDescription": "Use pattern matching and AI to identify potentially sensitive text. Uses remote AI processing.",
    "h1Title": "AI sensitive text detection",
    "subtitle": "Use pattern matching and AI to identify potentially sensitive text.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI sensitive text detection is a TridentPDF utility.",
      "whatItDoes": "Use pattern matching and AI to identify potentially sensitive text.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Request detection, review the suggestions and verify any redacted export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "redact",
      "security",
      "ai-summarize"
    ],
    "keywords": [
      "ai pii redactor",
      "auto erase ssn from pdf",
      "redact sensitive private data ai",
      "censor credit card numbers in pdf",
      "automatic privacy sanitization",
      "dpdp gdpr compliance redaction",
      "private ai redaction tool"
    ]
  },
  "/ai-pdf-translator": {
    "path": "/ai-pdf-translator",
    "toolId": "ai-translate",
    "title": "AI PDF text translator Online",
    "metaDescription": "Translate extracted PDF text using an AI provider. Uses remote AI processing.",
    "h1Title": "AI PDF text translator",
    "subtitle": "Translate extracted PDF text using an AI provider.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF text translator is a TridentPDF utility.",
      "whatItDoes": "Translate extracted PDF text using an AI provider.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF and target language, then review the translated text.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "ai-summarize",
      "ai-chat",
      "ocr"
    ],
    "keywords": [
      "translate pdf online with ai",
      "free multi language pdf translation",
      "translate english pdf to spanish french hindi",
      "document translator preserve layout",
      "neural pdf translation online",
      "private document translator"
    ]
  },
  "/ai-table-extractor": {
    "path": "/ai-table-extractor",
    "toolId": "ai-extract",
    "title": "AI PDF table extraction Online",
    "metaDescription": "Use AI to identify tables in extracted PDF text; verify the returned data. Uses remote AI processing.",
    "h1Title": "AI PDF table extraction",
    "subtitle": "Use AI to identify tables in extracted PDF text; verify the returned data.",
    "categoryName": "AI & Smart Tools",
    "geoAnswer": {
      "whatIsIt": "AI PDF table extraction is a TridentPDF utility.",
      "whatItDoes": "Use AI to identify tables in extracted PDF text; verify the returned data.",
      "howItWorks": "Extracted PDF text is submitted to a server API for model processing.",
      "supportedFormats": "PDF input; text or structured AI output.",
      "howToUseSteps": [
        "Open the tool.",
        "Request extraction and verify the returned data against the document.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free access subject to the current 10 requests per 24 hours limit and provider availability.",
      "whatHappensToFiles": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing.",
      "outputGenerated": "AI-generated text or structured results."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "AI output may be incomplete or inaccurate. Verify answers, numbers, translations and any citations against the source. The current app limits AI requests to 10 per 24 hours."
      },
      {
        "question": "Where is my data processed?",
        "answer": "PDF text is extracted in the browser and sent with your request to TridentPDF's server and a configured AI provider (Groq or Google Gemini). Provider handling and retention may vary. Avoid submitting sensitive information unless you are comfortable with this processing."
      }
    ],
    "relatedToolIds": [
      "extract",
      "convert",
      "ai-summarize"
    ],
    "keywords": [
      "extract tables from pdf with ai",
      "ai table parser online free",
      "automated table extraction",
      "parse bank statements with ai vision",
      "financial statement pdf to excel",
      "private ai table extractor"
    ]
  },
  "/fill-pdf-forms": {
    "path": "/fill-pdf-forms",
    "toolId": "forms",
    "title": "Fill PDF forms Online",
    "metaDescription": "Enter values into supported interactive PDF forms. Process in your browser.",
    "h1Title": "Fill PDF forms",
    "subtitle": "Enter values into supported interactive PDF forms.",
    "categoryName": "Sign & Forms",
    "geoAnswer": {
      "whatIsIt": "Fill PDF forms is a TridentPDF utility.",
      "whatItDoes": "Enter values into supported interactive PDF forms.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Open a PDF form, enter the required values and review the saved file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Not every form type or field is supported; check the saved document."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign-fill",
      "sign",
      "edit"
    ],
    "keywords": [
      "fill pdf forms online",
      "free interactive acroform filler",
      "fill out tax form pdf",
      "complete official pdf form online",
      "save filled pdf form without watermark",
      "private pdf form filler"
    ]
  },
  "/sign-pdf": {
    "path": "/sign-pdf",
    "toolId": "sign",
    "title": "Sign PDF Online Free - Sign Documents | TridentPDF",
    "metaDescription": "Sign PDF documents online for free. Draw, type, or upload visible electronic signatures and place them on PDF pages in your browser.",
    "h1Title": "Sign PDF",
    "subtitle": "Create and place a visible electronic signature on PDF pages.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Sign PDF is a TridentPDF utility.",
      "whatItDoes": "Create and place a visible electronic signature on PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Create a signature, choose placement and export a signed copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A visible electronic signature is not necessarily a certificate-based digital signature or proof of legal validity."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign-fill",
      "forms",
      "watermark",
      "security",
      "merge"
    ],
    "keywords": [
      "sign pdf",
      "sign pdf online free",
      "digital signature pdf",
      "e sign pdf",
      "sign all pages pdf",
      "online pdf signer",
      "electronic signature free",
      "sign pdf without uploading",
      "private pdf signature"
    ]
  },
  "/signs-pdf": {
    "path": "/signs-pdf",
    "toolId": "sign",
    "title": "Sign PDF Online",
    "metaDescription": "Draw, type or upload a visible signature and place it on one or more PDF pages. Process in your browser.",
    "h1Title": "Sign PDF",
    "subtitle": "Draw, type or upload a visible signature and place it on one or more PDF pages.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Sign PDF is a TridentPDF utility.",
      "whatItDoes": "Draw, type or upload a visible signature and place it on one or more PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Create a signature, choose placement and export a signed copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A visible electronic signature is not necessarily a certificate-based digital signature or proof of legal validity."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign",
      "sign-fill",
      "watermark",
      "forms"
    ],
    "keywords": [
      "signs pdf",
      "signs pdf online",
      "batch signs pdf",
      "electronic signs pdf",
      "sign multiple pages pdf",
      "pdf signs free"
    ]
  },
  "/combine-pdf": {
    "path": "/combine-pdf",
    "toolId": "merge",
    "title": "Merge PDF files Online",
    "metaDescription": "Combine selected PDFs into one file in the chosen order. Process in your browser.",
    "h1Title": "Merge PDF files",
    "subtitle": "Combine selected PDFs into one file in the chosen order.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Merge PDF files is a TridentPDF utility.",
      "whatItDoes": "Combine selected PDFs into one file in the chosen order.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select PDFs, arrange their order and export the merged file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may not preserve bookmarks, forms, accessibility tags or existing cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "merge",
      "split",
      "organize",
      "compress"
    ],
    "keywords": [
      "combine pdf",
      "combine pdf online free",
      "combine multiple pdfs",
      "join pdf files",
      "merge pdf into one",
      "combine pdf without upload",
      "free pdf combiner"
    ]
  },
  "/pdf-compressor": {
    "path": "/pdf-compressor",
    "toolId": "compress",
    "title": "Compress PDF Online",
    "metaDescription": "Reduce PDF file size using compression settings or a target size. Process in your browser.",
    "h1Title": "Compress PDF",
    "subtitle": "Reduce PDF file size using compression settings or a target size.",
    "categoryName": "Optimize PDF",
    "geoAnswer": {
      "whatIsIt": "Compress PDF is a TridentPDF utility.",
      "whatItDoes": "Reduce PDF file size using compression settings or a target size.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose a compression setting or target size, then compare the resulting file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A target size is not guaranteed. Compression may reduce image quality and invalidate cryptographic signatures; inspect the output."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "compress",
      "compress-jpg",
      "split",
      "organize"
    ],
    "keywords": [
      "pdf compressor",
      "pdf compressor online",
      "compress pdf to 100kb",
      "compress pdf to 200kb",
      "reduce pdf size online",
      "free pdf compressor",
      "shrink pdf file size",
      "best pdf compressor"
    ]
  },
  "/reduce-pdf-size": {
    "path": "/reduce-pdf-size",
    "toolId": "compress",
    "title": "Compress PDF Online",
    "metaDescription": "Reduce PDF file size using compression settings or a target size. Process in your browser.",
    "h1Title": "Compress PDF",
    "subtitle": "Reduce PDF file size using compression settings or a target size.",
    "categoryName": "Optimize PDF",
    "geoAnswer": {
      "whatIsIt": "Compress PDF is a TridentPDF utility.",
      "whatItDoes": "Reduce PDF file size using compression settings or a target size.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose a compression setting or target size, then compare the resulting file.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A target size is not guaranteed. Compression may reduce image quality and invalidate cryptographic signatures; inspect the output."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "compress",
      "compress-jpg",
      "merge",
      "split"
    ],
    "keywords": [
      "reduce pdf size",
      "reduce pdf file size online",
      "how to reduce pdf size",
      "make pdf smaller free",
      "reduce pdf size to 100kb",
      "shrink pdf size"
    ]
  },
  "/pdf-splitter": {
    "path": "/pdf-splitter",
    "toolId": "split",
    "title": "Split PDF Online",
    "metaDescription": "Save selected PDF pages or divide a PDF into separate files. Process in your browser.",
    "h1Title": "Split PDF",
    "subtitle": "Save selected PDF pages or divide a PDF into separate files.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Split PDF is a TridentPDF utility.",
      "whatItDoes": "Save selected PDF pages or divide a PDF into separate files.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose page ranges or a splitting mode and export the selected pages.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may change document-level features. Existing cryptographic signatures can become invalid."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "merge",
      "organize",
      "extract"
    ],
    "keywords": [
      "pdf splitter",
      "pdf splitter online",
      "split pdf online free",
      "extract pages from pdf",
      "separate pdf pages",
      "divide pdf into pages",
      "free pdf splitter"
    ]
  },
  "/cut-pdf": {
    "path": "/cut-pdf",
    "toolId": "split",
    "title": "Cut PDF pages Online",
    "metaDescription": "Select page ranges and export the desired pages using the splitter. Process in your browser.",
    "h1Title": "Cut PDF pages",
    "subtitle": "Select page ranges and export the desired pages using the splitter.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Cut PDF pages is a TridentPDF utility.",
      "whatItDoes": "Select page ranges and export the desired pages using the splitter.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose page ranges or a splitting mode and export the selected pages.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may change document-level features. Existing cryptographic signatures can become invalid."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "organize",
      "crop",
      "merge"
    ],
    "keywords": [
      "cut pdf",
      "cut pdf pages online",
      "cut pages from pdf",
      "trim pdf file",
      "slice pdf document",
      "free online pdf cutter"
    ]
  },
  "/pdf-editor": {
    "path": "/pdf-editor",
    "toolId": "edit",
    "title": "Edit and annotate PDF Online",
    "metaDescription": "Add visible annotations, text or drawings to PDF pages. Process in your browser.",
    "h1Title": "Edit and annotate PDF",
    "subtitle": "Add visible annotations, text or drawings to PDF pages.",
    "categoryName": "Edit & Markup",
    "geoAnswer": {
      "whatIsIt": "Edit and annotate PDF is a TridentPDF utility.",
      "whatItDoes": "Add visible annotations, text or drawings to PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF, add annotations and save a new copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Annotations do not necessarily replace underlying PDF text. Use redaction for sensitive information."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "edit",
      "sign-fill",
      "watermark",
      "forms"
    ],
    "keywords": [
      "pdf editor",
      "free pdf editor online",
      "edit pdf without watermark",
      "online pdf editor free",
      "annotate pdf online",
      "draw on pdf free",
      "best free pdf editor"
    ]
  },
  "/annotate-pdf": {
    "path": "/annotate-pdf",
    "toolId": "edit",
    "title": "Annotate PDF Online",
    "metaDescription": "Add text, highlights and drawings using the PDF editor. Process in your browser.",
    "h1Title": "Annotate PDF",
    "subtitle": "Add text, highlights and drawings using the PDF editor.",
    "categoryName": "Edit & Markup",
    "geoAnswer": {
      "whatIsIt": "Annotate PDF is a TridentPDF utility.",
      "whatItDoes": "Add text, highlights and drawings using the PDF editor.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select a PDF, add annotations and save a new copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Annotations do not necessarily replace underlying PDF text. Use redaction for sensitive information."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "edit",
      "sign-fill",
      "forms",
      "watermark"
    ],
    "keywords": [
      "annotate pdf",
      "annotate pdf online free",
      "highlight pdf online",
      "add notes to pdf",
      "pdf markup tool",
      "free pdf annotator"
    ]
  },
  "/scan-pdf": {
    "path": "/scan-pdf",
    "toolId": "scanner",
    "title": "Scan documents to PDF Online",
    "metaDescription": "Capture or select document images and assemble them into a PDF. Process in your browser.",
    "h1Title": "Scan documents to PDF",
    "subtitle": "Capture or select document images and assemble them into a PDF.",
    "categoryName": "Scan & OCR",
    "geoAnswer": {
      "whatIsIt": "Scan documents to PDF is a TridentPDF utility.",
      "whatItDoes": "Capture or select document images and assemble them into a PDF.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "Captured or selected images; PDF output.",
      "howToUseSteps": [
        "Open the tool.",
        "Capture pages, adjust the crop or appearance, and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Capture quality depends on lighting, camera and page positioning."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "scanner",
      "ocr",
      "compress-jpg"
    ],
    "keywords": [
      "scan pdf",
      "scan pdf online free",
      "camera to pdf",
      "camscanner alternative free",
      "scan document with phone free",
      "photo to pdf scanner",
      "online document scanner"
    ]
  },
  "/rotate-pdf-pages": {
    "path": "/rotate-pdf-pages",
    "toolId": "organize",
    "title": "Rotate PDF pages Online",
    "metaDescription": "Rotate selected PDF pages using the page organizer. Process in your browser.",
    "h1Title": "Rotate PDF pages",
    "subtitle": "Rotate selected PDF pages using the page organizer.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Rotate PDF pages is a TridentPDF utility.",
      "whatItDoes": "Rotate selected PDF pages using the page organizer.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the document, adjust the page arrangement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may alter document-level features and invalidate cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "split",
      "crop",
      "merge"
    ],
    "keywords": [
      "rotate pdf pages",
      "rotate pdf online free",
      "turn pdf upside down",
      "rotate pdf 90 degrees",
      "permanently rotate pdf",
      "fix rotated pdf"
    ]
  },
  "/delete-pdf-pages": {
    "path": "/delete-pdf-pages",
    "toolId": "organize",
    "title": "Delete PDF pages Online",
    "metaDescription": "Remove selected pages using the page organizer. Process in your browser.",
    "h1Title": "Delete PDF pages",
    "subtitle": "Remove selected pages using the page organizer.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Delete PDF pages is a TridentPDF utility.",
      "whatItDoes": "Remove selected pages using the page organizer.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the document, adjust the page arrangement and export.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may alter document-level features and invalidate cryptographic signatures."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "organize",
      "split",
      "crop",
      "merge"
    ],
    "keywords": [
      "delete pdf pages",
      "delete pages from pdf online",
      "remove pdf pages free",
      "delete blank pages pdf",
      "extract without page pdf",
      "free pdf page remover"
    ]
  },
  "/protect-pdf": {
    "path": "/protect-pdf",
    "toolId": "security",
    "title": "Password protect PDF Online",
    "metaDescription": "Add password protection or unlock a PDF using an authorized password. Process in your browser.",
    "h1Title": "Password protect PDF",
    "subtitle": "Add password protection or unlock a PDF using an authorized password.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Password protect PDF is a TridentPDF utility.",
      "whatItDoes": "Add password protection or unlock a PDF using an authorized password.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose protect or unlock, enter the required password and save the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A password is required for protected files when applicable. PDF permissions are not an absolute security guarantee."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "security",
      "redact",
      "sign"
    ],
    "keywords": [
      "protect pdf",
      "protect pdf with password",
      "password protect pdf online",
      "encrypt pdf free",
      "lock pdf with password",
      "aes 256 pdf encryption",
      "secure pdf online"
    ]
  },
  "/encrypt-pdf": {
    "path": "/encrypt-pdf",
    "toolId": "security",
    "title": "Password protect PDF Online",
    "metaDescription": "Add password protection or unlock a PDF using an authorized password. Process in your browser.",
    "h1Title": "Password protect PDF",
    "subtitle": "Add password protection or unlock a PDF using an authorized password.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Password protect PDF is a TridentPDF utility.",
      "whatItDoes": "Add password protection or unlock a PDF using an authorized password.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose protect or unlock, enter the required password and save the output.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "A password is required for protected files when applicable. PDF permissions are not an absolute security guarantee."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "security",
      "redact",
      "watermark"
    ],
    "keywords": [
      "encrypt pdf",
      "encrypt pdf online free",
      "secure pdf with password",
      "lock pdf online",
      "pdf encryption free",
      "client side pdf encryption"
    ]
  },
  "/redact-pdf-content": {
    "path": "/redact-pdf-content",
    "toolId": "redact",
    "title": "Redact PDF Online",
    "metaDescription": "Mark sensitive regions or text for removal from an exported PDF. Process in your browser.",
    "h1Title": "Redact PDF",
    "subtitle": "Mark sensitive regions or text for removal from an exported PDF.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Redact PDF is a TridentPDF utility.",
      "whatItDoes": "Mark sensitive regions or text for removal from an exported PDF.",
      "howItWorks": "The redaction engine rasterizes affected pages and burns selected boxes into the rendered pixels; verify the exported file.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select the sensitive content, apply redactions and inspect the exported copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Affected pages are rasterized with redaction boxes burned into the pixels. Check exported pages and extracted text before sharing. Redaction does not remove copies of the original file; no forensic guarantee is made."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "redact",
      "ai-redact",
      "security",
      "edit"
    ],
    "keywords": [
      "redact pdf content",
      "redact pdf online free",
      "black out text in pdf",
      "permanent pdf redaction",
      "remove pii from pdf",
      "true pdf redaction tool",
      "sanitize pdf free"
    ]
  },
  "/compare-pdf-files": {
    "path": "/compare-pdf-files",
    "toolId": "compare",
    "title": "Compare PDF files Online",
    "metaDescription": "Compare two PDF documents using the comparison interface. Process in your browser.",
    "h1Title": "Compare PDF files",
    "subtitle": "Compare two PDF documents using the comparison interface.",
    "categoryName": "Review & Compare",
    "geoAnswer": {
      "whatIsIt": "Compare PDF files is a TridentPDF utility.",
      "whatItDoes": "Compare two PDF documents using the comparison interface.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Select two PDFs and review the displayed differences.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Review differences manually; the tool is not proof that documents are identical."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "compare",
      "edit",
      "sign",
      "merge"
    ],
    "keywords": [
      "compare pdf files",
      "compare pdf online free",
      "pdf diff tool",
      "side by side pdf comparison",
      "compare two pdf documents",
      "spot differences in pdf"
    ]
  },
  "/extract-pages-from-pdf": {
    "path": "/extract-pages-from-pdf",
    "toolId": "split",
    "title": "Extract PDF pages Online",
    "metaDescription": "Save selected pages as a separate PDF using the splitter. Process in your browser.",
    "h1Title": "Extract PDF pages",
    "subtitle": "Save selected pages as a separate PDF using the splitter.",
    "categoryName": "Organize PDF",
    "geoAnswer": {
      "whatIsIt": "Extract PDF pages is a TridentPDF utility.",
      "whatItDoes": "Save selected pages as a separate PDF using the splitter.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Choose page ranges or a splitting mode and export the selected pages.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Page-copy operations may change document-level features. Existing cryptographic signatures can become invalid."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "split",
      "organize",
      "merge",
      "extract"
    ],
    "keywords": [
      "extract pages from pdf",
      "extract pdf pages online free",
      "pull pages from pdf",
      "save one page of pdf",
      "export pages from pdf free",
      "select and save pdf pages"
    ]
  },
  "/sign-documents-online": {
    "path": "/sign-documents-online",
    "toolId": "sign-fill",
    "title": "Sign documents online Online",
    "metaDescription": "Add visible signatures and form marks to PDF pages. Process in your browser.",
    "h1Title": "Sign documents online",
    "subtitle": "Add visible signatures and form marks to PDF pages.",
    "categoryName": "Sign & Security",
    "geoAnswer": {
      "whatIsIt": "Sign documents online is a TridentPDF utility.",
      "whatItDoes": "Add visible signatures and form marks to PDF pages.",
      "howItWorks": "The tool runs its document operation using browser JavaScript and supported PDF libraries.",
      "supportedFormats": "PDF input; output depends on the selected operation.",
      "howToUseSteps": [
        "Open the tool.",
        "Place the required marks and text, then review and save the copy.",
        "Review the result before sharing or relying on it."
      ],
      "isFreeAndPrivate": "Free to use; browser resources or service availability may limit processing.",
      "whatHappensToFiles": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted.",
      "outputGenerated": "Output depends on the selected operation."
    },
    "faqs": [
      {
        "question": "What should I check before using the result?",
        "answer": "Visible signatures and marks are not necessarily certificate-based digital signatures. Check the recipient's requirements."
      },
      {
        "question": "Where is my data processed?",
        "answer": "This tool processes documents in your browser. The active document can be cached in IndexedDB for up to one hour; expired data is cleared when the app runs or reloads. Downloaded copies are not deleted."
      }
    ],
    "relatedToolIds": [
      "sign-fill",
      "sign",
      "forms",
      "watermark"
    ],
    "keywords": [
      "sign documents online",
      "sign documents online free",
      "electronic signature free",
      "fill and sign documents",
      "free online document signer",
      "e sign contract online free",
      "digital document signature"
    ]
  }
};

export function getSeoConfigByPath(pathname: string): SeoPageConfig {
  const cleanPath = pathname.toLowerCase().replace(/\/$/, '') || '/';
  return SEO_PAGES_REGISTRY[cleanPath] || SEO_PAGES_REGISTRY['/'];
}

export const TOOL_PRIMARY_PATH_MAP: Record<AppTool, string> = {
  home: '/',
  convert: '/pdf-to-word',
  split: '/split-pdf',
  merge: '/merge-pdf',
  compress: '/compress-pdf',
  ocr: '/pdf-ocr',
  sign: '/batch-sign-pdf',
  'sign-fill': '/sign-and-fill-pdf',
  scanner: '/camera-pdf-scanner',
  'webpage-pdf': '/webpage-to-pdf',
  security: '/password-protect-pdf',
  redact: '/redact-pdf',
  'ai-summarize': '/ai-pdf-summarizer',
  'ai-chat': '/ask-ai-pdf',
  'compress-jpg': '/compress-jpg',
  organize: '/organize-pdf',
  edit: '/edit-pdf',
  watermark: '/watermark-pdf',
  crop: '/crop-pdf',
  compare: '/compare-pdf',
  forms: '/pdf-forms',
  metadata: '/pdf-metadata',
  extract: '/extract-pdf',
  'ai-redact': '/ai-redact-pdf',
  'ai-translate': '/ai-translate-pdf',
  'ai-extract': '/ai-extract-pdf',
};

export function getPrimaryPathForTool(toolId: AppTool): string {
  return TOOL_PRIMARY_PATH_MAP[toolId] || '/';
}

// Equivalent search intents share one indexable destination. Keep distinct formats and operations.
export const SEO_ROUTE_REDIRECTS: Readonly<Record<string, string>> = {
  "/combine-pdf": "/merge-pdf",
  "/pdf-compressor": "/compress-pdf",
  "/reduce-pdf-size": "/compress-pdf",
  "/pdf-splitter": "/split-pdf",
  "/ocr-pdf": "/pdf-ocr",
  "/ai-summarize-pdf": "/ai-pdf-summarizer",
  "/ai-chat-pdf": "/ask-ai-pdf",
  "/crop-resize-pdf": "/crop-pdf",
  "/organize-pdf-pages": "/organize-pdf",
  "/pdf-metadata-editor": "/pdf-metadata",
  "/extract-pdf-content": "/extract-pdf",
  "/ai-pii-redactor": "/ai-redact-pdf",
  "/ai-pdf-translator": "/ai-translate-pdf",
  "/pdf-editor": "/edit-pdf",
  "/scan-pdf": "/camera-pdf-scanner",
  "/rotate-pdf-pages": "/rotate-pdf",
  "/protect-pdf": "/password-protect-pdf",
  "/encrypt-pdf": "/password-protect-pdf",
  "/redact-pdf-content": "/redact-pdf",
  "/compare-pdf-files": "/compare-pdf",
  "/signs-pdf": "/sign-pdf"
};

export function getIndexableSeoPages(): SeoPageConfig[] {
  return Object.values(SEO_PAGES_REGISTRY).filter(page => !Object.prototype.hasOwnProperty.call(SEO_ROUTE_REDIRECTS, page.path));
}

export function getAdditionalSeoLinks(config: SeoPageConfig): SeoPageConfig[] {
  const relevant = new Set<string>(config.toolId === 'extract' || config.toolId === 'ocr' || config.toolId === 'ai-extract' ? ['/pdf-to-json', '/pdf-to-csv'] : []);
  if (config.path === '/') relevant.add('/ask-ai-pdf');
  return getIndexableSeoPages().filter(page => page.path !== config.path && (
    relevant.has(page.path) || (config.path === '/' ? page.path !== TOOL_PRIMARY_PATH_MAP[page.toolId] : page.toolId === config.toolId)
  ));
}
