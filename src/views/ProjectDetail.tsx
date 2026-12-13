import { useRef, useState, type ChangeEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteProject, getSetting, setSetting, type Expense, type Project, type RunningTimer, type TimeEntry } from '../db';
import { go, type Tab } from '../lib/router';
import { abrechnung } from '../lib/abrechnung';
import { fotosSpeichern } from '../lib/fotos';
import { fmtEuro, fmtHours, hhmm } from '../lib/util';
import { Header, Icon } from '../components/ui';
import TimeTab from './TimeTab';
import MaterialTab from './MaterialTab';
import ExpenseTab from './ExpenseTab';
import NotesTab from './NotesTab';
import PhotosTab from './PhotosTab';
import SketchTab from './SketchTab';
import ProtocolTab from './ProtocolTab';

const TAB_DEF: { id: Tab; label: string; icon: string }[] = [
  { id: 'uebersicht', label: 'Übersicht', icon: 'info' },
  { id: 'stunden', label: 'Stunden', icon: 'clock' },
  { id: 'material', label: 'Material', icon: 'box' },
  { id: 'notizen', label: 'Notizen', icon: 'note' },
  { id: 'fotos', label: 'Fotos', icon: 'camera' },
  { id: 'skizzen', label: 'Skizzen', icon: 'pencil' },
  { id: 'protokolle', label: 'Protokolle', icon: 'clipboard' },
];

export default function ProjectDetail({ id, tab }: { id: string; tab: Tab }) {
  // „Auslagen“ hat keinen eigenen Tab (die Leiste ist voll), sondern liegt im Bereich Material.
  const aktiv = (t: Tab) => t === tab || (t === 'material' && tab === 'auslagen');
  // null = geladen, aber nicht vorhanden; undefined = lädt noch
  const project = useLiveQuery(async () => (await db.projects.get(id)) ?? null, [id]);

  if (project === undefined) return null;
  if (project === null) return <Header title="Baustelle nicht gefunden" back="/" />;

  return (
    <>
      <Header title={project.name} subtitle={project.kunde || undefined} back="/" />
      <nav className="tabbar no-print" aria-label="Bereiche">
        {TAB_DEF.map((t) => (
          <a key={t.id} href={`#/p/${id}/${t.id}`} className={aktiv(t.id) ? 'on' : ''} aria-current={aktiv(t.id) ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </a>
        ))}
      </nav>
      <div className="scroll page">
        {tab === 'uebersicht' && <Overview project={project} />}
        {tab === 'stunden' && <TimeTab project={project} />}
        {tab === 'material' && <MaterialTab project={project} />}
        {tab === 'auslagen' && <ExpenseTab project={project} />}
        {tab === 'notizen' && <NotesTab project={project} />}
        {tab === 'fotos' && <PhotosTab project={project} />}
        {tab === 'skizzen' && <SketchTab project={project} />}
        {tab === 'protokolle' && <ProtocolTab project={project} />}
      </div>
    </>
  );
}

function Overview({ project }: { project: Project }) {
  const id = project.id;
  const stats = useLiveQuery(async () => {
    const [times, material, noteList, photos, sketches] = await Promise.all([
      db.times.where('projectId').equals(id).toArray(),
      db.materials.where('projectId').equals(id).count(),
      db.notes.where('projectId').equals(id).toArray(),
      db.photos.where('projectId').equals(id).count(),
      db.sketches.where('projectId').equals(id).count(),
    ]);
    const minuten = times.reduce((s, t) => s + t.minuten, 0);
    const regie = times.filter((t) => t.regie).reduce((s, t) => s + t.minuten, 0);
    const abger = times.filter((t) => t.abgerechnet).reduce((s, t) => s + t.minuten, 0);
    const offen = noteList.filter((n) => n.todo && !n.done).length;
    return { minuten, regie, abger, material, notes: noteList.length, offen, photos, sketches };
  }, [id]);

  const daten = useLiveQuery(async () => {
    const [times, expenses] = await Promise.all([db.times.where('projectId').equals(id).toArray(), db.expenses.where('projectId').equals(id).toArray()]);
    return { times, expenses };
  }, [id]);

  const timer = useLiveQuery(() => getSetting<RunningTimer | null>('timer', null), []);
  const done = project.status === 'abgeschlossen';
  const kamera = useRef<HTMLInputElement>(null);
  const [fotoStatus, setFotoStatus] = useState<'' | 'laeuft' | 'ok' | 'fehler'>('');

  /** Gleiche Speicherlogik wie der Fotos-Reiter (src/lib/fotos.ts). */
  async function fotoAufgenommen(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    setFotoStatus('laeuft');
    let r = { gespeichert: 0, fehlgeschlagen: files.length };
    try {
      r = await fotosSpeichern(id, files);
    } catch {
      /* unten als Fehler angezeigt */
    }
    // Teilerfolg nicht als Erfolg verkaufen.
    const ok = r.gespeichert > 0 && r.fehlgeschlagen === 0;
    setFotoStatus(ok ? 'ok' : 'fehler');
    // Die Bestätigung verschwindet von selbst; ein Fehler bleibt stehen, bis man es erneut versucht.
    if (ok) window.setTimeout(() => setFotoStatus((s) => (s === 'ok' ? '' : s)), 4000);
  }

  /** Baustelle und alle offenen Einträge gemeinsam, damit sich die Anzeige nicht widerspricht. */
  async function alsAbgerechnetMarkieren() {
    // Frisch aus der DB, nicht aus der Live-Abfrage (die ist beim ersten Render noch leer).
    const zeiten = await db.times.where('projectId').equals(id).filter((t) => !t.abgerechnet).toArray();
    const auslagen = await db.expenses.where('projectId').equals(id).filter((a) => !a.abgerechnet).toArray();
    if (zeiten.length + auslagen.length > 0) {
      if (!window.confirm(offenFrage('Baustelle und alles Offene als abgerechnet markieren?', zeiten, auslagen, project.stundensatzCent))) return;
    }
    await db.transaction('rw', db.projects, db.times, db.expenses, async () => {
      const now = Date.now();
      await db.projects.update(id, { abgerechnet: true, updatedAt: now });
      // Genau die Einträge, die in der Rückfrage gezählt wurden – nichts, was inzwischen dazugekommen ist.
      // updatedAt der Zeiten stempelt der Änderungsverfolgungs-Hook (TimeEntry hat kein Feld im Typ).
      for (const t of zeiten) await db.times.update(t.id, { abgerechnet: true });
      for (const a of auslagen) await db.expenses.update(a.id, { abgerechnet: true, updatedAt: now });
    });
  }

  async function remove() {
    if (!window.confirm(`Baustelle „${project.name}“ mit ALLEN Stunden, Materialien, Notizen, Fotos und Skizzen endgültig löschen?`)) return;
    await deleteProject(id);
    go('/', true);
  }

  return (
    <>
      {/* Zeit und Foto mit einem Tipp, ohne erst einen Reiter zu öffnen. */}
      {!done && (
        <div className="schnell">
          {timer === null && (
            <button type="button" className="btn primary start-zeit" onClick={() => setSetting('timer', { projectId: id, start: Date.now() })}>
              <Icon name="play" size={18} /> Zeit starten
            </button>
          )}
          <button type="button" className="btn foto-knopf" onClick={() => kamera.current?.click()} disabled={fotoStatus === 'laeuft'}>
            <Icon name="camera" size={18} /> Foto
          </button>
          <input ref={kamera} type="file" accept="image/*" capture="environment" hidden onChange={fotoAufgenommen} />
        </div>
      )}
      {fotoStatus === 'laeuft' && <p className="calc" role="status">Foto wird gespeichert …</p>}
      {fotoStatus === 'ok' && (
        <p className="okbox" role="status">
          Foto gespeichert.{' '}
          <a className="inline-link" href={`#/p/${id}/fotos`}>
            Zu den Fotos
          </a>
        </p>
      )}
      {fotoStatus === 'fehler' && (
        <p className="error" role="alert">
          Nicht jedes Foto konnte gespeichert werden (Format nicht lesbar, Datei zu groß oder Speicher voll).
        </p>
      )}
      {timer?.projectId === id && (
        <a className="card timer running" href={`#/p/${id}/stunden`}>
          <div>
            <strong>Zeit läuft seit {hhmm(new Date(timer.start))} Uhr</strong>
            <span className="muted">Zum Stoppen antippen</span>
          </div>
          <Icon name="chevron" size={18} />
        </a>
      )}
      <div className="stats">
        <a className="stat" href={`#/p/${id}/stunden`}>
          <span className="num">{fmtHours(stats?.minuten ?? 0)}</span>
          <span>Stunden{stats?.regie ? ` · davon ${fmtHours(stats.regie)} Regie` : ''}{stats?.abger ? ` · offen ${fmtHours(stats.minuten - stats.abger)}` : ''}</span>
        </a>
        <a className="stat" href={`#/p/${id}/material`}>
          <span className="num">{stats?.material ?? 0}</span>
          <span>Materialpositionen</span>
        </a>
        <a className="stat" href={`#/p/${id}/notizen`}>
          <span className="num">{stats?.notes ?? 0}</span>
          <span>Notizen{stats?.offen ? ` · ${stats.offen} offen` : ''}</span>
        </a>
        <a className="stat" href={`#/p/${id}/fotos`}>
          <span className="num">{(stats?.photos ?? 0) + (stats?.sketches ?? 0)}</span>
          <span>Fotos & Skizzen</span>
        </a>
      </div>

      <div className="uebersicht-spalten">
        <AbrechnungsKarte project={project} times={daten?.times ?? []} expenses={daten?.expenses ?? []} />
        <Stammdaten project={project} done={done} teilsOffen={!!project.abgerechnet && !!daten && (daten.times.some((t) => !t.abgerechnet) || daten.expenses.some((a) => !a.abgerechnet))} />
      </div>

      <a className="btn primary" href={`#/p/${id}/bericht`}>
        Bericht / PDF / Export
      </a>

      <ul className="rows card aktionen">
        <li>
          <a className="row" href={`#/p/${id}/bearbeiten`}>
            <span className="row-main">Stammdaten bearbeiten</span>
          </a>
        </li>
        {done && (
          <li>
            <button type="button" className="row" onClick={project.abgerechnet ? () => db.projects.update(id, { abgerechnet: false, updatedAt: Date.now() }) : alsAbgerechnetMarkieren}>
              <span className="row-main">{project.abgerechnet ? 'Abrechnung zurücknehmen' : 'Als abgerechnet markieren'}</span>
            </button>
          </li>
        )}
        <li>
          <button type="button" className="row" onClick={() => db.projects.update(id, { status: done ? 'aktiv' : 'abgeschlossen', updatedAt: Date.now() })}>
            <span className="row-main">{done ? 'Wieder aktivieren' : 'Baustelle abschließen'}</span>
          </button>
        </li>
      </ul>
      <ul className="rows card aktionen">
        <li>
          <button type="button" className="row danger" onClick={remove}>
            <span className="row-main">Baustelle löschen</span>
          </button>
        </li>
      </ul>
    </>
  );
}

/** Kennzeichen und Kontaktdaten der Baustelle. */
function Stammdaten({ project, done, teilsOffen }: { project: Project; done: boolean; teilsOffen: boolean }) {
  return (
    <section className="card block">
      <dl className="facts">
        <dt>Status</dt>
        <dd>
          <span className={`chip ${done ? '' : 'on'}`}>{done ? 'Abgeschlossen' : 'Aktiv'}</span>{' '}
          {done && (
              <span className={project.abgerechnet && !teilsOffen ? 'chip' : 'chip warn'}>
                {!project.abgerechnet ? 'Rechnung offen' : teilsOffen ? 'teils offen' : 'abgerechnet'}
              </span>
            )}
        </dd>
        {project.kunde && (<><dt>Kunde</dt><dd>{project.kunde}</dd></>)}
        {(project.ansprechpartner || project.telefon) && (
          <>
            <dt>Kontakt</dt>
            <dd>
              {project.ansprechpartner}
              {project.ansprechpartner && project.telefon ? ' · ' : ''}
              {project.telefon && (
                <a href={`tel:${project.telefon.replace(/[^\d+]/g, '')}`} className="inline-link">
                  <Icon name="phone" size={16} /> {project.telefon}
                </a>
              )}
            </dd>
          </>
        )}
        {project.auftragsnr && (<><dt>Auftragsnr.</dt><dd>{project.auftragsnr}</dd></>)}
        {project.adresse && (
          <>
            <dt>Adresse</dt>
            <dd>
              <a href={`https://maps.apple.com/?q=${encodeURIComponent(project.adresse)}`} target="_blank" rel="noreferrer" className="inline-link">
                <Icon name="pin" size={16} /> {project.adresse}
              </a>
            </dd>
          </>
        )}
        {project.beschreibung && (<><dt>Beschreibung</dt><dd className="pre">{project.beschreibung}</dd></>)}
      </dl>
    </section>
  );
}

/** Offene und bereits abgerechnete Beträge. Kleinunternehmer: Beträge wie erfasst, keine Steuerzeilen. */
function AbrechnungsKarte({ project, times, expenses }: { project: Project; times: TimeEntry[]; expenses: Expense[] }) {
  const id = project.id;
  const satz = project.stundensatzCent;
  const offen = abrechnung(times, expenses, satz, { status: 'offen' });
  const fertig = abrechnung(times, expenses, satz, { status: 'abgerechnet' });
  const offeneZeiten = times.filter((t) => !t.abgerechnet);
  const offeneAuslagen = expenses.filter((e) => !e.abgerechnet);
  const nichtsOffen = offeneZeiten.length === 0 && offeneAuslagen.length === 0;
  const betrag = (b: ReturnType<typeof abrechnung>) => (b.summeCent === null ? `${fmtHours(b.minuten)} + ${fmtEuro(b.auslagenCent)}` : fmtEuro(b.summeCent));

  async function alleMarkieren() {
    const frage = offenFrage('Alles Offene als abgerechnet markieren?', offeneZeiten, offeneAuslagen, satz);
    if (!window.confirm(frage)) return;
    await db.transaction('rw', db.times, db.expenses, async () => {
      const now = Date.now();
      for (const t of offeneZeiten) await db.times.update(t.id, { abgerechnet: true });
      for (const a of offeneAuslagen) await db.expenses.update(a.id, { abgerechnet: true, updatedAt: now });
    });
  }

  return (
    <section className="card block abrechnung" aria-label="Abrechnung">
      <h2>Abrechnung</h2>
      <dl className="facts">
        <dt>Offen: Stunden</dt>
        <dd className="num">
          {fmtHours(offen.minuten)}
          {offen.stundenCent !== null ? ` · ${fmtEuro(offen.stundenCent)}` : ''}
        </dd>
        <dt>Offen: Auslagen</dt>
        <dd className="num">{fmtEuro(offen.auslagenCent)}</dd>
        {offen.summeCent !== null && (
          <>
            <dt className="summe">Summe offen</dt>
            <dd className="num summe" data-testid="summe-offen">
              {fmtEuro(offen.summeCent)}
            </dd>
          </>
        )}
      </dl>
      {project.status === 'abgeschlossen' && project.abgerechnet && !nichtsOffen && (
        <p className="warnbox" role="alert" data-testid="teils-offen">
          Baustelle ist als abgerechnet markiert, aber {fmtHours(offen.minuten)}
          {offen.summeCent !== null ? ` / ${fmtEuro(offen.summeCent)}` : offen.auslagenCent > 0 ? ` / ${fmtEuro(offen.auslagenCent)} Auslagen` : ''} sind noch offen.
        </p>
      )}
      {satz === undefined && offeneZeiten.length > 0 && (
        <p className="warnbox">
          Ohne Stundensatz lassen sich die Stunden nicht in Euro rechnen.{' '}
          <a className="inline-link" href={`#/p/${id}/bearbeiten`}>
            Stundensatz festlegen
          </a>
        </p>
      )}
      <p className="muted num" data-testid="bereits-abgerechnet">
        Bereits abgerechnet: {betrag(fertig)}
      </p>
      {/* Nur sichtbar, wenn etwas offen ist: ein ausgegrauter Knopf hilft niemandem. */}
      {!nichtsOffen && (
        <button type="button" className="btn" onClick={alleMarkieren}>
          Alles Offene als abgerechnet markieren
        </button>
      )}
    </section>
  );
}

/** Rückfrage-Text mit Anzahl, Stunden und Betrag der offenen Einträge. */
function offenFrage(titel: string, zeiten: TimeEntry[], auslagen: Expense[], satz: number | undefined): string {
  const offen = abrechnung(zeiten, auslagen, satz);
  return (
    `${titel}\n\n${zeiten.length} Stundeneinträge (${fmtHours(offen.minuten)}${offen.stundenCent !== null ? `, ${fmtEuro(offen.stundenCent)}` : ''})` +
    `\n${auslagen.length} Auslagen (${fmtEuro(offen.auslagenCent)})` +
    (offen.summeCent !== null ? `\nSumme: ${fmtEuro(offen.summeCent)}` : '')
  );
}
