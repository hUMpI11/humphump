import { useEffect, useState, type FormEvent } from 'react';
import { DEFAULT_PROFIL, db, getSetting, type Profil, type Project } from '../db';
import { STANDARD_GEWERK } from '../gewerke';
import { go } from '../lib/router';
import { MAX_STUNDENSATZ_CENT, parseEuroCent, uid } from '../lib/util';
import { Field, Header } from '../components/ui';

const EMPTY = { name: '', kunde: '', adresse: '', auftragsnr: '', beschreibung: '', ansprechpartner: '', telefon: '', stundensatz: '' };

export default function ProjectForm({ id }: { id?: string }) {
  const [form, setForm] = useState(EMPTY);
  const [existing, setExisting] = useState<Project>();
  const [ready, setReady] = useState(!id);

  // Neue Baustellen übernehmen den Standard-Stundensatz aus dem Profil.
  useEffect(() => {
    if (id) return;
    getSetting<Profil>('profil', DEFAULT_PROFIL).then((p) => {
      if (p.stundensatzCent !== undefined) setForm((f) => (f.stundensatz === '' ? { ...f, stundensatz: (p.stundensatzCent! / 100).toFixed(2).replace('.', ',') } : f));
    });
  }, [id]);

  useEffect(() => {
    if (!id) return;
    db.projects.get(id).then((p) => {
      if (p) {
        setExisting(p);
        setForm({ name: p.name, kunde: p.kunde, adresse: p.adresse, auftragsnr: p.auftragsnr, beschreibung: p.beschreibung, ansprechpartner: p.ansprechpartner ?? '', telefon: p.telefon ?? '', stundensatz: p.stundensatzCent !== undefined ? (p.stundensatzCent / 100).toFixed(2).replace('.', ',') : '' });
      }
      setReady(true);
    });
  }, [id]);

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const satz = form.stundensatz.trim() === '' ? undefined : parseEuroCent(form.stundensatz, MAX_STUNDENSATZ_CENT);
  const satzOk = satz === undefined || Number.isFinite(satz);
  const valid = form.name.trim() !== '' && satzOk;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const now = Date.now();
    const { stundensatz: _s, ...rest } = form;
    const base = { ...rest, stundensatzCent: satz, name: form.name.trim(), kunde: form.kunde.trim(), adresse: form.adresse.trim(), auftragsnr: form.auftragsnr.trim(), ansprechpartner: form.ansprechpartner.trim(), telefon: form.telefon.trim() };
    if (existing) {
      await db.projects.update(existing.id, { ...base, updatedAt: now });
      go(`/p/${existing.id}`, true);
    } else {
      const newId = uid();
      // Gewerke gibt es in der Oberfläche nicht mehr; bestehende Baustellen behalten ihren gespeicherten Wert.
      await db.projects.add({ ...base, gewerke: [STANDARD_GEWERK], id: newId, status: 'aktiv', createdAt: now, updatedAt: now });
      go(`/p/${newId}`, true);
    }
  }

  if (!ready) return null;
  if (id && !existing) return <Header title="Nicht gefunden" back="/" />;

  return (
    <>
      <Header title={existing ? 'Baustelle bearbeiten' : 'Neue Baustelle'} back={existing ? `/p/${existing.id}` : '/'} />
      <form className="scroll form page" onSubmit={submit}>
        <Field label="Bezeichnung *">
          <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="z. B. Müller, EFH Neubau – Elektro" autoFocus={!existing} required />
        </Field>
        <Field label="Kunde / Auftraggeber">
          <input value={form.kunde} onChange={(e) => set('kunde', e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Adresse">
          <input value={form.adresse} onChange={(e) => set('adresse', e.target.value)} placeholder="Straße, PLZ Ort" autoComplete="off" />
        </Field>
        <div className="grid2">
          <Field label="Ansprechpartner vor Ort">
            <input value={form.ansprechpartner} onChange={(e) => set('ansprechpartner', e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Telefon">
            <input type="tel" inputMode="tel" value={form.telefon} onChange={(e) => set('telefon', e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <Field label="Auftrags- / Projektnummer">
          <input value={form.auftragsnr} onChange={(e) => set('auftragsnr', e.target.value)} autoComplete="off" autoCapitalize="characters" />
        </Field>
        <Field label="Stundensatz (€/h)" hint={!satzOk ? 'Bitte einen Betrag wie 45 oder 52,50 eingeben.' : 'Optional. Für die Abrechnung in der Übersicht.'}>
          <input inputMode="decimal" value={form.stundensatz} onChange={(e) => set('stundensatz', e.target.value)} placeholder="z. B. 45,00" autoComplete="off" />
        </Field>
        <Field label="Beschreibung / Leistungsumfang">
          <textarea rows={4} value={form.beschreibung} onChange={(e) => set('beschreibung', e.target.value)} />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn primary" disabled={!valid}>
            {existing ? 'Speichern' : 'Baustelle anlegen'}
          </button>
        </div>
      </form>
    </>
  );
}
