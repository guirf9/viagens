import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useI18n } from '../i18n';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface Props {
  canDirectInstall: boolean;
  isInstalled: boolean;
  onDirectInstall: () => Promise<boolean>;
  onClose: () => void;
}

export const InstallAppModal: React.FC<Props> = ({
  canDirectInstall,
  isInstalled,
  onDirectInstall,
  onClose,
}) => {
  const { t } = useI18n();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIos || isAndroid;

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL('https://fairtryp.com/?install=1', {
      width: 184,
      margin: 2,
      color: { dark: '#0f2440', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      const accepted = await onDirectInstall();
      if (accepted) onClose();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card install-modal-card">
        <div className="modal-header">
          <div className="modal-brand" style={{ marginBottom: 0 }}>
            <img src="/icon-192.png" alt="FairTryp App" className="install-modal-icon" />
            <div>
              <h2 id="install-modal-title" style={{ margin: 0, fontSize: '1.42rem' }}>
                {t.installModalTitle}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: '#516170' }}>
                {t.installModalSub}
              </p>
            </div>
          </div>
          <button type="button" className="modal-close" aria-label={t.closeLabel} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="install-benefits">
          <span><Check size={14} color="#1c7c54" /> {t.installBenefitFast}</span>
          <span><Check size={14} color="#1c7c54" /> {t.installBenefitFree}</span>
          <span><Check size={14} color="#1c7c54" /> {t.installBenefitNoStore}</span>
        </div>

        {isInstalled ? (
          <div className="install-done-box">
            <Check size={20} color="#1c7c54" />
            <strong>{t.installAlreadyDone}</strong>
          </div>
        ) : (
          <>
            {canDirectInstall && (
              <button
                type="button"
                className="btn btn-primary install-now-btn"
                disabled={installing}
                onClick={() => void handleInstallClick()}
              >
                <Download size={18} /> {installing ? t.authProcessing : t.installDirectBtn}
              </button>
            )}

            <div className="install-steps-grid">
              {(!isAndroid || !isMobile) && (
                <div className={`install-platform-card ${isIos ? 'highlight' : ''}`}>
                  <div className="install-platform-head">
                    <Smartphone size={16} color="#0f2440" />
                    <strong>iPhone / iPad (Safari)</strong>
                  </div>
                  <ol className="install-steps-list">
                    <li>
                      <Share size={13} className="inline-ico" /> {t.installIosStep1}
                    </li>
                    <li>
                      <PlusSquare size={13} className="inline-ico" /> {t.installIosStep2}
                    </li>
                    <li>
                      <Check size={13} className="inline-ico" /> {t.installIosStep3}
                    </li>
                  </ol>
                </div>
              )}

              {(!isIos || !isMobile) && (
                <div className={`install-platform-card ${isAndroid ? 'highlight' : ''}`}>
                  <div className="install-platform-head">
                    <Smartphone size={16} color="#1c7c54" />
                    <strong>Android (Chrome / Edge)</strong>
                  </div>
                  <ol className="install-steps-list">
                    <li>
                      <MoreVertical size={13} className="inline-ico" /> {t.installAndroidStep1}
                    </li>
                    <li>
                      <Download size={13} className="inline-ico" /> {t.installAndroidStep2}
                    </li>
                    <li>
                      <Check size={13} className="inline-ico" /> {t.installAndroidStep3}
                    </li>
                  </ol>
                </div>
              )}
            </div>

            {!isMobile && qrDataUrl && (
              <div className="install-qr-box">
                <img src={qrDataUrl} alt="QR Code FairTryp App" className="install-qr-img" />
                <div>
                  <strong>{t.installQrTitle}</strong>
                  <p>{t.installQrDesc}</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
