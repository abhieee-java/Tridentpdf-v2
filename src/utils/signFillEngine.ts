import { PDFDocument, rgb, degrees, StandardFonts } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { InteractiveFormFieldValue, SignFillElement, SignFillExportOptions } from '../types';
import { savePdfUniversally } from './pdfHelper';

/**
 * Inspect interactive form fields present in a PDF document
 */
export async function inspectInteractiveFormFields(
  pdfBytes: Uint8Array
): Promise<InteractiveFormFieldValue[]> {
  const fields: InteractiveFormFieldValue[] = [];
  try {
    const cleanBytes = new Uint8Array(pdfBytes.slice(0));
    const pdfDoc = await PDFDocument.load(cleanBytes, { ignoreEncryption: true });
    const form = pdfDoc.getForm();
    const formFields = form.getFields();

    formFields.forEach((f, idx) => {
      const name = f.getName();
      const typeStr = f.constructor.name;
      let fieldType: InteractiveFormFieldValue['type'] = 'text';
      let val: string | boolean = '';
      let options: string[] | undefined;

      if (typeStr.includes('PDFCheckBox')) {
        fieldType = 'checkbox';
        try {
          const cb = form.getCheckBox(name);
          val = cb.isChecked();
        } catch {}
      } else if (typeStr.includes('PDFRadioGroup')) {
        fieldType = 'radio';
        try {
          const rg = form.getRadioGroup(name);
          val = rg.getSelected() || '';
          options = rg.getOptions();
        } catch {}
      } else if (typeStr.includes('PDFDropdown')) {
        fieldType = 'dropdown';
        try {
          const dd = form.getDropdown(name);
          val = dd.getSelected()[0] || '';
          options = dd.getOptions();
        } catch {}
      } else if (typeStr.includes('PDFOptionList')) {
        fieldType = 'option';
        try {
          const ol = form.getOptionList(name);
          val = ol.getSelected()[0] || '';
          options = ol.getOptions();
        } catch {}
      } else {
        fieldType = 'text';
        try {
          const tf = form.getTextField(name);
          val = tf.getText() || '';
        } catch {}
      }

      fields.push({
        id: `field-${idx}-${name}`,
        name,
        type: fieldType,
        value: val,
        pageNumber: 1, // Fallback default
        options,
      });
    });
  } catch (err) {
    console.warn('Form field inspection note:', err);
  }
  return fields;
}

/**
 * Convert Hex Color (#RRGGBB) to pdf-lib RGB (0..1)
 */
export function hexToRgb(hex: string = '#000000') {
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255 || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255 || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255 || 0;
  return rgb(r, g, b);
}

/**
 * Generate a high-resolution PNG data URL for typed script signature
 */
export function renderTypedSignatureToPng(
  name: string,
  fontFamilyStyle: 'script1' | 'script2' | 'script3' | 'script4' | 'script5',
  color: string = '#0f172a'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 700;
  canvas.height = 220;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let fontSpec = 'italic 58px "Brush Script MT", "Caveat", cursive';
  if (fontFamilyStyle === 'script1') {
    fontSpec = 'italic bold 56px "Great Vibes", "Brush Script MT", cursive';
  } else if (fontFamilyStyle === 'script2') {
    fontSpec = 'normal 52px "Dancing Script", "Caveat", cursive';
  } else if (fontFamilyStyle === 'script3') {
    fontSpec = 'italic 54px "Allura", "Alex Brush", cursive';
  } else if (fontFamilyStyle === 'script4') {
    fontSpec = 'bold 50px "Sacramento", "Marck Script", cursive';
  } else if (fontFamilyStyle === 'script5') {
    fontSpec = 'italic 48px "Lucida Handwriting", "Segoe Script", cursive';
  }

  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  // Draw typed signature text
  ctx.fillText(name || 'Signature', canvas.width / 2, canvas.height / 2 - 10);

  // Optional decorative underline flourish for realism
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  const startX = canvas.width / 2 - Math.min(220, (name.length * 16));
  const endX = canvas.width / 2 + Math.min(240, (name.length * 17));
  ctx.moveTo(startX, canvas.height / 2 + 35);
  ctx.bezierCurveTo(
    canvas.width / 2 - 50,
    canvas.height / 2 + 45,
    canvas.width / 2 + 50,
    canvas.height / 2 + 25,
    endX,
    canvas.height / 2 + 38
  );
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

/**
 * Generate crisp PNG data URL for initials
 */
export function renderInitialsToPng(
  initials: string,
  color: string = '#0f172a'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'italic bold 64px "Brush Script MT", "Great Vibes", cursive';
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  ctx.fillText(initials.toUpperCase() || 'AB', canvas.width / 2, canvas.height / 2);

  return canvas.toDataURL('image/png');
}

/**
 * Generate clean checkmark image
 */
export function renderCheckmarkToPng(color: string = '#10b981'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 120;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(24, 62);
  ctx.lineTo(48, 92);
  ctx.lineTo(96, 28);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

/**
 * Clean up uploaded signature image (turn near-white pixels transparent)
 */
export async function makeImageTransparent(dataUrl: string, threshold: number = 230): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // If pixel is near-white, set alpha to 0
        if (r > threshold && g > threshold && b > threshold) {
          data[i + 3] = 0;
        }
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Primary Export Engine: Render added Sign & Fill elements and form fields into PDF
 */
export async function renderSignedAndFilledPdf(
  srcPdfBytes: Uint8Array,
  elements: SignFillElement[],
  formFieldValues: InteractiveFormFieldValue[] = [],
  options: SignFillExportOptions = { flatten: true, downloadFileName: 'document-signed.pdf' }
): Promise<Uint8Array> {
  const cleanBytes = new Uint8Array(srcPdfBytes.slice(0));
  const pdfDoc = await PDFDocument.load(cleanBytes, { ignoreEncryption: true });

  // 1. Embed Standard Fonts for vector text rendering
  const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontHelveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fontTimes = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontCourier = await pdfDoc.embedFont(StandardFonts.Courier);

  // Helper font chooser
  const getFont = (family?: string, weight?: string, style?: string) => {
    if (family === 'Times') return fontTimes;
    if (family === 'Courier') return fontCourier;
    if (weight === 'bold') return fontHelveticaBold;
    if (style === 'italic') return fontHelveticaOblique;
    return fontHelvetica;
  };

  // 2. Populate interactive AcroForm fields if present
  try {
    const form = pdfDoc.getForm();
    if (form) {
      for (const fv of formFieldValues) {
        try {
          if (fv.type === 'checkbox') {
            const cb = form.getCheckBox(fv.name);
            if (fv.value === true) {
              cb.check();
            } else {
              cb.uncheck();
            }
          } else if (fv.type === 'radio') {
            const rg = form.getRadioGroup(fv.name);
            if (typeof fv.value === 'string' && fv.value) {
              rg.select(fv.value);
            }
          } else if (fv.type === 'dropdown') {
            const dd = form.getDropdown(fv.name);
            if (typeof fv.value === 'string' && fv.value) {
              dd.select(fv.value);
            }
          } else if (fv.type === 'text') {
            const tf = form.getTextField(fv.name);
            tf.setText(String(fv.value ?? ''));
          }
        } catch (err) {
          console.warn(`Could not set form field ${fv.name}:`, err);
        }
      }
    }
  } catch (err) {
    console.warn('Interactive form population note:', err);
  }

  const pageCount = pdfDoc.getPageCount();

  // 3. Render placed elements on corresponding pages
  for (const el of elements) {
    if (el.pageNumber < 1 || el.pageNumber > pageCount) continue;
    const page = pdfDoc.getPage(el.pageNumber - 1);
    const { width: pWidth, height: pHeight } = page.getSize();

    // PDF Coordinate calculation:
    // User coordinates (x, y) are in PDF points from top-left (0,0 is top-left in web UI).
    // In pdf-lib, (0,0) is bottom-left. So pdfY = pHeight - y - elHeight.
    const pdfX = Math.max(0, Math.min(pWidth - 10, el.x));
    const pdfY = Math.max(0, pHeight - el.y - el.height);

    if (el.type === 'text' || el.type === 'date' || el.type === 'initials') {
      const textToDraw = el.text || (el.type === 'date' ? new Date().toLocaleDateString() : '');
      if (!textToDraw) continue;

      const fSize = el.fontSize || 14;
      const font = getFont(el.fontFamily, el.fontWeight, el.fontStyle);
      const textColor = hexToRgb(el.color || '#000000');

      // Draw text
      page.drawText(textToDraw, {
        x: pdfX,
        y: pdfY + (el.height - fSize) / 2 + 2,
        size: fSize,
        font,
        color: textColor,
        rotate: degrees(el.rotation || 0),
      });
    } else if (el.type === 'check') {
      // Draw checkmark as vector check or crisp image
      if (el.imageDataUrl) {
        try {
          const imgBytes = await (await fetch(el.imageDataUrl)).arrayBuffer();
          const embeddedImg = await pdfDoc.embedPng(imgBytes);
          page.drawImage(embeddedImg, {
            x: pdfX,
            y: pdfY,
            width: el.width || 24,
            height: el.height || 24,
            rotate: degrees(el.rotation || 0),
            opacity: el.opacity ?? 1,
          });
        } catch {
          // Fallback draw text checkmark
          page.drawText('✓', {
            x: pdfX,
            y: pdfY,
            size: el.fontSize || 20,
            font: fontHelveticaBold,
            color: hexToRgb(el.color || '#10b981'),
          });
        }
      } else {
        page.drawText('✓', {
          x: pdfX,
          y: pdfY,
          size: el.fontSize || 20,
          font: fontHelveticaBold,
          color: hexToRgb(el.color || '#10b981'),
        });
      }
    } else if (el.type === 'signature') {
      if (el.imageDataUrl) {
        try {
          const imgBytes = await (await fetch(el.imageDataUrl)).arrayBuffer();
          let embeddedImg;
          if (el.imageDataUrl.includes('image/jpeg') || el.imageDataUrl.includes('image/jpg')) {
            embeddedImg = await pdfDoc.embedJpg(imgBytes);
          } else {
            embeddedImg = await pdfDoc.embedPng(imgBytes);
          }

          page.drawImage(embeddedImg, {
            x: pdfX,
            y: pdfY,
            width: el.width,
            height: el.height,
            rotate: degrees(el.rotation || 0),
            opacity: el.opacity ?? 1,
          });
        } catch (imgErr) {
          console.warn('Could not embed signature image:', imgErr);
        }
      }
    }
  }

  // 4. Optionally flatten the PDF so elements and form fields become non-editable permanent vectors/layers
  if (options.flatten) {
    try {
      const form = pdfDoc.getForm();
      if (form) {
        form.flatten();
      }
    } catch (flattenErr) {
      console.warn('Flattening note:', flattenErr);
    }
  }

  return await savePdfUniversally(pdfDoc);
}
