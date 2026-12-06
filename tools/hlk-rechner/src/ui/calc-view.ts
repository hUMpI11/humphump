import { createField, type FieldComponent } from './field';
import { h } from './dom';
import { evaluate, getMode, defaultState, visibleFields, type CalcDef, type CalcState } from './model';
import { createResult } from './result-view';
import { clearState, loadState, saveState } from './storage';

let uid = 0;

/** Segmentierter Umschalter (Radio-Gruppe: Pfeiltasten und Tab funktionieren nativ). */
function segmented(legend: string, name: string, options: { value: string; label: string }[], current: string, onChange: (v: string) => void): HTMLElement {
  const set = h('fieldset', { class: 'segmented' }, h('legend', {}, legend));
  const grid = h('div', { class: 'seg-grid' });
  // Per CSSOM statt style-Attribut: erlaubt eine CSP ohne 'unsafe-inline' für Styles.
  grid.style.setProperty('--cols', String(Math.min(options.length, 4)));
  for (const o of options) {
    const id = `${name}-${o.value}`;
    const input = h('input', { type: 'radio', name, id, value: o.value, checked: o.value === current });
    input.addEventListener('change', () => input.checked && onChange(o.value));
    grid.append(h('div', { class: 'seg' }, input, h('label', { for: id }, o.label)));
  }
  set.append(grid);
  return set;
}

export function renderCalc(def: CalcDef): HTMLElement {
  const n = ++uid;
  let state: CalcState = loadState(def);
  const touched = new Set<string>();
  let fields: Record<string, FieldComponent> = {};

  const root = h('div', { class: 'calc' });
  const selectors = h('div', { class: 'selectors' });
  const fieldsBox = h('div', { class: 'fields' });
  const result = createResult();
  const resetBtn = h('button', { type: 'button', class: 'btn ghost' }, 'Zurücksetzen');
  const formula = h(
    'details',
    { class: 'formula' },
    h('summary', {}, 'Formel und Annahmen'),
    h('div', { class: 'formula-body' }, ...def.formula.map((t) => h('p', {}, t))),
  );

  function refresh() {
    const vm = evaluate(def, state);
    for (const fv of vm.fields) fields[fv.id]?.update(fv, touched.has(fv.id));
    result.update(vm.result);
  }

  function save() {
    saveState(def, state);
  }

  function buildSelectors() {
    selectors.replaceChildren();
    if (def.modes.length > 1) {
      selectors.append(
        segmented(def.modeLabel, `mode-${n}`, def.modes.map((m) => ({ value: m.id, label: m.label })), getMode(def, state).id, (v) => {
          state.mode = v;
          touched.clear();
          save();
          buildFields();
          refresh();
        }),
      );
    }
    for (const ch of def.choices) {
      selectors.append(
        segmented(ch.label, `ch-${ch.id}-${n}`, ch.options, state.choices[ch.id], (v) => {
          state.choices[ch.id] = v;
          // Felder, deren Einheit von einer Auswahl abhängt (z. B. Druckeinheit), leeren: Sonst bliebe
          // „0,25“ stehen und würde unbemerkt in der neuen Einheit gelesen (bar → kPa = Faktor 100).
          for (const m of def.modes) {
            for (const f of m.fields) {
              if (typeof f.unit === 'function') {
                delete state.values[f.id];
                touched.delete(f.id);
              }
            }
          }
          save();
          buildFields();
          refresh();
        }),
      );
    }
  }

  function buildFields() {
    fieldsBox.replaceChildren();
    fields = {};
    for (const f of visibleFields(def, state)) {
      const comp = createField(f, state.choices, state.values[f.id] ?? '', {
        input: (text) => {
          state.values[f.id] = text;
          save();
          refresh();
        },
        blur: () => {
          touched.add(f.id);
          refresh();
        },
      });
      fields[f.id] = comp;
      fieldsBox.append(comp.root);
    }
  }

  resetBtn.addEventListener('click', () => {
    state = defaultState(def);
    touched.clear();
    clearState(def);
    buildSelectors();
    buildFields();
    refresh();
    fields[Object.keys(fields)[0]]?.input.focus();
  });

  buildSelectors();
  buildFields();
  root.append(selectors, fieldsBox, result.root, h('div', { class: 'calc-actions' }, resetBtn), formula);
  refresh();
  return root;
}
