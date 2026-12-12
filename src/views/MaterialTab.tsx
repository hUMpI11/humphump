import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, touchProject, type MaterialEntry, type Project } from '../db';
import { EINHEITEN, STANDARD_GEWERK, vorschlaege } from '../gewerke';
import { fmtDate, fmtNumber, groupByDate, isoDate, parseDecimal, sumMaterial, uid } from '../lib/util';
import { eigeneMaterialien, merge } from '../lib/history';
import { useLock } from '../lib/useLock';
import { Empty, Fab, Field, FormActions, Sheet } from '../components/ui';
import { MaterialAuslagenUmschalter } from './ExpenseTab';

type Draft = Partial<MaterialEntry>;

export default function MaterialTab({ project }: { project: Project }) {
  const entries = useLiveQuery(() => db.materials.where('projectId').equals(project.id).toArray(), [project.id]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [summen, setSummen] = useState(false);

  return (
    <>
      <MaterialAuslagenUmschalter projectId={project.id} aktiv="material" />
      {entries && entries.length > 0 && (
        <div className="segmented tabtools">
          <button type="button" className={!summen ? 'on' : ''} onClick={() => setSummen(false)}>
            Nach Datum
          </button>
          <button type="button" className={summen ? 'on' : ''} onClick={() => setSummen(true)}>
            Summen
          </button>
        </div>
      )}
      {summen && (
        <ul className="rows card">
          {sumMaterial(entries ?? []).map((m) => (
            <li key={`${m.bezeichnung}|${m.einheit}|${m.regie}`}>
              <div className="row">
                <span className="row-main">
                  <strong>{m.bezeichnung}</strong>
                </span>
                <span className="row-side">
                  {m.regie && <span className="chip warn">Regie</span>}
                  <span className="num">
                    {fmtNumber(m.menge, 3)} {m.einheit}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {entries && entries.length === 0 && <Empty icon="box" title="Noch kein Material" text="Über + verbautes Material mit Menge und Einheit erfassen." />}

      {!summen && groupByDate(entries ?? []).map(([datum, list]) => (
        <section key={datum} className="group">
          <h3>
            <span>{fmtDate(datum)}</span>
            <span className="num">{list.length} Pos.</span>
          </h3>
          <ul className="rows card">
            {list.map((m) => (
              <li key={m.id}>
                <button type="button" className="row" onClick={() => setDraft(m)}>
                  <span className="row-main">
                    <strong>{m.bezeichnung}</strong>
                    {m.artikelnr && <span className="muted">Art.-Nr. {m.artikelnr}</span>}
                  </span>
                  <span className="row-side">
                    {m.regie && <span className="chip warn">Regie</span>}
                    <span className="num">
                      {fmtNumber(m.menge, 3)} {m.einheit}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Fab label="Material erfassen" onClick={() => setDraft({})} />
      {draft && <MaterialForm project={project} draft={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

function MaterialForm({ project, draft, onClose }: { project: Project; draft: Draft; onClose: () => void }) {
  const [datum, setDatum] = useState(draft.datum ?? isoDate());
  const [bezeichnung, setBezeichnung] = useState(draft.bezeichnung ?? '');
  const [menge, setMenge] = useState(draft.menge !== undefined ? String(draft.menge).replace('.', ',') : '');
  const [einheit, setEinheit] = useState(draft.einheit ?? 'Stk');
  const [artikelnr, setArtikelnr] = useState(draft.artikelnr ?? '');
  // Vorhandene Einträge behalten ihren gespeicherten Wert, neue sind Elektro.
  const gewerk = draft.gewerk ?? STANDARD_GEWERK;
  const [regie, setRegie] = useState(draft.regie ?? false);
  const [more, setMore] = useState(false);
  const [zuletzt, setZuletzt] = useState('');

  const eigeneGeladen = useLiveQuery(() => eigeneMaterialien(), []);
  const eigene = eigeneGeladen ?? [];
  // Eigene, schon einmal erfasste Materialien stehen vor dem Standardkatalog.
  const katalog = merge(eigene, vorschlaege(STANDARD_GEWERK).material, ([b]) => b);
  const m = parseDecimal(menge);
  const valid = bezeichnung.trim() !== '' && m > 0 && datum !== '';
  const q = bezeichnung.trim().toLowerCase();
  // Beim Tippen filtern; eine exakt übernommene Bezeichnung nicht nochmal vorschlagen.
  const treffer = !eigeneGeladen ? [] : katalog.filter(([b]) => b.toLowerCase().includes(q) && b.toLowerCase() !== q);

  const lock = useLock();

  const save = (addAnother: boolean) =>
    lock(async () => {
      if (!valid) return;
      const data = { datum, bezeichnung: bezeichnung.trim(), menge: m, einheit, artikelnr: artikelnr.trim(), gewerk, regie };
      if (draft.id) await db.materials.update(draft.id, data);
      else await db.materials.add({ ...data, id: uid(), projectId: project.id, createdAt: Date.now() });
      await touchProject(project.id);
      if (addAnother) {
        setZuletzt(`Gespeichert: ${bezeichnung.trim()}, ${fmtNumber(m, 3)} ${einheit}`);
        setBezeichnung('');
        setMenge('');
        setArtikelnr('');
      } else onClose();
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(false);
  };

  return (
    <Sheet title={draft.id ? 'Material bearbeiten' : 'Material erfassen'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Bezeichnung *">
          <input value={bezeichnung} onChange={(e) => setBezeichnung(e.target.value)} placeholder="Tippen oder Vorschlag wählen" autoComplete="off" required />
        </Field>
        {treffer.length > 0 && (
          <div className="suggest">
            {(more || q ? treffer : treffer.slice(0, 8)).map(([b, e]) => (
              <button key={b} type="button" className="chip" onClick={() => { setBezeichnung(b); setEinheit(e); }}>
                {b}
              </button>
            ))}
            {!more && !q && treffer.length > 8 && (
              <button type="button" className="chip more" onClick={() => setMore(true)}>
                mehr …
              </button>
            )}
          </div>
        )}
        <div className="grid2">
          <Field label="Menge *">
            <input inputMode="decimal" value={menge} onChange={(e) => setMenge(e.target.value)} placeholder="0" required />
          </Field>
          <Field label="Einheit">
            <select value={einheit} onChange={(e) => setEinheit(e.target.value)}>
              {(EINHEITEN.includes(einheit) ? EINHEITEN : [einheit, ...EINHEITEN]).map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid2">
          <Field label="Datum">
            <input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} required />
          </Field>
          <Field label="Artikelnummer">
            <input value={artikelnr} onChange={(e) => setArtikelnr(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={regie} onChange={(e) => setRegie(e.target.checked)} />
          <span>Regie (Zusatzleistung)</span>
        </label>
        {!draft.id && (
          <button type="button" className="btn" disabled={!valid} onClick={() => save(true)}>
            Speichern & nächste Position
          </button>
        )}
        {zuletzt && !draft.id && (
          <p className="calc" role="status">
            {zuletzt}
          </p>
        )}
        {draft.id && (
          <button
            type="button"
            className="btn"
            disabled={!valid}
            onClick={() => lock(async () => {
              await db.materials.add({ datum: isoDate(), bezeichnung: bezeichnung.trim(), menge: m, einheit, artikelnr: artikelnr.trim(), gewerk, regie, id: uid(), projectId: project.id, createdAt: Date.now() });
              await touchProject(project.id);
              onClose();
            })}
          >
            Als neue Position für heute kopieren
          </button>
        )}
        <FormActions disabled={!valid} onDelete={draft.id ? async () => { await db.materials.delete(draft.id!); onClose(); } : undefined} />
      </form>
    </Sheet>
  );
}
