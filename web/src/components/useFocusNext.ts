import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Set `current` to an element id when an action adds or removes the focused control: the element
 * gets the focus after the next render, otherwise keyboard users lose their place.
 */
export function useFocusNext(): { current: string } {
  const focusNext = useRef('');
  useLayoutEffect(() => {
    if (focusNext.current) {
      document.getElementById(focusNext.current)?.focus();
      focusNext.current = '';
    }
  });
  return focusNext;
}
