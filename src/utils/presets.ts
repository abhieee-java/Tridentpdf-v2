/**
 * Pre-rendered clean vector signature presets
 */
function createPresetSignatureCanvas(
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  color: string = '#1e3a8a'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawFn(ctx, 600, 200);

  return canvas.toDataURL('image/png');
}

export interface PresetSignatureItem {
  id: string;
  name: string;
  author: string;
  color: string;
  dataUrl: string;
}

export function getPresetSignatures(): PresetSignatureItem[] {
  // Preset 1: Dynamic Executive Cursive
  const sig1 = createPresetSignatureCanvas((ctx) => {
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    // J. Morrison flourish
    ctx.moveTo(70, 110);
    ctx.bezierCurveTo(90, 50, 110, 40, 120, 80);
    ctx.bezierCurveTo(130, 120, 100, 150, 85, 140);
    ctx.bezierCurveTo(75, 125, 110, 95, 145, 95);
    ctx.bezierCurveTo(170, 95, 180, 120, 200, 115);
    // loops
    ctx.bezierCurveTo(220, 110, 230, 90, 250, 95);
    ctx.bezierCurveTo(270, 100, 280, 120, 310, 110);
    ctx.bezierCurveTo(340, 100, 360, 85, 380, 95);
    ctx.bezierCurveTo(400, 105, 420, 115, 450, 105);
    ctx.stroke();

    // Bold underline flourish
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(90, 155);
    ctx.bezierCurveTo(220, 135, 380, 145, 520, 130);
    ctx.stroke();

    // Dot
    ctx.beginPath();
    ctx.arc(525, 115, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }, '#1d4ed8'); // Classic Navy Pen

  // Preset 2: Minimalist Modern Initial
  const sig2 = createPresetSignatureCanvas((ctx) => {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(110, 145);
    ctx.bezierCurveTo(120, 50, 140, 35, 170, 60);
    ctx.bezierCurveTo(190, 80, 170, 155, 150, 150);
    ctx.bezierCurveTo(130, 140, 170, 95, 230, 100);
    ctx.bezierCurveTo(280, 105, 310, 60, 340, 85);
    ctx.bezierCurveTo(360, 105, 390, 130, 480, 120);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(160, 160);
    ctx.lineTo(460, 150);
    ctx.stroke();
  }, '#0f172a'); // Midnight Black

  // Preset 3: Elegant Flowing Script
  const sig3 = createPresetSignatureCanvas((ctx) => {
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(90, 130);
    ctx.bezierCurveTo(110, 45, 130, 40, 150, 75);
    ctx.bezierCurveTo(170, 120, 150, 145, 130, 135);
    ctx.bezierCurveTo(120, 120, 145, 100, 190, 105);
    ctx.bezierCurveTo(240, 110, 270, 70, 290, 95);
    ctx.bezierCurveTo(310, 115, 340, 125, 370, 100);
    ctx.bezierCurveTo(400, 80, 420, 90, 440, 110);
    ctx.bezierCurveTo(460, 125, 490, 120, 520, 95);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(110, 155);
    ctx.bezierCurveTo(240, 140, 380, 160, 510, 140);
    ctx.stroke();
  }, '#1e3a8a'); // Dark Royal Blue

  return [
    {
      id: 'preset-executive',
      name: 'Executive Blue',
      author: 'J. Morrison',
      color: '#1d4ed8',
      dataUrl: sig1,
    },
    {
      id: 'preset-black',
      name: 'Midnight Formal',
      author: 'A. Sterling',
      color: '#0f172a',
      dataUrl: sig2,
    },
    {
      id: 'preset-flowing',
      name: 'Royal Script',
      author: 'E. Harrison',
      color: '#1e3a8a',
      dataUrl: sig3,
    },
  ];
}
