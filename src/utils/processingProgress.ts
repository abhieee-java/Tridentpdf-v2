export interface ProcessingProgressEventDetail {
  active: boolean;
  progress: number; // 0 to 100
  label?: string;   // Human-readable processing status label
}

export function reportProcessingProgress(progress: number, label?: string, active = true) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ProcessingProgressEventDetail>('app-processing-progress', {
        detail: {
          active,
          progress: Math.min(100, Math.max(0, progress)),
          label,
        },
      })
    );
  }
}

export function startProcessing(label?: string, initialProgress = 8) {
  reportProcessingProgress(initialProgress, label, true);
}

export function updateProcessingProgress(progress: number, label?: string) {
  reportProcessingProgress(progress, label, true);
}

export function finishProcessing(label?: string) {
  reportProcessingProgress(100, label, false);
}

/**
 * Creates an adaptive progress tracker for async operations where exact step count is variable.
 * Ticks progress towards a target cap while waiting for the real promise to complete,
 * then instantly finishes at 100%.
 */
export async function trackAsyncOperation<T>(
  task: () => Promise<T>,
  options: {
    startLabel: string;
    finishLabel?: string;
    estimatedMs?: number;
    initialProgress?: number;
    maxAutoProgress?: number;
  }
): Promise<T> {
  const {
    startLabel,
    finishLabel = 'Processing complete!',
    estimatedMs = 600,
    initialProgress = 12,
    maxAutoProgress = 92,
  } = options;

  startProcessing(startLabel, initialProgress);

  let currentProgress = initialProgress;
  const startTime = Date.now();
  
  // Adaptive ticker interval
  const intervalTime = 50;
  const totalTicks = Math.max(5, estimatedMs / intervalTime);
  const stepIncrement = (maxAutoProgress - initialProgress) / totalTicks;

  const timer = setInterval(() => {
    if (currentProgress < maxAutoProgress) {
      currentProgress = Math.min(maxAutoProgress, currentProgress + stepIncrement);
      updateProcessingProgress(Math.round(currentProgress), startLabel);
    }
  }, intervalTime);

  try {
    const result = await task();
    clearInterval(timer);
    finishProcessing(finishLabel);
    return result;
  } catch (err) {
    clearInterval(timer);
    finishProcessing('Operation failed');
    throw err;
  }
}
