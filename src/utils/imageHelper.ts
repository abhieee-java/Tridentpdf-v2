import { SignaturePlacement } from '../types';

/**
 * Remove paper background from a signature photo/scan and optionally tint ink
 */
export async function removeImageBackground(
  imageUrl: string,
  threshold: number = 200,
  inkColor: 'original' | 'black' | 'blue' | 'navy' | 'red' = 'original'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageUrl);
        return;
      }

      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      // Color tints (RGB)
      let tintR = 0, tintG = 0, tintB = 0;
      if (inkColor === 'black') {
        tintR = 20; tintG = 24; tintB = 33;
      } else if (inkColor === 'blue') {
        tintR = 30; tintG = 78; tintB = 216;
      } else if (inkColor === 'navy') {
        tintR = 15; tintG = 38; tintB = 110;
      } else if (inkColor === 'red') {
        tintR = 185; tintG = 28; tintB = 28;
      }

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        if (a === 0) continue;

        // Perceived luminance (standard Rec. 709)
        const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

        if (luminance >= threshold) {
          // Fade out near threshold for anti-aliased edge
          const dist = luminance - threshold;
          const range = 255 - threshold;
          if (range > 0 && dist < range * 0.15) {
            const alphaFactor = 1 - (dist / (range * 0.15));
            data[i + 3] = Math.floor(a * alphaFactor);
          } else {
            data[i + 3] = 0; // completely transparent
          }
        } else {
          // It's part of the ink
          if (inkColor !== 'original') {
            // Apply darkness curve
            const darkness = 1 - (luminance / threshold);
            data[i] = tintR;
            data[i + 1] = tintG;
            data[i + 2] = tintB;
            data[i + 3] = Math.min(255, Math.floor(a * (0.6 + darkness * 0.4)));
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => reject(err);
    img.src = imageUrl;
  });
}

/**
 * Generate signature image from text in a handwriting font
 */
export async function createSignatureFromText(
  text: string,
  fontFamily: string = 'Caveat',
  inkColor: string = '#1e3a8a'
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 700;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = inkColor;
  ctx.font = `bold 72px '${fontFamily}', cursive, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 - 10);

  // Natural baseline flourish
  ctx.beginPath();
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const flourishY = canvas.height / 2 + 45;
  ctx.moveTo(canvas.width / 2 - 160, flourishY);
  ctx.bezierCurveTo(
    canvas.width / 2 - 40,
    flourishY - 12,
    canvas.width / 2 + 40,
    flourishY + 12,
    canvas.width / 2 + 180,
    flourishY
  );
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

/**
 * Rotate a page image by 90 degrees CW or CCW
 */
export async function rotatePageImage(imageUrl: string, degreesRot: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const rad = (degreesRot * Math.PI) / 180;
      const is90or270 = Math.abs(degreesRot % 180) === 90;

      canvas.width = is90or270 ? img.height : img.width;
      canvas.height = is90or270 ? img.width : img.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(imageUrl);
        return;
      }

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = reject;
    img.src = imageUrl;
  });
}

/**
 * Computes exact coordinates for signature placement on a given page dimension
 */
export function calculateSignaturePlacement(
  pageWidth: number,
  pageHeight: number,
  sigAspect: number, // width / height
  placement: SignaturePlacement
) {
  const baseScale = (placement.scalePercent || 25) / 100;
  const sigWidth = pageWidth * baseScale;
  const sigHeight = sigWidth / (sigAspect || 2.5);

  const marginX = pageWidth * ((placement.marginPercent || 5) / 100);
  const marginY = pageHeight * ((placement.marginPercent || 5) / 100);

  let centerX = 0;
  let centerY = 0;

  switch (placement.presetPosition) {
    case 'bottom-right':
      centerX = pageWidth - marginX - sigWidth / 2;
      centerY = pageHeight - marginY - sigHeight / 2;
      break;
    case 'bottom-left':
      centerX = marginX + sigWidth / 2;
      centerY = pageHeight - marginY - sigHeight / 2;
      break;
    case 'bottom-center':
      centerX = pageWidth / 2;
      centerY = pageHeight - marginY - sigHeight / 2;
      break;
    case 'top-right':
      centerX = pageWidth - marginX - sigWidth / 2;
      centerY = marginY + sigHeight / 2;
      break;
    case 'top-left':
      centerX = marginX + sigWidth / 2;
      centerY = marginY + sigHeight / 2;
      break;
    case 'custom':
    default:
      centerX = pageWidth * (placement.xPercent / 100);
      centerY = pageHeight * (placement.yPercent / 100);
      break;
  }

  const x = centerX - sigWidth / 2;
  const y = centerY - sigHeight / 2;

  return { centerX, centerY, x, y, width: sigWidth, height: sigHeight };
}

