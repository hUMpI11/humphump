import { h } from './dom';
import { resolve, toggleSign, type Choices, type FieldDef, type FieldView } from './model';

export interface FieldComponent {
  root: HTMLElement;
  input: HTMLInputElement;
  /** Zeigt Hinweis/Fehler. `showSyntax`: Syntaxfehler erst nach dem Verlassen des Feldes zeigen. */
  update(view: FieldView, showSyntax: boolean): void;
}

export function createField(
  def: FieldDef,
  choices: Choices,
  initial: string,
  on: { input: (text: string) => void; blur: () => void },
): FieldComponent {
  const id = `f-${def.id}`;
  const unit = resolve(def.unit, choices);
  const hint = def.hint ? resolve(def.hint, choices) : '';
  const label = resolve(def.label, choices);

  const input = h('input', {
    id,
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'done',
    placeholder: def.placeholder,
    'aria-describedby': `${id}-msg`,
    class: 'input',
  });
  input.value = initial;
  input.addEventListener('input', () => on.input(input.value));
  input.addEventListener('blur', () => on.blur());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });

  const msg = h('p', { id: `${id}-msg`, class: 'field-msg' });
  const labelEl = h(
    'label',
    { for: id, class: 'field-label' },
    label,
    unit ? h('span', { class: 'sr-only' }, ` in ${unit}`) : null,
  );
  const row = h('div', { class: 'field-row' }, h('div', { class: 'input-wrap' }, input, unit ? h('span', { class: 'unit', 'aria-hidden': 'true' }, unit) : null));

  if (def.signed) {
    const btn = h('button', { type: 'button', class: 'btn sign', 'aria-label': `Vorzeichen von ${label} umschalten (plus/minus)` }, '±');
    btn.addEventListener('click', () => {
      input.value = toggleSign(input.value);
      on.input(input.value);
      input.focus();
    });
    row.append(btn);
  }

  const root = h('div', { class: 'field' }, labelEl, hint ? h('p', { class: 'field-hint' }, hint) : null, row, msg);

  return {
    root,
    input,
    update(view, showSyntax) {
      let text = '';
      let kind: 'error' | 'note' | '' = '';
      if (view.error && (!view.syntaxError || showSyntax)) {
        text = `Fehler: ${view.error}`;
        kind = 'error';
      } else if (view.note) {
        text = view.note;
        kind = 'note';
      }
      if (msg.textContent !== text) msg.textContent = text;
      msg.className = `field-msg ${kind}`.trim();
      if (kind === 'error') input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    },
  };
}
