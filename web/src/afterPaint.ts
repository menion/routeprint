/** Waits until the browser has shown what is there and handled taps, before more work starts. */
export function afterPaint(): Promise<void> {
  return new Promise((resolve) => {
    // A hidden page draws no frames.
    const timer = setTimeout(resolve, 200);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(resolve);
    });
  });
}
