import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, EXPENSE_ARTEN, touchProject, type Expense, type ExpenseArt, type Project } from '../db';
import { loadImage, scaleImage } from '../lib/image';
import { go } from '../lib/router';
import { fmtDate, fmtEuro, groupByDate, isoDate, parseEuroCent, uid } from '../lib/util';
import { useLock } from '../lib/useLock';
import { BufferImg, Empty, Fab, Field, FormActions, Icon, Sheet } from '../components/ui';

/** Belegfotos werden wie Fotos verkleinert, damit der Speicher nicht vollläuft. */
const BELEG_MAX_EDGE = 1600;

const artLabel = (a: ExpenseArt) => EXPENSE_ARTEN.find((x) => x.id === a)?.label ?? a;

/** Umschalter Material | Auslagen oben in beiden Bereichen. Schaltflächen statt Links, damit der Tab „Material“ eindeutig bleibt. */
export function MaterialAuslagenUmschalter({ projectId, aktiv }: { projectId: string; aktiv: 'material' | 'auslagen' }) {
  return (
    <div className="segmented tabtools" role="group" aria-label="Material oder Auslagen">
      {(
        [
          ['material', 'Material'],
          ['auslagen', 'Auslagen'],
        ] as const
      ).map(([id, label]) => (
        <button key={id} type="button" className={aktiv === id ? 'on' : ''} aria-pressed={aktiv === id} onClick={() => aktiv !== id && go(`/p/${projectId}/${id}`)}>
          {label}
        </button>
      ))}
    </div>
  );
}

type Draft = Partial<Expense>;

export default function ExpenseTab({ project }: { project: Project }) {
  const entries = useLiveQuery(() => db.expenses.where('projectId').equals(project.id).toArray(), [project.id]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const liste = entries ?? [];
  const offen = liste.filter((e) => !e.abgerechnet).reduce((s, e) => s + e.betragCent, 0);
  const abger = liste.filter((e) => e.abgerechnet).reduce((s, e) => s + e.betragCent, 0);

  return (
    <>
      <MaterialAuslagenUmschalter projectId={project.id} aktiv="auslagen" />
      {liste.length > 0 && (
        <p className="auslagen-summe num" data-testid="auslagen-summe">
          Offen: {fmtEuro(offen)} · Abgerechnet: {fmtEuro(abger)}
        </p>
      )}
      {entries && entries.length === 0 && (
        <Empty icon="note" title="Noch keine Auslagen" text="Was du vorgestreckt hast, z. B. Dosenbohrer, Schaum oder einen Helfer: über + mit Betrag erfassen, auf Wunsch mit Foto vom Beleg." />
      )}
      {groupByDate(liste).map(([datum, list]) => (
        <section key={datum} className="group">
          <h3>
            <span>{fmtDate(datum)}</span>
            <span className="num">{fmtEuro(list.reduce((s, e) => s + e.betragCent, 0))}</span>
          </h3>
          <ul className="rows card">
            {list.map((a) => (
              <li key={a.id}>
                <button type="button" className="row" onClick={() => setDraft(a)}>
                  <span className="row-main">
                    <strong>{a.bezeichnung}</strong>
                    <span className="muted">{[a.lieferant, artLabel(a.art)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="row-side">
                    {a.beleg && (
                      <span className="beleg-symbol" role="img" aria-label="Beleg vorhanden">
                        <Icon name="note" size={18} />
                      </span>
                    )}
                    {a.regie && <span className="chip warn">Regie</span>}
                    {a.abgerechnet && <span className="chip billed">abgerechnet</span>}
                    <span className="num">{fmtEuro(a.betragCent)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Fab label="Auslage erfassen" onClick={() => setDraft({})} />
      {draft && <ExpenseForm project={project} draft={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

/** Zustand des Belegfotos im Formular: unverändert, entfernt oder neu aufgenommen. */
type Beleg = { art: 'bestehend' } | { art: 'keiner' } | { art: 'neu'; data: ArrayBuffer; mime: string };

function ExpenseForm({ project, draft, onClose }: { project: Project; draft: Draft; onClose: () => void }) {
  const [datum, setDatum] = useState(draft.datum ?? isoDate());
  const [bezeichnung, setBezeichnung] = useState(draft.bezeichnung ?? '');
  const [betrag, setBetrag] = useState(draft.betragCent !== undefined ? (draft.betragCent / 100).toFixed(2).replace('.', ',') : '');
  const [art, setArt] = useState<ExpenseArt>(draft.art ?? 'material');
  const [lieferant, setLieferant] = useState(draft.lieferant ?? '');
  const [regie, setRegie] = useState(draft.regie ?? false);
  const [abgerechnet, setAbgerechnet] = useState(draft.abgerechnet ?? false);
  const [beleg, setBeleg] = useState<Beleg>(draft.beleg ? { art: 'bestehend' } : { art: 'keiner' });
  const [fehler, setFehler] = useState('');
  const [busy, setBusy] = useState(false);
  const kamera = useRef<HTMLInputElement>(null);
  const mediathek = useRef<HTMLInputElement>(null);
  const lock = useLock();

  const gespeichert = useLiveQuery(() => (draft.id && draft.beleg ? db.blobs.get(`${draft.id}:beleg`) : undefined), [draft.id, draft.beleg]);
  const vorschlaege = useLiveQuery(async () => {
    const stat = new Map<string, { n: number; lieferant: string; art: ExpenseArt }>();
    await db.expenses.each((e) => {
      const cur = stat.get(e.bezeichnung);
      if (cur) cur.n++;
      else stat.set(e.bezeichnung, { n: 1, lieferant: e.lieferant, art: e.art });
    });
    return [...stat.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 40);
  }, []) ?? [];

  const cent = parseEuroCent(betrag);
  const betragOk = Number.isFinite(cent);
  const valid = bezeichnung.trim() !== '' && betragOk && datum !== '';
  const q = bezeichnung.trim().toLowerCase();
  const treffer = vorschlaege.filter(([b]) => b.toLowerCase().includes(q) && b.toLowerCase() !== q).slice(0, 8);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // gleiche Datei soll erneut wählbar sein
    if (!file) return;
    setBusy(true);
    setFehler('');
    try {
      const img = await loadImage(file);
      const s = await scaleImage(img, BELEG_MAX_EDGE, 0.8);
      setBeleg({ art: 'neu', data: s.data, mime: s.mime });
    } catch {
      setFehler('Das Bild konnte nicht gelesen werden. Bitte noch einmal aufnehmen oder ein anderes Bild wählen.');
    }
    setBusy(false);
  }

  const save = () =>
    lock(async () => {
      if (!valid) return;
      const id = draft.id ?? uid();
      const now = Date.now();
      const data = { datum, bezeichnung: bezeichnung.trim(), betragCent: cent, art, lieferant: lieferant.trim(), regie, abgerechnet, beleg: beleg.art !== 'keiner' };
      try {
        await db.transaction('rw', db.expenses, db.blobs, async () => {
          // Inzwischen anderswo gelöscht (z. B. durch Einspielen)? Dann nichts schreiben, auch keinen Beleg.
          if (draft.id) {
            if (!(await db.expenses.get(id))) throw new Error('weg');
            await db.expenses.update(id, { ...data, updatedAt: now });
          }
          else await db.expenses.add({ ...data, id, projectId: project.id, createdAt: now, updatedAt: now });
          if (beleg.art === 'neu') await db.blobs.put({ id: `${id}:beleg`, projectId: project.id, data: beleg.data, mime: beleg.mime });
          else if (beleg.art === 'keiner') await db.blobs.delete(`${id}:beleg`);
        });
        await touchProject(project.id);
        onClose();
      } catch {
        setFehler('Die Auslage konnte nicht gespeichert werden. Möglicherweise ist der Speicher voll. Deine Eingaben sind noch da, bitte noch einmal versuchen.');
      }
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save();
  };

  const remove = () =>
    lock(async () => {
      await db.transaction('rw', db.expenses, db.blobs, async () => {
        await db.expenses.delete(draft.id!);
        await db.blobs.delete(`${draft.id}:beleg`);
      });
      await touchProject(project.id);
      onClose();
    });

  return (
    <Sheet title={draft.id ? 'Auslage bearbeiten' : 'Auslage erfassen'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Bezeichnung *">
          <input value={bezeichnung} onChange={(e) => setBezeichnung(e.target.value)} placeholder="z. B. Dosenbohrer" autoComplete="off" required />
        </Field>
        {treffer.length > 0 && (
          <div className="suggest">
            {treffer.map(([b, v]) => (
              <button key={b} type="button" className="chip" onClick={() => { setBezeichnung(b); setLieferant((l) => l || v.lieferant); setArt(v.art); }}>
                {b}
              </button>
            ))}
          </div>
        )}
        <div className="grid2">
          <Field label="Betrag (€) *" hint={betrag.trim() !== '' && !betragOk ? 'Bitte einen Betrag wie 45,50 eingeben.' : undefined}>
            <input inputMode="decimal" value={betrag} onChange={(e) => setBetrag(e.target.value)} placeholder="0,00" autoComplete="off" required />
          </Field>
          <Field label="Datum">
            <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} required />
          </Field>
        </div>
        <div className="grid2">
          <Field label="Art">
            <select value={art} onChange={(e) => setArt(e.target.value as ExpenseArt)}>
              {EXPENSE_ARTEN.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lieferant / Person">
            <input value={lieferant} onChange={(e) => setLieferant(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={regie} onChange={(e) => setRegie(e.target.checked)} />
          <span>Regie (Zusatzleistung)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={abgerechnet} onChange={(e) => setAbgerechnet(e.target.checked)} />
          <span>Bereits abgerechnet</span>
        </label>

        <div className="field">
          <span className="field-label">Beleg</span>
          <input ref={kamera} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <input ref={mediathek} type="file" accept="image/*" hidden onChange={onFile} />
          {beleg.art === 'neu' && <BufferImg data={beleg.data} mime={beleg.mime} alt="Belegfoto" className="photo-full" />}
          {beleg.art === 'bestehend' && <BufferImg data={gespeichert?.data} mime={gespeichert?.mime} alt="Belegfoto" className="photo-full" />}
          <div className="grid2">
            <button type="button" className="btn" disabled={busy} onClick={() => kamera.current?.click()}>
              {beleg.art === 'keiner' ? 'Beleg fotografieren' : 'Beleg ersetzen (Kamera)'}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => mediathek.current?.click()}>
              Beleg aus Mediathek
            </button>
          </div>
          {beleg.art !== 'keiner' && (
            <button type="button" className="btn danger" onClick={() => setBeleg({ art: 'keiner' })}>
              Beleg entfernen
            </button>
          )}
          {busy && <span className="field-hint">Bild wird verarbeitet …</span>}
        </div>
        {fehler && <p className="error" role="alert">{fehler}</p>}
        <FormActions disabled={!valid || busy} onDelete={draft.id ? remove : undefined} />
      </form>
    </Sheet>
  );
}
