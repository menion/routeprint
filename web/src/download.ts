/** Saves a file made in the browser, as a click on a link to it would. */
export function download(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Late, as a browser can ask before it starts to save.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
