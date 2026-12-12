/**
 * Gewerke mit Vorschlagslisten. In der Oberfläche wird nur noch Elektro genutzt; die übrigen Einträge
 * bleiben, damit gespeicherte Daten (gewerk/gewerke) weiter einen Namen haben.
 * Das sind bewusst nur Eingabehilfen (Autovervollständigung),
 * keine Pflichtkataloge – jede Firma arbeitet anders. Erweiterbar durch Einträge hier.
 */
export interface Gewerk {
  id: string;
  name: string;
  taetigkeiten: string[];
  material: [bezeichnung: string, einheit: string][];
}

export const EINHEITEN = ['Stk', 'm', 'm²', 'm³', 'kg', 'l', 'Pkg', 'Satz', 'Rolle', 'Sack', 'h', 'psch'];

export const GEWERKE: Gewerk[] = [
  {
    id: 'msr',
    name: 'MSR',
    taetigkeiten: [
      'Schaltschrank montiert', 'Schaltschrank verdrahtet', 'Feldgeräte montiert', 'Fühler montiert und angeschlossen',
      'Kabel gezogen', 'Datenpunktprüfung', 'Inbetriebnahme', 'Programmierung / Parametrierung', 'Störungssuche',
      'Einweisung Betreiber', 'Dokumentation',
    ],
    material: [
      ['Temperaturfühler PT1000', 'Stk'], ['Tauchhülse', 'Stk'], ['Kanalfühler', 'Stk'], ['Außenfühler', 'Stk'],
      ['Druckaufnehmer', 'Stk'], ['Differenzdruckschalter', 'Stk'], ['Stellantrieb', 'Stk'], ['Klappenantrieb', 'Stk'],
      ['Frostschutzwächter', 'Stk'], ['Koppelrelais', 'Stk'], ['Reihenklemme', 'Stk'], ['Steuerleitung JY(St)Y 2x2x0,8', 'm'],
      ['Leitung NYM-J 3x1,5', 'm'], ['Kabelkanal', 'm'], ['Aderendhülsen', 'Pkg'],
    ],
  },
  {
    id: 'heizung',
    name: 'Heizung',
    taetigkeiten: [
      'Rohrleitung verlegt', 'Heizkörper montiert', 'Kessel / Wärmeerzeuger montiert', 'Pumpe getauscht', 'Armaturen montiert',
      'Druckprobe', 'Anlage gespült und befüllt', 'Hydraulischer Abgleich', 'Dämmung', 'Wartung', 'Inbetriebnahme', 'Störungssuche',
    ],
    material: [
      ['Kupferrohr 15 mm', 'm'], ['Kupferrohr 22 mm', 'm'], ['Stahlrohr', 'm'], ['Verbundrohr 16 mm', 'm'], ['Pressfitting', 'Stk'],
      ['Kugelhahn', 'Stk'], ['Thermostatventil', 'Stk'], ['Heizkörper', 'Stk'], ['Umwälzpumpe', 'Stk'], ['Ausdehnungsgefäß', 'Stk'],
      ['Sicherheitsventil', 'Stk'], ['Rohrisolierung', 'm'], ['Rohrschelle', 'Stk'], ['Hanf / Dichtmittel', 'Pkg'],
    ],
  },
  {
    id: 'lueftung',
    name: 'Lüftung',
    taetigkeiten: [
      'Kanal montiert', 'Wickelfalzrohr montiert', 'Lüftungsgerät aufgestellt', 'Auslässe montiert', 'Brandschutzklappe eingebaut',
      'Filterwechsel', 'Luftmengen eingemessen', 'Dämmung', 'Wartung', 'Inbetriebnahme', 'Störungssuche',
    ],
    material: [
      ['Wickelfalzrohr DN100', 'm'], ['Wickelfalzrohr DN125', 'm'], ['Wickelfalzrohr DN160', 'm'], ['Bogen 90°', 'Stk'],
      ['T-Stück', 'Stk'], ['Reduzierung', 'Stk'], ['Flexrohr', 'm'], ['Luftkanal', 'm²'], ['Tellerventil', 'Stk'],
      ['Brandschutzklappe', 'Stk'], ['Volumenstromregler', 'Stk'], ['Schalldämpfer', 'Stk'], ['Filter', 'Stk'],
      ['Kaltschrumpfband', 'Rolle'], ['Gewindestange M8', 'm'],
    ],
  },
  {
    id: 'sanitaer',
    name: 'Sanitär',
    taetigkeiten: [
      'Rohinstallation', 'Endmontage', 'Abwasserleitung verlegt', 'Trinkwasserleitung verlegt', 'Vorwandelement gesetzt',
      'Armatur getauscht', 'Druckprobe', 'Spülung', 'Verstopfung beseitigt', 'Wartung',
    ],
    material: [
      ['HT-Rohr DN50', 'm'], ['HT-Rohr DN110', 'm'], ['HT-Bogen', 'Stk'], ['Verbundrohr 16 mm', 'm'], ['Pressfitting', 'Stk'],
      ['Eckventil', 'Stk'], ['Waschtischarmatur', 'Stk'], ['Siphon', 'Stk'], ['Vorwandelement WC', 'Stk'], ['Silikon', 'Stk'],
    ],
  },
  {
    id: 'elektro',
    name: 'Elektro',
    // Die ersten acht sind die Schnellauswahl im Formular: das, was auf fast jeder Baustelle vorkommt.
    taetigkeiten: [
      'Leitungen verlegt', 'Schlitze gestemmt', 'Dosen gesetzt', 'Schalter / Steckdosen montiert', 'Verteiler verdrahtet',
      'Leuchten montiert', 'Inbetriebnahme', 'Störungssuche',
      'Leerrohre verlegt', 'Kernbohrung / Durchbruch', 'Kabel eingezogen', 'Kabeltrasse / Kabelrinne montiert', 'Kabelkanal montiert',
      'Verteiler montiert', 'Verteiler beschriftet', 'Zählerschrank umgebaut', 'Bewegungsmelder montiert', 'Rauchmelder montiert',
      'Netzwerkdosen aufgelegt', 'Patchfeld aufgelegt', 'Geräte angeschlossen', 'Herd / Backofen angeschlossen', 'Wallbox montiert',
      'Messung / Prüfung (VDE)', 'Prüfprotokoll erstellt', 'Reparatur', 'Einweisung Kunde',
    ],
    // Die ersten acht sind die Schnellauswahl im Formular.
    material: [
      ['NYM-J 3x1,5', 'm'], ['NYM-J 5x1,5', 'm'], ['NYM-J 3x2,5', 'm'], ['Leerrohr M20', 'm'], ['Unterputzdose', 'Stk'],
      ['Schaltereinsatz Aus', 'Stk'], ['Steckdoseneinsatz', 'Stk'], ['Wago-Klemme', 'Stk'],
      ['NYM-J 5x2,5', 'm'], ['NYM-J 5x6', 'm'], ['NYM-J 5x10', 'm'],
      ['NYY-J 5x16', 'm'], ['H07V-K 1,5 mm²', 'm'], ['H07V-K 2,5 mm²', 'm'], ['H07V-K 6 mm²', 'm'],
      ['Leerrohr M16', 'm'], ['Leerrohr M25', 'm'], ['Flexrohr M20', 'm'],
      ['Hohlwanddose', 'Stk'], ['Geräteverbindungsdose', 'Stk'], ['Abzweigdose', 'Stk'], ['Aufputz-Feuchtraumdose', 'Stk'],
      ['Schaltereinsatz Wechsel', 'Stk'], ['Serienschalter-Einsatz', 'Stk'], ['Taster-Einsatz', 'Stk'],
      ['Rahmen 1-fach', 'Stk'], ['Rahmen 2-fach', 'Stk'], ['Rahmen 3-fach', 'Stk'], ['Abdeckung / Wippe', 'Stk'],
      ['LS-Schalter B16', 'Stk'], ['LS-Schalter C16', 'Stk'], ['LS-Schalter B10', 'Stk'], ['RCD 40/0,03 A', 'Stk'], ['RCBO B16', 'Stk'],
      ['Hauptschalter', 'Stk'], ['Überspannungsschutz', 'Stk'], ['Reihenklemme', 'Stk'], ['Aderendhülsen', 'Pkg'],
      ['Kabelkanal', 'm'], ['Kabelrinne', 'm'], ['Kabelschelle', 'Stk'], ['Kabelbinder', 'Pkg'], ['Dübel', 'Pkg'], ['Schrauben', 'Pkg'],
      ['Datenkabel Cat.7', 'm'], ['Datenkabel Cat.6A', 'm'], ['Netzwerkdose', 'Stk'], ['Patchfeld', 'Stk'], ['Patchkabel', 'Stk'],
      ['Leuchte', 'Stk'], ['Bewegungsmelder', 'Stk'], ['Rauchmelder', 'Stk'], ['Isolierband', 'Rolle'],
    ],
  },
  {
    id: 'schreiner',
    name: 'Schreiner',
    taetigkeiten: [
      'Aufmaß', 'Zuschnitt', 'Möbel montiert', 'Türen eingebaut', 'Fenster eingebaut', 'Boden verlegt', 'Küche montiert',
      'Verkleidung montiert', 'Oberflächenbehandlung', 'Reparatur', 'Nacharbeit / Einstellen',
    ],
    material: [
      ['Spanplatte beschichtet', 'm²'], ['Multiplexplatte', 'm²'], ['MDF-Platte', 'm²'], ['Massivholz', 'm³'], ['Kantholz', 'm'],
      ['Leiste', 'm'], ['Türblatt', 'Stk'], ['Zarge', 'Stk'], ['Topfscharnier', 'Stk'], ['Schubkastenauszug', 'Satz'],
      ['Schrauben', 'Pkg'], ['Holzleim', 'Stk'], ['Montageschaum', 'Stk'], ['Acryl / Silikon', 'Stk'],
    ],
  },
  {
    id: 'maurer',
    name: 'Maurer',
    taetigkeiten: [
      'Mauerwerk erstellt', 'Schalung gestellt', 'Bewehrung verlegt', 'Betoniert', 'Verputzt', 'Estrich eingebracht',
      'Durchbruch hergestellt', 'Durchbruch geschlossen', 'Abbrucharbeiten', 'Abdichtung', 'Gerüst gestellt',
    ],
    material: [
      ['Ziegel', 'Stk'], ['Kalksandstein', 'Stk'], ['Porenbetonstein', 'Stk'], ['Mauermörtel', 'Sack'], ['Zement', 'Sack'],
      ['Beton C25/30', 'm³'], ['Putz', 'Sack'], ['Estrich', 'Sack'], ['Baustahlmatte', 'Stk'], ['Betonstahl', 'kg'],
      ['Schalbretter', 'm²'], ['Sturz', 'Stk'], ['Bitumenbahn', 'Rolle'],
    ],
  },
  {
    id: 'maler',
    name: 'Maler',
    taetigkeiten: ['Abgedeckt / abgeklebt', 'Gespachtelt', 'Geschliffen', 'Grundiert', 'Gestrichen', 'Tapeziert', 'Lackiert', 'Fassade gestrichen'],
    material: [
      ['Dispersionsfarbe', 'l'], ['Tiefengrund', 'l'], ['Lack', 'l'], ['Spachtelmasse', 'kg'], ['Malervlies', 'Rolle'],
      ['Abdeckfolie', 'Rolle'], ['Kreppband', 'Rolle'], ['Acryl', 'Stk'],
    ],
  },
  {
    id: 'trockenbau',
    name: 'Trockenbau',
    taetigkeiten: ['Ständerwerk gestellt', 'Beplankt', 'Gedämmt', 'Decke abgehängt', 'Verspachtelt', 'Revisionsöffnung eingebaut'],
    material: [
      ['Gipskartonplatte 12,5 mm', 'm²'], ['CW-Profil', 'm'], ['UW-Profil', 'm'], ['CD-Profil', 'm'], ['Mineralwolle', 'm²'],
      ['Schnellbauschrauben', 'Pkg'], ['Fugenspachtel', 'Sack'], ['Revisionsklappe', 'Stk'],
    ],
  },
  {
    id: 'sonstiges',
    name: 'Sonstiges',
    taetigkeiten: ['Anfahrt', 'Besprechung / Abstimmung', 'Aufmaß', 'Material besorgt', 'Baustelle eingerichtet', 'Aufräumen / Entsorgung', 'Wartezeit'],
    material: [['Kleinmaterial', 'psch'], ['Befestigungsmaterial', 'psch'], ['Entsorgung', 'psch']],
  },
];

/** Die App ist auf Elektro ausgerichtet: neue Einträge bekommen immer dieses Gewerk (alte Werte bleiben unverändert). */
export const STANDARD_GEWERK = 'elektro';

const byId = new Map(GEWERKE.map((g) => [g.id, g]));

export function gewerkName(id: string): string {
  return byId.get(id)?.name ?? id;
}

/** Vorschläge des Gewerks plus die allgemeinen aus „Sonstiges“. */
export function vorschlaege(id: string) {
  const g = byId.get(id);
  const s = byId.get('sonstiges')!;
  if (!g || g === s) return { taetigkeiten: s.taetigkeiten, material: s.material };
  return { taetigkeiten: [...g.taetigkeiten, ...s.taetigkeiten], material: [...g.material, ...s.material] };
}
