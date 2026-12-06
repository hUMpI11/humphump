import { registerSW } from 'virtual:pwa-register';
import './ui/styles.css';
import { mountApp } from './ui/app';
import { reloadDecision } from './ui/sw-reload';

const root = document.getElementById('app');
if (root) mountApp(root);
// Eigene Neulade-Entscheidung statt der Voreinstellung des Plugins (siehe ui/sw-reload.ts).
registerSW({ immediate: true, onNeedReload: () => reloadDecision() && window.location.reload() });
