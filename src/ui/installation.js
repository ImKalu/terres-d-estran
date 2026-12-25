// Version en ligne : installation sur l'écran d'accueil et jeu hors connexion.
const enLigne = document.documentElement.dataset.web === 'oui';
const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let invite = null; // proposition d'installation d'Android et de Chrome

export function brancherInstallation(surChangement) {
  if (!enLigne) return;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); invite = ev; surChangement(); });
  window.addEventListener('appinstalled', () => { invite = null; surChangement(); });
}
export function installer() { invite?.prompt(); invite = null; }

export function conseilInstallation() {
  if (!enLigne || installee()) return '';
  if (invite) return '<button type="button" class="reprendre installer" data-act="installer"><b>Installer le jeu</b><span>Une icône sur l’écran d’accueil, même hors connexion</span></button>';
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  return iPhone ? '<p class="conseil"><b>Installer le jeu :</b> touche Partager <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l5 5-1.500 1.500L13 6v9h-2V6L8.500 8.500 7 7zM5 10h3v2H7v8h10v-8h-1v-2h3v12H5z"/></svg>, puis « Sur l’écran d’accueil ».<small>Partager n’est pas visible ? Ouvre le menu à gauche de l’adresse. « Sur l’écran d’accueil » se cache parfois sous « En voir plus ».</small></p>' : '';
}
