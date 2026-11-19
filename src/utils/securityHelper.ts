import { encryptPDF, EncryptPDFOptions, AlreadyEncryptedError, PasswordEncodingError } from '@pdfsmaller/pdf-encrypt';
import { decryptPDF, isEncrypted } from '@pdfsmaller/pdf-decrypt';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import { SecurityProtectOptions, SecurityResult } from '../types';
import { safeCloneBytes, savePdfUniversally, LOCAL_PDF_WORKER_PATH } from './pdfHelper';

if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = LOCAL_PDF_WORKER_PATH;
}

export interface PdfEncryptionStatus {
  isProtected: boolean;
  algorithm?: 'AES-256' | 'RC4' | string;
  keyLength?: number;
}

/**
 * Inspects whether a PDF is encrypted and requires a password to open
 */
export async function inspectPdfEncryption(bytes: Uint8Array): Promise<PdfEncryptionStatus> {
  const cleanBytes = safeCloneBytes(bytes);

  try {
    const encInfo = await isEncrypted(safeCloneBytes(cleanBytes));
    if (encInfo.encrypted) {
      return {
        isProtected: true,
        algorithm: encInfo.algorithm || 'AES-256',
        keyLength: encInfo.keyLength || 256,
      };
    }
  } catch {
    // Fall back to pdfjs inspection
  }

  // Fallback check via PDF.js worker
  try {
    const workerBytes = safeCloneBytes(bytes);
    const loadingTask = pdfjsLib.getDocument({ isEvalSupported: false, data: safeCloneBytes(workerBytes) });
    await loadingTask.promise;
    return { isProtected: false };
  } catch (err: any) {
    if (err?.name === 'PasswordException' || err?.message?.toLowerCase().includes('password')) {
      return { isProtected: true, algorithm: 'Standard' };
    }
    return { isProtected: false };
  }
}

/**
 * Protects a PDF by applying standard AES-256 or RC4 password encryption
 * and custom granular permission settings.
 */
export async function protectPdf(
  originalBytes: Uint8Array,
  fileName: string,
  options: SecurityProtectOptions
): Promise<SecurityResult> {
  if (!options.password || options.password.trim() === '') {
    throw new Error('Password cannot be empty.');
  }

  if (options.password !== options.confirmPassword) {
    throw new Error('Passwords do not match. Please verify both fields.');
  }

  const cleanBytes = safeCloneBytes(originalBytes);

  // Verify not already encrypted
  const encStatus = await inspectPdfEncryption(cleanBytes);
  if (encStatus.isProtected) {
    throw new Error('This PDF is already password-protected. Please unlock it first before applying new protection.');
  }

  const encryptOpts: EncryptPDFOptions = {
    algorithm: options.algorithm || 'AES-256',
    allowPrinting: options.allowPrinting ?? true,
    allowCopying: options.allowCopying ?? true,
    allowModifying: options.allowModifying ?? false,
    allowAnnotating: options.allowAnnotating ?? true,
    allowFillingForms: options.allowFillingForms ?? true,
  };

  try {
    const encryptedBytes = await encryptPDF(safeCloneBytes(cleanBytes), options.password, encryptOpts);

    const baseName = fileName.replace(/\.pdf$/i, '');
    const outFileName = `${baseName}-protected.pdf`;

    const blob = new Blob([safeCloneBytes(encryptedBytes) as any], {
      type: 'application/pdf',
    });
    const blobUrl = URL.createObjectURL(blob);

    return {
      mode: 'protect',
      fileName: outFileName,
      fileBytes: encryptedBytes,
      blobUrl,
      fileSize: encryptedBytes.length,
      algorithm: options.algorithm || 'AES-256',
    };
  } catch (err: any) {
    if (err instanceof AlreadyEncryptedError) {
      throw new Error('This PDF is already encrypted.');
    }
    if (err instanceof PasswordEncodingError) {
      throw new Error('Password contains unsupported characters for this encryption mode.');
    }
    throw new Error(err?.message || 'Failed to protect PDF document.');
  }
}

/**
 * Unlocks a password-protected PDF and produces a clean decrypted PDF.
 */
export async function unlockPdf(
  originalBytes: Uint8Array,
  fileName: string,
  password: string
): Promise<SecurityResult> {
  if (!password || password.trim() === '') {
    throw new Error('Please enter the password to unlock this document.');
  }

  const cleanBytes = safeCloneBytes(originalBytes);

  // Strategy 1: Fast direct decryption with @pdfsmaller/pdf-decrypt
  try {
    const decryptedBytes = await decryptPDF(safeCloneBytes(cleanBytes), password);

    // Verify the decrypted bytes are a valid readable PDF
    const verifyDoc = await PDFDocument.load(safeCloneBytes(decryptedBytes), { ignoreEncryption: true });
    const totalPages = verifyDoc.getPageCount();

    const baseName = fileName.replace(/(-protected)?\.pdf$/i, '');
    const outFileName = `${baseName}-unlocked.pdf`;

    const blob = new Blob([safeCloneBytes(decryptedBytes) as any], {
      type: 'application/pdf',
    });
    const blobUrl = URL.createObjectURL(blob);

    return {
      mode: 'unlock',
      fileName: outFileName,
      fileBytes: decryptedBytes,
      blobUrl,
      fileSize: decryptedBytes.length,
      totalPages,
    };
  } catch (directErr: any) {
    // Strategy 2: PDF.js authorized reader fallback
    let pdf: pdfjsLib.PDFDocumentProxy | null = null;
    try {
      const workerBytes = safeCloneBytes(originalBytes);
      const loadingTask = pdfjsLib.getDocument({
        isEvalSupported: false,
        data: safeCloneBytes(workerBytes),
        password: password,
      });

      pdf = await loadingTask.promise;
      const numPages = pdf.numPages;

      // Reconstruct clean unlocked PDF pages using high-DPI canvas captures
      const unlockedPdfDoc = await PDFDocument.create();

      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          // @ts-ignore
          await page.render({ canvasContext: ctx, viewport }).promise;

          const imgDataUrl = canvas.toDataURL('image/jpeg', 0.95);
          const base64Data = imgDataUrl.split(',')[1];
          const binaryImg = atob(base64Data);
          const imgBytes = new Uint8Array(binaryImg.length);
          for (let j = 0; j < binaryImg.length; j++) {
            imgBytes[j] = binaryImg.charCodeAt(j);
          }

          const embeddedImage = await unlockedPdfDoc.embedJpg(imgBytes);
          const pdfPage = unlockedPdfDoc.addPage([page.view[2] - page.view[0], page.view[3] - page.view[1]]);
          pdfPage.drawImage(embeddedImage, {
            x: 0,
            y: 0,
            width: pdfPage.getWidth(),
            height: pdfPage.getHeight(),
          });
        }
      }

      const outBytes = await savePdfUniversally(unlockedPdfDoc);
      const baseName = fileName.replace(/(-protected)?\.pdf$/i, '');
      const outFileName = `${baseName}-unlocked.pdf`;

      const blob = new Blob([new Uint8Array(outBytes.slice(0)) as any], {
        type: 'application/pdf',
      });
      const blobUrl = URL.createObjectURL(blob);

      return {
        mode: 'unlock',
        fileName: outFileName,
        fileBytes: outBytes,
        blobUrl,
        fileSize: outBytes.length,
        totalPages: numPages,
      };
    } catch (pdfjsErr: any) {
      if (
        pdfjsErr?.name === 'PasswordException' ||
        pdfjsErr?.message?.toLowerCase().includes('password') ||
        directErr?.message?.toLowerCase().includes('password') ||
        directErr?.message?.toLowerCase().includes('incorrect') ||
        directErr?.message?.toLowerCase().includes('invalid')
      ) {
        throw new Error('Incorrect password. Please try again.');
      }

      throw new Error('Incorrect password. Please try again.');
    } finally {
      if (pdf) {
        await pdf.destroy();
      }
    }
  }
}
