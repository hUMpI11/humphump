import { copyText } from './clipboard';
import { h } from './dom';
import type { ResultView } from './model';

export interface ResultComponent {
  root: HTMLElement;
  update(r: ResultView): void;
}

/** Ergebnisbereich: große Zahl samt Einheit, Hinweise als Text, Kopieren per Tipp. */
export function createResult(): ResultComponent {
  const live = h('div', { class: 'result-live', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const status = h('p', { class: 'copy-status', role: 'status' });
  const copyBtn = h('button', { type: 'button', class: 'btn secondary', hidden: true }, 'Ergebnis kopieren');
  const root = h('section', { class: 'result', 'aria-label': 'Ergebnis' }, live, h('div', { class: 'result-actions' }, copyBtn, status));

  let current = '';
  let timer: number | undefined;
  let valueEl: HTMLElement | null = null;

  async function doCopy() {
    if (!current) return;
    const ok = await copyText(current);
    if (ok) {
      status.textContent = `Kopiert: ${current}`;
    } else {
      status.textContent = 'Kopieren nicht möglich. Der Wert ist markiert, bitte von Hand kopieren.';
      if (valueEl) {
        const range = document.createRange();
        range.selectNodeContents(valueEl);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => (status.textContent = ''), 4000);
  }
  copyBtn.addEventListener('click', doCopy);

  let lastKey = '';
  return {
    root,
    update(r) {
      const key = JSON.stringify(r);
      if (key === lastKey) return;
      lastKey = key;
      live.replaceChildren();
      valueEl = null;
      root.dataset.state = r.kind;
      if (r.kind === 'ok') {
        current = r.copyText;
        const val = h('div', { class: 'result-value' }, h('span', { class: 'num' }, r.main.text), r.main.unit ? h('span', { class: 'result-unit' }, ` ${r.main.unit}`) : null);
        valueEl = val;
        val.addEventListener('click', doCopy);
        live.append(h('p', { class: 'result-label' }, r.main.label), val);
        for (const x of r.extras) {
          live.append(h('p', { class: 'result-extra' }, h('span', { class: 'muted' }, `${x.label}: `), h('strong', {}, x.text + (x.unit ? ` ${x.unit}` : ''))));
        }
        for (const w of r.warnings) {
          live.append(h('p', { class: 'warning' }, h('strong', {}, '⚠ Hinweis: '), w));
        }
        copyBtn.hidden = false;
        copyBtn.setAttribute('aria-label', `Ergebnis ${r.copyText} in die Zwischenablage kopieren`);
      } else {
        current = '';
        copyBtn.hidden = true;
        status.textContent = '';
        if (r.kind === 'error') live.append(h('p', { class: 'result-msg error' }, h('strong', {}, 'Fehler: '), r.message));
        else if (r.kind === 'invalid') live.append(h('p', { class: 'result-msg error' }, r.message));
        else live.append(h('p', { class: 'result-msg' }, r.message));
      }
    },
  };
}
