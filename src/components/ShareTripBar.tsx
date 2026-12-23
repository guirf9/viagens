import React, { useState } from 'react';
import { Check, Link2, MessageCircle, Share2 } from 'lucide-react';
import { useI18n } from '../i18n';
import type { TripQuery } from '../types/trip';
import { buildShareMessage, buildShareUrl, buildWhatsAppUrl } from '../utils/shareTrip';

interface Props {
  query: TripQuery;
  routeLabel: string;
  priceLabel?: string | null;
  compact?: boolean;
}

export const ShareTripBar: React.FC<Props> = ({ query, routeLabel, priceLabel, compact = false }) => {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(false);

  const shareUrl = buildShareUrl(query, lang);
  const message = buildShareMessage({ routeLabel, priceLabel, url: shareUrl, lang });
  const whatsAppUrl = buildWhatsAppUrl(message);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = () => {
    try {
      void navigator.clipboard.writeText(shareUrl);
    } catch {
      // fallback silencioso
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      handleCopy();
      return;
    }
    try {
      await navigator.share({
        title: `FairTryp · ${routeLabel}`,
        text: message,
        url: shareUrl,
      });
    } catch {
      // utilizador cancelou partilha
    }
  };

  return (
    <div className={`share-trip-bar ${compact ? 'compact' : ''}`} aria-label={t.shareTrip}>
      {!compact && (
        <span className="share-trip-label">
          <Share2 size={14} /> {t.shareTrip}:
        </span>
      )}
      <a
        href={whatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn share-btn-whatsapp"
        title={`${t.shareTrip} · ${t.shareWhatsApp}`}
      >
        <MessageCircle size={15} /> {t.shareWhatsApp}
      </a>
      <button
        type="button"
        className="btn btn-secondary share-btn-copy"
        onClick={handleCopy}
        title={t.shareCopyLink}
      >
        {copied ? (
          <>
            <Check size={15} color="#1c7c54" /> {t.shareCopied}
          </>
        ) : (
          <>
            <Link2 size={15} /> {t.shareCopyLink}
          </>
        )}
      </button>
      {canNativeShare && (
        <button
          type="button"
          className="btn btn-secondary share-btn-copy"
          onClick={() => void handleNativeShare()}
          title={t.shareTrip}
        >
          <Share2 size={15} /> {!compact && t.shareTrip}
        </button>
      )}
    </div>
  );
};
