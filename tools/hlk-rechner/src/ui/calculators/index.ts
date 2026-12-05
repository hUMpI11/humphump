import type { CalcDef } from '../model';
import { wasser } from './wasser';
import { kvCalc } from './kv';
import { ventilautoritaet } from './ventilautoritaet';
import { luftwechsel } from './luftwechsel';
import { luftleistung } from './luftleistung';
import { kanal } from './kanal';
import { rohr } from './rohr';
import { pt1000 } from './pt1000';
import { signal } from './signal';

export const GROUPS = [
  { id: 'wasser', title: 'Wasser' },
  { id: 'luft', title: 'Luft' },
  { id: 'rohr', title: 'Rohr' },
  { id: 'msr', title: 'MSR' },
] as const;

export const CALCULATORS: readonly CalcDef[] = [wasser, kvCalc, ventilautoritaet, luftwechsel, luftleistung, kanal, rohr, pt1000, signal];
export const CALC_IDS: readonly string[] = CALCULATORS.map((c) => c.id);
export const findCalc = (id: string): CalcDef | undefined => CALCULATORS.find((c) => c.id === id);
