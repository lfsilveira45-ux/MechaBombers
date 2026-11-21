/**
 * MechaBombers - Universal Spatial D-Pad & Keyboard UI Navigation Hook
 * Enables spatial direction movement (Up, Down, Left, Right) via Bluetooth/USB Gamepads
 * (D-Pad & Analog Stick) as well as Keyboard Arrow Keys & WASD.
 * Respects button-remapping suppression lock and multi-pad character selection isolation.
 */

import { useEffect, useRef } from 'react';
import { sound } from '../audio/soundEngine';
import { inputManager } from '../game/inputManager';

export function useSpatialNavigation(enabled: boolean = true) {
  const lastMoveTimeRef = useRef<number>(0);
  const prevButtonARef = useRef<Map<number, boolean>>(new Map());
  const prevButtonBRef = useRef<Map<number, boolean>>(new Map());

  useEffect(() => {
    if (!enabled) return;

    const getFocusableElements = (): HTMLElement[] => {
      const selector = [
        'button:not([disabled]):not([aria-disabled="true"])',
        'a[href]:not([disabled])',
        'input:not([type="hidden"]):not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex="0"]:not([disabled])',
        '[role="button"]:not([disabled])',
      ].join(',');

      const elements = Array.from(document.querySelectorAll<HTMLElement>(selector));

      return elements.filter((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
        return true;
      });
    };

    const navigateDirection = (direction: 'up' | 'down' | 'left' | 'right') => {
      const focusables = getFocusableElements();
      if (focusables.length === 0) return;

      const current = document.activeElement as HTMLElement | null;
      if (!current || !focusables.includes(current)) {
        const auto = focusables.find((el) => el.hasAttribute('data-autofocus')) || focusables[0];
        if (auto) {
          auto.focus();
          sound.playMenuHover();
        }
        return;
      }

      const cRect = current.getBoundingClientRect();
      const cCenterX = cRect.left + cRect.width / 2;
      const cCenterY = cRect.top + cRect.height / 2;

      let bestCandidate: HTMLElement | null = null;
      let minDistance = Infinity;

      for (const candidate of focusables) {
        if (candidate === current) continue;

        const r = candidate.getBoundingClientRect();
        const candidateX = r.left + r.width / 2;
        const candidateY = r.top + r.height / 2;

        const dx = candidateX - cCenterX;
        const dy = candidateY - cCenterY;

        let isValidDirection = false;
        switch (direction) {
          case 'up':
            isValidDirection = dy < -5;
            break;
          case 'down':
            isValidDirection = dy > 5;
            break;
          case 'left':
            isValidDirection = dx < -5;
            break;
          case 'right':
            isValidDirection = dx > 5;
            break;
        }

        if (!isValidDirection) continue;

        const mainDist = direction === 'up' || direction === 'down' ? Math.abs(dy) : Math.abs(dx);
        const crossDist = direction === 'up' || direction === 'down' ? Math.abs(dx) : Math.abs(dy);
        const score = mainDist + crossDist * 2.5;

        if (score < minDistance) {
          minDistance = score;
          bestCandidate = candidate;
        }
      }

      if (bestCandidate) {
        bestCandidate.focus();
        bestCandidate.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        sound.playMenuHover();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (inputManager.isUiNavigationSuppressed()) {
        if (['Escape', 'Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
        }
        return;
      }

      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      let handled = false;
      if (e.key === 'ArrowUp' || e.code === 'KeyW') {
        navigateDirection('up');
        handled = true;
      } else if (e.key === 'ArrowDown' || e.code === 'KeyS') {
        navigateDirection('down');
        handled = true;
      } else if (e.key === 'ArrowLeft' || e.code === 'KeyA') {
        navigateDirection('left');
        handled = true;
      } else if (e.key === 'ArrowRight' || e.code === 'KeyD') {
        navigateDirection('right');
        handled = true;
      } else if (e.key === 'Enter' || e.key === ' ') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName !== 'BODY') {
          sound.playMenuSelect();
        }
      } else if (e.key === 'Escape') {
        const backBtn = document.querySelector<HTMLElement>('[data-back-button="true"], button[aria-label="Close"]');
        if (backBtn) {
          sound.playMenuCancel();
          backBtn.click();
        }
      }

      if (handled) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    let animId = 0;
    const pollGamepad = () => {
      const now = performance.now();

      // Critical lock: do not confirm, go back, or move UI focus while mapping a controller button
      if (inputManager.isUiNavigationSuppressed()) {
        prevButtonARef.current.clear();
        prevButtonBRef.current.clear();
        animId = requestAnimationFrame(pollGamepad);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        const isMultiCharSelect = document.body.dataset.charSelectMultiPad === 'true';
        const order = inputManager.getConnectionOrder();
        const primaryPadIdx = order.length > 0 ? order[0] : 0;

        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (!pad || !pad.connected) continue;

          // On Character Select when no modal is open, secondary controllers control their own slot cursors independently
          if (isMultiCharSelect && pad.index !== primaryPadIdx) {
            continue;
          }

          const mapping = inputManager.getMapping(pad.index);
          const th = Math.max(0.4, mapping.dpadThreshold);
          const dpadUp = !!pad.buttons[mapping.moveUp]?.pressed || !!pad.buttons[12]?.pressed || (pad.axes[1] !== undefined && pad.axes[1] < -th);
          const dpadDown = !!pad.buttons[mapping.moveDown]?.pressed || !!pad.buttons[13]?.pressed || (pad.axes[1] !== undefined && pad.axes[1] > th);
          const dpadLeft = !!pad.buttons[mapping.moveLeft]?.pressed || !!pad.buttons[14]?.pressed || (pad.axes[0] !== undefined && pad.axes[0] < -th);
          const dpadRight = !!pad.buttons[mapping.moveRight]?.pressed || !!pad.buttons[15]?.pressed || (pad.axes[0] !== undefined && pad.axes[0] > th);

          if (now - lastMoveTimeRef.current > 170) {
            if (dpadUp) {
              navigateDirection('up');
              lastMoveTimeRef.current = now;
            } else if (dpadDown) {
              navigateDirection('down');
              lastMoveTimeRef.current = now;
            } else if (dpadLeft) {
              navigateDirection('left');
              lastMoveTimeRef.current = now;
            } else if (dpadRight) {
              navigateDirection('right');
              lastMoveTimeRef.current = now;
            }
          }

          // Standard menu confirm (South button 0: A / Cross) - only when NOT on character grid multi-pad OR when clicking focused UI button
          const aDown = !!pad.buttons[0]?.pressed;
          const prevA = prevButtonARef.current.get(pad.index) || false;
          prevButtonARef.current.set(pad.index, aDown);

          if (aDown && !prevA) {
            const active = document.activeElement as HTMLElement | null;
            // On Character Select, only click if focus is actually on a button (like Advance/Back), otherwise CharacterSelect owns character picking
            if (active && active.tagName !== 'BODY' && !(isMultiCharSelect && active.dataset.charCard === 'true')) {
              sound.playMenuSelect();
              active.click();
            } else if (!isMultiCharSelect) {
              const focusables = getFocusableElements();
              if (focusables.length > 0) {
                focusables[0].focus();
                sound.playMenuSelect();
                focusables[0].click();
              }
            }
          }

          // Standard menu back (East button 1: B / Circle)
          const bDown = !!pad.buttons[1]?.pressed;
          const prevB = prevButtonBRef.current.get(pad.index) || false;
          prevButtonBRef.current.set(pad.index, bDown);

          if (bDown && !prevB) {
            const backBtn = document.querySelector<HTMLElement>('[data-back-button="true"], button[aria-label="Close"]');
            if (backBtn) {
              sound.playMenuCancel();
              backBtn.click();
            }
          }
        }
      }
      animId = requestAnimationFrame(pollGamepad);
    };

    animId = requestAnimationFrame(pollGamepad);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      cancelAnimationFrame(animId);
    };
  }, [enabled]);
}
