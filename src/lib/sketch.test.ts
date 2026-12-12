import { describe, expect, it } from 'vitest';
import type { SketchRaster, Stroke } from '../db';
import { SKIZZEN_SYMBOLE, SYMBOL_IDS, type SymbolId } from './symbole';
import {
  ANSICHT_EINGEPASST,
  ZOOM_MAX,
  ZOOM_MIN,
  abstand,
  drawAuswahl,
  drawLineal,
  drawRaster,
  drawStroke,
  drawStrokes,
  drawSymbol,
  dreheStrich,
  findeTreffer,
  formatLaenge,
  formatMassstab,
  imGriff,
  imLineal,
  kalibrieren,
  kanteNah,
  laengeMeter,
  lesbareDrehung,
  linealSkala,
  linealStandard,
  linealWinkelEinrasten,
  massBeschriftung,
  meterProZelleBeiNeuerZelle,
  parseLaenge,
  pinchSchritt,
  projiziereAufKante,
  rasterStandard,
  rasterZelle,
  richtungEinrasten,
  snapPunkt,
  strichBox,
  stufeVon,
  symbolGroesse,
  trefferStrich,
  verschiebe,
  winkelGrad,
  zoomUm,
  type Pt,
} from './sketch';

/** Canvas-Ersatz: merkt sich Aufrufe, wirft bei nichts. */
function fakeCtx() {
  const calls: string[] = [];
  const props: Record<string, unknown> = {};
  const ctx = new Proxy(props, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => void calls.push(`${k}:${a.length}`)),
    set: (t, k: string, v) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const raster: SketchRaster = { zelle: 80, meterProZelle: 0.5, sichtbar: true, einrasten: true };

describe('Länge und Format', () => {
  it('rechnet Strecke nach Maßstab um', () => {
    expect(laengeMeter([0, 0], [320, 0], raster)).toBeCloseTo(2);
    expect(laengeMeter([0, 0], [192, 256], raster)).toBeCloseTo(2);
  });
  it('formatiert deutsch: Meter mit Komma, unter 1 m in cm', () => {
    expect(formatLaenge(2)).toBe('2,00 m');
    expect(formatLaenge(2.45)).toBe('2,45 m');
    expect(formatLaenge(12.5)).toBe('12,50 m');
    expect(formatLaenge(0.85)).toBe('85 cm');
    expect(formatLaenge(0.05)).toBe('5 cm');
    expect(formatLaenge(0)).toBe('0 cm');
    expect(formatLaenge(1)).toBe('1,00 m');
    expect(formatLaenge(0.996)).toBe('1,00 m');
    expect(formatLaenge(NaN)).toBe('–');
  });
  it('zeigt den Maßstab an', () => {
    expect(formatMassstab(raster)).toBe('1 Kästchen = 0,5 m');
    expect(formatMassstab({ ...raster, meterProZelle: 0.25 })).toBe('1 Kästchen = 0,25 m');
    expect(formatMassstab({ ...raster, meterProZelle: 2 })).toBe('1 Kästchen = 2 m');
    expect(formatMassstab({ ...raster, meterProZelle: 0.05 })).toBe('1 Kästchen = 5 cm');
  });
  it('liest Längeneingaben', () => {
    expect(parseLaenge('2,45')).toBeCloseTo(2.45);
    expect(parseLaenge('85 cm')).toBeCloseTo(0.85);
    expect(parseLaenge('1.2m')).toBeCloseTo(1.2);
    expect(parseLaenge('900mm')).toBeCloseTo(0.9);
    expect(parseLaenge('')).toBeNull();
    expect(parseLaenge('abc')).toBeNull();
    expect(parseLaenge('0')).toBeNull();
    expect(parseLaenge('-3')).toBeNull();
  });
  it('Bemaßungs-Beschriftung: fester Text hat Vorrang', () => {
    const s: Stroke = { tool: 'mass', color: '#000', width: 5, points: [[0, 0], [320, 0]] };
    expect(massBeschriftung(s, raster)).toBe('2,00 m');
    expect(massBeschriftung({ ...s, text: '2,47 m' }, raster)).toBe('2,47 m');
    expect(massBeschriftung(s, undefined)).toBe('');
  });
});

describe('Raster', () => {
  it('rastet auf Rasterpunkte', () => {
    expect(snapPunkt([41, 44], 80)).toEqual([80, 80]);
    expect(snapPunkt([39, 41], 80)).toEqual([0, 80]);
    expect(snapPunkt([121, 199], 80)).toEqual([160, 160]);
  });
  it('hat drei Stufen und erkennt die aktuelle', () => {
    const [f, m, g] = (['fein', 'mittel', 'grob'] as const).map((s) => rasterZelle(1200, 1600, s));
    expect([f, m, g]).toEqual([40, 80, 160]);
    expect(stufeVon(rasterStandard(1200, 1600), 1200, 1600)).toBe('mittel');
    expect(stufeVon({ ...raster, zelle: 77 }, 1200, 1600)).toBeNull();
  });
  it('Standard für neue Skizzen', () => {
    expect(rasterStandard(1200, 1600)).toEqual({ zelle: 80, meterProZelle: 0.5, sichtbar: true, einrasten: true });
  });
  it('Rastergröße ändern lässt den echten Maßstab gleich', () => {
    const neu = meterProZelleBeiNeuerZelle(raster, 160);
    expect(neu).toBeCloseTo(1);
    expect(laengeMeter([0, 0], [320, 0], { ...raster, zelle: 160, meterProZelle: neu })).toBeCloseTo(2);
  });
});

describe('Winkelraster', () => {
  it('rastet bei 0, 45 und 90 Grad (±4°) ein', () => {
    expect(richtungEinrasten([100, 100], [300, 105]).punkt).toEqual([300, 100]);
    expect(richtungEinrasten([100, 100], [300, 295]).art).toBe('winkel');
    const d = richtungEinrasten([100, 100], [300, 296]).punkt;
    expect(d[0] - 100).toBeCloseTo(d[1] - 100, 0);
    expect(richtungEinrasten([100, 100], [103, 300]).punkt[0]).toBe(100);
  });
  it('lässt andere Winkel in Ruhe', () => {
    const r = richtungEinrasten([0, 0], [300, 100]);
    expect(r.art).toBeNull();
    expect(r.punkt).toEqual([300, 100]);
  });
  it('außerhalb der Toleranz kein Winkel-Einrasten', () => {
    expect(richtungEinrasten([0, 0], [300, 30]).art).toBeNull(); // ca. 5,7°
  });
  it('mit Raster: Länge springt auf ganze Kästchen, sonst Rasterpunkt', () => {
    expect(richtungEinrasten([80, 80], [390, 83], 80).punkt).toEqual([400, 80]);
    const diag = richtungEinrasten([80, 80], [330, 320], 80).punkt;
    expect(diag).toEqual([320, 320]);
    expect(richtungEinrasten([80, 80], [330, 170], 80)).toEqual({ punkt: [320, 160], art: 'raster' });
  });
  it('berechnet den Winkel für die Anzeige', () => {
    expect(winkelGrad([0, 0], [100, 0])).toBe(0);
    expect(winkelGrad([0, 0], [100, -100])).toBeCloseTo(45);
    expect(winkelGrad([0, 0], [0, -100])).toBeCloseTo(90);
    expect(winkelGrad([0, 0], [100, 100])).toBeCloseTo(135);
  });
});

describe('Lineal', () => {
  const l = { x: 400, y: 400, winkel: 0, laenge: 800, dicke: 100 };
  it('Winkel rastet bei Vielfachen von 15°', () => {
    expect(linealWinkelEinrasten(31)).toBe(30);
    expect(linealWinkelEinrasten(43)).toBe(45);
    expect(linealWinkelEinrasten(37)).toBe(37);
    expect(linealWinkelEinrasten(-88)).toBe(-90);
  });
  it('projiziert nahe Punkte auf die Kante', () => {
    const k = kanteNah([300, 458], l, 20)!;
    expect(k).not.toBeNull();
    expect(k.punkt).toEqual([300, 450]);
    expect(projiziereAufKante([500, 600], k)).toEqual([500, 450]);
    // Innen nahe der Kante zählt ebenfalls
    expect(kanteNah([300, 440], l, 20)!.punkt).toEqual([300, 450]);
  });
  it('lange Kante liegt auch gedreht exakt an der Kante', () => {
    const g = { ...l, winkel: 30 };
    const k = kanteNah([400, 400 - 52], { ...g, winkel: 0 }, 20)!;
    expect(k.punkt[1]).toBe(350);
    const kk = kanteNah([410, 500], g, 60)!;
    const p = projiziereAufKante([520, 700], kk);
    const q = projiziereAufKante([380, 300], kk);
    // beide Punkte liegen auf derselben Geraden mit dem Lineal-Winkel
    expect(winkelGradAnzeige(p, q)).toBeCloseTo(30, 0);
  });
  it('lehnt weit entfernte Punkte und Punkte hinter dem Ende ab', () => {
    expect(kanteNah([300, 520], l, 20)).toBeNull();
    expect(kanteNah([900, 450], l, 20)).toBeNull();
    expect(kanteNah([300, 400], l, 20)).toBeNull(); // Mitte des Körpers
  });
  it('Körper und Griff', () => {
    expect(imLineal([400, 400], l)).toBe(true);
    expect(imLineal([400, 520], l)).toBe(false);
    expect(imGriff([400 + 400 - 55, 400], l)).toBe(true);
    expect(imGriff([400, 400], l)).toBe(false);
  });
  it('Skala folgt dem Maßstab', () => {
    const t = linealSkala(l, raster); // 160 Einheiten je Meter
    expect(t[0]).toMatchObject({ pos: 0, lang: true, label: '0' });
    const ganz = t.filter((x) => x.lang).map((x) => x.label);
    expect(ganz).toContain('1');
    expect(ganz).toContain('2');
    expect(Math.max(...t.map((x) => x.pos))).toBeLessThanOrEqual(l.laenge);
    // gröberer Maßstab → gröbere Striche
    const grob = linealSkala(l, { ...raster, meterProZelle: 5 });
    expect(grob.filter((x) => x.lang).length).toBeGreaterThan(1);
    // Striche nie dichter als eine Mindestweite
    for (const sk of [t, grob]) for (let i = 1; i < sk.length; i++) expect(sk[i].pos - sk[i - 1].pos).toBeGreaterThanOrEqual(l.dicke * 0.2);
  });
  it('Standardlineal passt auf die Fläche', () => {
    const s = linealStandard(1200, 1600);
    expect(s.laenge).toBeLessThanOrEqual(1200);
  });
});

function winkelGradAnzeige(a: Pt, b: Pt) {
  return ((((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) % 180) + 180) % 180;
}

describe('Zoomen und Verschieben', () => {
  const mitte: Pt = [200, 300];
  const zuBildschirm = (rel: Pt, a: { k: number; x: number; y: number }): Pt => [mitte[0] + a.x + rel[0] * a.k, mitte[1] + a.y + rel[1] * a.k];
  it('Zoom hält den Punkt unter dem Fokus fest', () => {
    const a = { k: 1, x: 20, y: -10 };
    const fokus: Pt = [250, 350];
    // Papier-relativer Punkt unter dem Fokus
    const rel: Pt = [(fokus[0] - mitte[0] - a.x) / a.k, (fokus[1] - mitte[1] - a.y) / a.k];
    const z = zoomUm(a, 2, fokus, [mitte[0] + a.x, mitte[1] + a.y]);
    expect(z.k).toBe(2);
    const s = zuBildschirm(rel, z);
    expect(s[0]).toBeCloseTo(fokus[0]);
    expect(s[1]).toBeCloseTo(fokus[1]);
  });
  it('Zoom ist begrenzt', () => {
    expect(zoomUm(ANSICHT_EINGEPASST, 100, [0, 0], mitte).k).toBe(ZOOM_MAX);
    expect(zoomUm(ANSICHT_EINGEPASST, 0.001, [0, 0], mitte).k).toBe(ZOOM_MIN);
  });
  it('Pinch: Punkt unter den Fingern bleibt unter den Fingern', () => {
    const a = { k: 1.5, x: 30, y: 40 };
    const vorher: [Pt, Pt] = [[100, 200], [300, 200]];
    const jetzt: [Pt, Pt] = [[80, 230], [360, 230]]; // weiter auseinander und nach unten verschoben
    const m0: Pt = [200, 200];
    const m1: Pt = [220, 230];
    const rel: Pt = [(m0[0] - mitte[0] - a.x) / a.k, (m0[1] - mitte[1] - a.y) / a.k];
    const n = pinchSchritt(a, vorher, jetzt, [mitte[0] + a.x, mitte[1] + a.y]);
    expect(n.k).toBeCloseTo(a.k * (280 / 200));
    const s = zuBildschirm(rel, n);
    expect(s[0]).toBeCloseTo(m1[0]);
    expect(s[1]).toBeCloseTo(m1[1]);
  });
  it('Zwei Finger nur verschieben: reines Pan', () => {
    const a = { k: 2, x: 0, y: 0 };
    const n = pinchSchritt(a, [[0, 0], [100, 0]], [[10, 20], [110, 20]], mitte);
    expect(n).toEqual({ k: 2, x: 10, y: 20 });
  });
});

describe('Auswahl: Treffer, Verschieben, Drehen', () => {
  const edge = 1600;
  const linie: Stroke = { tool: 'line', color: '#000', width: 5, points: [[100, 100], [500, 100]] };
  const sym: Stroke = { tool: 'symbol', color: '#000', width: 7.2, symbol: 'steckdose', points: [[800, 800]] };
  const text: Stroke = { tool: 'text', color: '#000', width: 5, points: [[200, 400]], text: 'Küche' };
  const rect: Stroke = { tool: 'rect', color: '#000', width: 5, points: [[600, 600], [900, 900]] };
  const pen: Stroke = { tool: 'pen', color: '#000', width: 5, points: [[10, 10], [60, 60], [120, 60]] };
  const radierer: Stroke = { tool: 'eraser', color: '#000', width: 5, points: [[0, 0], [1000, 1000]] };
  const tol = 30;

  it('trifft Linie, Symbol, Text, Rechteckkante, Freihand', () => {
    expect(trefferStrich(linie, [300, 110], edge, tol)).toBe(true);
    expect(trefferStrich(linie, [300, 200], edge, tol)).toBe(false);
    expect(trefferStrich(sym, [820, 790], edge, tol)).toBe(true);
    expect(trefferStrich(sym, [900, 900], edge, tol)).toBe(false);
    expect(trefferStrich(text, [230, 405], edge, tol)).toBe(true);
    expect(trefferStrich(text, [230, 500], edge, tol)).toBe(false);
    expect(trefferStrich(rect, [750, 604], edge, tol)).toBe(true);
    expect(trefferStrich(rect, [750, 750], edge, tol)).toBe(false);
    expect(trefferStrich(pen, [90, 62], edge, tol)).toBe(true);
  });
  it('gedrehter Text wird an der gedrehten Stelle getroffen', () => {
    const t90 = { ...text, rotation: 90 };
    expect(trefferStrich(t90, [200, 450], edge, 10)).toBe(true);
    expect(trefferStrich(t90, [300, 400], edge, 10)).toBe(false);
  });
  it('Radierer ist nie auswählbar; oberstes Element gewinnt', () => {
    expect(trefferStrich(radierer, [500, 500], edge, tol)).toBe(false);
    const s = [linie, { ...linie, color: '#f00' }];
    expect(findeTreffer(s, [300, 100], edge, tol)).toBe(1);
    expect(findeTreffer(s, [900, 900], edge, tol)).toBe(-1);
  });
  it('verschiebt alle Punkte und lässt andere Felder unverändert', () => {
    const m = verschiebe(sym, 80, -40);
    expect(m.points).toEqual([[880, 760]]);
    expect(m.symbol).toBe('steckdose');
    expect(Object.keys(m).sort()).toEqual(Object.keys(sym).sort());
    expect(sym.points).toEqual([[800, 800]]); // Original unverändert
  });
  it('dreht in 90°-Schritten, 0° wird nicht gespeichert', () => {
    let s = dreheStrich(sym, 90);
    expect(s.rotation).toBe(90);
    s = dreheStrich(dreheStrich(s, 90), 90);
    expect(s.rotation).toBe(270);
    s = dreheStrich(s, 90);
    expect('rotation' in s).toBe(false);
    expect(Object.keys(s).sort()).toEqual(Object.keys(sym).sort());
  });
  it('Auswahlrahmen umschließt das Element', () => {
    const b = strichBox(sym, edge);
    expect(b.x0).toBeLessThan(800);
    expect(b.x1).toBeGreaterThan(800);
    expect(symbolGroesse(sym)).toBeCloseTo(72);
    const t = strichBox({ ...text, rotation: 90 }, edge);
    expect(t.y1 - t.y0).toBeGreaterThan(t.x1 - t.x0);
  });
});

describe('Kalibrieren', () => {
  it('berechnet Meter je Kästchen aus einer bekannten Länge', () => {
    // 160 Einheiten (2 Kästchen) sind 0,9 m → 0,45 m je Kästchen
    expect(kalibrieren(160, 80, 0.9)).toBeCloseTo(0.45);
    // danach ist dieselbe Strecke genau so lang wie eingegeben
    const r = { ...raster, meterProZelle: kalibrieren(137, 80, 0.85)! };
    expect(laengeMeter([0, 0], [137, 0], r)).toBeCloseTo(0.85, 3);
  });
  it('lehnt unbrauchbare Eingaben ab und begrenzt auf den erlaubten Bereich', () => {
    expect(kalibrieren(0, 80, 1)).toBeNull();
    expect(kalibrieren(100, 80, 0)).toBeNull();
    expect(kalibrieren(100, 80, -1)).toBeNull();
    expect(kalibrieren(1, 80, 1e9)).toBe(1000);
    expect(kalibrieren(5000, 4096, 0.0001)).toBe(0.001);
  });
});

describe('Lesbarkeit der Maßzahl', () => {
  it('Text steht nie auf dem Kopf', () => {
    for (let g = -360; g <= 360; g += 7) {
      const t = lesbareDrehung((g * Math.PI) / 180);
      expect(Math.cos(t)).toBeGreaterThanOrEqual(-1e-9);
      expect(Math.abs(t)).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    }
    expect(lesbareDrehung(Math.PI)).toBeCloseTo(0);
    expect(lesbareDrehung(0.3)).toBeCloseTo(0.3);
  });
});

describe('Zeichnen auf einem Canvas-Ersatz', () => {
  it('jedes der 19 Symbole zeichnet ohne Fehler, in allen Drehungen', () => {
    expect(SKIZZEN_SYMBOLE).toHaveLength(19);
    for (const s of SKIZZEN_SYMBOLE) {
      for (const rot of [0, 90, 180, 270]) {
        const { ctx, calls } = fakeCtx();
        expect(() => drawSymbol(ctx, s.id, 100, 100, 72, rot, '#111')).not.toThrow();
        expect(calls.length, s.id).toBeGreaterThan(4);
      }
    }
  });
  it('Symbole sind unterscheidbar (verschiedene Zeichenbefehle)', () => {
    const spuren = new Set<string>();
    for (const s of SKIZZEN_SYMBOLE) {
      const { ctx, calls } = fakeCtx();
      drawSymbol(ctx, s.id, 0, 0, 72, 0, '#111');
      spuren.add(calls.join('|'));
    }
    expect(spuren.size).toBeGreaterThanOrEqual(15);
  });
  it('alle Strichwerkzeuge zeichnen, auch Bemaßung und Symbol über drawStroke', () => {
    const striche: Stroke[] = [
      { tool: 'pen', color: '#111', width: 5, points: [[0, 0], [10, 10], [20, 5]] },
      { tool: 'line', color: '#111', width: 5, points: [[0, 0], [10, 10]] },
      { tool: 'rect', color: '#111', width: 5, points: [[0, 0], [10, 10]] },
      { tool: 'text', color: '#111', width: 5, points: [[0, 0]], text: 'Test', rotation: 90 },
      { tool: 'eraser', color: '#111', width: 5, points: [[0, 0], [10, 10]] },
      { tool: 'mass', color: '#111', width: 5, points: [[0, 0], [320, 10]] },
      { tool: 'mass', color: '#111', width: 5, points: [[300, 0], [0, 10]], text: '2,47 m' },
      { tool: 'symbol', color: '#111', width: 7.2, points: [[50, 50]], symbol: 'leuchte', rotation: 270 },
    ];
    const { ctx } = fakeCtx();
    expect(() => drawStrokes(ctx, striche, 1200, 1600, raster)).not.toThrow();
    const { ctx: c2, calls } = fakeCtx();
    drawStroke(c2, striche[5], 1600, raster);
    expect(calls.some((c) => c.startsWith('fillText'))).toBe(true);
    // Bemaßung ohne Maßstab und ohne Text: keine Beschriftung, aber kein Fehler
    const { ctx: c3, calls: k3 } = fakeCtx();
    drawStroke(c3, striche[5], 1600);
    expect(k3.some((c) => c.startsWith('fillText'))).toBe(false);
  });
  it('Raster, Lineal und Auswahlrahmen zeichnen', () => {
    const { ctx, calls } = fakeCtx();
    drawRaster(ctx, 1200, 1600, 80);
    expect(calls.filter((c) => c.startsWith('stroke')).length).toBe(16 + 21);
    expect(() => drawLineal(fakeCtx().ctx, linealStandard(1200, 1600), raster)).not.toThrow();
    expect(() => drawAuswahl(fakeCtx().ctx, { x0: 0, y0: 0, x1: 10, y1: 10 }, 1600)).not.toThrow();
  });
  it('Symbol-Kennungen im Editor passen zur Vertragsliste', () => {
    expect(SYMBOL_IDS).toHaveLength(19);
    const id: SymbolId = 'steckdose';
    expect(SYMBOL_IDS).toContain(id);
    expect(abstand([0, 0], [3, 4])).toBe(5);
  });
});

describe('Vertrag: gespeicherte Skizze besteht die Prüfung beim Einspielen', () => {
  it('alle Strichformen bleiben unverändert, kein Feld geht verloren', async () => {
    const { validateRecord } = await import('../sync/validate');
    const strokes: Stroke[] = [
      { tool: 'pen', color: '#111111', width: 9.6, points: [[1, 2], [3, 4]] },
      { tool: 'mass', color: '#111111', width: 9.6, points: [[80, 240], [400, 240]] },
      { tool: 'mass', color: '#111111', width: 9.6, points: [[80, 240], [400, 240]], text: '2,47 m' },
      { tool: 'symbol', color: '#111111', width: 7.2, symbol: 'verteiler', points: [[640, 480]], rotation: 90 },
      { tool: 'text', color: '#111111', width: 9.6, points: [[320, 640]], text: 'Küche', rotation: 270 },
    ];
    const rec = { id: 'a', projectId: 'p', titel: '', width: 1200, height: 1600, strokes, raster, hasBackground: false, thumb: null, createdAt: 1, updatedAt: 2 };
    const r = validateRecord('sketches', rec);
    expect(r).not.toBeNull();
    expect(r!.rec.strokes).toEqual(strokes);
    expect(r!.rec.raster).toEqual(raster);
  });
});

describe('strichBox bei sehr langen Strichen', () => {
  it('wirft nicht bei 300.000 Punkten', async () => {
    const { strichBox } = await import('./sketch');
    const points = Array.from({ length: 300_000 }, (_, i) => [i % 1000, Math.floor(i / 1000)] as [number, number]);
    const b = strichBox({ tool: 'pen', color: '#000', width: 2, points }, 1600);
    expect(b.x0).toBe(-1);
    expect(b.x1).toBe(1000);
  });
});
