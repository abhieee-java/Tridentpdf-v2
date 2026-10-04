# TridentPDF — Client-Side PDF Engineering & Authentication Platform

TridentPDF is a high-performance, privacy-first web application designed for document manipulation, digital signatures, optical character recognition (OCR), page batching, and compliance workflows. 

All heavy document operations run 100% locally inside client-side WebAssembly and volatile browser memory (RAM), ensuring zero server-side file retention and full alignment with global data protection frameworks (such as India's DPDP Act, 2023).

---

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
  * **DPDP Compliance Center**: Statutory privacy, rights, consent manager, grievance ticket, nominee designation, and child privacy popups.

### 3. Digital Personal Data Protection (DPDP Act, 2023) Compliance
* **Section 5 Statutory Notice**: Clear explanation of client-side RAM processing with zero remote retention.
* **Section 6 Consent Manager**: Granular controls for local session storage and local WASM execution.
* **Section 11–12 Principal Rights**: Data summary downloads and complete one-click local storage erasure.
* **Section 13 Grievance Desk**: In-app ticketing system connected to the Data Protection Officer (DPO).
* **Section 14 Nominee Designation**: Official designation form for legal nominees.
* **Section 9 Child Protection**: Verifiable parental/guardian consent declarations and tracking prohibitions.

---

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
