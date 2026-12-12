import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { db, touchProject, type Sketch, type SketchRaster, type SketchTool, type Stroke } from '../db';
import { SKIZZEN_SYMBOLE, type SymbolId } from '../lib/symbole';
import { canvasToBuffer, loadImage } from '../lib/image';
import {
  ANSICHT_EINGEPASST,
  COLORS,
  MASSSTAB_WERTE,
  RASTER_STUFEN,
  SYMBOL_FAKTOR,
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
  formatMeterWert,
  imGriff,
  imLineal,
  kalibrieren,
  kanteNah,
  laengeMeter,
  linealStandard,
  linealWinkelEinrasten,
  massBeschriftung,
  meterProZelleBeiNeuerZelle,
  normWinkel,
  parseLaenge,
  pinchSchritt,
  projiziereAufKante,
  rasterOhne,
  rasterZelle,
  richtungEinrasten,
  snapPunkt,
  strichBox,
  stufeVon,
  verschiebe,
  widthsFor,
  winkelGrad,
  zoomUm,
  type Ansicht,
  type KantenTreffer,
  type Lineal,
  type Pt,
  type RasterStufe,
} from '../lib/sketch';
import { go } from '../lib/router';
import { Icon, Sheet } from '../components/ui';
import '../sketch.css';

type EditorTool = SketchTool | 'select';

const TOOLS: { id: EditorTool; label: string; icon: string }[] = [
  { id: 'select', label: 'Auswahl', icon: 'select' },
  { id: 'pen', label: 'Stift', icon: 'pencil' },
  { id: 'line', label: 'Linie', icon: 'line' },
  { id: 'rect', label: 'Rechteck', icon: 'rect' },
  { id: 'mass', label: 'Bemaßung', icon: 'mass' },
  { id: 'symbol', label: 'Symbol', icon: 'symbol' },
  { id: 'text', label: 'Text / Maß', icon: 'text' },
  { id: 'eraser', label: 'Radierer', icon: 'eraser' },
];

/** Symbolgröße in Kästchen je Strichstärke-Stufe. */
const SYMBOL_STUFEN = [0.6, 0.9, 1.4];

/** Eigene Symbole des Editors; alles andere kommt aus dem Icon-Satz der App. */
const IC: Record<string, ReactNode> = {
  select: <path d="M6 3l12 8-5.5 1.5L10 18z" />,
  mass: (
    <>
      <path d="M3 12h18M3 7v10M21 7v10" />
    </>
  ),
  symbol: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
    </>
  ),
  lineal: (
    <>
      <rect x="2.5" y="8" width="19" height="8" rx="1" />
      <path d="M6 8v3M10 8v4.5M14 8v3M18 8v4.5" />
    </>
  ),
  raster: <path d="M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" />,
  fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  mehr: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" />
    </>
  ),
  drehen: <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" />,
  beschriftung: <path d="M4 17l1-4L15 3l4 4L9 17l-5 0zM13 5l4 4" />,
};

function Ico({ name, size = 22 }: { name: string; size?: number }) {
  if (!IC[name]) return <Icon name={name} size={size} />;
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {IC[name]}
    </svg>
  );
}

function SymbolVorschau({ id }: { id: SymbolId }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    drawSymbol(ctx, id, c.width / 2, c.height / 2, c.width * 0.86, 0, '#111111');
  }, [id]);
  return <canvas ref={ref} width={96} height={96} className="sk-vorschau" aria-hidden="true" />;
}

type Gesture =
  | { mode: 'none' }
  | { mode: 'tap-text'; pid: number; at: Pt }
  | { mode: 'draw'; pid: number; lock?: KantenTreffer }
  | { mode: 'symbol'; pid: number }
  | { mode: 'kalib'; pid: number }
  | { mode: 'select'; pid: number; index: number; start: Pt; orig: Stroke; moved: boolean }
  | { mode: 'ruler-move'; pid: number; off: Pt }
  | { mode: 'ruler-rot'; pid: number }
  | { mode: 'pan'; pid: number }
  | { mode: 'pinch' }
  | { mode: 'ruler-two' };

interface Doc {
  strokes: Stroke[];
  past: Stroke[][];
  future: Stroke[][];
}

export default function SketchEditor({ projectId, sketchId }: { projectId: string; sketchId: string }) {
  const [sketch, setSketch] = useState<Sketch | null>();
  const [bg, setBg] = useState<HTMLImageElement | null>(null);
  const [doc, setDoc] = useState<Doc>({ strokes: [], past: [], future: [] });
  const [preview, setPreview] = useState<Stroke[] | null>(null);
  const [raster, setRaster] = useState<SketchRaster | undefined>();
  const [titel, setTitel] = useState('');
  const [tool, setTool] = useState<EditorTool>('pen');
  const [color, setColor] = useState(COLORS[0]);
  const [widthIdx, setWidthIdx] = useState(1);
  const [symbolId, setSymbolId] = useState<SymbolId>('steckdose');
  const [sel, setSel] = useState<number | null>(null);
  const [textAt, setTextAt] = useState<Pt | null>(null);
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const [ansicht, setAnsicht] = useState<Ansicht>(ANSICHT_EINGEPASST);
  const [lineal, setLineal] = useState<Lineal | null>(null);
  const [hud, setHud] = useState('');
  const [einstellungen, setEinstellungen] = useState(false);
  const [kalibAktiv, setKalibAktiv] = useState(false);
  const [kalibStrecke, setKalibStrecke] = useState<number | null>(null);
  const [kalibFehler, setKalibFehler] = useState('');
  const [beschriften, setBeschriften] = useState<number | null>(null);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bgCanvas = useRef<HTMLCanvasElement>(null);
  const gridCanvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const committed = useRef<HTMLCanvasElement | null>(null);
  const current = useRef<Stroke | null>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture>({ mode: 'none' });
  const prevPair = useRef<[Pt, Pt]>([[0, 0], [0, 0]]);
  const previewRef = useRef<Stroke[] | null>(null);
  const linealRef = useRef<Lineal | null>(null);
  const penSeen = useRef(false);
  const dirty = useRef(false);
  const back = `/p/${projectId}/skizzen`;

  const strokes = doc.strokes;
  const W = sketch?.width ?? 1200;
  const H = sketch?.height ?? 1600;
  const edge = Math.max(W, H);
  // Ohne eigenes Raster gilt ein Standard-Maßstab, ohne dass etwas angezeigt oder eingerastet wird.
  const eff = raster ?? rasterOhne(W, H);
  const effRef = useRef(eff);
  effRef.current = eff;
  const anzeige = preview ?? strokes;

  useEffect(() => {
    let alive = true;
    (async () => {
      const s = (await db.sketches.get(sketchId)) ?? null;
      let img: HTMLImageElement | null = null;
      if (s?.hasBackground) {
        const b = await db.blobs.get(`${sketchId}:bg`);
        if (b) img = await loadImage(new Blob([b.data], { type: b.mime })).catch(() => null);
      }
      if (!alive) return;
      if (s) {
        const off = document.createElement('canvas');
        off.width = s.width;
        off.height = s.height;
        committed.current = off;
        setDoc({ strokes: s.strokes, past: [], future: [] });
        setRaster(s.raster);
        setTitel(s.titel);
      }
      setBg(img);
      setSketch(s);
    })();
    return () => {
      alive = false;
    };
  }, [sketchId]);

  const paint = useCallback(() => {
    const c = canvas.current;
    const off = committed.current;
    if (!c || !off) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(off, 0, 0);
    if (current.current) drawStroke(ctx, current.current, Math.max(c.width, c.height), effRef.current);
  }, []);

  // Fertige Striche liegen auf einer Offscreen-Ebene; beim Zeichnen wird nur der aktuelle Strich neu gerendert.
  useLayoutEffect(() => {
    const off = committed.current;
    if (!off || !sketch) return;
    drawStrokes(off.getContext('2d')!, anzeige, off.width, off.height, eff);
    paint();
  }, [anzeige, sketch, paint, eff]);

  // Hintergrundfoto auf eigener Ebene unter der Zeichnung.
  useLayoutEffect(() => {
    const c = bgCanvas.current;
    if (c && bg) c.getContext('2d')!.drawImage(bg, 0, 0, c.width, c.height);
  }, [bg, sketch]);

  // Raster: eigene Ebene zwischen Foto und Zeichnung.
  useLayoutEffect(() => {
    const c = gridCanvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (raster?.sichtbar) drawRaster(ctx, c.width, c.height, raster.zelle);
  }, [raster, sketch]);

  // Hilfsebene über der Zeichnung: Auswahlrahmen und Lineal (beides nie Teil des gespeicherten Bildes).
  useLayoutEffect(() => {
    const c = overlay.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (sel !== null && anzeige[sel]) drawAuswahl(ctx, strichBox(anzeige[sel], edge), edge);
    if (lineal) drawLineal(ctx, lineal, eff);
  }, [sel, anzeige, lineal, eff, edge, sketch]);

  // Zeichenfläche formatfüllend einpassen; Zoom und Verschieben liegen als Transformation darüber.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !sketch) return;
    const update = () => {
      const scale = Math.min(el.clientWidth / sketch.width, el.clientHeight / sketch.height);
      setFit({ w: Math.floor(sketch.width * scale), h: Math.floor(sketch.height * scale) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sketch]);

  const stageMitte = useCallback((): Pt => {
    const r = stage.current!.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, []);

  // Mausrad / Trackpad-Pinch zoomt ebenfalls (Desktop, iPad mit Tastatur).
  useEffect(() => {
    const el = stage.current;
    if (!el || !sketch) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = stageMitte();
      setAnsicht((a) => zoomUm(a, Math.exp(-e.deltaY * 0.0015), [e.clientX, e.clientY], [c[0] + a.x, c[1] + a.y]));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [sketch, stageMitte]);

  const persist = useCallback(async () => {
    const off = committed.current;
    if (!sketch || !off || !dirty.current) return;
    dirty.current = false;
    const out = document.createElement('canvas');
    out.width = sketch.width;
    out.height = sketch.height;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, out.width, out.height);
    if (bg) ctx.drawImage(bg, 0, 0, out.width, out.height);
    if (raster?.sichtbar) drawRaster(ctx, out.width, out.height, raster.zelle);
    // Eigene Ebene mit dem festgeschriebenen Stand (ohne Vorschau beim Verschieben).
    const zeichnung = document.createElement('canvas');
    zeichnung.width = sketch.width;
    zeichnung.height = sketch.height;
    drawStrokes(zeichnung.getContext('2d')!, strokes, zeichnung.width, zeichnung.height, raster ?? rasterOhne(sketch.width, sketch.height));
    ctx.drawImage(zeichnung, 0, 0);
    // Strichzeichnung als PNG (scharf, klein), mit Foto als JPEG.
    const mime = bg ? 'image/jpeg' : 'image/png';
    const data = await canvasToBuffer(out, mime, 0.85);
    const scale = 480 / Math.max(out.width, out.height);
    const small = document.createElement('canvas');
    small.width = Math.round(out.width * scale);
    small.height = Math.round(out.height * scale);
    small.getContext('2d')!.drawImage(out, 0, 0, small.width, small.height);
    const thumb = await canvasToBuffer(small, 'image/jpeg', 0.75);
    await db.transaction('rw', db.sketches, db.blobs, async () => {
      // `raster` nur schreiben, wenn es eines gibt: alte Skizzen bleiben ohne Feld und damit unverändert.
      await db.sketches.update(sketch.id, { strokes, titel: titel.trim(), thumb, updatedAt: Date.now(), ...(raster ? { raster } : {}) });
      await db.blobs.put({ id: sketch.id, projectId, data, mime });
    });
  }, [sketch, bg, strokes, raster, titel, projectId]);

  // Automatisch sichern: kurz nach jeder Änderung und wenn die App in den Hintergrund geht
  // (iOS beendet Hintergrund-Apps ohne Vorwarnung).
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => void persist(), 1200);
    return () => clearTimeout(t);
  }, [persist]);
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && void persist();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [persist]);

  const commit = (next: Stroke[], auswahl: number | null = null) => {
    dirty.current = true;
    setDoc((d) => ({ strokes: next, past: [...d.past.slice(-199), d.strokes], future: [] }));
    setSel(auswahl);
  };
  const undo = () => {
    dirty.current = true;
    setDoc((d) => (d.past.length ? { strokes: d.past[d.past.length - 1], past: d.past.slice(0, -1), future: [...d.future, d.strokes] } : d));
    setSel(null);
  };
  const redo = () => {
    dirty.current = true;
    setDoc((d) => (d.future.length ? { strokes: d.future[d.future.length - 1], past: [...d.past, d.strokes], future: d.future.slice(0, -1) } : d));
    setSel(null);
  };

  const aendereRaster = (patch: Partial<SketchRaster>) => {
    dirty.current = true;
    setRaster({ ...eff, ...patch });
  };
  const setzeStufe = (stufe: RasterStufe) => {
    const zelle = rasterZelle(W, H, stufe);
    aendereRaster({ zelle, meterProZelle: meterProZelleBeiNeuerZelle(eff, zelle) });
  };

  async function done() {
    if (sketch && !sketch.hasBackground && strokes.length === 0 && !titel.trim()) {
      // Leere Skizze nicht als Karteileiche behalten.
      await db.transaction('rw', db.sketches, db.blobs, async () => {
        await db.sketches.delete(sketch.id);
        await db.blobs.delete(sketch.id);
      });
    } else {
      await persist();
      await touchProject(projectId);
    }
    go(back, true);
  }

  async function remove() {
    if (!sketch || !window.confirm('Skizze wirklich löschen?')) return;
    dirty.current = false;
    await db.transaction('rw', db.sketches, db.blobs, async () => {
      await db.sketches.delete(sketch.id);
      await db.blobs.bulkDelete([sketch.id, `${sketch.id}:bg`]);
    });
    go(back, true);
  }

  const widths = sketch ? widthsFor(sketch.width, sketch.height) : [4, 8, 16];
  const symbolBreite = Math.round(((eff.zelle * SYMBOL_STUFEN[widthIdx]) / SYMBOL_FAKTOR) * 100) / 100;
  const zelleEinrasten = raster?.einrasten ? raster.zelle : undefined;

  function pos(cx: number, cy: number): Pt {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const x = ((cx - r.left) * c.width) / r.width;
    const y = ((cy - r.top) * c.height) / r.height;
    return [Math.round(Math.min(c.width, Math.max(0, x)) * 10) / 10, Math.round(Math.min(c.height, Math.max(0, y)) * 10) / 10];
  }

  const setzeLineal = (l: Lineal | null) => {
    linealRef.current = l;
    setLineal(l);
  };

  function abbrechen() {
    current.current = null;
    previewRef.current = null;
    setPreview(null);
    setHud('');
    paint();
  }

  function startZwei() {
    abbrechen();
    const pts = [...ptrs.current.values()];
    prevPair.current = [[pts[0].x, pts[0].y], [pts[1].x, pts[1].y]];
    const l = linealRef.current;
    if (l && pts.every((p) => imLineal(pos(p.x, p.y), l))) gesture.current = { mode: 'ruler-two' };
    else gesture.current = { mode: 'pinch' };
  }

  function onDown(e: RPointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'pen') penSeen.current = true;
    if (ptrs.current.size >= 2 && !ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* Zeiger schon weg */
    }
    if (ptrs.current.size === 2) {
      startZwei();
      return;
    }
    if (gesture.current.mode !== 'none') return;
    const raw = pos(e.clientX, e.clientY);
    const pid = e.pointerId;
    const l = linealRef.current;
    const touch = e.pointerType !== 'pen';

    // Lineal bewegen und drehen: mit Finger oder Maus; der Stift zeichnet immer.
    if (l && touch) {
      if (imGriff(raw, l)) {
        gesture.current = { mode: 'ruler-rot', pid };
        return;
      }
      if (imLineal(raw, l)) {
        gesture.current = { mode: 'ruler-move', pid, off: [raw[0] - l.x, raw[1] - l.y] };
        return;
      }
    }
    // Handballen-Schutz: Sobald ein Apple Pencil benutzt wurde, verschiebt ein Finger nur noch die Ansicht.
    if (penSeen.current && e.pointerType === 'touch') {
      gesture.current = { mode: 'pan', pid };
      return;
    }

    if (kalibAktiv) {
      current.current = { tool: 'line', color: '#0a84ff', width: widths[1], points: [raw] };
      gesture.current = { mode: 'kalib', pid };
      paint();
      return;
    }

    const tolKante = edge * 0.025;
    switch (tool) {
      case 'text':
        gesture.current = { mode: 'tap-text', pid, at: zelleEinrasten ? snapPunkt(raw, zelleEinrasten) : raw };
        return;
      case 'symbol': {
        const p = zelleEinrasten ? snapPunkt(raw, zelleEinrasten) : raw;
        current.current = { tool: 'symbol', color, width: symbolBreite, symbol: symbolId, points: [p] };
        gesture.current = { mode: 'symbol', pid };
        setSel(null);
        paint();
        return;
      }
      case 'select': {
        const i = findeTreffer(strokes, raw, edge, edge * 0.025);
        setSel(i >= 0 ? i : null);
        if (i >= 0) gesture.current = { mode: 'select', pid, index: i, start: raw, orig: strokes[i], moved: false };
        else gesture.current = { mode: 'none' };
        return;
      }
      default: {
        setSel(null);
        let lock: KantenTreffer | undefined;
        if (l && (tool === 'pen' || tool === 'line' || tool === 'mass')) lock = kanteNah(raw, l, tolKante) ?? undefined;
        let start = raw;
        if (lock) start = lock.punkt;
        else if (zelleEinrasten && (tool === 'line' || tool === 'rect' || tool === 'mass')) start = snapPunkt(raw, zelleEinrasten);
        current.current = { tool, color, width: widths[widthIdx], points: [start] };
        gesture.current = { mode: 'draw', pid, lock };
        paint();
      }
    }
  }

  function hudText(s: Stroke) {
    const a = s.points[0];
    const b = s.points[s.points.length - 1];
    if (s.tool === 'rect') return `${formatLaenge(laengeMeter([a[0], 0], [b[0], 0], eff))} × ${formatLaenge(laengeMeter([0, a[1]], [0, b[1]], eff))}`;
    return `${formatLaenge(laengeMeter(a, b, eff))} · ${Math.round(winkelGrad(a, b)) % 180}°`;
  }

  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const pt = ptrs.current.get(e.pointerId);
    if (!pt) return;
    const dx = e.clientX - pt.x;
    const dy = e.clientY - pt.y;
    pt.x = e.clientX;
    pt.y = e.clientY;
    const gs = gesture.current;

    if (gs.mode === 'pinch' || gs.mode === 'ruler-two') {
      const pts = [...ptrs.current.values()];
      if (pts.length < 2) return;
      const jetzt: [Pt, Pt] = [[pts[0].x, pts[0].y], [pts[1].x, pts[1].y]];
      const vorher = prevPair.current;
      prevPair.current = jetzt;
      if (gs.mode === 'pinch') {
        const c = stageMitte();
        setAnsicht((a) => pinchSchritt(a, vorher, jetzt, [c[0] + a.x, c[1] + a.y]));
      } else if (linealRef.current) {
        const l = linealRef.current;
        const r = canvas.current!.getBoundingClientRect();
        const f = canvas.current!.width / r.width;
        const w0 = Math.atan2(vorher[1][1] - vorher[0][1], vorher[1][0] - vorher[0][0]);
        const w1 = Math.atan2(jetzt[1][1] - jetzt[0][1], jetzt[1][0] - jetzt[0][0]);
        const m0: Pt = [(vorher[0][0] + vorher[1][0]) / 2, (vorher[0][1] + vorher[1][1]) / 2];
        const m1: Pt = [(jetzt[0][0] + jetzt[1][0]) / 2, (jetzt[0][1] + jetzt[1][1]) / 2];
        const frei = l.winkel + (((w1 - w0) * 180) / Math.PI);
        setzeLineal({ ...l, x: l.x + (m1[0] - m0[0]) * f, y: l.y + (m1[1] - m0[1]) * f, winkel: normWinkel(frei) });
      }
      return;
    }
    if (!('pid' in gs) || gs.pid !== e.pointerId) return;

    if (gs.mode === 'pan') {
      setAnsicht((a) => ({ ...a, x: a.x + dx, y: a.y + dy }));
      return;
    }
    const raw = pos(e.clientX, e.clientY);
    const l = linealRef.current;
    if (gs.mode === 'ruler-move' && l) {
      setzeLineal({ ...l, x: Math.min(W, Math.max(0, raw[0] - gs.off[0])), y: Math.min(H, Math.max(0, raw[1] - gs.off[1])) });
      return;
    }
    if (gs.mode === 'ruler-rot' && l) {
      const w = (Math.atan2(raw[1] - l.y, raw[0] - l.x) * 180) / Math.PI;
      setzeLineal({ ...l, winkel: normWinkel(linealWinkelEinrasten(w)) });
      return;
    }
    if (gs.mode === 'tap-text') return;

    if (gs.mode === 'select') {
      const d: Pt = [raw[0] - gs.start[0], raw[1] - gs.start[1]];
      if (!gs.moved && Math.hypot(d[0], d[1]) < edge * 0.004) return;
      gs.moved = true;
      let mx = d[0];
      let my = d[1];
      const anker = gs.orig.points[0];
      if (zelleEinrasten && gs.orig.tool !== 'pen') {
        const z = snapPunkt([anker[0] + d[0], anker[1] + d[1]], zelleEinrasten);
        mx = z[0] - anker[0];
        my = z[1] - anker[1];
      }
      const next = strokes.map((s, i) => (i === gs.index ? verschiebe(gs.orig, mx, my) : s));
      previewRef.current = next;
      setPreview(next);
      return;
    }

    const s = current.current;
    if (!s) return;
    if (gs.mode === 'symbol') {
      s.points = [zelleEinrasten ? snapPunkt(raw, zelleEinrasten) : raw];
      paint();
      return;
    }
    if (gs.mode === 'kalib') {
      s.points[1] = raw;
      setHud(`Linie über die bekannte Strecke ziehen`);
      paint();
      return;
    }
    if (gs.mode !== 'draw') return;
    if (s.tool === 'line' || s.tool === 'mass') {
      const a = s.points[0];
      s.points[1] = gs.lock ? projiziereAufKante(raw, gs.lock) : richtungEinrasten(a, raw, zelleEinrasten).punkt;
      setHud(hudText(s));
    } else if (s.tool === 'rect') {
      s.points[1] = zelleEinrasten ? snapPunkt(raw, zelleEinrasten) : raw;
      setHud(hudText(s));
    } else {
      // Zwischenpunkte mitnehmen, sonst werden schnelle Striche eckig.
      const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const ev of events.length ? events : [e.nativeEvent]) {
        const q = pos(ev.clientX, ev.clientY);
        const p = gs.lock && s.tool === 'pen' ? projiziereAufKante(q, gs.lock) : q;
        const last = s.points[s.points.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) s.points.push(p);
      }
    }
    paint();
  }

  function onUp(e: RPointerEvent<HTMLDivElement>, abgebrochen = false) {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.delete(e.pointerId);
    const gs = gesture.current;
    if (gs.mode === 'pinch' || gs.mode === 'ruler-two') {
      if (ptrs.current.size < 2) gesture.current = { mode: 'none' };
      return;
    }
    if (!('pid' in gs) || gs.pid !== e.pointerId) return;
    gesture.current = { mode: 'none' };
    const s = current.current;
    current.current = null;
    setHud('');
    if (abgebrochen) {
      abbrechen();
      return;
    }

    if (gs.mode === 'tap-text') {
      setTextAt(gs.at);
      return;
    }
    if (gs.mode === 'select') {
      const next = previewRef.current;
      previewRef.current = null;
      setPreview(null);
      if (gs.moved && next) commit(next, gs.index);
      return;
    }
    if (!s) return;
    if (gs.mode === 'kalib') {
      paint();
      const len = s.points.length > 1 ? abstand(s.points[0], s.points[1]) : 0;
      if (len >= 5) {
        setKalibFehler('');
        setKalibStrecke(len);
      }
      return;
    }
    if (gs.mode === 'symbol') {
      commit([...strokes, s], strokes.length);
      return;
    }
    if (gs.mode !== 'draw') return;
    const isShape = s.tool === 'line' || s.tool === 'rect' || s.tool === 'mass';
    if (isShape && (s.points.length < 2 || abstand(s.points[0], s.points[1]) < 2)) {
      paint(); // nur angetippt – keine Form
      return;
    }
    if (s.tool === 'mass' && !raster) {
      // Maßstab festhalten, damit die Länge beim erneuten Öffnen dieselbe bleibt.
      dirty.current = true;
      setRaster(rasterOhne(W, H));
    }
    commit([...strokes, s], s.tool === 'mass' ? strokes.length : null);
  }

  function addText(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('text') ?? '').trim();
    if (text && textAt) commit([...strokes, { tool: 'text', color, width: widths[widthIdx], points: [textAt], text }]);
    setTextAt(null);
  }

  function waehleWerkzeug(t: EditorTool) {
    setTool(t);
    setSel(null);
    setKalibAktiv(false);
    setHud('');
  }

  function kalibrierenUebernehmen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const echt = parseLaenge(String(new FormData(e.currentTarget).get('laenge') ?? ''));
    const m = echt && kalibStrecke ? kalibrieren(kalibStrecke, eff.zelle, echt) : null;
    if (m === null) {
      setKalibFehler('Bitte eine Länge eingeben, z. B. 0,85 m oder 85 cm.');
      return;
    }
    aendereRaster({ meterProZelle: m });
    setKalibStrecke(null);
    setKalibAktiv(false);
    setHud('');
    abbrechen();
  }

  function beschriftungUebernehmen(e: FormEvent<HTMLFormElement>, automatisch = false) {
    e.preventDefault();
    if (beschriften === null) return;
    const text = automatisch ? '' : String(new FormData(e.currentTarget).get('beschriftung') ?? '').trim();
    const alt = strokes[beschriften];
    if (alt) {
      const { text: _alt, ...ohne } = alt;
      void _alt;
      commit(strokes.map((s, i) => (i === beschriften ? (text ? { ...ohne, text } : ohne) : s)), beschriften);
    }
    setBeschriften(null);
  }

  if (sketch === undefined) return null;
  if (sketch === null) {
    return (
      <div className="editor">
        <div className="editor-top">
          <a className="link" href={'#' + back}>
            Zurück
          </a>
          <span>Skizze nicht gefunden</span>
        </div>
      </div>
    );
  }

  const gewaehlt = sel !== null ? strokes[sel] : undefined;
  const massstabText = raster ? formatMassstab(eff) : 'Maßstab setzen';
  const hinweis = kalibAktiv ? 'Linie über eine bekannte Strecke ziehen' : hud;
  const kalibBeschr = beschriften !== null && strokes[beschriften] ? massBeschriftung(strokes[beschriften], eff) : '';

  return (
    <div className="editor sk">
      <div className="editor-top">
        <button type="button" className="link strong" onClick={done}>
          Fertig
        </button>
        <input
          className="editor-title"
          value={titel}
          placeholder="Titel der Skizze"
          aria-label="Titel der Skizze"
          onChange={(e) => {
            dirty.current = true;
            setTitel(e.target.value);
          }}
        />
        <button type="button" className="hbtn" aria-label="Rückgängig" disabled={!doc.past.length} onClick={undo}>
          <Icon name="undo" />
        </button>
        <button type="button" className="hbtn" aria-label="Wiederholen" disabled={!doc.future.length} onClick={redo}>
          <Icon name="redo" />
        </button>
        <button type="button" className="hbtn" aria-label="Mehr" onClick={() => setEinstellungen(true)}>
          <Ico name="mehr" />
        </button>
      </div>

      <div className="sk-leiste">
        <button type="button" className="sk-chip sk-massstab" onClick={() => setEinstellungen(true)} aria-label={`Maßstab: ${massstabText}`}>
            {massstabText}
          </button>
        <div className="sk-seite">
          <button type="button" className="sk-rund" aria-label="Einpassen" onClick={() => setAnsicht(ANSICHT_EINGEPASST)}>
            <Ico name="fit" />
          </button>
          <button
            type="button"
            className={raster?.sichtbar ? 'sk-rund on' : 'sk-rund'}
            aria-label="Raster"
            aria-pressed={!!raster?.sichtbar}
            onClick={() => aendereRaster({ sichtbar: !raster?.sichtbar })}
          >
            <Ico name="raster" />
          </button>
          <button
            type="button"
            className={lineal ? 'sk-rund on' : 'sk-rund'}
            aria-label="Lineal"
            aria-pressed={!!lineal}
            onClick={() => setzeLineal(lineal ? null : linealStandard(W, H))}
          >
            <Ico name="lineal" />
          </button>
        </div>
      </div>

      <div className="sk-wrap">
        <div
          className="stage"
          ref={stage}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={(e) => onUp(e)}
          onPointerCancel={(e) => onUp(e, true)}
        >
          <div className="paper" style={{ width: fit.w, height: fit.h, transform: `translate(${ansicht.x}px, ${ansicht.y}px) scale(${ansicht.k})` }}>
            {bg && <canvas ref={bgCanvas} width={sketch.width} height={sketch.height} className="bg" />}
            <canvas ref={gridCanvas} width={sketch.width} height={sketch.height} className="bg sk-raster" aria-hidden="true" />
            <canvas ref={canvas} width={sketch.width} height={sketch.height} aria-label="Zeichenfläche" />
            <canvas ref={overlay} width={sketch.width} height={sketch.height} className="bg sk-hilfe" aria-hidden="true" />
          </div>
        </div>

        {hinweis && (
          <div className="sk-hud" role="status">
            {hinweis}
            {kalibAktiv && (
              <button type="button" className="sk-hud-knopf" onClick={() => setKalibAktiv(false)}>
                Abbrechen
              </button>
            )}
          </div>
        )}
        {gewaehlt && (
          <div className="sk-aktionen" role="toolbar" aria-label="Auswahl bearbeiten">
            {(gewaehlt.tool === 'symbol' || gewaehlt.tool === 'text') && (
              <button type="button" className="sk-aktion" onClick={() => commit(strokes.map((s, i) => (i === sel ? dreheStrich(s, 90) : s)), sel)}>
                <Ico name="drehen" size={20} />
                Drehen
              </button>
            )}
            {gewaehlt.tool === 'mass' && (
              <button type="button" className="sk-aktion" onClick={() => setBeschriften(sel)}>
                <Ico name="beschriftung" size={20} />
                Beschriftung
              </button>
            )}
            <button type="button" className="sk-aktion danger" onClick={() => commit(strokes.filter((_, i) => i !== sel))}>
              <Icon name="trash" size={20} />
              Löschen
            </button>
          </div>
        )}
      </div>

      <div className="editor-tools">
        {tool === 'symbol' && (
          <div className="sk-palette" role="group" aria-label="Symbole">
            {SKIZZEN_SYMBOLE.map((s) => (
              <button key={s.id} type="button" className={symbolId === s.id ? 'sk-symbol on' : 'sk-symbol'} aria-label={s.name} aria-pressed={symbolId === s.id} onClick={() => setSymbolId(s.id)}>
                <SymbolVorschau id={s.id} />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="toolgroup">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" className={tool === t.id ? 'tool on' : 'tool'} aria-label={t.label} aria-pressed={tool === t.id} onClick={() => waehleWerkzeug(t.id)}>
              <Ico name={t.icon} />
            </button>
          ))}
        </div>
        <div className="toolgroup">
          {widths.map((_, i) => (
            <button key={i} type="button" className={widthIdx === i ? 'tool on' : 'tool'} aria-label={`Strichstärke ${i + 1}`} aria-pressed={widthIdx === i} onClick={() => setWidthIdx(i)}>
              <span className="dot" style={{ width: 4 + i * 5, height: 4 + i * 5 }} />
            </button>
          ))}
        </div>
        <div className="toolgroup">
          {COLORS.map((c) => (
            <button key={c} type="button" className={color === c ? 'tool on' : 'tool'} aria-label={`Farbe ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}>
              <span className="swatch" style={{ background: c }} />
            </button>
          ))}
        </div>
      </div>

      {textAt && (
        <Sheet title="Text / Maß einfügen" onClose={() => setTextAt(null)}>
          <form className="form" onSubmit={addText}>
            <input name="text" autoFocus placeholder="z. B. 2,45 m oder DN100" autoComplete="off" />
            <div className="form-actions">
              <button type="submit" className="btn primary">
                Einfügen
              </button>
            </div>
          </form>
        </Sheet>
      )}

      {einstellungen && (
        <Sheet title="Raster und Maßstab" onClose={() => setEinstellungen(false)}>
          <div className="form sk-einst">
            <p className="sk-massstab-gross">{raster ? formatMassstab(eff) : 'Maßstab noch nicht gesetzt'}</p>
            <div className="sk-block">
              <button type="button" role="switch" aria-checked={!!raster?.sichtbar} className="sk-zeile" onClick={() => aendereRaster({ sichtbar: !raster?.sichtbar })}>
                <span>Raster anzeigen</span>
                <span className={raster?.sichtbar ? 'sk-schalter on' : 'sk-schalter'} aria-hidden="true" />
              </button>
              <button type="button" role="switch" aria-checked={!!raster?.einrasten} className="sk-zeile" onClick={() => aendereRaster({ einrasten: !raster?.einrasten })}>
                <span>Am Raster einrasten</span>
                <span className={raster?.einrasten ? 'sk-schalter on' : 'sk-schalter'} aria-hidden="true" />
              </button>
            </div>
            <div className="sk-gruppe">
              <h3>Rastergröße</h3>
              <div className="segmented" role="group" aria-label="Rastergröße">
                {RASTER_STUFEN.map((s) => (
                  <button key={s.id} type="button" className={stufeVon(eff, W, H) === s.id ? 'on' : ''} aria-pressed={stufeVon(eff, W, H) === s.id} onClick={() => setzeStufe(s.id)}>
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="sk-gruppe">
              <h3>Maßstab: 1 Kästchen entspricht</h3>
              <div className="chips">
                {MASSSTAB_WERTE.map((m) => (
                  <button key={m} type="button" className={Math.abs(eff.meterProZelle - m) < 1e-9 ? 'chip on' : 'chip'} aria-pressed={Math.abs(eff.meterProZelle - m) < 1e-9} onClick={() => aendereRaster({ meterProZelle: m })}>
                    {formatMeterWert(m)}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setEinstellungen(false);
                  setKalibAktiv(true);
                  setSel(null);
                }}
              >
                Aus bekannter Länge kalibrieren
              </button>
              <p className="muted">Zieht man eine Linie über eine bekannte Strecke (z. B. eine Türbreite im Foto), rechnet die App den Maßstab daraus.</p>
            </div>
            <div className="form-actions">
              <button type="button" className="btn primary" onClick={() => setEinstellungen(false)}>
                Schließen
              </button>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  setEinstellungen(false);
                  void remove();
                }}
              >
                Skizze löschen
              </button>
            </div>
          </div>
        </Sheet>
      )}

      {kalibStrecke !== null && (
        <Sheet
          title="Länge der Linie"
          onClose={() => {
            setKalibStrecke(null);
            setKalibAktiv(false);
            abbrechen();
          }}
        >
          <form className="form" onSubmit={kalibrierenUebernehmen}>
            <p className="muted">Wie lang ist die gezogene Strecke in Wirklichkeit?</p>
            <input name="laenge" autoFocus inputMode="decimal" placeholder="z. B. 0,85 m oder 85 cm" autoComplete="off" aria-label="Echte Länge" />
            {kalibFehler && <p className="warnbox">{kalibFehler}</p>}
            <div className="form-actions">
              <button type="submit" className="btn primary">
                Maßstab übernehmen
              </button>
            </div>
          </form>
        </Sheet>
      )}

      {beschriften !== null && strokes[beschriften] && (
        <Sheet title="Beschriftung der Bemaßung" onClose={() => setBeschriften(null)}>
          <form className="form" onSubmit={(e) => beschriftungUebernehmen(e)}>
            <input name="beschriftung" autoFocus defaultValue={kalibBeschr} maxLength={40} placeholder="z. B. 2,47 m" autoComplete="off" aria-label="Beschriftung" />
            <p className="muted">Eigene Beschriftung ersetzt die berechnete Länge, zum Beispiel für einen gemessenen Wert.</p>
            <div className="form-actions">
              <button type="submit" className="btn primary">
                Übernehmen
              </button>
              <button type="button" className="btn" onClick={(e) => beschriftungUebernehmen(e as unknown as FormEvent<HTMLFormElement>, true)}>
                Automatisch
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  );
}
