/**
 * Standalone lightweight byte, buffer, and formatting utilities.
 * Completely free of any PDF.js, PDF-Lib, or WebAssembly dependencies
 * to guarantee that importing them does not pull heavy PDF parsing engines into critical bundles.
 */

export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getPerformanceAssessment(bytes?: number, totalPages: number = 1): {
  level: 'optimal' | 'moderate' | 'heavy';
  label: string;
  colorClass: string;
} {
  const sizeMb = (bytes || 0) / (1024 * 1024);
  if (sizeMb < 15 && totalPages <= 50) {
    return {
      level: 'optimal',
      label: 'Optimal RAM / GPU Speed',
      colorClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    };
  } else if (sizeMb < 60 && totalPages <= 200) {
    return {
      level: 'moderate',
      label: 'Moderate Memory Usage',
      colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
    };
  } else {
    return {
      level: 'heavy',
      label: 'Heavy Canvas Allocation',
      colorClass: 'text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 border-[#0071E3]/25',
    };
  }
}

export function safeCloneBytes(input: Uint8Array | ArrayBuffer | number[] | null | undefined): Uint8Array {
  if (!input) return new Uint8Array(0);

  try {
    if (input instanceof Uint8Array) {
      if (input.byteLength === 0) return new Uint8Array(0);
      try {
        if (input.buffer.byteLength === 0 && input.byteLength === 0) {
          return new Uint8Array(0);
        }
      } catch {}
      const copy = new Uint8Array(input.byteLength);
      copy.set(input);
      return copy;
    }

    if (input instanceof ArrayBuffer) {
      if (input.byteLength === 0) return new Uint8Array(0);
      const copy = new Uint8Array(input.byteLength);
      copy.set(new Uint8Array(input));
      return copy;
    }

    if (ArrayBuffer.isView(input)) {
      const u8 = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      const copy = new Uint8Array(u8.byteLength);
      copy.set(u8);
      return copy;
    }

    return new Uint8Array(input);
  } catch (err) {
    console.warn('safeCloneBytes caught error on buffer:', err);
    return new Uint8Array(0);
  }
}
