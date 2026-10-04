/**
 * Viewport & auto-focus manager for TridentPDF.
 *
 * Ensures that state transitions (uploading, resetting, results, errors, mode switching)
 * smoothly and intelligently bring the relevant newly active content into view
 * without jumping when it is already visible, accounting for sticky navbars.
 */

export interface RevealOptions {
  /** Offset in pixels above target (defaults to sticky header height + breathing room: ~84px) */
  offset?: number;
  /** Scroll behavior (smooth or auto) */
  behavior?: ScrollBehavior;
  /** Whether to focus the target element (if focusable, or adds tabIndex -1) */
  focus?: boolean;
  /** Only scroll if the element is not already comfortably visible in viewport */
  onlyIfNotVisible?: boolean;
}

const DEFAULT_HEADER_OFFSET = 84;

/**
 * Checks if an element has fixed positioning or is inside a fixed/modal ancestor.
 */
export function isElementFixed(el: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current && current !== document.body && current !== document.documentElement) {
    if (current.id === 'modal-load-document') return true;
    const style = window.getComputedStyle(current);
    if (style.position === 'fixed') return true;
    current = current.parentElement;
  }
  return false;
}

/**
 * Checks whether an element is already comfortably visible in the viewport.
 */
export function isElementVisibleInViewport(
  el: HTMLElement,
  offset = DEFAULT_HEADER_OFFSET
): boolean {
  if (isElementFixed(el)) {
    return true;
  }
  const rect = el.getBoundingClientRect();
  const windowHeight = window.innerHeight || document.documentElement.clientHeight;

  // An element's top edge must be below the sticky header (with 20px tolerance) and above the bottom of the screen
  const isTopInView = rect.top >= offset - 20 && rect.top <= windowHeight - 60;

  return isTopInView;
}

/**
 * Reveals a target element (or selector or ref) in the viewport smoothly and deterministically.
 * Automatically waits for animation frames so React DOM commits are rendered.
 */
export function revealElement(
  target: HTMLElement | string | React.RefObject<HTMLElement | null> | null | undefined,
  options: RevealOptions = {}
): void {
  const {
    offset = DEFAULT_HEADER_OFFSET,
    behavior = 'smooth',
    focus = false,
    onlyIfNotVisible = true,
  } = options;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      let el: HTMLElement | null = null;
      if (!target) return;

      if (typeof target === 'string') {
        el = document.querySelector<HTMLElement>(target);
        if (!el && target.includes('input[type="file"]')) {
          const fileInput = document.querySelector<HTMLElement>('input[type="file"]');
          el = fileInput?.closest<HTMLElement>('div.space-y-6, div.max-w-2xl, section, div.border-dashed') || fileInput?.parentElement || fileInput;
        }
      } else if ('current' in target) {
        el = target.current;
      } else if (target instanceof HTMLElement) {
        el = target;
      }

      if (!el) {
        return;
      }

      // If the target element is fixed (e.g. inside a modal dialog), it is already fixed in the viewport
      if (isElementFixed(el)) {
        if (el.scrollHeight > el.clientHeight) {
          el.scrollTop = 0;
        }
        if (focus) {
          const focusTarget = el.querySelector<HTMLElement>('input[type="file"], button, input, [tabindex="-1"]') || el;
          if (focusTarget) {
            if (!focusTarget.hasAttribute('tabIndex') && focusTarget === el) {
              focusTarget.setAttribute('tabIndex', '-1');
            }
            focusTarget.focus({ preventScroll: true });
          }
        }
        return;
      }

      if (onlyIfNotVisible && isElementVisibleInViewport(el, offset)) {
        if (focus) {
          const focusTarget = el.querySelector<HTMLElement>('input[type="file"], button, input, [tabindex="-1"]') || el;
          if (focusTarget) {
            if (!focusTarget.hasAttribute('tabIndex') && focusTarget === el) {
              focusTarget.setAttribute('tabIndex', '-1');
            }
            focusTarget.focus({ preventScroll: true });
          }
        }
        return;
      }

      // Check if el is inside an internal scrollable container
      let parent: HTMLElement | null = el.parentElement;
      let scrollableParent: HTMLElement | null = null;

      while (parent && parent !== document.body && parent !== document.documentElement) {
        const style = window.getComputedStyle(parent);
        const overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
          scrollableParent = parent;
          break;
        }
        parent = parent.parentElement;
      }

      if (scrollableParent) {
        const parentRect = scrollableParent.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const relativeTop = elRect.top - parentRect.top;
        const targetScroll = Math.max(0, scrollableParent.scrollTop + relativeTop - 16);
        scrollableParent.scrollTo({ top: targetScroll, behavior });
      } else {
        const rect = el.getBoundingClientRect();
        const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || window.scrollY || 0;
        const targetScrollY = Math.max(0, currentScrollY + rect.top - offset);

        window.scrollTo({
          top: targetScrollY,
          behavior,
        });
      }

      if (focus) {
        const focusTarget = el.querySelector<HTMLElement>('input[type="file"], button, input, [tabindex="-1"]') || el;
        if (focusTarget) {
          if (!focusTarget.hasAttribute('tabIndex') && focusTarget === el) {
            focusTarget.setAttribute('tabIndex', '-1');
          }
          focusTarget.focus({ preventScroll: true });
        }
      }
    });
  });
}

/**
 * Scrolls smoothly to the top of the main active tool workspace / container.
 */
export function scrollToWorkspaceTop(options: RevealOptions = {}): void {
  const { offset = DEFAULT_HEADER_OFFSET, behavior = 'smooth' } = options;
  const main = document.querySelector('main') || document.getElementById('root');
  if (main) {
    const rect = main.getBoundingClientRect();
    const currentScrollY = window.pageYOffset || document.documentElement.scrollTop || window.scrollY || 0;
    const targetY = Math.max(0, currentScrollY + rect.top - 16);
    window.scrollTo({ top: targetY, behavior });
  } else {
    window.scrollTo({ top: 0, behavior });
  }
}

/**
 * Brings the active document uploader / dropzone into view.
 */
export function scrollToUploadArea(containerRef?: React.RefObject<HTMLElement | null>): void {
  // If the document modal is open, do not scroll the background page
  if (document.getElementById('modal-load-document')) {
    return;
  }
  if (containerRef?.current) {
    revealElement(containerRef.current, { offset: DEFAULT_HEADER_OFFSET, onlyIfNotVisible: false, focus: true });
  } else {
    revealElement('[data-upload-area="true"], .tool-upload-container, input[type="file"]', {
      offset: DEFAULT_HEADER_OFFSET,
      onlyIfNotVisible: false,
      focus: true,
    });
  }
}

/**
 * Brings a generated result / download panel into view.
 */
export function scrollToResultArea(resultRef?: React.RefObject<HTMLElement | null>): void {
  if (resultRef?.current) {
    revealElement(resultRef.current, { offset: DEFAULT_HEADER_OFFSET, onlyIfNotVisible: true });
  } else {
    revealElement('[data-result-area="true"], .result-panel', {
      offset: DEFAULT_HEADER_OFFSET,
      onlyIfNotVisible: true,
    });
  }
}

/**
 * Brings an error banner into view if not visible.
 */
export function scrollToErrorArea(errorRef?: React.RefObject<HTMLElement | null>): void {
  if (errorRef?.current) {
    revealElement(errorRef.current, { offset: DEFAULT_HEADER_OFFSET, onlyIfNotVisible: true });
  } else {
    revealElement('[data-error-banner="true"]', {
      offset: DEFAULT_HEADER_OFFSET,
      onlyIfNotVisible: true,
    });
  }
}
