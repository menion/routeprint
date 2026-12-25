import type { ComponentChildren } from 'preact';

interface Props {
  id: string;
  /** What the button explains, for screen readers. */
  label: string;
  children: ComponentChildren;
}

/** The "?" next to a number or control; the browser handles opening, Escape and clicks outside. */
export default function Help({ id, label, children }: Props) {
  return (
    <>
      <button class="rp-help" type="button" aria-label={label} popovertarget={id}>?</button>
      <div id={id} class="rp-popover" popover="auto" role="dialog" aria-label={label}>{children}</div>
    </>
  );
}
