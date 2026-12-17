// PWA : installation, enregistrement du service worker et mises à jour
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

export const pwa = $state({
  needRefresh: false,
  offlineReady: false,
  installAvailable: false,
  updateCheckAvailable: false,
  checkingUpdate: false,
  updateCheckMessage: ''
});

let updateSW = null;
let registration = null;
let installPrompt = null;

export function initPwa() {
  // En dev local, on désactive le service worker pour éviter qu'il cache l'ancienne version.
  if (import.meta.DEV) return;

  // Dans l'APK (Capacitor), les fichiers sont embarqués : pas de service worker ni de prompt PWA.
  if (Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return;

  // Conserver l'événement au niveau du module pour qu'aucun composant ne le consomme
  // avant que le menu soit ouvert.
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    pwa.installAvailable = true;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    pwa.installAvailable = false;
  });

  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      pwa.needRefresh = true;
      pwa.updateCheckMessage = 'Une nouvelle version est disponible.';
    },
    onOfflineReady() { pwa.offlineReady = true; },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      registration = reg;
      pwa.updateCheckAvailable = true;
      // Une vérification unique au démarrage couvre les publications faites
      // pendant que l'application était fermée. Les vérifications suivantes
      // sont déclenchées explicitement depuis le menu.
      checkForUpdates({ silent: true });
    }
  });
}

export async function installPwa() {
  if (!installPrompt) {
    pwa.installAvailable = false;
    return;
  }

  const promptEvent = installPrompt;
  // Le navigateur n'autorise généralement le prompt qu'une seule fois.
  installPrompt = null;
  pwa.installAvailable = false;
  await promptEvent.prompt();
  await promptEvent.userChoice;
}

export async function checkForUpdates({ silent = false } = {}) {
  if (pwa.checkingUpdate) return { status: 'checking' };
  if (pwa.needRefresh || registration?.waiting) {
    pwa.needRefresh = true;
    if (!silent) pwa.updateCheckMessage = 'Une nouvelle version est disponible.';
    return { status: 'available' };
  }
  if (!registration) {
    if (!silent) pwa.updateCheckMessage = 'La recherche de mises à jour est indisponible sur cet appareil.';
    return { status: 'unsupported' };
  }
  if (!navigator.onLine) {
    if (!silent) pwa.updateCheckMessage = 'Connecte-toi à Internet pour rechercher une mise à jour.';
    return { status: 'offline' };
  }

  pwa.checkingUpdate = true;
  if (!silent) pwa.updateCheckMessage = '';
  try {
    await registration.update();

    // Le nouveau worker peut être en cours d'installation juste après update().
    // On attend brièvement son état final pour ne pas annoncer à tort qu'il n'y a rien.
    const installing = registration.installing;
    if (installing && installing.state !== 'installed' && installing.state !== 'activated' && installing.state !== 'redundant') {
      await new Promise((resolve) => {
        const finish = () => {
          installing.removeEventListener('statechange', onStateChange);
          clearTimeout(timeout);
          resolve();
        };
        const onStateChange = () => {
          if (installing.state === 'installed' || installing.state === 'activated' || installing.state === 'redundant') finish();
        };
        const timeout = setTimeout(finish, 5000);
        installing.addEventListener('statechange', onStateChange);
      });
    }

    if (pwa.needRefresh || registration.waiting || registration.installing?.state === 'installed') {
      pwa.needRefresh = true;
      pwa.updateCheckMessage = 'Une nouvelle version est disponible.';
      return { status: 'available' };
    }

    if (!silent) pwa.updateCheckMessage = 'Tu utilises déjà la dernière version.';
    return { status: 'none' };
  } catch {
    if (!silent) pwa.updateCheckMessage = 'Impossible de vérifier les mises à jour. Réessaie plus tard.';
    return { status: 'error' };
  } finally {
    pwa.checkingUpdate = false;
  }
}

export const applyUpdate = () => updateSW?.(true);
export function dismiss() {
  pwa.needRefresh = false;
  pwa.offlineReady = false;
}
