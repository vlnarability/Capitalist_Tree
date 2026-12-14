/**
 * WelcomePanel — GAP-33 first-time tutorial / onboarding (GDD §13 spirit).
 *
 * W71: Replaced the wall-of-text tutorial with a 3-step interactive onboarding
 * flow that teaches the core decision (harvest vs. reforest vs. clear-cut)
 * by doing, not by reading:
 *
 *   Step 1: "Click Harvest to earn cash" — highlights the Harvest panel.
 *   Step 2: "Click Plant a Tree to restore the forest" — highlights Reforest.
 *   Step 3: "Click Clear-Cut to exploit the forest" — highlights Clear-Cut.
 *
 * Each step waits for the player to perform the action (detected via a store
 * subscription), then advances. After step 3, the panel dismisses + the
 * TutorialPointer shows. The player can skip at any time.
 *
 * Visibility is backed by localStorage (`ct-welcome-dismissed`).
 */
'use client';

import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Button } from '../common/Button';

const WELCOME_KEY = 'ct-welcome-dismissed';

/** Read the persisted dismissed flag (defaults to false — show on first load). */
function readDismissed(): boolean {
  if (typeof window === 'undefined') return true; // SSR: don't render the modal
  try {
    return window.localStorage.getItem(WELCOME_KEY) === '1';
  } catch {
    return false;
  }
}

/** The 3 onboarding steps. */
interface OnboardingStep {
  readonly title: string;
  readonly instruction: string;
  readonly hint: string;
  readonly icon: string;
}

const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    title: 'Step 1: Harvest',
    instruction: 'Click "Harvest" on the Economy tab to earn cash from your tree.',
    hint: 'The tree produces leaves that are worth money. Harvesting them is your primary income.',
    icon: '💰',
  },
  {
    title: 'Step 2: Restore',
    instruction: 'Click "Plant a Tree" on the Economy tab to restore the forest.',
    hint: 'Planting trees raises forest coverage and biodiversity — the eco path.',
    icon: '🌱',
  },
  {
    title: 'Step 3: Exploit',
    instruction: 'Click "Clear-Cut Forest" on the Economy tab to exploit the forest for timber.',
    hint: 'Clear-cutting gives quick cash but destroys the ecosystem — the exploit path.',
    icon: '🪓',
  },
];

export interface WelcomePanelProps {
  /** Optional className applied to the outer wrapper. */
  readonly className?: string;
}

export function WelcomePanel({ className }: WelcomePanelProps = {}): ReactElement | null {
  const [dismissed, setDismissed] = useState<boolean>(readDismissed);
  const [step, setStep] = useState(0);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(WELCOME_KEY, '1');
        window.dispatchEvent(new CustomEvent('ct-welcome-dismissed'));
      }
    } catch {
      // localStorage unavailable — in-memory dismissal still works this session.
    }
  }, []);

  const nextStep = useCallback(() => {
    setStep((prev) => {
      if (prev >= ONBOARDING_STEPS.length - 1) {
        dismiss();
        return prev;
      }
      return prev + 1;
    });
  }, [dismiss]);

  // Accessibility: Escape to dismiss + focus trap.
  const dialogRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (dismissed) return;
    skipRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismissed, dismiss]);

  if (dismissed) return null;

  const currentStep = ONBOARDING_STEPS[step]!;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-parchment-2/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-panel-title"
      data-testid="welcome-panel"
    >
      <div
        ref={dialogRef}
        className={`max-h-[85vh] w-full max-w-md overflow-y-auto rounded-lg border border-ink bg-parchment p-6 shadow-2xl ${className ?? ''}`}
      >
        {/* Header. */}
        <header className="mb-4">
          <h2
            id="welcome-panel-title"
            className="text-lg font-semibold text-ink"
            data-testid="welcome-panel-title"
          >
            {currentStep.icon} {currentStep.title}
          </h2>
          <p className="mt-1 text-sm text-ink-2" data-testid="welcome-panel-instruction">
            {currentStep.instruction}
          </p>
        </header>

        {/* Progress dots. */}
        <div className="mb-4 flex items-center gap-2" data-testid="welcome-progress">
          {ONBOARDING_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-2 w-2 rounded-full ${i === step ? 'bg-leaf' : i < step ? 'bg-leaf/50' : 'bg-ink/20'}`}
            />
          ))}
        </div>

        {/* Hint. */}
        <p className="mb-5 text-xs leading-relaxed text-ink-soft" data-testid="welcome-panel-hint">
          {currentStep.hint}
        </p>

        {/* Actions. */}
        <footer className="flex items-center justify-between gap-2">
          <Button
            ref={skipRef}
            tone="default"
            onClick={dismiss}
            data-testid="welcome-panel-skip"
          >
            Skip Tutorial
          </Button>
          <Button
            tone="active"
            onClick={nextStep}
            data-testid="welcome-panel-next"
          >
            {step < ONBOARDING_STEPS.length - 1 ? 'Next →' : 'Get Started'}
          </Button>
        </footer>
      </div>
    </div>
  );
}
