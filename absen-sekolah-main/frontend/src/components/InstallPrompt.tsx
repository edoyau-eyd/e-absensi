import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos] = useState(
    () =>
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  );
  const [isInstalled, setIsInstalled] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator &&
        (navigator as Navigator & { standalone?: boolean }).standalone === true),
  );
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isInstalled) return;

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallEvent(null);
      setShowIosHelp(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [isInstalled]);

  async function installApp() {
    if (!installEvent) return;

    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    if (choice.outcome === 'accepted') setShowIosHelp(false);
  }

  if (isInstalled || dismissed || (!installEvent && !isIos)) return null;

  return (
    <aside className="pwa-install" aria-label="Instal aplikasi">
      {showIosHelp ? (
        <div className="pwa-install-help" role="status">
          <button
            className="pwa-install-close"
            type="button"
            aria-label="Tutup petunjuk pemasangan"
            onClick={() => setShowIosHelp(false)}
          >
            ×
          </button>
          <strong>Pasang E-Absensi</strong>
          <span>
            Ketuk <b>Bagikan</b> di Safari, lalu pilih{' '}
            <b>Tambahkan ke Layar Utama</b>.
          </span>
        </div>
      ) : (
        <div className="pwa-install-actions">
          <button
            className="pwa-install-button"
            type="button"
            onClick={isIos ? () => setShowIosHelp(true) : installApp}
          >
            <span aria-hidden="true">↓</span>
            Pasang aplikasi
          </button>
          <button
            className="pwa-install-dismiss"
            type="button"
            aria-label="Sembunyikan tombol pemasangan"
            onClick={() => setDismissed(true)}
          >
            ×
          </button>
        </div>
      )}
    </aside>
  );
}
