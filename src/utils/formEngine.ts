import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
  rgb,
  StandardFonts,
} from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { FormExportOptions, FormFieldItem, FormFieldType } from '../types';
import { safeCloneBytes, savePdfUniversally } from './pdfHelper';

if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

export interface PageDimension {
  width: number;
  height: number;
}

/**
 * Detects existing AcroForm fields from a PDF document
 */
export async function detectPdfFormFields(
  pdfBytes: Uint8Array
): Promise<{
  fields: FormFieldItem[];
  totalPages: number;
  pageDimensions: PageDimension[];
}> {
  const pristine = safeCloneBytes(pdfBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristine), { ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();
  const pageDimensions: PageDimension[] = [];

  for (let i = 0; i < pageCount; i++) {
    const page = pdfDoc.getPage(i);
    const { width, height } = page.getSize();
    pageDimensions.push({ width, height });
  }

  const fields: FormFieldItem[] = [];

  try {
    const form = pdfDoc.getForm();
    const rawFields = form.getFields();

    rawFields.forEach((rf, idx) => {
      try {
        const name = rf.getName() || `field_${idx + 1}`;
        const widgets = rf.acroField.getWidgets();

        widgets.forEach((widget, wIdx) => {
          const rect = widget.getRectangle();
          if (!rect) return;

          // Determine which page this widget belongs to
          let targetPageIndex = 0;
          const widgetPageRef = widget.P();
          if (widgetPageRef) {
            for (let p = 0; p < pageCount; p++) {
              const pRef = (pdfDoc.getPage(p) as any).ref;
              if (pRef && widgetPageRef === pRef) {
                targetPageIndex = p;
                break;
              }
            }
          }

          const pageDim = pageDimensions[targetPageIndex] || { width: 595.28, height: 841.89 };
          const pWidth = pageDim.width;
          const pHeight = pageDim.height;

          // PDF coordinates are (x, y, w, h) from bottom-left
          // Convert to top-left relative percentages
          const xPct = Math.max(0, Math.min(1, rect.x / pWidth));
          const wPct = Math.max(0.01, Math.min(1, rect.width / pWidth));
          const hPct = Math.max(0.01, Math.min(1, rect.height / pHeight));
          const yPct = Math.max(0, Math.min(1, (pHeight - rect.y - rect.height) / pHeight));

          const fieldId = `acro_${name}_${targetPageIndex}_${wIdx}`;

          if (rf instanceof PDFTextField) {
            const textVal = rf.getText() || '';
            const isDate = name.toLowerCase().includes('date') || name.toLowerCase().includes('dob');
            fields.push({
              id: fieldId,
              name,
              type: isDate ? 'date' : 'text',
              pageIndex: targetPageIndex,
              xPct,
              yPct,
              wPct,
              hPct,
              value: textVal,
              required: rf.isRequired(),
              isExistingAcroField: true,
              fontSize: 11,
              readOnly: rf.isReadOnly(),
            });
          } else if (rf instanceof PDFCheckBox) {
            const isChecked = rf.isChecked();
            fields.push({
              id: fieldId,
              name,
              type: 'checkbox',
              pageIndex: targetPageIndex,
              xPct,
              yPct,
              wPct,
              hPct,
              value: isChecked ? 'Yes' : 'No',
              checked: isChecked,
              required: rf.isRequired(),
              isExistingAcroField: true,
              readOnly: rf.isReadOnly(),
            });
          } else if (rf instanceof PDFRadioGroup) {
            const selected = rf.getSelected() || '';
            const options = rf.getOptions() || [];
            const optionVal = options[wIdx] || selected || `option_${wIdx + 1}`;
            fields.push({
              id: fieldId,
              name,
              radioGroup: name,
              radioValue: optionVal,
              type: 'radio',
              pageIndex: targetPageIndex,
              xPct,
              yPct,
              wPct,
              hPct,
              value: selected,
              checked: selected === optionVal,
              required: rf.isRequired(),
              isExistingAcroField: true,
              readOnly: rf.isReadOnly(),
            });
          } else if (rf instanceof PDFDropdown || rf instanceof PDFOptionList) {
            const options = rf.getOptions() || [];
            const selected = (rf as any).getSelected ? (rf as any).getSelected()[0] || '' : '';
            fields.push({
              id: fieldId,
              name,
              type: 'dropdown',
              pageIndex: targetPageIndex,
              xPct,
              yPct,
              wPct,
              hPct,
              value: selected || options[0] || '',
              options: options.length > 0 ? options : ['Option 1', 'Option 2'],
              required: rf.isRequired(),
              isExistingAcroField: true,
              readOnly: rf.isReadOnly(),
            });
          }
        });
      } catch (err) {
        console.warn('Error reading AcroField:', err);
      }
    });
  } catch (err) {
    console.info('Document has no existing AcroForm root or parsing skipped:', err);
  }

  return {
    fields,
    totalPages: pageCount,
    pageDimensions,
  };
}

/**
 * Validates form fields before export
 */
export function validateFormFields(
  fields: FormFieldItem[]
): { isValid: boolean; missingFields: string[] } {
  const missing: string[] = [];

  for (const f of fields) {
    if (f.required) {
      if (f.type === 'checkbox') {
        if (!f.checked) {
          missing.push(`${f.name} (Checkbox required)`);
        }
      } else if (f.type === 'radio') {
        if (!f.checked && !f.value) {
          missing.push(`${f.radioGroup || f.name} (Radio selection required)`);
        }
      } else {
        if (!f.value || f.value.trim() === '') {
          missing.push(`${f.name} (${f.type.toUpperCase()})`);
        }
      }
    }
  }

  return {
    isValid: missing.length === 0,
    missingFields: Array.from(new Set(missing)),
  };
}

/**
 * Generates an export PDF document with updated / created AcroForm fields
 * or optionally flattens them into static PDF elements
 */
export async function exportPdfForm(
  originalPdfBytes: Uint8Array,
  fields: FormFieldItem[],
  options: FormExportOptions
): Promise<Uint8Array> {
  const pristine = safeCloneBytes(originalPdfBytes);
  const pdfDoc = await PDFDocument.load(safeCloneBytes(pristine), { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const pageCount = pdfDoc.getPageCount();

  // Helper font
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Track existing field names to prevent duplicates
  const existingFieldNames = new Set(form.getFields().map((f) => f.getName()));

  // Process and update or create each field
  for (const item of fields) {
    const pageIndex = Math.max(0, Math.min(pageCount - 1, item.pageIndex));
    const page = pdfDoc.getPage(pageIndex);
    const { width: pWidth, height: pHeight } = page.getSize();

    // Convert top-left relative coords to bottom-left PDF points
    const pdfX = item.xPct * pWidth;
    const pdfW = Math.max(12, item.wPct * pWidth);
    const pdfH = Math.max(12, item.hPct * pHeight);
    const pdfY = pHeight - item.yPct * pHeight - pdfH;

    if (item.isExistingAcroField && existingFieldNames.has(item.name)) {
      // Update existing field value
      try {
        const existingField = form.getField(item.name);
        if (existingField instanceof PDFTextField) {
          existingField.setText(item.value || '');
        } else if (existingField instanceof PDFCheckBox) {
          if (item.checked) {
            existingField.check();
          } else {
            existingField.uncheck();
          }
        } else if (existingField instanceof PDFRadioGroup) {
          if (item.radioValue && item.checked) {
            existingField.select(item.radioValue);
          }
        } else if (existingField instanceof PDFDropdown) {
          if (item.value) {
            existingField.select(item.value);
          }
        }
      } catch (e) {
        console.warn(`Could not update existing field ${item.name}:`, e);
      }
    } else {
      // Create new AcroForm field
      try {
        if (item.type === 'text' || item.type === 'date') {
          const textField = form.createTextField(item.name);
          textField.setText(item.value || '');
          if (item.fontSize) textField.setFontSize(item.fontSize);
          textField.addToPage(page, {
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            borderWidth: 1,
            borderColor: rgb(0.7, 0.75, 0.8),
            backgroundColor: rgb(0.97, 0.98, 1.0),
          });
          if (item.required) textField.enableRequired();
        } else if (item.type === 'checkbox') {
          const checkBox = form.createCheckBox(item.name);
          checkBox.addToPage(page, {
            x: pdfX,
            y: pdfY,
            width: Math.min(pdfW, pdfH),
            height: Math.min(pdfW, pdfH),
            borderWidth: 1,
            borderColor: rgb(0.3, 0.4, 0.6),
            backgroundColor: rgb(1, 1, 1),
          });
          if (item.checked) {
            checkBox.check();
          } else {
            checkBox.uncheck();
          }
          if (item.required) checkBox.enableRequired();
        } else if (item.type === 'radio') {
          const groupName = item.radioGroup || item.name;
          let radioGroup: PDFRadioGroup;
          try {
            radioGroup = form.getRadioGroup(groupName);
          } catch {
            radioGroup = form.createRadioGroup(groupName);
            if (item.required) radioGroup.enableRequired();
          }
          const radioOption = item.radioValue || `option_${item.id.slice(-4)}`;
          radioGroup.addOptionToPage(radioOption, page, {
            x: pdfX,
            y: pdfY,
            width: Math.min(pdfW, pdfH),
            height: Math.min(pdfW, pdfH),
            borderWidth: 1,
            borderColor: rgb(0.3, 0.4, 0.6),
            backgroundColor: rgb(1, 1, 1),
          });
          if (item.checked) {
            radioGroup.select(radioOption);
          }
        } else if (item.type === 'dropdown') {
          const dropdown = form.createDropdown(item.name);
          const opts = item.options && item.options.length > 0 ? item.options : ['Option 1', 'Option 2'];
          opts.forEach((o) => dropdown.addOptions(o));
          dropdown.addToPage(page, {
            x: pdfX,
            y: pdfY,
            width: pdfW,
            height: pdfH,
            borderWidth: 1,
            borderColor: rgb(0.7, 0.75, 0.8),
            backgroundColor: rgb(0.97, 0.98, 1.0),
          });
          if (item.value && opts.includes(item.value)) {
            dropdown.select(item.value);
          } else if (opts.length > 0) {
            dropdown.select(opts[0]);
          }
          if (item.required) dropdown.enableRequired();
        }
      } catch (err) {
        console.warn(`Error creating field ${item.name}:`, err);
      }
    }
  }

  // Handle Flattening if requested
  if (options.flatten) {
    try {
      form.flatten();
    } catch (e) {
      console.warn('Form flattening warning:', e);
    }
  }

  return await savePdfUniversally(pdfDoc);
}

/**
 * Creates a clean standard template PDF for building forms from scratch
 */
export async function createBlankFormTemplatePdf(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  // Simple Header
  page.drawText('New Custom Document Form', {
    x: 50,
    y: height - 60,
    size: 18,
    font: fontBold,
    color: rgb(0.1, 0.15, 0.25),
  });

  page.drawText('Add interactive text fields, checkboxes, radios, and dropdowns anywhere on this page.', {
    x: 50,
    y: height - 80,
    size: 10,
    font: fontRegular,
    color: rgb(0.4, 0.45, 0.5),
  });

  page.drawLine({
    start: { x: 50, y: height - 95 },
    end: { x: width - 50, y: height - 95 },
    thickness: 1,
    color: rgb(0.85, 0.88, 0.92),
  });

  return await savePdfUniversally(pdfDoc);
}
