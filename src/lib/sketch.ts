import type { SketchRaster, Stroke } from '../db';
import { SKIZZEN_SYMBOLE, type SymbolId } from './symbole';

export type Pt = [number, number];

export const COLORS = ['#111111', '#d92d20', '#1d6fd8', '#17803d', '#f28c28'];

/** Strichstärken relativ zur Zeichenfläche, damit sie auf iPhone und iPad gleich wirken. */
export function widthsFor(w: number, h: number): number[] {
  const edge = Math.max(w, h);
  return [0.003, 0.006, 0.012].map((f) => Math.round(edge * f * 10) / 10);
}

export function textSize(s: Stroke, edge: number): number {
  return s.width * 4 + edge * 0.028;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// ---------------------------------------------------------------------------------------------
// Raster und Maßstab
// ---------------------------------------------------------------------------------------------

export const RASTER_STUFEN = [
  { id: 'fein', name: 'Fein', teiler: 40 },
  { id: 'mittel', name: 'Mittel', teiler: 20 },
  { id: 'grob', name: 'Grob', teiler: 10 },
] as const;
export type RasterStufe = (typeof RASTER_STUFEN)[number]['id'];

export const MASSSTAB_WERTE = [0.1, 0.25, 0.5, 1, 2];

/** Kantenlänge eines Kästchens je Stufe, relativ zur längeren Kante der Zeichenfläche. */
export function rasterZelle(w: number, h: number, stufe: RasterStufe): number {
  const t = RASTER_STUFEN.find((s) => s.id === stufe)!.teiler;
  return Math.max(8, Math.round(Math.max(w, h) / t));
}

export function rasterStandard(w: number, h: number): SketchRaster {
  return { zelle: rasterZelle(w, h, 'mittel'), meterProZelle: 0.5, sichtbar: true, einrasten: true };
}

/** Raster für Skizzen ohne eigenes: nur der Maßstab gilt, nichts wird angezeigt oder eingerastet. */
export function rasterOhne(w: number, h: number): SketchRaster {
  return { ...rasterStandard(w, h), sichtbar: false, einrasten: false };
}

export function stufeVon(r: SketchRaster, w: number, h: number): RasterStufe | null {
  for (const s of RASTER_STUFEN) if (Math.abs(rasterZelle(w, h, s.id) - r.zelle) < 0.5) return s.id;
  return null;
}

function dezimal(n: number, stellen: number): string {
  return n.toFixed(stellen).replace('.', ',');
}

/** „2,45 m“, unter einem Meter „85 cm“. */
export function formatLaenge(m: number): string {
  if (!Number.isFinite(m)) return '–';
  const cm = Math.round(Math.abs(m) * 100);
  if (cm < 100) return `${cm} cm`;
  return `${dezimal(cm / 100, 2)} m`;
}

function kurz(n: number): string {
  return String(Number(n.toFixed(3))).replace('.', ',');
}

/** Wert für „1 Kästchen = …“. */
export function formatMeterWert(m: number): string {
  return m < 0.1 ? `${kurz(m * 100)} cm` : `${kurz(m)} m`;
}

export function formatMassstab(r: SketchRaster): string {
  return `1 Kästchen = ${formatMeterWert(r.meterProZelle)}`;
}

/** Zahl für Lineal-Beschriftung („0,5“). */
export function formatSkalenzahl(m: number): string {
  return kurz(m);
}

/** Eingabe wie „2,45“, „85 cm“, „1.2m“ → Meter; null bei Unsinn. Ohne Einheit gilt Meter. */
export function parseLaenge(eingabe: string): number | null {
  const t = eingabe.trim().toLowerCase().replace(/\s+/g, '');
  const m = /^(\d+(?:[.,]\d+)?)(mm|cm|m)?$/.exec(t);
  if (!m) return null;
  let v = parseFloat(m[1].replace(',', '.'));
  if (m[2] === 'cm') v /= 100;
  else if (m[2] === 'mm') v /= 1000;
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function abstand(a: Pt, b: Pt): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export function laengeMeter(a: Pt, b: Pt, r: SketchRaster): number {
  return (abstand(a, b) / r.zelle) * r.meterProZelle;
}

/** Neuer Maßstab aus einer gezogenen Strecke (in Zeichenflächen-Einheiten) und ihrer echten Länge. */
export function kalibrieren(streckeEinheiten: number, zelle: number, echteMeter: number): number | null {
  if (!(streckeEinheiten >= 1) || !(echteMeter > 0) || !(zelle > 0)) return null;
  const v = (echteMeter * zelle) / streckeEinheiten;
  return Math.round(clamp(v, 0.001, 1000) * 10000) / 10000;
}

/** Beim Wechsel der Rastergröße bleibt der echte Maßstab (Meter je Einheit) gleich. */
export function meterProZelleBeiNeuerZelle(r: SketchRaster, neueZelle: number): number {
  return Math.round(clamp((r.meterProZelle * neueZelle) / r.zelle, 0.001, 1000) * 10000) / 10000;
}

// ---------------------------------------------------------------------------------------------
// Einrasten
// ---------------------------------------------------------------------------------------------

export function snapPunkt(p: Pt, zelle: number): Pt {
  return [round1(Math.round(p[0] / zelle) * zelle), round1(Math.round(p[1] / zelle) * zelle)];
}

/** Winkel der Strecke a→b in Grad, mathematisch (0° = nach rechts, gegen den Uhrzeigersinn), 0 … <180. */
export function winkelGrad(a: Pt, b: Pt): number {
  const d = -deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
  return ((d % 180) + 180) % 180;
}

export const WINKEL_TOLERANZ = 4;

export interface Eingerastet {
  punkt: Pt;
  art: 'winkel' | 'raster' | null;
}

/**
 * Endpunkt einer Linie: rastet bei 0/45/90/… Grad (± 4°) ein, sonst am Raster (falls `zelle` gesetzt).
 * Beim Winkel-Einrasten mit Raster springt die Länge auf ganze Kästchen (diagonal auf Kästchen-Diagonalen).
 */
export function richtungEinrasten(a: Pt, b: Pt, zelle?: number, toleranz = WINKEL_TOLERANZ): Eingerastet {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy);
  if (l < 1e-6) return { punkt: b, art: null };
  const w = deg(Math.atan2(dy, dx));
  const naechster = Math.round(w / 45) * 45;
  if (Math.abs(w - naechster) <= toleranz) {
    const ux = Math.cos(rad(naechster));
    const uy = Math.sin(rad(naechster));
    let len = dx * ux + dy * uy;
    if (zelle) {
      const schritt = naechster % 90 === 0 ? zelle : zelle * Math.SQRT2;
      len = Math.round(len / schritt) * schritt;
    }
    return { punkt: [round1(a[0] + ux * len), round1(a[1] + uy * len)], art: 'winkel' };
  }
  if (zelle) return { punkt: snapPunkt(b, zelle), art: 'raster' };
  return { punkt: b, art: null };
}

// ---------------------------------------------------------------------------------------------
// Lineal (nur Hilfsmittel, wird nicht gespeichert)
// ---------------------------------------------------------------------------------------------

export interface Lineal {
  /** Mittelpunkt in Zeichenflächen-Einheiten */
  x: number;
  y: number;
  /** Drehung in Grad (Bildschirm: positiv = im Uhrzeigersinn) */
  winkel: number;
  laenge: number;
  dicke: number;
}

export function linealStandard(w: number, h: number): Lineal {
  const edge = Math.max(w, h);
  return { x: w / 2, y: h / 2, winkel: 0, laenge: Math.min(w, h) * 0.8, dicke: edge * 0.07 };
}

const richtung = (l: Lineal): Pt => [Math.cos(rad(l.winkel)), Math.sin(rad(l.winkel))];

/** Punkt im Koordinatensystem des Lineals: s entlang der Kante, t quer dazu. */
function lokal(p: Pt, l: Lineal): { s: number; t: number } {
  const u = richtung(l);
  const dx = p[0] - l.x;
  const dy = p[1] - l.y;
  return { s: dx * u[0] + dy * u[1], t: -dx * u[1] + dy * u[0] };
}

/** Rastet den Winkel bei Vielfachen von 15° ein (innerhalb der Toleranz). */
export function linealWinkelEinrasten(winkel: number, toleranz = WINKEL_TOLERANZ): number {
  const n = Math.round(winkel / 15) * 15;
  return Math.abs(winkel - n) <= toleranz ? n : winkel;
}

export function normWinkel(w: number): number {
  return ((((w + 180) % 360) + 360) % 360) - 180;
}

/** Winkel für die Anzeige: 0 … <180 (das Lineal ist an beiden Enden gleich). */
export function linealWinkelAnzeige(winkel: number): number {
  return Math.round((((winkel % 180) + 180) % 180) * 10) / 10 % 180;
}

export function imLineal(p: Pt, l: Lineal): boolean {
  const { s, t } = lokal(p, l);
  return Math.abs(s) <= l.laenge / 2 && Math.abs(t) <= l.dicke / 2;
}

export function griffMitte(l: Lineal): Pt {
  const u = richtung(l);
  const s = l.laenge / 2 - l.dicke * 0.55;
  return [l.x + u[0] * s, l.y + u[1] * s];
}

export function imGriff(p: Pt, l: Lineal): boolean {
  return abstand(p, griffMitte(l)) <= l.dicke * 0.6;
}

export interface KantenTreffer {
  /** Punkt auf der Kante (Fußpunkt) */
  punkt: Pt;
  /** Fester Bezugspunkt der Kante für alle weiteren Projektionen */
  ursprung: Pt;
  winkel: number;
  /** Zulässiger Bereich entlang der Kante, gemessen ab `ursprung` */
  von: number;
  bis: number;
}

/** Liegt p nahe an einer langen Kante des Lineals (außen wie innen)? */
export function kanteNah(p: Pt, l: Lineal, toleranz: number): KantenTreffer | null {
  const { s, t } = lokal(p, l);
  if (Math.abs(s) > l.laenge / 2 + toleranz) return null;
  const kante = Math.abs(t - l.dicke / 2) <= Math.abs(t + l.dicke / 2) ? 1 : -1;
  const dist = Math.abs(t - (kante * l.dicke) / 2);
  if (dist > toleranz) return null;
  const u = richtung(l);
  const n: Pt = [-u[1], u[0]];
  const o: Pt = [l.x + (n[0] * kante * l.dicke) / 2, l.y + (n[1] * kante * l.dicke) / 2];
  const treffer: KantenTreffer = { punkt: o, ursprung: o, winkel: l.winkel, von: -l.laenge / 2, bis: l.laenge / 2 };
  treffer.punkt = projiziereAufKante(p, treffer);
  return treffer;
}

/** Fußpunkt von p auf der Kante, begrenzt auf die Länge des Lineals. */
export function projiziereAufKante(p: Pt, k: KantenTreffer): Pt {
  const u: Pt = [Math.cos(rad(k.winkel)), Math.sin(rad(k.winkel))];
  // `ursprung` ist der Kantenpunkt auf Höhe der Lineal-Mitte: s läuft von −Länge/2 bis +Länge/2.
  const s = clamp((p[0] - k.ursprung[0]) * u[0] + (p[1] - k.ursprung[1]) * u[1], k.von, k.bis);
  return [round1(k.ursprung[0] + u[0] * s), round1(k.ursprung[1] + u[1] * s)];
}

export interface Teilstrich {
  /** Abstand vom linken Ende des Lineals */
  pos: number;
  lang: boolean;
  label?: string;
}

const SCHRITTE_M = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100];

/** Skala des Lineals in Metern nach Maßstab; Abstände der Striche passen sich der Länge an. */
export function linealSkala(l: Lineal, r: SketchRaster): Teilstrich[] {
  const einheitenProMeter = r.zelle / r.meterProZelle;
  const klein = SCHRITTE_M.find((s) => s * einheitenProMeter >= l.dicke * 0.22) ?? SCHRITTE_M[SCHRITTE_M.length - 1];
  const beschr =
    SCHRITTE_M.find((s) => s >= klein && s * einheitenProMeter >= l.dicke * 1.2 && Math.abs(s / klein - Math.round(s / klein)) < 1e-6) ?? klein;
  const n = Math.floor(l.laenge / (klein * einheitenProMeter) + 1e-9);
  const out: Teilstrich[] = [];
  for (let i = 0; i <= n; i++) {
    const m = i * klein;
    const verh = m / beschr;
    const lang = Math.abs(verh - Math.round(verh)) < 1e-6;
    out.push({ pos: m * einheitenProMeter, lang, label: lang ? formatSkalenzahl(Math.round(m * 1000) / 1000) : undefined });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Zoomen und Verschieben
// ---------------------------------------------------------------------------------------------

/** Ansicht der Zeichenfläche: Skalierung um ihre Mitte plus Verschiebung in Bildschirm-Pixeln. */
export interface Ansicht {
  k: number;
  x: number;
  y: number;
}
export const ANSICHT_EINGEPASST: Ansicht = { k: 1, x: 0, y: 0 };
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 8;

/** Zoomt um `fokus` (Bildschirm); `mitte` ist die aktuelle Bildschirmposition der Papiermitte. */
export function zoomUm(a: Ansicht, faktor: number, fokus: Pt, mitte: Pt): Ansicht {
  const k = clamp(a.k * faktor, ZOOM_MIN, ZOOM_MAX);
  const f = k / a.k;
  return { k, x: a.x + (fokus[0] + (mitte[0] - fokus[0]) * f - mitte[0]), y: a.y + (fokus[1] + (mitte[1] - fokus[1]) * f - mitte[1]) };
}

/** Ein Schritt der Zwei-Finger-Geste: Zoom um den alten Mittelpunkt, dann Verschieben zum neuen. */
export function pinchSchritt(a: Ansicht, vorher: [Pt, Pt], jetzt: [Pt, Pt], mitte: Pt): Ansicht {
  const d0 = abstand(vorher[0], vorher[1]);
  const d1 = abstand(jetzt[0], jetzt[1]);
  const m0: Pt = [(vorher[0][0] + vorher[1][0]) / 2, (vorher[0][1] + vorher[1][1]) / 2];
  const m1: Pt = [(jetzt[0][0] + jetzt[1][0]) / 2, (jetzt[0][1] + jetzt[1][1]) / 2];
  const z = zoomUm(a, d0 > 1 ? d1 / d0 : 1, m0, mitte);
  return { k: z.k, x: z.x + (m1[0] - m0[0]), y: z.y + (m1[1] - m0[1]) };
}

// ---------------------------------------------------------------------------------------------
// Striche: Geometrie, Treffer, Verschieben, Drehen
// ---------------------------------------------------------------------------------------------

/** Symbolgröße = Strichbreite × Faktor; so braucht der Vertrag kein eigenes Größenfeld. */
export const SYMBOL_FAKTOR = 10;
export const symbolGroesse = (s: Stroke) => s.width * SYMBOL_FAKTOR;

export function massTextSize(s: Stroke, edge: number): number {
  return edge * 0.018 + s.width * 1.5;
}

function textBreite(s: Stroke, edge: number): number {
  return (s.text ?? '').length * textSize(s, edge) * 0.58;
}

function distZuStrecke(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

export function trefferStrich(s: Stroke, p: Pt, edge: number, tol: number): boolean {
  const pts = s.points;
  if (!pts.length) return false;
  switch (s.tool) {
    case 'eraser':
      return false;
    case 'pen': {
      const r = tol + s.width / 2;
      if (pts.length === 1) return abstand(p, pts[0]) <= r;
      for (let i = 1; i < pts.length; i++) if (distZuStrecke(p, pts[i - 1], pts[i]) <= r) return true;
      return false;
    }
    case 'line':
    case 'mass':
      return distZuStrecke(p, pts[0], pts[pts.length - 1]) <= tol + s.width / 2;
    case 'rect': {
      const a = pts[0];
      const b = pts[pts.length - 1];
      const ecken: Pt[] = [a, [b[0], a[1]], b, [a[0], b[1]]];
      const r = tol + s.width / 2;
      return ecken.some((e, i) => distZuStrecke(p, e, ecken[(i + 1) % 4]) <= r);
    }
    case 'text': {
      const w = rad(s.rotation ?? 0);
      const dx = p[0] - pts[0][0];
      const dy = p[1] - pts[0][1];
      const lx = dx * Math.cos(w) + dy * Math.sin(w);
      const ly = -dx * Math.sin(w) + dy * Math.cos(w);
      const h = textSize(s, edge);
      return lx >= -tol && lx <= textBreite(s, edge) + tol && Math.abs(ly) <= h / 2 + tol;
    }
    case 'symbol':
      return abstand(p, pts[0]) <= symbolGroesse(s) / 2 + tol / 2;
  }
}

/** Oberstes getroffenes Element oder −1. */
export function findeTreffer(strokes: Stroke[], p: Pt, edge: number, tol: number): number {
  for (let i = strokes.length - 1; i >= 0; i--) if (trefferStrich(strokes[i], p, edge, tol)) return i;
  return -1;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function strichBox(s: Stroke, edge: number): Box {
  const pts = s.points;
  if (s.tool === 'symbol') {
    const h = symbolGroesse(s) / 2;
    return { x0: pts[0][0] - h, y0: pts[0][1] - h, x1: pts[0][0] + h, y1: pts[0][1] + h };
  }
  if (s.tool === 'text') {
    const w = rad(s.rotation ?? 0);
    const tb = textBreite(s, edge);
    const th = textSize(s, edge) / 2;
    const ecken: Pt[] = [[0, -th], [tb, -th], [tb, th], [0, th]];
    const xs = ecken.map(([x, y]) => pts[0][0] + x * Math.cos(w) - y * Math.sin(w));
    const ys = ecken.map(([x, y]) => pts[0][1] + x * Math.sin(w) + y * Math.cos(w));
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  // Schleife statt Math.min(...xs): sehr lange Striche sprengen sonst die Argumentgrenze (RangeError).
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const pad = s.width / 2 + (s.tool === 'mass' ? massTextSize(s, edge) : 0);
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

export function verschiebe(s: Stroke, dx: number, dy: number): Stroke {
  return { ...s, points: s.points.map(([x, y]) => [round1(x + dx), round1(y + dy)] as Pt) };
}

/** Dreht Symbol oder Text um `grad` (Vielfache von 90). 0° wird nicht gespeichert. */
export function dreheStrich(s: Stroke, grad: number): Stroke {
  const r = ((((s.rotation ?? 0) + grad) % 360) + 360) % 360;
  const { rotation: _alt, ...rest } = s;
  void _alt;
  return r === 0 ? rest : { ...rest, rotation: r };
}

/** Maßlinien-Text darf nie auf dem Kopf stehen: Drehung auf −90° … +90° begrenzen. */
export function lesbareDrehung(theta: number): number {
  let t = Math.atan2(Math.sin(theta), Math.cos(theta));
  if (t > Math.PI / 2) t -= Math.PI;
  else if (t <= -Math.PI / 2) t += Math.PI;
  return t;
}

export function massBeschriftung(s: Stroke, r: SketchRaster | undefined): string {
  if (s.text) return s.text;
  if (!r || s.points.length < 2) return '';
  return formatLaenge(laengeMeter(s.points[0], s.points[s.points.length - 1], r));
}

// ---------------------------------------------------------------------------------------------
// Zeichnen
// ---------------------------------------------------------------------------------------------

const FONT = '-apple-system, "Helvetica Neue", Arial, sans-serif';

export function drawRaster(ctx: CanvasRenderingContext2D, w: number, h: number, zelle: number) {
  const edge = Math.max(w, h);
  ctx.save();
  ctx.lineWidth = Math.max(1, edge * 0.0007);
  // Dezent und auf Weiß wie auf Fotos erkennbar; jede fünfte Linie etwas kräftiger.
  for (let i = 0, x = 0; x <= w; i++, x = i * zelle) {
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(70,100,150,0.38)' : 'rgba(70,100,150,0.2)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let i = 0, y = 0; y <= h; i++, y = i * zelle) {
    ctx.strokeStyle = i % 5 === 0 ? 'rgba(70,100,150,0.38)' : 'rgba(70,100,150,0.2)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Zeichnet ein Elektro-Symbol in ein Quadrat der Kantenlänge `size` um (x, y). */
export function drawSymbol(ctx: CanvasRenderingContext2D, id: SymbolId, x: number, y: number, size: number, rotation: number, color: string) {
  const r = size / 2;
  const lw = Math.max(1.5, size * 0.07);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rad(rotation));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Erst ein weißer Saum (lesbar auf Fotos und Raster), dann das Symbol selbst.
  for (const saum of [true, false]) {
    ctx.strokeStyle = saum ? '#ffffff' : color;
    ctx.fillStyle = saum ? '#ffffff' : color;
    ctx.lineWidth = saum ? lw + size * 0.1 : lw;
    symbolForm(ctx, id, r, saum);
  }
  ctx.restore();
}

function symbolForm(ctx: CanvasRenderingContext2D, id: SymbolId, r: number, saum: boolean) {
  const kreis = (cx: number, cy: number, k: number, fuellen = false) => {
    ctx.beginPath();
    ctx.arc(cx * r, cy * r, k * r, 0, Math.PI * 2);
    if (fuellen) ctx.fill();
    else ctx.stroke();
  };
  const linie = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(x0 * r, y0 * r);
    ctx.lineTo(x1 * r, y1 * r);
    ctx.stroke();
  };
  const halbscheibe = (k: number) => {
    ctx.beginPath();
    ctx.arc(0, 0, k * r, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  };
  const vieleck = (pts: [number, number][], fuellen: boolean) => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
    ctx.closePath();
    if (fuellen) ctx.fill();
    else ctx.stroke();
  };
  const schalter = (haken: [number, number][], ring = false, keil = false) => {
    ctx.save();
    ctx.translate(-0.15 * r, 0.15 * r);
    kreis(0, 0, 0.28);
    if (ring) kreis(0, 0, 0.46);
    const d = Math.SQRT1_2;
    linie(0.28 * d, -0.28 * d, 0.95 * d, -0.95 * d);
    for (const [t, seite] of haken) linie(t * d, -t * d, t * d + seite * 0.32 * d, -t * d + seite * 0.32 * d);
    if (keil) vieleck([[0.05, 0.85], [0.85, 0.85], [0.85, 0.3]], true);
    ctx.restore();
  };

  switch (id) {
    case 'steckdose':
    case 'steckdose-2':
    case 'steckdose-3': {
      kreis(0, 0, 0.55);
      halbscheibe(0.55);
      const n = id === 'steckdose' ? 1 : id === 'steckdose-2' ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const px = (i - (n - 1) / 2) * 0.3;
        const py = Math.sqrt(0.55 * 0.55 - px * px);
        linie(px, py, px, py + 0.32);
      }
      break;
    }
    case 'steckdose-cee':
      kreis(0, 0, 0.65);
      kreis(0, 0, 0.4);
      halbscheibe(0.4);
      break;
    case 'schalter':
      schalter([[0.95, 1]]);
      break;
    case 'serienschalter':
      schalter([[0.95, 1], [0.7, 1]]);
      break;
    case 'wechselschalter':
      schalter([[0.95, 1], [0.95, -1]]);
      break;
    case 'kreuzschalter':
      schalter([[0.95, 1], [0.95, -1], [0.7, 1], [0.7, -1]]);
      break;
    case 'taster':
      schalter([[0.95, 1]], true);
      break;
    case 'dimmer':
      schalter([[0.95, 1]], false, true);
      break;
    case 'leuchte':
      kreis(0, 0, 0.55);
      linie(-0.39, -0.39, 0.39, 0.39);
      linie(0.39, -0.39, -0.39, 0.39);
      break;
    case 'wandleuchte':
      kreis(0, -0.1, 0.42);
      linie(-0.3, -0.4, 0.3, 0.2);
      linie(0.3, -0.4, -0.3, 0.2);
      linie(0, 0.32, 0, 0.7);
      linie(-0.8, 0.7, 0.8, 0.7);
      break;
    case 'abzweigdose':
      kreis(0, 0, 0.55);
      kreis(0, 0, 0.2, true);
      break;
    case 'verteiler':
      ctx.strokeRect(-0.9 * r, -0.55 * r, 1.8 * r, 1.1 * r);
      ctx.fillRect(-0.3 * r, -0.55 * r, 0.6 * r, 1.1 * r);
      break;
    case 'netzwerk':
      vieleck([[0, -0.7], [0.7, 0.55], [-0.7, 0.55]], false);
      vieleck([[-0.35, -0.075], [0.35, -0.075], [0.7, 0.55], [-0.7, 0.55]], true);
      break;
    case 'antenne':
      linie(0, 0.7, 0, -0.05);
      linie(0, -0.05, -0.55, -0.7);
      linie(0, -0.05, 0.55, -0.7);
      linie(-0.35, 0.7, 0.35, 0.7);
      break;
    case 'bewegungsmelder':
      kreis(-0.3, 0, 0.3);
      kreis(-0.3, 0, 0.07, true);
      for (const k of [0.55, 0.85]) {
        ctx.beginPath();
        ctx.arc(-0.3 * r, 0, k * r, -0.75, 0.75);
        ctx.stroke();
      }
      break;
    case 'rauchmelder':
      kreis(0, 0, 0.62);
      ctx.font = `700 ${r}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (saum) ctx.strokeText('R', 0, 0.04 * r);
      else ctx.fillText('R', 0, 0.04 * r);
      break;
    case 'herd':
      ctx.strokeRect(-0.7 * r, -0.7 * r, 1.4 * r, 1.4 * r);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) kreis(sx * 0.35, sy * 0.35, 0.22);
      break;
  }
}

export const SYMBOL_NAMEN: Record<string, string> = Object.fromEntries(SKIZZEN_SYMBOLE.map((s) => [s.id, s.name]));

function drawText(ctx: CanvasRenderingContext2D, s: Stroke, edge: number) {
  if (!s.text) return;
  const size = textSize(s, edge);
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.translate(s.points[0][0], s.points[0][1]);
  ctx.rotate(rad(s.rotation ?? 0));
  // Weißer Rand, damit Maße auch auf Fotos lesbar bleiben.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.lineJoin = 'round';
  ctx.strokeText(s.text, 0, 0);
  ctx.fillText(s.text, 0, 0);
}

function drawMass(ctx: CanvasRenderingContext2D, s: Stroke, edge: number, raster: SketchRaster | undefined) {
  const a = s.points[0];
  const b = s.points[s.points.length - 1];
  const theta = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const n: Pt = [-Math.sin(theta), Math.cos(theta)];
  const halb = s.width * 2.5 + edge * 0.006;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  for (const e of [a, b]) {
    ctx.moveTo(e[0] - n[0] * halb, e[1] - n[1] * halb);
    ctx.lineTo(e[0] + n[0] * halb, e[1] + n[1] * halb);
  }
  ctx.stroke();
  const text = massBeschriftung(s, raster);
  if (!text) return;
  const size = massTextSize(s, edge);
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  ctx.rotate(lesbareDrehung(theta));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.lineJoin = 'round';
  const y = -(s.width / 2 + size * 0.2);
  ctx.strokeText(text, 0, y);
  ctx.fillText(text, 0, y);
}

export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, edge: number, raster?: SketchRaster) {
  const p = s.points;
  if (!p.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  const last = p[p.length - 1];

  switch (s.tool) {
    case 'eraser':
    case 'pen': {
      if (s.tool === 'eraser') {
        // Radiert nur die Zeichnung, nicht das Hintergrundfoto (liegt auf eigener Ebene).
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = s.width * 5;
      }
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      if (p.length === 1) ctx.lineTo(p[0][0] + 0.01, p[0][1]);
      // Quadratische Kurven durch die Mittelpunkte glätten die Freihandlinie.
      for (let i = 1; i < p.length - 1; i++) {
        ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      }
      if (p.length > 1) ctx.lineTo(last[0], last[1]);
      ctx.stroke();
      break;
    }
    case 'line':
      ctx.beginPath();
      ctx.moveTo(p[0][0], p[0][1]);
      ctx.lineTo(last[0], last[1]);
      ctx.stroke();
      break;
    case 'rect':
      ctx.strokeRect(p[0][0], p[0][1], last[0] - p[0][0], last[1] - p[0][1]);
      break;
    case 'text':
      drawText(ctx, s, edge);
      break;
    case 'mass':
      drawMass(ctx, s, edge, raster);
      break;
    case 'symbol':
      if (s.symbol) drawSymbol(ctx, s.symbol, p[0][0], p[0][1], symbolGroesse(s), s.rotation ?? 0, s.color);
      break;
  }
  ctx.restore();
}

export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], w: number, h: number, raster?: SketchRaster) {
  ctx.clearRect(0, 0, w, h);
  const edge = Math.max(w, h);
  for (const s of strokes) drawStroke(ctx, s, edge, raster);
}

/** Lineal auf die Hilfsebene zeichnen (Körper, Skala, Winkel, Dreh-Griff). */
export function drawLineal(ctx: CanvasRenderingContext2D, l: Lineal, r: SketchRaster) {
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate(rad(l.winkel));
  const hl = l.laenge / 2;
  const ht = l.dicke / 2;
  ctx.fillStyle = 'rgba(255, 226, 120, 0.8)';
  ctx.strokeStyle = '#5c4a00';
  ctx.lineWidth = Math.max(1.5, l.dicke * 0.02);
  ctx.beginPath();
  ctx.rect(-hl, -ht, l.laenge, l.dicke);
  ctx.fill();
  ctx.stroke();

  const fs = l.dicke * 0.26;
  ctx.fillStyle = '#2b2200';
  ctx.strokeStyle = '#2b2200';
  ctx.font = `600 ${fs}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const t of linealSkala(l, r)) {
    const x = -hl + t.pos;
    const len = t.lang ? l.dicke * 0.3 : l.dicke * 0.16;
    ctx.beginPath();
    ctx.moveTo(x, ht);
    ctx.lineTo(x, ht - len);
    ctx.stroke();
    if (t.label) ctx.fillText(t.label, x, ht - len - fs * 1.15);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${linealWinkelAnzeige(l.winkel)}° · m`, -hl + l.dicke * 0.2, -ht + l.dicke * 0.22);
  ctx.restore();

  // Dreh-Griff am rechten Ende
  const g = griffMitte(l);
  ctx.save();
  ctx.fillStyle = '#0a84ff';
  ctx.beginPath();
  ctx.arc(g[0], g[1], l.dicke * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, l.dicke * 0.05);
  ctx.lineCap = 'round';
  const k = l.dicke * 0.2;
  ctx.beginPath();
  ctx.arc(g[0], g[1], k, Math.PI * 0.2, Math.PI * 1.55);
  ctx.stroke();
  const ex = g[0] + k * Math.cos(Math.PI * 1.55);
  const ey = g[1] + k * Math.sin(Math.PI * 1.55);
  ctx.beginPath();
  ctx.moveTo(ex - k * 0.55, ey + k * 0.1);
  ctx.lineTo(ex + k * 0.45, ey + k * 0.55);
  ctx.lineTo(ex + k * 0.3, ey - k * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Auswahlrahmen auf der Hilfsebene. */
export function drawAuswahl(ctx: CanvasRenderingContext2D, box: Box, edge: number) {
  const pad = edge * 0.008;
  ctx.save();
  ctx.strokeStyle = '#0a84ff';
  ctx.lineWidth = Math.max(2, edge * 0.0025);
  ctx.setLineDash([edge * 0.012, edge * 0.008]);
  ctx.strokeRect(box.x0 - pad, box.y0 - pad, box.x1 - box.x0 + 2 * pad, box.y1 - box.y0 + 2 * pad);
  ctx.restore();
}
