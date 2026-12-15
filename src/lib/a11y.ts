import type { KeyboardEvent } from 'react';

/**
 * Lets a role="button" element respond to Enter and Space, as a native button would.
 * Ignores key presses that come from a nested control.
 */
export function activateOnKey(event: KeyboardEvent<HTMLElement>): void {
  if (event.target !== event.currentTarget) return;
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  event.currentTarget.click();
}
