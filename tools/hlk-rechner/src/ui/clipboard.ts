/** Kopiert Text. Rückgabe: true bei Erfolg. Fallback über execCommand, sonst false. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* weiter mit Fallback */
  }
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let ta: HTMLTextAreaElement | null = null;
  try {
    ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px';
    document.body.append(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const done = document.execCommand('copy');
    return done;
  } catch {
    return false;
  } finally {
    ta?.remove();
    previous?.focus({ preventScroll: true });
  }
}
