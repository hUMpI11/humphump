import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_PROFIL, EXPENSE_ARTEN, getSetting, type Profil } from '../db';
import { gewerkName } from '../gewerke';
import { shareOrDownload, shareText, toCsv } from '../lib/export';
import { abrechnung as rechne } from '../lib/abrechnung';
import { addDays, filterTimes, fmtDate, fmtEuro, fmtHours, fmtNumber, hhmm, inRange, isoDate, safeFilename, sumMaterial, uid, weekStart, type Abrechnung } from '../lib/util';
import { SignaturePad } from '../components/SignaturePad';
import { BufferImg, Header } from '../components/ui';
import { ProtocolPrint } from '../protocols/ProtocolPrint';
import { templateById } from '../protocols/templates';

const SECTIONS = ['Stunden', 'Material', 'Auslagen', 'Notizen', 'Fotos', 'Skizzen', 'Protokolle'] as const;
type Section = (typeof SECTIONS)[number];

const byDate = <T extends { datum: string; createdAt: number }>(a: T, b: T) => (a.datum === b.datum ? a.createdAt - b.createdAt : a.datum < b.datum ? -1 : 1);

export default function Report({ id }: { id: string }) {
  const [von, setVon] = useState('');
  const [bis, setBis] = useState('');
  const [signing, setSigning] = useState(false);
  const [nurRegie, setNurRegie] = useState(false);
  const [abrechnung, setAbrechnung] = useState<Abrechnung>('alle');
  const [matSumme, setMatSumme] = useState(false);
  const [hinweis, setHinweis] = useState('');
  const [show, setShow] = useState<Record<Section, boolean>>({ Stunden: true, Material: true, Auslagen: true, Notizen: true, Fotos: true, Skizzen: true, Protokolle: true });

  const data = useLiveQuery(async () => {
    const project = await db.projects.get(id);
    if (!project) return null;
    const [times, materials, notes, photos, sketches, blobs, profil, signatures, protocols, expenses] = await Promise.all([
      db.times.where('projectId').equals(id).toArray(),
      db.materials.where('projectId').equals(id).toArray(),
      db.notes.where('projectId').equals(id).toArray(),
      db.photos.where('projectId').equals(id).toArray(),
      db.sketches.where('projectId').equals(id).toArray(),
      db.blobs.where('projectId').equals(id).toArray(),
      getSetting<Profil>('profil', DEFAULT_PROFIL),
      db.signatures.where('projectId').equals(id).toArray(),
      db.protocols.where('projectId').equals(id).toArray(),
      db.expenses.where('projectId').equals(id).toArray(),
    ]);
    return { project, times, materials, notes, photos, sketches, blobs: new Map(blobs.map((b) => [b.id, b])), profil, signatures, protocols, expenses };
  }, [id]);

  if (data === undefined) return null;
  if (data === null) return <Header title="Baustelle nicht gefunden" back="/" />;

  const { project, profil, blobs } = data;
  // Regiebericht: nur die Zusatzleistungen – das, was der Kunde vor Ort gegenzeichnen soll.
  const times = filterTimes(data.times, { suche: '', nurRegie, abrechnung }).filter((t) => inRange(t.datum, von, bis)).sort(byDate);
  const materials = data.materials.filter((m) => inRange(m.datum, von, bis) && (!nurRegie || m.regie)).sort(byDate);
  // Auslagen folgen Zeitraum, „Nur Regie“ und der Auswahl Alle/Offene/Abgerechnete wie die Stunden.
  const auslagen = data.expenses
    .filter((a) => inRange(a.datum, von, bis) && (!nurRegie || a.regie) && (abrechnung === 'alle' || (abrechnung === 'abgerechnet') === !!a.abgerechnet))
    .sort(byDate);
  const sumAuslagen = auslagen.reduce((s, a) => s + a.betragCent, 0);
  const titel = nurRegie ? 'Regiebericht' : 'Baustellenbericht';
  const notes = data.notes.filter((n) => inRange(n.datum, von, bis)).sort(byDate);
  const photos = data.photos.filter((p) => inRange(p.datum, von, bis)).sort(byDate);
  // Skizzen haben kein Arbeitsdatum – maßgeblich ist das Erstelldatum.
  const sketches = data.sketches.filter((s) => inRange(isoDate(new Date(s.createdAt)), von, bis)).sort((a, b) => a.createdAt - b.createdAt);

  const protocols = data.protocols.filter((p) => inRange(p.datum, von, bis)).sort(byDate);
  const sum = times.reduce((s, t) => s + t.minuten, 0);
  const sumKm = times.reduce((s, t) => s + (t.fahrtKm ?? 0), 0);
  // Eine Unterschrift gilt genau für den Zeitraum, für den sie geleistet wurde.
  // Die Auswahl der Stunden gehört dazu, ist aber nicht im Datensatz: Unterschriften gelten nur für „Alle Stunden“.
  const signature = abrechnung === 'alle' ? data.signatures.filter((s) => s.von === von && s.bis === bis && !!s.nurRegie === nurRegie).sort((a, b) => b.createdAt - a.createdAt)[0] : undefined;
  // Die Unterschrift bestätigt den Stand zum Zeitpunkt der Unterschrift. Was danach dazukam oder geändert wurde,
  // muss erkennbar sein – sonst stünde sie z. B. unter Auslagen, die der Kunde nie gesehen hat.
  const nachUnterschrift = signature
    ? [...times, ...materials, ...auslagen].filter((e) => ((e as { updatedAt?: number }).updatedAt ?? e.createdAt) > signature.createdAt).length
    : 0;
  const stundenAuswahl = abrechnung === 'offen' ? 'Nur offene Stunden' : abrechnung === 'abgerechnet' ? 'Nur abgerechnete Stunden' : '';
  const zeigeAuslagen = show.Auslagen || nurRegie;
  const satz = project.stundensatzCent;
  // Die Abrechnung folgt Zeitraum, Status und „Nur Regie“ – aber nicht dem Inhalt-Schalter: Eine Summe darf sich
  // nicht ändern, nur weil die Stundentabelle im Bericht ausgeblendet ist. Sie nennt Stunden und Auslagen einzeln.
  const abr = rechne(times, auslagen, satz);
  const sumRegie = times.filter((t) => t.regie).reduce((s, t) => s + t.minuten, 0);
  const zeitraum = von || bis ? `${von ? fmtDate(von, false) : 'Beginn'} – ${bis ? fmtDate(bis, false) : 'heute'}` : 'Gesamte Baustelle';
  const base = safeFilename(project.name);
  const multi = project.gewerke.length > 1;

  const csvTimes = () =>
    shareOrDownload(
      `${base}_Stunden.csv`,
      new Blob(
        [
          toCsv([
            ['Datum', 'Mitarbeiter', 'Beginn', 'Ende', 'Pause (min)', 'Stunden', 'km', 'Gewerk', 'Regie', 'Tätigkeit'],
            ...times.map((t) => [t.datum, t.mitarbeiter, t.von, t.bis, t.pauseMin, Math.round((t.minuten / 60) * 100) / 100, t.fahrtKm ?? 0, gewerkName(t.gewerk), t.regie, t.taetigkeit]),
          ]),
        ],
        { type: 'text/csv' },
      ),
    );

  const csvMaterial = () =>
    shareOrDownload(
      `${base}_Material.csv`,
      new Blob(
        [
          toCsv([
            ['Datum', 'Bezeichnung', 'Menge', 'Einheit', 'Artikelnr.', 'Gewerk', 'Regie'],
            ...materials.map((m) => [m.datum, m.bezeichnung, m.menge, m.einheit, m.artikelnr, gewerkName(m.gewerk), m.regie]),
          ]),
        ],
        { type: 'text/csv' },
      ),
    );

  const csvAuslagen = () =>
    shareOrDownload(
      `${base}_Auslagen.csv`,
      new Blob(
        [
          toCsv([
            ['Datum', 'Bezeichnung', 'Lieferant', 'Art', 'Betrag (EUR)', 'Regie', 'Abgerechnet', 'Beleg'],
            ...auslagen.map((a) => [a.datum, a.bezeichnung, a.lieferant, EXPENSE_ARTEN.find((x) => x.id === a.art)?.label ?? a.art, a.betragCent / 100, a.regie, !!a.abgerechnet, a.beleg]),
          ]),
        ],
        { type: 'text/csv' },
      ),
    );

  async function textTeilen() {
    const z: string[] = [`${titel} – ${project.name}`, zeitraum, ...(stundenAuswahl ? [stundenAuswahl] : []), ''];
    if ((show.Stunden || nurRegie) && times.length) {
      z.push('Arbeitszeiten:');
      for (const t of times) {
        z.push(`• ${fmtDate(t.datum, false)}${t.von && t.bis ? ` ${t.von}–${t.bis}` : ''}: ${fmtHours(t.minuten)}${t.mitarbeiter ? ` (${t.mitarbeiter})` : ''}${t.regie && !nurRegie ? ' [Regie]' : ''}${t.taetigkeit ? ` – ${t.taetigkeit}` : ''}`);
      }
      z.push(`Summe: ${fmtHours(sum)}${sumKm ? `, ${fmtNumber(sumKm, 1)} km` : ''}`, '');
    }
    if ((show.Material || nurRegie) && materials.length) {
      z.push('Material:');
      for (const m of sumMaterial(materials)) z.push(`• ${fmtNumber(m.menge, 3)} ${m.einheit} ${m.bezeichnung}${m.regie && !nurRegie ? ' [Regie]' : ''}`);
      z.push('');
    }
    if (zeigeAuslagen && auslagen.length) {
      z.push('Auslagen:');
      for (const a of auslagen) z.push(`• ${fmtDate(a.datum, false)}: ${a.bezeichnung}${a.lieferant ? ` (${a.lieferant})` : ''} – ${fmtEuro(a.betragCent)}${a.regie && !nurRegie ? ' [Regie]' : ''}`);
      z.push(`Summe Auslagen: ${fmtEuro(sumAuslagen)}`, '');
    }
    if (satz !== undefined && abr.summeCent !== null && (abr.minuten > 0 || abr.auslagenCent > 0)) {
      z.push(`Abrechnung: ${fmtHours(abr.minuten)} × ${fmtEuro(satz)} = ${fmtEuro(abr.stundenCent ?? 0)}, Auslagen ${fmtEuro(abr.auslagenCent)}, Summe ${fmtEuro(abr.summeCent)}`, '');
    }
    if (show.Notizen && notes.length && !nurRegie) {
      z.push('Notizen:');
      for (const n of notes) z.push(`• ${[n.titel, n.text].filter(Boolean).join(': ')}${n.todo ? (n.done ? ' [erledigt]' : ' [offen]') : ''}`);
    }
    const r = await shareText(titel, z.join('\n').trim());
    setHinweis(r === 'kopiert' ? 'Text in die Zwischenablage kopiert.' : r === 'fehler' ? 'Teilen wird von diesem Browser nicht unterstützt.' : '');
  }

  return (
    <>
      <Header title="Bericht" subtitle={project.name} back={`/p/${id}`} />
      <div className="scroll page report-page">
        <div className="card block no-print">
          <div className="grid2">
            <label className="field">
              <span className="field-label">Von</span>
              <input type="date" value={von} onChange={(e) => setVon(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">Bis</span>
              <input type="date" value={bis} onChange={(e) => setBis(e.target.value)} />
            </label>
          </div>
          <div className="chip-select">
            <button type="button" className="chip" onClick={() => { setVon(isoDate()); setBis(isoDate()); }}>
              Nur heute
            </button>
            <button type="button" className="chip" onClick={() => { setVon(weekStart(isoDate())); setBis(addDays(weekStart(isoDate()), 6)); }}>
              Diese Woche
            </button>
            <button type="button" className="chip" onClick={() => { setVon(''); setBis(''); }}>
              Alles
            </button>
          </div>
          <div className="segmented">
            <button type="button" className={!nurRegie ? 'on' : ''} onClick={() => setNurRegie(false)}>
              Gesamtbericht
            </button>
            <button type="button" className={nurRegie ? 'on' : ''} onClick={() => setNurRegie(true)}>
              Nur Regie
            </button>
          </div>
          <div className="field">
            <span className="field-label">Stunden</span>
            <div className="segmented" role="group" aria-label="Stunden im Bericht">
              {(
                [
                  ['alle', 'Alle Stunden'],
                  ['offen', 'Nur offene'],
                  ['abgerechnet', 'Nur abgerechnete'],
                ] as const
              ).map(([wert, label]) => (
                <button key={wert} type="button" className={abrechnung === wert ? 'on' : ''} aria-pressed={abrechnung === wert} onClick={() => setAbrechnung(wert)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {!nurRegie && (
            <div className="field">
              <span className="field-label">Inhalt</span>
              <div className="chip-select">
                {SECTIONS.map((s) => (
                  <button key={s} type="button" className={show[s] ? 'chip on' : 'chip'} aria-pressed={show[s]} onClick={() => setShow({ ...show, [s]: !show[s] })}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={matSumme} onChange={(e) => setMatSumme(e.target.checked)} />
            <span>Material summieren (gleiche Positionen zusammenfassen)</span>
          </label>
          <div className="button-col">
            {signature ? (
              <button type="button" className="btn danger" onClick={() => window.confirm('Unterschrift entfernen?') && db.signatures.delete(signature.id)}>
                Unterschrift von {signature.name} entfernen
              </button>
            ) : abrechnung === 'alle' ? (
              <button type="button" className="btn" onClick={() => setSigning(true)}>
                Kunde unterschreiben lassen
              </button>
            ) : (
              <p className="calc">Unterschreiben lassen geht nur bei „Alle Stunden“.</p>
            )}
            <button type="button" className="btn primary" onClick={() => window.print()}>
              Drucken / als PDF sichern
            </button>
            <button type="button" className="btn" onClick={textTeilen}>
              Als Text teilen (WhatsApp, Mail …)
            </button>
            {hinweis && <p className="calc">{hinweis}</p>}
            <div className="grid2">
              <button type="button" className="btn" onClick={csvTimes} disabled={!times.length}>
                Stunden als CSV
              </button>
              <button type="button" className="btn" onClick={csvMaterial} disabled={!materials.length}>
                Material als CSV
              </button>
            </div>
            <button type="button" className="btn" onClick={csvAuslagen} disabled={!auslagen.length}>
              Auslagen als CSV
            </button>
          </div>
        </div>

        <article className="report">
          <header>
            <div>
              <h1>{titel}</h1>
              <p>{zeitraum}</p>
              {stundenAuswahl && <p>{stundenAuswahl}</p>}
            </div>
            <div className="right">
              {profil.firma && <strong>{profil.firma}</strong>}
              {profil.name && <span>{profil.name}</span>}
              <span>Erstellt am {fmtDate(isoDate(), false)}</span>
            </div>
          </header>

          <dl className="facts">
            <dt>Baustelle</dt>
            <dd>{project.name}</dd>
            {project.kunde && (<><dt>Kunde</dt><dd>{project.kunde}</dd></>)}
            {project.adresse && (<><dt>Adresse</dt><dd>{project.adresse}</dd></>)}
            {project.auftragsnr && (<><dt>Auftragsnr.</dt><dd>{project.auftragsnr}</dd></>)}
            <dt>Gewerke</dt>
            <dd>{project.gewerke.map(gewerkName).join(', ')}</dd>
          </dl>

          {(show.Stunden || nurRegie) && times.length > 0 && (
            <section>
              <h2>Arbeitszeiten</h2>
              <table>
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Mitarbeiter</th>
                    <th>Zeit</th>
                    <th>Tätigkeit</th>
                    <th className="r">Std.</th>
                  </tr>
                </thead>
                <tbody>
                  {times.map((t) => (
                    <tr key={t.id}>
                      <td className="nw">{fmtDate(t.datum, false)}</td>
                      <td className="nw">{t.mitarbeiter}</td>
                      <td className="nw">{t.von && t.bis ? `${t.von}–${t.bis}` : ''}</td>
                      <td>
                        {t.regie && !nurRegie && <b>[Regie] </b>}
                        {multi && <i>{gewerkName(t.gewerk)}: </i>}
                        {t.taetigkeit}
                        {t.fahrtKm ? ` (${fmtNumber(t.fahrtKm, 1)} km)` : ''}
                      </td>
                      <td className="r nw">{fmtHours(t.minuten).replace(' h', '')}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>Summe{sumRegie ? ` (davon Regie: ${fmtHours(sumRegie)})` : ''}</td>
                    <td className="r nw">{fmtHours(sum)}</td>
                  </tr>
                  {sumKm > 0 && (
                    <tr>
                      <td colSpan={4}>Gefahrene Kilometer</td>
                      <td className="r nw">{fmtNumber(sumKm, 1)} km</td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </section>
          )}

          {zeigeAuslagen && auslagen.length > 0 && (
            <section>
              <h2>Auslagen</h2>
              <table>
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Bezeichnung</th>
                    <th>Lieferant</th>
                    <th className="r">Betrag</th>
                  </tr>
                </thead>
                <tbody>
                  {auslagen.map((a) => (
                    <tr key={a.id}>
                      <td className="nw">{fmtDate(a.datum, false)}</td>
                      <td>
                        {a.regie && !nurRegie && <b>[Regie] </b>}
                        {a.bezeichnung}
                        {a.beleg ? ' (Beleg vorhanden)' : ''}
                      </td>
                      <td>{a.lieferant}</td>
                      <td className="r nw">{fmtEuro(a.betragCent)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Summe</td>
                    <td className="r nw">{fmtEuro(sumAuslagen)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          )}

          {satz !== undefined && abr.summeCent !== null && (abr.minuten > 0 || abr.auslagenCent > 0) && (
            <section>
              <h2>Abrechnung</h2>
              <table>
                <tbody>
                  <tr>
                    <td>
                      Stunden: {fmtHours(abr.minuten)} × {fmtEuro(satz)}
                    </td>
                    <td className="r nw">{fmtEuro(abr.stundenCent ?? 0)}</td>
                  </tr>
                  <tr>
                    <td>Auslagen</td>
                    <td className="r nw">{fmtEuro(abr.auslagenCent)}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <td>Summe</td>
                    <td className="r nw">{fmtEuro(abr.summeCent)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          )}

          {(show.Material || nurRegie) && matSumme && materials.length > 0 && (
            <section>
              <h2>Material (summiert)</h2>
              <table>
                <thead>
                  <tr>
                    <th>Bezeichnung</th>
                    <th className="r">Menge</th>
                    <th>Einh.</th>
                  </tr>
                </thead>
                <tbody>
                  {sumMaterial(materials).map((m) => (
                    <tr key={`${m.bezeichnung}|${m.einheit}|${m.regie}`}>
                      <td>
                        {m.regie && !nurRegie && <b>[Regie] </b>}
                        {m.bezeichnung}
                      </td>
                      <td className="r nw">{fmtNumber(m.menge, 3)}</td>
                      <td>{m.einheit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {(show.Material || nurRegie) && !matSumme && materials.length > 0 && (
            <section>
              <h2>Material</h2>
              <table>
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Bezeichnung</th>
                    <th>Art.-Nr.</th>
                    <th className="r">Menge</th>
                    <th>Einh.</th>
                  </tr>
                </thead>
                <tbody>
                  {materials.map((m) => (
                    <tr key={m.id}>
                      <td className="nw">{fmtDate(m.datum, false)}</td>
                      <td>
                        {m.regie && !nurRegie && <b>[Regie] </b>}
                        {m.bezeichnung}
                      </td>
                      <td>{m.artikelnr}</td>
                      <td className="r nw">{fmtNumber(m.menge, 3)}</td>
                      <td>{m.einheit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {show.Notizen && !nurRegie && notes.length > 0 && (
            <section>
              <h2>Notizen</h2>
              {notes.map((n) => (
                <div key={n.id} className="report-note">
                  <strong>
                    {fmtDate(n.datum, false)}
                    {n.titel ? ` – ${n.titel}` : ''}
                    {n.todo ? (n.done ? ' [erledigt]' : ' [offen]') : ''}
                  </strong>
                  <p className="pre">{n.text}</p>
                </div>
              ))}
            </section>
          )}

          {show.Fotos && !nurRegie && photos.length > 0 && (
            <section>
              <h2>Fotos</h2>
              <div className="report-images">
                {photos.map((p) => (
                  <figure key={p.id}>
                    <BufferImg data={blobs.get(p.id)?.data ?? p.thumb} mime={blobs.get(p.id)?.mime} alt={p.caption || 'Foto'} />
                    <figcaption>{[fmtDate(p.datum, false), p.caption].filter(Boolean).join(' – ')}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {show.Skizzen && !nurRegie && sketches.length > 0 && (
            <section>
              <h2>Skizzen</h2>
              <div className="report-images">
                {sketches.map((s) => (
                  <figure key={s.id}>
                    <BufferImg data={blobs.get(s.id)?.data ?? s.thumb} mime={blobs.get(s.id)?.mime} alt={s.titel || 'Skizze'} />
                    <figcaption>{s.titel || 'Skizze'}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          {show.Protokolle && !nurRegie &&
            protocols.map((p) => {
              const template = templateById(p.templateId);
              return template ? <ProtocolPrint key={p.id} template={template} protocol={p} /> : null;
            })}

          <div className="signatures">
            <div>Ort, Datum / Unterschrift Auftragnehmer</div>
            <div className={signature ? 'signed' : ''}>
              {signature && <BufferImg data={signature.data} mime="image/png" alt={`Unterschrift ${signature.name}`} />}
              {signature
                ? `${signature.name}, unterschrieben am ${fmtDate(isoDate(new Date(signature.createdAt)), false)} um ${hhmm(new Date(signature.createdAt))} Uhr`
                : 'Ort, Datum / Unterschrift Auftraggeber'}
              {signature && nachUnterschrift > 0 && (
                <strong className="nach-unterschrift"> Achtung: {nachUnterschrift} {nachUnterschrift === 1 ? 'Eintrag wurde' : 'Einträge wurden'} nach der Unterschrift erfasst oder geändert.</strong>
              )}
            </div>
          </div>
        </article>
      </div>
      {signing && (
        <SignaturePad
          onCancel={() => setSigning(false)}
          onSave={async (name, png) => {
            await db.signatures.add({ id: uid(), projectId: id, name, von, bis, nurRegie, data: png, createdAt: Date.now() });
            setSigning(false);
          }}
        />
      )}
    </>
  );
}
