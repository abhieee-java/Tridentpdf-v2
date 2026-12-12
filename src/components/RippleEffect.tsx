import React, { useEffect } from 'react';

/**
 * Global Tactile Micro-Interaction Engine
 * Handles organic liquid touch waves, tactile spring press feedback,
 * light haptic vibration pulses, and snappy keyboard triggers across all interactive buttons.
 */
export const RippleEffect: React.FC = () => {
  useEffect(() => {
    let activeTarget: HTMLElement | null = null;

    const releaseTarget = () => {
      if (activeTarget) {
        activeTarget.classList.remove('is-tactile-pressed');
        activeTarget = null;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      // Find nearest interactive button, role="button", or tab
      const target = (e.target as HTMLElement)?.closest('button, [role="button"], .btn-animate, .tool-card-interactive') as HTMLElement | null;
      if (
        !target ||
        target.hasAttribute('disabled') ||
        target.getAttribute('aria-disabled') === 'true' ||
        target.classList.contains('no-ripple') ||
        target.closest('[data-glass-host], [data-glass-popup], [data-glass-anchor]')
      ) {
        return;
      }

      activeTarget = target;
      target.classList.add('is-tactile-pressed');

      // Light tactile haptic feedback for touch and mobile devices (8ms subtle pulse)
      if (e.pointerType === 'touch' || window.matchMedia('(hover: none)').matches) {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(10);
          } catch (_) {
            // Ignore restricted vibration permissions
          }
        }
      }

      const rect = target.getBoundingClientRect();
      const clientX = e.clientX ?? (rect.left + rect.width / 2);
      const clientY = e.clientY ?? (rect.top + rect.height / 2);

      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const size = Math.max(rect.width, rect.height) * 2.2;

      // Smart color detection based on background luminance and theme
      const isDarkSurface = target.classList.contains('bg-zinc-900') ||
        target.classList.contains('bg-black') ||
        target.classList.contains('bg-blue-600') ||
        target.classList.contains('bg-[#2563EB]') ||
        target.classList.contains('bg-[#0071E3]') ||
        target.classList.contains('bg-[#0A84FF]') ||
        target.classList.contains('bg-purple-600') ||
        target.classList.contains('bg-[#7C3AED]') ||
        target.classList.contains('bg-emerald-600') ||
        target.classList.contains('bg-indigo-600') ||
        target.classList.contains('bg-rose-600');

      const rippleColor = isDarkSurface
        ? 'radial-gradient(circle, rgba(255, 255, 255, 0.30) 0%, rgba(255, 255, 255, 0.10) 60%, transparent 100%)'
        : 'radial-gradient(circle, rgba(0, 113, 227, 0.22) 0%, rgba(0, 113, 227, 0.06) 65%, transparent 100%)';

      // Ensure target has positioned container for absolute children
      if (getComputedStyle(target).position === 'static') {
        target.style.position = 'relative';
      }

      let rippleContainer = target.querySelector<HTMLDivElement>('.app-ripple-container');
      if (!rippleContainer) {
        rippleContainer = document.createElement('div');
        rippleContainer.className = 'app-ripple-container pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-10';
        target.appendChild(rippleContainer);
      }

      const rippleEl = document.createElement('span');
      rippleEl.className = 'absolute rounded-full pointer-events-none transform -translate-x-1/2 -translate-y-1/2 will-change-transform';
      rippleEl.style.left = `${x}px`;
      rippleEl.style.top = `${y}px`;
      rippleEl.style.width = `${size}px`;
      rippleEl.style.height = `${size}px`;
      rippleEl.style.background = rippleColor;
      rippleEl.style.transform = 'translate(-50%, -50%) scale(0.08)';
      rippleEl.style.opacity = '0.85';
      rippleEl.style.transition = 'transform 0.42s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.42s cubic-bezier(0.16, 1, 0.3, 1)';

      rippleContainer.appendChild(rippleEl);

      // Trigger scale expansion on next microtask
      requestAnimationFrame(() => {
        rippleEl.style.transform = 'translate(-50%, -50%) scale(1)';
        rippleEl.style.opacity = '0';
      });

      // Automatic garbage collection
      setTimeout(() => {
        rippleEl.remove();
      }, 480);
    };

    const handlePointerUp = () => {
      releaseTarget();
    };

    const handlePointerCancel = () => {
      releaseTarget();
    };

    // Keyboard support: Space or Enter triggers tactile compression
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        const target = (e.target as HTMLElement)?.closest('button, [role="button"]') as HTMLElement | null;
        if (
          target &&
          !target.hasAttribute('disabled') &&
          !target.closest('[data-glass-host], [data-glass-popup], [data-glass-anchor]')
        ) {
          activeTarget = target;
          target.classList.add('is-tactile-pressed');
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        releaseTarget();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown as EventListener, { passive: true });
    window.addEventListener('pointerup', handlePointerUp as EventListener, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel as EventListener, { passive: true });
    window.addEventListener('pointerleave', handlePointerCancel as EventListener, { passive: true });
    window.addEventListener('keydown', handleKeyDown as EventListener, { passive: true });
    window.addEventListener('keyup', handleKeyUp as EventListener, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown as EventListener);
      window.removeEventListener('pointerup', handlePointerUp as EventListener);
      window.removeEventListener('pointercancel', handlePointerCancel as EventListener);
      window.removeEventListener('pointerleave', handlePointerCancel as EventListener);
      window.removeEventListener('keydown', handleKeyDown as EventListener);
      window.removeEventListener('keyup', handleKeyUp as EventListener);
    };
  }, []);

  return null;
};

export default RippleEffect;
