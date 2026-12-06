import { describe, expect, it } from 'vitest';
import { shouldReload } from './sw-reload';

const own = 'https://x.test/humphump/rechner/sw.js';

describe('shouldReload', () => {
  it('lädt neu bei echtem Update: eigener Service Worker kontrolliert, nichts eingegeben', () => {
    expect(shouldReload({ controllerUrl: own, ownUrl: own, hasInput: false })).toBe(true);
  });
  it('lädt nicht neu beim ersten Besuch unter dem Service Worker der Baustellen-App', () => {
    expect(shouldReload({ controllerUrl: 'https://x.test/humphump/sw.js', ownUrl: own, hasInput: false })).toBe(false);
  });
  it('lädt nicht neu ohne Controller (allererster Besuch)', () => {
    expect(shouldReload({ controllerUrl: null, ownUrl: own, hasInput: false })).toBe(false);
  });
  it('lädt nicht neu, solange etwas eingegeben ist', () => {
    expect(shouldReload({ controllerUrl: own, ownUrl: own, hasInput: true })).toBe(false);
  });
});
