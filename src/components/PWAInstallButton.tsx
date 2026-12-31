import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  onToast?: (msg: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact', onToast }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok && onToast) onToast('Tempo installed on your device');
      return;
    }
    setShowGuide(true);
  };

  if (isInstalled && variant === 'compact') {
    return null;
  }

  if (variant === 'card') {
    return (
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--pale)] text-[var(--blue)] grid place-items-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-[14px]">
              {isInstalled ? 'Installed on this device' : 'Install Tempo on Android or iPhone'}
            </p>
            <p className="text-[13px] text-[var(--sub)] mt-0.5">
              {isInstalled
                ? 'Tempo is running in full-screen app mode with offline caching.'
                : 'Add Tempo to your home screen for one-tap workouts, full-screen focus, and offline access.'}
            </p>
          </div>
        </div>
        {!isInstalled && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleClick}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold hover:opacity-95 transition whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {isInstallable ? 'Install app now' : isIOS ? 'How to install on iPhone' : 'How to install on Android'}
            </button>
          </div>
        )}
        {showGuide && <InstallGuideModal isIOS={isIOS} isAndroid={isAndroid} onClose={() => setShowGuide(false)} />}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install Tempo app"
        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[12px] font-semibold hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install app</span>
      </button>
      {showGuide && <InstallGuideModal isIOS={isIOS} isAndroid={isAndroid} onClose={() => setShowGuide(false)} />}
    </>
  );
};

const InstallGuideModal: React.FC<{ isIOS: boolean; isAndroid: boolean; onClose: () => void }> = ({
  isIOS,
  isAndroid,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--backdrop)] backdrop-blur-[2px] p-0 sm:p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="install-guide-title"
  >
    <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--card)] border border-[var(--line)] shadow-2xl animate-modal-in pb-safe">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--line)]">
        <h2 id="install-guide-title" className="text-[19px] font-bold">
          {isIOS ? 'Add Tempo to iPhone / iPad' : 'Install Tempo on Android'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install guide"
          className="w-10 h-10 rounded-xl border border-[var(--line)] grid place-items-center hover:bg-[var(--tint)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="px-5 py-4 space-y-3 text-[14px] text-[var(--sub)]">
        {isIOS ? (
          <ol className="list-decimal pl-5 space-y-2">
            <li>Open this link in <strong>Safari</strong> on your iPhone or iPad.</li>
            <li>Tap the <strong>Share</strong> icon in the toolbar.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
          </ol>
        ) : (
          <ol className="list-decimal pl-5 space-y-2">
            <li>Open this app in <strong>Chrome</strong> (or Edge) on your Android phone.</li>
            <li>Tap the <strong>three-dot menu</strong> in the top-right corner.</li>
            <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li>Launch <strong>Tempo</strong> straight from your home screen — it opens full screen and works offline.</li>
          </ol>
        )}
        {!isAndroid && !isIOS && (
          <p className="text-[12px] pt-2 border-t border-[var(--line)]">
            On desktop Chrome or Edge, you can also click the install icon in the right side of the address bar.
          </p>
        )}
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] text-[13px] font-semibold"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  </div>
);

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[76px] md:bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-xl bg-[var(--warn)] text-[var(--accent-ink)] px-3.5 py-2 text-[12px] font-semibold shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5" />
      Offline mode · Saved locally on this device
    </div>
  );
};
