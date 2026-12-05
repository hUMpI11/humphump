import { registerSW } from 'virtual:pwa-register';
import './ui/styles.css';
import { mountApp } from './ui/app';

const root = document.getElementById('app');
if (root) mountApp(root);
registerSW({ immediate: true });
