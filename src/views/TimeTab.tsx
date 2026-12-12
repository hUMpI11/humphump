import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_PROFIL, DEFAULT_RUNDUNG, getSetting, setSetting, touchProject, type Profil, type Project, type RunningTimer, type TimeEntry } from '../db';
import { STANDARD_GEWERK, vorschlaege } from '../gewerke';
import { filterTimes, fmtDate, fmtHours, fmtNumber, groupByDate, groupTimes, hhmm, isoDate, minutesBetween, parseDecimal, pauseVorschlag, roundDate, sumMinuten, uid, type Abrechnung, type Reihenfolge } from '../lib/util';
import { eigeneTaetigkeiten, merge } from '../lib/history';
import { useLock } from '../lib/useLock';
import { Empty, Fab, Field, FormActions, Icon, Sheet } from '../components/ui';

type Draft = Partial<TimeEntry>;

/** Läuft ein Timer länger, wurde er ziemlich sicher vergessen. */
const VERGESSEN_MS = 14 * 3_600_000;

type Modus = 'tage' | 'wochen' | 'monate';
interface Ansicht {
  modus: Modus;
  reihenfolge: Reihenfolge;
}
const ANSICHT_STANDARD: Ansicht = { modus: 'tage', reihenfolge: 'neu' };
const MODI: { id: Modus; label: string }[] = [
  { id: 'tage', label: 'Tage' },
  { id: 'wochen', label: 'Wochen' },
  { id: 'monate', label: 'Monate' },
];

const eintraege = (n: number) => `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}`;

function seit(start: number): string {
  const d = new Date(start);
  return isoDate(d) === isoDate() ? `seit ${hhmm(d)} Uhr` : `seit ${fmtDate(isoDate(d))}, ${hhmm(d)} Uhr`;
}

export default function TimeTab({ project }: { project: Project }) {
  const entries = useLiveQuery(() => db.times.where('projectId').equals(project.id).toArray(), [project.id]);
  const profil = useLiveQuery(() => getSetting<Profil>('profil', DEFAULT_PROFIL), []);
  const timer = useLiveQuery(() => getSetting<RunningTimer | null>('timer', null), []);
  const timerProject = useLiveQuery(async () => (timer ? ((await db.projects.get(timer.projectId)) ?? null) : null), [timer?.projectId]);
  const gespeichert = useLiveQuery(() => getSetting<Partial<Ansicht>>('stundenAnsicht', {}), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  // Suche und Filter werden bewusst nicht gemerkt.
  const [suche, setSuche] = useState('');
  const [nurRegie, setNurRegie] = useState(false);
  const [abrechnung, setAbrechnung] = useState<Abrechnung>('alle');
  const [aufgeklappt, setAufgeklappt] = useState<Record<string, boolean>>({});
  const lock = useLock();

  // undefined = lädt noch. Alles andere (auch ein kaputter gespeicherter Wert wie null) fällt auf den Standard zurück,
  // damit der Stunden-Reiter nie leer bleibt.
  const g0: Partial<Ansicht> = gespeichert && typeof gespeichert === 'object' ? gespeichert : {};
  const ansicht: Ansicht | null =
    gespeichert === undefined
      ? null
      : {
          modus: MODI.find((m) => m.id === g0.modus)?.id ?? ANSICHT_STANDARD.modus,
          reihenfolge: g0.reihenfolge === 'alt' ? 'alt' : 'neu',
        };
  const alle = entries ?? [];
  const filterAktiv = suche.trim() !== '' || nurRegie || abrechnung !== 'alle';
  const gezeigt = filterTimes(alle, { suche, nurRegie, abrechnung });
  const minOffen = sumMinuten(alle.filter((e) => !e.abgerechnet));
  const gruppen = ansicht && ansicht.modus !== 'tage' ? groupTimes(gezeigt, ansicht.modus, ansicht.reihenfolge) : [];
  const neuesterKey = gruppen.reduce((m, g) => (g.key > m ? g.key : m), '');
  const zuruecksetzen = () => {
    setSuche('');
    setNurRegie(false);
    setAbrechnung('alle');
  };

  const runningHere = timer?.projectId === project.id;
  const total = (entries ?? []).reduce((s, e) => s + e.minuten, 0);

  async function stopTimer() {
    if (!timer) return;
    // Abgerechnet wird in der Praxis in Viertelstunden – daher runden (einstellbar).
    const step = profil?.rundung ?? DEFAULT_RUNDUNG;
    const start = roundDate(new Date(timer.start), step);
    if (Date.now() - timer.start > VERGESSEN_MS) {
      // Über Nacht vergessen zu stoppen: kein Ende raten, sondern nachfragen.
      setDraft({ datum: isoDate(start), von: hhmm(start), bis: '', pauseMin: 0 });
      return;
    }
    let end = roundDate(new Date(), step);
    if (end <= start) end = new Date(start.getTime() + Math.max(step, 1) * 60_000);
    const brutto = (end.getTime() - start.getTime()) / 60_000;
    // Timer bleibt gespeichert, bis der Eintrag wirklich gesichert ist (siehe onSaved).
    setDraft({ datum: isoDate(start), von: hhmm(start), bis: hhmm(end), pauseMin: pauseVorschlag(brutto) });
  }

  /** Setzt „abgerechnet“ für alle betroffenen Einträge in einer Transaktion – nach Rückfrage mit Anzahl und Summe. */
  async function markieren(liste: TimeEntry[], abgerechnet: boolean, wo: string) {
    const ziel = liste.filter((e) => !!e.abgerechnet !== abgerechnet);
    if (!ziel.length) return;
    const frage = abgerechnet
      ? `${wo}: ${eintraege(ziel.length)} (${fmtHours(sumMinuten(ziel))}) als abgerechnet markieren?`
      : `${wo}: ${eintraege(ziel.length)} (${fmtHours(sumMinuten(ziel))}) wieder als offen markieren?`;
    if (!window.confirm(frage)) return;
    await lock(async () => {
      await db.transaction('rw', db.times, db.projects, async () => {
        for (const e of ziel) await db.times.update(e.id, { abgerechnet: abgerechnet || undefined });
        await touchProject(project.id);
      });
    });
  }

  const eintrag = (e: TimeEntry) => (
    <li key={e.id}>
      <button type="button" className="row" onClick={() => setDraft(e)}>
        <span className="row-main">
          <strong>{e.taetigkeit || 'Ohne Tätigkeitsangabe'}</strong>
          <span className="muted">
            {[e.mitarbeiter, e.von && e.bis ? `${e.von}–${e.bis}${e.pauseMin ? ` (${e.pauseMin} min Pause)` : ''}` : '', e.fahrtKm ? `${fmtNumber(e.fahrtKm, 1)} km` : '']
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        <span className="row-side">
          {e.regie && <span className="chip warn">Regie</span>}
          {e.abgerechnet && <span className="chip billed">abgerechnet</span>}
          <span className="num">{fmtHours(e.minuten)}</span>
        </span>
      </button>
    </li>
  );

  const tage = (liste: TimeEntry[]) =>
    groupByDate(liste, ansicht?.reihenfolge ?? 'neu').map(([datum, list]) => (
      <section key={datum} className="group">
        <h3>
          <span>{fmtDate(datum)}</span>
          <span className="num">{fmtHours(sumMinuten(list))}</span>
        </h3>
        <ul className="rows card">{list.map(eintrag)}</ul>
      </section>
    ));

  return (
    <>
      <div className={`timer card ${runningHere ? 'running' : ''}`}>
        {runningHere && timer ? (
          <>
            <div>
              <strong>Zeit läuft</strong>
              <span className="muted">
                {seit(timer.start)} · <Elapsed since={timer.start} />
                {Date.now() - timer.start > VERGESSEN_MS && ' · vergessen zu stoppen?'}
              </span>
            </div>
            <button type="button" className="btn danger" onClick={stopTimer}>
              <Icon name="stop" size={18} /> Stopp
            </button>
          </>
        ) : timer ? (
          <div>
            <strong>Zeit läuft auf anderer Baustelle</strong>
            <span className="muted">
              <a className="inline-link" href={`#/p/${timer.projectId}/stunden`}>
                {timerProject?.name ?? 'Baustelle öffnen'}
              </a>
            </span>
          </div>
        ) : (
          <>
            <div>
              <strong>Zeiterfassung</strong>
              <span className="muted">Gesamt: {fmtHours(total)}</span>
            </div>
            <button type="button" className="btn primary" onClick={() => setSetting('timer', { projectId: project.id, start: Date.now() })}>
              <Icon name="play" size={18} /> Start
            </button>
          </>
        )}
      </div>

      {entries && entries.length === 0 && <Empty icon="clock" title="Noch keine Stunden" text="Mit „Start“ die Zeit mitlaufen lassen oder über + nachträglich eintragen." />}

      {alle.length > 0 && ansicht && (
        <div className="zeit-steuerung">
          <div className="zeit-zeile">
            <div className="segmented" role="group" aria-label="Gliederung">
              {MODI.map((m) => (
                <button key={m.id} type="button" className={ansicht.modus === m.id ? 'on' : ''} aria-pressed={ansicht.modus === m.id} onClick={() => setSetting('stundenAnsicht', { ...ansicht, modus: m.id })}>
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn zeit-sort"
              aria-label={ansicht.reihenfolge === 'neu' ? 'Sortierung: neueste zuerst. Umschalten auf älteste zuerst' : 'Sortierung: älteste zuerst. Umschalten auf neueste zuerst'}
              onClick={() => setSetting('stundenAnsicht', { ...ansicht, reihenfolge: ansicht.reihenfolge === 'neu' ? 'alt' : 'neu' })}
            >
              {ansicht.reihenfolge === 'neu' ? 'Neueste ↓' : 'Älteste ↑'}
            </button>
          </div>
          <div className="zeit-zeile">
            <input type="search" className="zeit-suche" aria-label="Stunden durchsuchen" placeholder="Suchen …" value={suche} onChange={(e) => setSuche(e.target.value)} />
            <select className="zeit-status" aria-label="Abrechnungsstatus" value={abrechnung} onChange={(e) => setAbrechnung(e.target.value as Abrechnung)}>
              <option value="alle">Alle</option>
              <option value="offen">Offen</option>
              <option value="abgerechnet">Abgerechnet</option>
            </select>
            <button type="button" className={nurRegie ? 'chip on zeit-regie' : 'chip zeit-regie'} aria-pressed={nurRegie} onClick={() => setNurRegie(!nurRegie)}>
              Nur Regie
            </button>
          </div>
          <p className="zeit-summe">
            Offen: <strong>{fmtHours(minOffen)}</strong> · Abgerechnet: <strong>{fmtHours(total - minOffen)}</strong>
          </p>
          {filterAktiv && (
            <p className="zeit-summe" role="status">
              Auswahl: <strong>{fmtHours(sumMinuten(gezeigt))}</strong> von {fmtHours(total)}
            </p>
          )}
        </div>
      )}

      {ansicht && alle.length > 0 && gezeigt.length === 0 && (
        <div className="empty">
          <h3>Keine Treffer</h3>
          <p>Zu dieser Suche und diesen Filtern gibt es keine Stunden.</p>
          <button type="button" className="btn" onClick={zuruecksetzen}>
            Filter zurücksetzen
          </button>
        </div>
      )}

      {ansicht?.modus === 'tage' && tage(gezeigt)}
      {ansicht && ansicht.modus !== 'tage' &&
        gruppen.map((g) => {
          const key = `${ansicht.modus}:${g.key}`;
          const offen = aufgeklappt[key] ?? g.key === neuesterKey;
          const alleAbgerechnet = g.items.every((e) => e.abgerechnet);
          return (
            <section key={key} className="zeit-gruppe card">
              <button type="button" className="zeit-kopf" aria-expanded={offen} aria-controls={`zg-${key}`} onClick={() => setAufgeklappt({ ...aufgeklappt, [key]: !offen })}>
                <span className={offen ? 'zeit-pfeil open' : 'zeit-pfeil'} aria-hidden="true" />
                <span className="zeit-kopf-text">
                  <strong>{g.label}</strong>
                  <span className="muted">{eintraege(g.anzahl)}</span>
                </span>
                <span className="num">{fmtHours(g.minuten)}</span>
              </button>
              <button type="button" className="zeit-aktion" aria-label={`${g.label}: ${alleAbgerechnet ? 'wieder öffnen' : 'als abgerechnet markieren'}`} onClick={() => markieren(g.items, !alleAbgerechnet, filterAktiv ? `${g.label}, nur die angezeigte Auswahl` : g.label)}>
                {alleAbgerechnet ? 'wieder öffnen' : 'als abgerechnet markieren'}
              </button>
              {offen && (
                <div id={`zg-${key}`} className="zeit-inhalt">
                  {tage(g.items)}
                </div>
              )}
            </section>
          );
        })}

      {ansicht && gezeigt.some((e) => !e.abgerechnet) && (
        <button type="button" className="btn zeit-sammel" onClick={() => markieren(gezeigt, true, filterAktiv ? 'Alle offenen Stunden der aktuellen Auswahl (auch in zugeklappten Abschnitten)' : 'Alle offenen Stunden dieser Baustelle (auch in zugeklappten Abschnitten)')}>
          Alle angezeigten offenen Stunden als abgerechnet markieren
        </button>
      )}

      <Fab label="Stunden eintragen" onClick={() => setDraft({})} />
      {draft && profil && (
        <TimeForm
          project={project}
          draft={draft}
          defaultName={profil.name || [...(entries ?? [])].sort((a, b) => b.createdAt - a.createdAt).find((e) => e.mitarbeiter)?.mitarbeiter || ''}
          mitarbeiter={[...new Set((entries ?? []).map((e) => e.mitarbeiter).filter(Boolean))]}
          onClose={() => setDraft(null)}
          onSaved={async () => {
            // Kam der Entwurf vom Timer (keine id), ist der Timer damit erledigt.
            if (!draft.id && draft.von && runningHere) await db.settings.delete('timer');
            setDraft(null);
          }}
        />
      )}
    </>
  );
}

function Elapsed({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, []);
  return <>{fmtHours(Math.max(0, Math.floor((Date.now() - since) / 60_000)))}</>;
}

function TimeForm({ project, draft, defaultName, mitarbeiter, onClose, onSaved }: { project: Project; draft: Draft; defaultName: string; mitarbeiter: string[]; onClose: () => void; onSaved: () => void }) {
  const [datum, setDatum] = useState(draft.datum ?? isoDate());
  const [name, setName] = useState(draft.mitarbeiter ?? defaultName);
  const [von, setVon] = useState(draft.von ?? '');
  const [bis, setBis] = useState(draft.bis ?? '');
  const [pause, setPause] = useState(String(draft.pauseMin ?? 0));
  const [stunden, setStunden] = useState(draft.minuten && !(draft.von && draft.bis) ? String(draft.minuten / 60).replace('.', ',') : '');
  const [taetigkeit, setTaetigkeit] = useState(draft.taetigkeit ?? '');
  // Vorhandene Einträge behalten ihren gespeicherten Wert, neue sind Elektro.
  const gewerk = draft.gewerk ?? STANDARD_GEWERK;
  const [regie, setRegie] = useState(draft.regie ?? false);
  const [abgerechnet, setAbgerechnet] = useState(draft.abgerechnet ?? false);
  const [km, setKm] = useState(draft.fahrtKm ? String(draft.fahrtKm).replace('.', ',') : '');
  // undefined = lädt noch: Chips erst zeigen, wenn die eigenen Vorschläge feststehen, damit sie nicht unter dem Finger umspringen.
  const eigeneGeladen = useLiveQuery(() => eigeneTaetigkeiten(), []);
  const eigene = eigeneGeladen ?? [];
  const fromTimer = !draft.id && !!draft.von;
  const [alleVorschlaege, setAlleVorschlaege] = useState(false);
  const vorschlagsliste = merge(eigene, vorschlaege(STANDARD_GEWERK).taetigkeiten, (t) => t);
  const lock = useLock();

  const pauseMin = Math.max(0, Math.round(parseDecimal(pause) || 0));
  const fromClock = von && bis ? minutesBetween(von, bis, pauseMin) : null;
  const minuten = fromClock ?? Math.round((parseDecimal(stunden) || 0) * 60);
  const valid = datum !== '' && minuten > 0 && minuten <= 24 * 60;

  const build = (forDate: string) => {
    const usesClock = fromClock !== null;
    return {
      datum: forDate,
      mitarbeiter: name.trim(),
      von: usesClock ? von : '',
      bis: usesClock ? bis : '',
      pauseMin: usesClock ? pauseMin : 0,
      minuten,
      taetigkeit: taetigkeit.trim(),
      gewerk,
      regie,
      abgerechnet: abgerechnet || undefined,
      fahrtKm: Math.max(0, parseDecimal(km) || 0) || undefined,
    };
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    await lock(async () => {
      const data = build(datum);
      if (draft.id) await db.times.update(draft.id, data);
      else await db.times.add({ ...data, id: uid(), projectId: project.id, createdAt: Date.now() });
      await touchProject(project.id);
      onSaved();
    });
  }

  return (
    <Sheet title={draft.id ? 'Stunden bearbeiten' : 'Stunden eintragen'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="grid2">
          <Field label="Datum">
            <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} required />
          </Field>
          <Field label="Mitarbeiter">
            <input value={name} onChange={(e) => setName(e.target.value)} list="dl-mitarbeiter" autoComplete="off" />
          </Field>
        </div>
        <datalist id="dl-mitarbeiter">
          {mitarbeiter.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <div className="grid3">
          <Field label="Beginn">
            <input type="time" value={von} onChange={(e) => setVon(e.target.value)} />
          </Field>
          <Field label="Ende">
            <input type="time" value={bis} onChange={(e) => setBis(e.target.value)} />
          </Field>
          <Field label="Pause (min)">
            <input inputMode="numeric" value={pause} onChange={(e) => setPause(e.target.value)} disabled={!(von && bis)} />
          </Field>
        </div>
        {fromTimer && !bis && <p className="warnbox">Die Zeit läuft schon sehr lange – vermutlich wurde das Stoppen vergessen. Bitte das tatsächliche Ende eintragen oder die Zeit unten verwerfen.</p>}
        {fromClock !== null ? (
          <p className="calc">
            Arbeitszeit: <strong>{fmtHours(fromClock)}</strong>
            {fromTimer && <span className="muted"> · Zeiten gerundet, Pause vorgeschlagen – bitte prüfen</span>}
          </p>
        ) : (
          <Field label="… oder Stunden direkt" hint="Ohne Beginn/Ende, z. B. 7,5">
            <input inputMode="decimal" value={stunden} onChange={(e) => setStunden(e.target.value)} placeholder="0,00" />
          </Field>
        )}
        <Field label="Tätigkeit">
          <textarea rows={2} value={taetigkeit} onChange={(e) => setTaetigkeit(e.target.value)} placeholder="Was wurde gemacht?" />
        </Field>
        <div className="suggest">
          {eigeneGeladen && (alleVorschlaege ? vorschlagsliste : vorschlagsliste.slice(0, 8)).map((t) => (
            <button key={t} type="button" className="chip" onClick={() => setTaetigkeit((cur) => (cur.trim() ? `${cur.trim()}, ${t}` : t))}>
              {t}
            </button>
          ))}
          {eigeneGeladen && !alleVorschlaege && vorschlagsliste.length > 8 && (
            <button type="button" className="chip more" onClick={() => setAlleVorschlaege(true)}>
              mehr …
            </button>
          )}
        </div>
        <Field label="Gefahrene Kilometer (optional)" hint="Für die Abrechnung der Anfahrt.">
          <input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="0" />
        </Field>
        <label className="check">
          <input type="checkbox" checked={regie} onChange={(e) => setRegie(e.target.checked)} />
          <span>Regiearbeit (Zusatzleistung, gesondert abzurechnen)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={abgerechnet} onChange={(e) => setAbgerechnet(e.target.checked)} />
          <span>Bereits abgerechnet</span>
        </label>
        {draft.id && (
          <button
            type="button"
            className="btn"
            disabled={!valid}
            onClick={() =>
              lock(async () => {
                await db.times.add({ ...build(isoDate()), abgerechnet: undefined, id: uid(), projectId: project.id, createdAt: Date.now() });
                await touchProject(project.id);
                onClose();
              })
            }
          >
            Als neuen Eintrag für heute kopieren
          </button>
        )}
        {fromTimer && (
          <button
            type="button"
            className="btn danger"
            onClick={async () => {
              if (!window.confirm('Laufende Zeit verwerfen, ohne sie einzutragen?')) return;
              await db.settings.delete('timer');
              onClose();
            }}
          >
            Zeit verwerfen (z. B. versehentlich gestartet)
          </button>
        )}
        <FormActions disabled={!valid} onDelete={draft.id ? async () => { await db.times.delete(draft.id!); onClose(); } : undefined} />
      </form>
    </Sheet>
  );
}
