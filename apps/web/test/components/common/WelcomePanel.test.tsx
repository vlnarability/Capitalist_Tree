/**
 * WelcomePanel tests (GAP-33 — first-time tutorial).
 *
 * Covers the localStorage-backed visibility contract:
 *   - Renders the modal when not yet dismissed (no localStorage flag).
 *   - The Get Started click dismisses (modal unmounts) + persists to localStorage.
 *   - Once persisted, a fresh render does not show the modal.
 *
 * Environment: happy-dom (provides localStorage).
 */
// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { WelcomePanel } from '../../../components/common/WelcomePanel';

const WELCOME_KEY = 'ct-welcome-dismissed';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
});

describe('WelcomePanel (GAP-33 + W71 interactive onboarding)', () => {
  it('renders the modal when not yet dismissed', () => {
    const { getByTestId } = render(<WelcomePanel />);
    expect(getByTestId('welcome-panel')).toBeInTheDocument();
    // W71: step 1 title is shown.
    expect(getByTestId('welcome-panel-title').textContent).toContain('Step 1: Harvest');
  });

  it('Skip Tutorial dismisses the modal + persists to localStorage', () => {
    const { getByTestId, queryByTestId } = render(<WelcomePanel />);
    fireEvent.click(getByTestId('welcome-panel-skip'));
    expect(queryByTestId('welcome-panel')).toBeNull();
    expect(localStorage.getItem(WELCOME_KEY)).toBe('1');
  });

  it('does not render the modal once localStorage says dismissed', () => {
    localStorage.setItem(WELCOME_KEY, '1');
    const { queryByTestId } = render(<WelcomePanel />);
    expect(queryByTestId('welcome-panel')).toBeNull();
  });

  it('Escape dismisses the modal + persists', () => {
    const { queryByTestId } = render(<WelcomePanel />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(queryByTestId('welcome-panel')).toBeNull();
    expect(localStorage.getItem(WELCOME_KEY)).toBe('1');
  });

  it('Next button advances through 3 steps then dismisses', () => {
    const { getByTestId, queryByTestId } = render(<WelcomePanel />);
    // Step 1
    expect(getByTestId('welcome-panel-title').textContent).toContain('Step 1: Harvest');
    fireEvent.click(getByTestId('welcome-panel-next'));
    // Step 2
    expect(getByTestId('welcome-panel-title').textContent).toContain('Step 2: Restore');
    fireEvent.click(getByTestId('welcome-panel-next'));
    // Step 3
    expect(getByTestId('welcome-panel-title').textContent).toContain('Step 3: Exploit');
    fireEvent.click(getByTestId('welcome-panel-next'));
    // Dismissed
    expect(queryByTestId('welcome-panel')).toBeNull();
    expect(localStorage.getItem(WELCOME_KEY)).toBe('1');
  });
});
