// PWA : installation, enregistrement du service worker et mises à jour
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';

export const pwa = $state({
  needRefresh: false,
  offlineReady: false,
  installAvailable: false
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
    onNeedRefresh() { pwa.needRefresh = true; },
    onOfflineReady() { pwa.offlineReady = true; },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      registration = reg;
      // Vérifie aussi au démarrage : l'application installée peut avoir été fermée
      // pendant la publication d'une nouvelle version.
      checkForUpdates();
      // Recontrôle périodiquement et à chaque retour au premier plan.
      setInterval(checkForUpdates, 30 * 60 * 1000);
    }
  });

  window.addEventListener('focus', checkForUpdates);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdates();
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

export function checkForUpdates() {
  if (!registration || !navigator.onLine) return;
  registration.update().catch(() => {});
}

export const applyUpdate = () => updateSW?.(true);
export function dismiss() {
  pwa.needRefresh = false;
  pwa.offlineReady = false;
}
