import { h } from './dom';
import { CALCULATORS, GROUPS, findCalc, CALC_IDS } from './calculators';
import { renderCalc } from './calc-view';
import { hrefFor, startRouter, type Route } from './router';

export const DISCLAIMER =
  'Rechenhilfe mit Faustwerten und Näherungen. Nicht fachlich freigegeben; bei Auslegung und Abnahme gelten Norm, Herstellerangaben und Projektvorgaben.';

const APP_TITLE = 'HLK/MSR-Rechner';

function footer(): HTMLElement {
  return h('footer', { class: 'footer' }, h('p', {}, DISCLAIMER), h('p', { class: 'muted' }, 'Funktioniert ohne Netz. Eingaben bleiben nur auf diesem Gerät.'));
}

function homeList(activeId: string | null): HTMLElement {
  const nav = h('nav', { 'aria-label': 'Rechner' });
  for (const g of GROUPS) {
    const items = CALCULATORS.filter((c) => c.group === g.id);
    if (items.length === 0) continue;
    const ul = h('ul', { class: 'tiles' });
    for (const c of items) {
      ul.append(
        h(
          'li',
          {},
          h(
            'a',
            { class: 'tile', href: hrefFor(c.id), 'aria-current': c.id === activeId ? 'page' : null },
            h('span', { class: 'tile-text' }, h('span', { class: 'tile-title' }, c.title), h('span', { class: 'tile-sub' }, c.subtitle)),
            h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'),
          ),
        ),
      );
    }
    nav.append(h('section', { class: 'group' }, h('h2', { class: 'group-title' }, g.title), ul));
  }
  return nav;
}

export function mountApp(root: HTMLElement): void {
  const dialog = h(
    'dialog',
    { class: 'info', 'aria-labelledby': 'info-title' },
    h('h2', { id: 'info-title' }, 'Hinweis zur Nutzung'),
    h('p', {}, DISCLAIMER),
    h('p', { class: 'muted' }, 'Jeder Rechner hat unten den Abschnitt „Formel und Annahmen“.'),
  );
  const close = h('button', { type: 'button', class: 'btn primary' }, 'Schließen');
  close.addEventListener('click', () => dialog.close());
  dialog.append(close);
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());

  const infoBtn = () => {
    const b = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Hinweis zur Nutzung anzeigen' }, 'i');
    b.addEventListener('click', () => dialog.showModal());
    return b;
  };

  const sideScroll = h('div', { class: 'scroll' });
  const sidebar = h(
    'div',
    { class: 'sidebar' },
    h('header', { class: 'header' }, h('h1', { class: 'htitle' }, h('a', { href: '#/' }, APP_TITLE)), infoBtn()),
    sideScroll,
  );
  const mainHeader = h('header', { class: 'header' });
  const mainScroll = h('div', { class: 'scroll' });
  const main = h('main', { class: 'main', id: 'main' }, mainHeader, mainScroll);
  const app = h('div', { class: 'app is-home' }, sidebar, main);
  root.replaceChildren(h('a', { class: 'skip', href: '#main' }, 'Zum Inhalt'), app, dialog);
  // Skip-Link darf das Hash-Routing nicht stören
  root.querySelector('.skip')?.addEventListener('click', (e) => {
    e.preventDefault();
    main.focus();
  });
  main.setAttribute('tabindex', '-1');

  let first = true;
  startRouter(CALC_IDS, (route: Route) => {
    const calc = route.name === 'calc' ? findCalc(route.id) : undefined;
    app.className = `app ${calc ? 'is-detail' : 'is-home'}`;
    sideScroll.replaceChildren(homeList(calc?.id ?? null), footer());
    mainHeader.replaceChildren();
    mainScroll.replaceChildren();
    if (calc) {
      document.title = `${calc.title} – ${APP_TITLE}`;
      const title = h('h1', { class: 'htitle', tabindex: '-1', id: 'calc-title' }, calc.title);
      mainHeader.append(h('a', { class: 'back', href: '#/' }, h('span', { 'aria-hidden': 'true' }, '‹ '), 'Alle Rechner'), title, infoBtn());
      mainScroll.append(h('div', { class: 'page' }, h('p', { class: 'page-sub' }, calc.subtitle), renderCalc(calc)), footer());
      mainScroll.scrollTop = 0;
      if (!first) title.focus({ preventScroll: true });
    } else {
      document.title = APP_TITLE;
      mainHeader.append(h('h1', { class: 'htitle' }, APP_TITLE), infoBtn());
      mainScroll.append(h('div', { class: 'placeholder' }, h('p', {}, 'Rechner auswählen')));
      sideScroll.scrollTop = 0;
    }
    first = false;
  });
}
