/**
 * Entscheidet, ob die Seite nach einer Service-Worker-Aktivierung neu geladen werden soll.
 *
 * Hintergrund: vite-plugin-pwa (autoUpdate) lädt bei jeder Aktivierung neu, die es für ein Update hält.
 * Beim ersten Besuch unter /rechner/ kontrolliert noch der Service Worker der Baustellen-App (Scope ist
 * größer) die Seite; ein Neuladen mitten im Start oder in einer Eingabe wäre überflüssig und würde
 * Eingaben und den Hash verwerfen. Neu geladen wird deshalb nur, wenn
 *  - die Seite schon BEIM START vom EIGENEN Service Worker kontrolliert wurde (echtes Update) und
 *  - kein Eingabefeld Text enthält (sonst gilt die neue Version beim nächsten Start).
 */
export function shouldReload(opts: { controllerUrl: string | null; ownUrl: string; hasInput: boolean }): boolean {
  return opts.controllerUrl !== null && opts.controllerUrl === opts.ownUrl && !opts.hasInput;
}

/**
 * Controller der Seite beim START festhalten, bevor der eigene Service Worker die Seite übernimmt.
 * Zum Zeitpunkt des Ereignisses wäre es schon der neue (eigene) und jede Erstaktivierung sähe wie ein Update aus.
 */
const controllerAtStart: string | null = typeof navigator !== 'undefined' ? (navigator.serviceWorker?.controller?.scriptURL ?? null) : null;

export function reloadDecision(): boolean {
  const ownUrl = new URL('sw.js', window.location.href).href;
  const hasInput = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="text"]')).some((i) => i.value !== '');
  return shouldReload({ controllerUrl: controllerAtStart, ownUrl, hasInput });
}
