# TridentPDF — Client-Side PDF Engineering & Authentication Platform

TridentPDF is a high-performance, privacy-first web application designed for document manipulation, digital signatures, optical character recognition (OCR), page batching, and compliance workflows. 

Many document operations run locally in the browser. Optional AI, remote OCR and webpage rendering transmit data to configured services. The active document can be cached in IndexedDB. See [processing architecture and verification](public/transparency.html). No independent privacy or legal certification is claimed.

---

## Archival PDF outputs

Merge, Split and Organize carry forward PDF/A-2b metadata and an embedded output color profile when copying supported archival pages. Merge requires compatible archival inputs with identical color profile data. Page-copy operations report document features such as bookmarks, forms and accessibility tags that they cannot safely rebuild. Use **Lossless** compression for archival documents.

For a submission requiring PDF/A-2b, validate the **exact file** you plan to submit with veraPDF. The browser checks inputs and PDF structure. Formal PDF/A validation runs separately. PDF/UA accessibility, digital signatures, maximum file size and individual portal rules have separate requirements.

To create a validated archival copy locally, install Python with PyMuPDF and Pillow, Ghostscript and the veraPDF CLI. Supply the paths to Ghostscript’s standard PDF/A prefix file and an sRGB ICC profile. On Debian-based installations the command looks like this:

```sh
python scripts/archive_pdf.py downloaded.pdf submission.pdf \
  --pdfa-def /usr/share/ghostscript/10.05.1/lib/PDFA_def.ps \
  --icc /usr/share/color/icc/ghostscript/srgb.icc
```

A passing input is copied byte for byte. Conversion of an ordinary PDF checks page dimensions, page count, extracted text and rendered previews before releasing a separate, veraPDF-validated file. Review its appearance before submission. The converter declines documents with interactive features it cannot preserve and requires an unused output filename.

Run the archival regression using a veraPDF-confirmed PDF/A-2b sample with one embedded output profile and Poppler’s `pdftotext` on PATH:

```sh
python scripts/create_test_pdfa.py
npx tsx scripts/test-archival-exports.ts temp-gov-test-artifacts/test_pdfa_with_xmp.pdf
```

## Key Feature Modules

### 1. Production-Ready Firebase Authentication
* **Multi-Provider Support**:
  * **Continue with Google** (`signInWithPopup` via `GoogleAuthProvider`)
  * **Continue with Apple** (`signInWithPopup` via `OAuthProvider('apple.com')`)
  * **Continue with Email**: Registration, Login, Sign Out, Password Reset, and Email Verification workflows.
* **Hybrid Auth Architecture**:
  * Seamlessly activates live **Firebase Authentication** when `VITE_FIREBASE_*` environment variables are populated.
  * Features an interactive, stateful local sandbox auth simulator when keys are absent, ensuring complete offline availability and zero-crash testability.
* **Security & Account Governance**:
  * Translates raw Firebase SDK codes into clear, user-friendly error messages.
  * Enforces proper session persistence (`onAuthStateChanged`) across page reloads.

### 2. Viewport-Level Portal Modal Engine
* **Fixed Viewport Overlay System**:
  * Prevents modal displacement and unnecessary page scrolling regardless of whether the user is at the top, middle, or bottom of long document pages.
  * Uses React's `createPortal` to mount modal overlays directly under `document.body`.
* **Covered Interactions**:
  * **Download Dialog**: Batch Sign PDF export choice modal.
  * **Camera Viewfinder & Crop Tool**: Document scanner camera stream and 4-corner perspective adjustment dialogs.
  * **Privacy controls**: Local privacy preferences, browser records and support contact.

### 3. Privacy and data controls

Many PDF operations run locally. Active documents may be cached in IndexedDB with a one-hour expiry; cleanup happens while the app runs or on reload. Downloaded copies are not deleted. AI requests send extracted text to the server and configured Groq or Google Gemini models. Optional Unlimited-OCR sends rendered page images to an inference endpoint; default Tesseract OCR runs locally. Webpage rendering sends URLs and settings to Browserless on Vercel. Authentication, analytics, advertising, diagnostics and support may contact remote services. Provider retention is not independently verified.

The controls are not evidence of statutory compliance or verified identity. See [processing documentation](public/transparency.html).

## Environment Variables

To configure live Firebase Authentication and optional server services, define the following variables in your `.env` or deployment platform:

```env
# Gemini AI (Automatically injected in AI Studio)
GEMINI_API_KEY="your_gemini_api_key"

# App URL
APP_URL="https://your-domain.com"

# Browserless Token (Required for webpage-to-PDF rendering)
BROWSERLESS_TOKEN="your_browserless_token"

# Firebase Client Configuration (Safe for public client-side deployment)
VITE_FIREBASE_API_KEY="your_firebase_api_key"
VITE_FIREBASE_AUTH_DOMAIN="your_firebase_project.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your_firebase_project_id"
VITE_FIREBASE_STORAGE_BUCKET="your_firebase_project.appspot.com"
VITE_FIREBASE_MESSAGING_SENDER_ID="your_messaging_sender_id"
VITE_FIREBASE_APP_ID="your_firebase_app_id"
```

---

## Tech Stack & Architecture

* **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Framer Motion.
* **Document Processing**: `pdf-lib`, `pdfjs-dist`, `jszip`, `tesseract.js`, `sharp`, `@pdfsmaller/pdf-encrypt`, `@pdfsmaller/pdf-decrypt`.
* **Authentication**: Firebase Auth v11 Client SDK.
* **Backend Server**: Node.js, Express, `tsx` runner.

---

## Local Development & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Development Server
```bash
npm run dev
```
The application will start on `http://localhost:3000`.

### 3. Build for Production
```bash
npm run build
```

### 4. Start Production Server
```bash
npm start
```

---

## Verification & Quality Assurance

* **TypeScript Typechecking**: `npm run lint` (`tsc --noEmit`)
* **Production Build Verification**: `npm run build`
