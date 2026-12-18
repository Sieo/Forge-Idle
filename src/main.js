import { mountGame } from './ui.js';

const root = document.querySelector('#app');

try {
  const game = mountGame(root, window.localStorage);
  window.addEventListener('pagehide', () => game.destroy(), { once: true });
} catch (error) {
  const panel = document.createElement('section');
  panel.className = 'fatal-error';
  panel.setAttribute('role', 'alert');
  const heading = document.createElement('h2');
  heading.textContent = 'Impossible de charger votre atelier';
  const message = document.createElement('p');
  message.textContent = `La sauvegarde n’a pas été remplacée. ${error.message}`;
  const help = document.createElement('p');
  help.textContent = 'Vérifiez l’accès au stockage du navigateur ou conservez une copie de votre sauvegarde avant toute intervention. Rechargez la page après résolution.';
  panel.append(heading, message, help);
  root.replaceChildren(panel);
}
