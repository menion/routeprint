import type { ComponentChildren } from 'preact';

interface Props {
  id: string;
  /** What the button explains, for screen readers. */
  label: string;
  /** Shows the label as a button instead of the "?". */
  isTextButton?: boolean;
  children: ComponentChildren;
}

/**
 * The "?" next to a number or control, or a button with a text; the browser handles opening, Escape
 * and clicks outside.
 */
export default function Help({ id, label, isTextButton, children }: Props) {
  return (
    <>
      {isTextButton
        ? <button class="rp-btn rp-btn-ghost" type="button" popovertarget={id}>{label}</button>
        : <button class="rp-help" type="button" aria-label={label} popovertarget={id}>?</button>}
      <div id={id} class="rp-popover" popover="auto" role="dialog" aria-label={label}>{children}</div>
    </>
  );
}
