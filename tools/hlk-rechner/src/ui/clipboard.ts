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
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.fontSize = '16px';
    document.body.append(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const done = document.execCommand('copy');
    ta.remove();
    return done;
  } catch {
    return false;
  }
}
