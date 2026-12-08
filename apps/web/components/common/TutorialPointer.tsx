/**
 * TutorialPointer — a first-launch coachmark that points at the "Work 8 hours"
 * button (the ecological income path — earn cash from the authority without
 * cutting foliage). Playtest fix: the WelcomePanel frames the loop but doesn't
 * point at the first action; a fresh player lands on the Economy tab + sees a
 * wall of panels with no cue where to start. This arrow says "start here".
 *
 * Shows ONCE: only when the WelcomePanel has been dismissed
 * (`ct-welcome-dismissed` = '1') AND this tutorial hasn't been seen
 * (`ct-tutorial-seen` != '1'). Dismiss (click the backdrop, the callout, or
 * the Got it button) persists `ct-tutorial-seen='1'` so it never re-shows.
 *
 * Positions via `getBoundingClientRect` on the target
 * (`[data-testid="labor-button"]`) + re-positions on resize/scroll. The Work
 * button lives on the Economy tab — the default tab on a fresh boot — so the
 * target is in the DOM when the tutorial first shows. If the target isn't
 * found (the player switched tabs before the tutorial mounted) the callout
 * hides silently + re-shows next launch if still unseen.
 *
 * Rule 6: UI-only — reads/writes localStorage, never touches simState.
 */
'use client';

import { useEffect, useState, type ReactElement } from 'react';

const TUTORIAL_KEY = 'ct-tutorial-seen';
const WELCOME_KEY = 'ct-welcome-dismissed';
const TARGET_SELECTOR = '[data-testid="labor-button"]';
const CALLOUT_WIDTH = 260;

/** SSR-safe localStorage read. Returns false if unavailable or unset. */
function readFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/** SSR-safe localStorage write. No-op if unavailable. */
function writeFlag(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // localStorage unavailable — the in-memory hide still works for this session.
  }
}

export function TutorialPointer(): ReactElement | null {
  const [visible, setVisible] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Show on first launch (welcome dismissed + tutorial not seen). Deferred one
  // frame so the Economy tab's labor-button has rendered.
  // The tutorial also listens for the 'ct-welcome-dismissed' custom event
  // (dispatched by WelcomePanel.dismiss) so it shows immediately when the
  // player closes the Welcome modal — pre-fix the effect only checked
  // localStorage once on mount, and since Welcome is up at mount time the
  // flag was always unset then, so the tutorial NEVER showed on a fresh launch.
  useEffect(() => {
    let timeoutId: number | undefined;
    const check = (): void => {
      const dismissed = readFlag(WELCOME_KEY);
      const seen = readFlag(TUTORIAL_KEY);
      if (dismissed && !seen) {
        timeoutId = window.setTimeout(() => setVisible(true), 300);
      }
    };
    check();
    const onWelcomeDismissed = (): void => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
        timeoutId = undefined;
      }
      check();
    };
    window.addEventListener('ct-welcome-dismissed', onWelcomeDismissed);
    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
      window.removeEventListener('ct-welcome-dismissed', onWelcomeDismissed);
    };
  }, []);

  // Position the callout relative to the Work button + track it on
  // resize/scroll (the page body can scroll internally).
  useEffect(() => {
    if (!visible) return;
    const position = (): void => {
      const el = document.querySelector(TARGET_SELECTOR);
      if (el instanceof HTMLElement) {
        // The Work button lives deep in the Economy panel (after Money /
        // Expenses / Harvest / Labor), so it's usually below the fold in the
        // scrolling page body. Scroll it into view BEFORE measuring so the
        // callout can sit just below it inside the viewport + the arrow points
        // at the actual button, not empty space.
        el.scrollIntoView({ block: 'center' });
        setRect(el.getBoundingClientRect());
      } else {
        // Target not in DOM (player switched off the Economy tab) — hide
        // silently. It re-shows next launch if still unseen.
        setVisible(false);
      }
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [visible]);

  const dismiss = (): void => {
    writeFlag(TUTORIAL_KEY);
    setVisible(false);
  };

  if (!visible || !rect) return null;

  // Place the callout just below the target, left-aligned with it (clamped to
  // the viewport). There is normally room below the Work button on the Economy
  // tab; if not, clamp the top so the callout stays on-screen.
  const top = Math.min(rect.bottom + 10, window.innerHeight - 120);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - CALLOUT_WIDTH - 8));

  return (
    <>
      {/* Backdrop — dim the screen + dismiss on click anywhere. */}
      <div
        className="fixed inset-0 z-[55] bg-ink/20"
        onClick={dismiss}
        aria-hidden="true"
      />
      {/* Callout pointing up at the Work button. */}
      <div
        role="dialog"
        aria-label="Tutorial: work a shift to earn cash"
        className="fixed z-[56] rounded border border-ink/40 bg-parchment p-3 text-xs text-ink shadow-xl"
        style={{ top: `${top}px`, left: `${left}px`, width: `${CALLOUT_WIDTH}px` }}
        data-testid="tutorial-pointer"
      >
        {/* Upward-pointing triangle (parchment, matches the callout bg) that
            visually ties the callout to the Work button above it. */}
        <div className="absolute -top-2 left-6 h-0 w-0 border-x-[8px] border-x-transparent border-b-[8px] border-b-parchment" />
        <p className="mb-2 text-sm font-medium text-ink">Start here — work a shift</p>
        <p className="mb-2 text-ink-2">
          Working pays wages from the authority: ecological income that never
          harms the tree. Harvesting leaves pays too, but draws down the canopy
          + adds stress — fine in moderation, not your main income as a
          naturalist.
        </p>
        <button
          type="button"
          onClick={dismiss}
          className="rounded border border-ink/30 bg-parchment-2 px-2 py-1 text-[11px] text-ink transition-colors hover:bg-parchment-3"
          data-testid="tutorial-pointer-dismiss"
        >
          Got it
        </button>
      </div>
    </>
  );
}
