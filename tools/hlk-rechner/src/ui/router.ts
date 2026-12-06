export type Route = { name: 'home' } | { name: 'calc'; id: string };

/** Hash -> Route. Unbekanntes führt zur Startseite. Rein, ohne DOM. */
export function parseRoute(hash: string, knownIds: readonly string[]): Route {
  const m = /^#\/([a-z0-9-]+)\/?$/.exec(hash);
  if (m && knownIds.includes(m[1])) return { name: 'calc', id: m[1] };
  return { name: 'home' };
}

export const hrefFor = (id: string): string => `#/${id}`;

/** Ruft `onRoute` beim Start und bei jeder Hash-Änderung (Zurück-Taste inklusive). */
export function startRouter(knownIds: readonly string[], onRoute: (r: Route) => void): void {
  const run = () => onRoute(parseRoute(window.location.hash, knownIds));
  window.addEventListener('hashchange', run);
  run();
}
