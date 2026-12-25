import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  LifeBuoy,
  Mail,
  Send,
} from 'lucide-react';
import { sendSupportMessage } from '../api';
import { useI18n } from '../i18n';
import { fmtTemplate } from '../i18n/translations';
import type { AppLanguage, AuthUser } from '../types/trip';
import { localizeDynamicText } from '../utils/localizeDynamic';

const SUPPORT_EMAIL_PH: Record<AppLanguage, string> = {
  pt: 'nome@exemplo.com',
  en: 'name@example.com',
  es: 'nombre@ejemplo.com',
  fr: 'nom@exemple.com',
  de: 'name@beispiel.de',
};

const SUPPORT_NAME_PH: Record<AppLanguage, string> = {
  pt: 'Ex: Maria Silva',
  en: 'e.g. Alex Smith',
  es: 'Ej: María García',
  fr: 'Ex : Camille Martin',
  de: 'z. B. Lukas Weber',
};

interface Props {
  user: AuthUser | null;
  onBackToPlanner: () => void;
}

export const SupportView: React.FC<Props> = ({ user, onBackToPlanner }) => {
  const { t, lang } = useI18n();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [categoryIdx, setCategoryIdx] = useState(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);

  const categories = [
    t.supportCatBooking,
    t.supportCatTech,
    t.supportCatSuggestion,
    t.supportCatPartnership,
    t.supportCatOther,
  ];
  const category = categories[categoryIdx] || categories[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await sendSupportMessage({
        name: name.trim(),
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
        lang,
      });
      setSentToEmail(email.trim());
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorUnexpected);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="step-panel">
      <div className="card profile-header-card">
        <div className="profile-identity">
          <div className="support-badge-icon" aria-hidden="true">
            <LifeBuoy size={28} />
          </div>
          <div>
            <h2>{t.supportTitle}</h2>
            <p>{t.supportSub}</p>
          </div>
        </div>
        <div className="profile-header-actions">
          <button type="button" className="btn btn-secondary" onClick={onBackToPlanner}>
            <ArrowLeft size={16} /> {t.backToPlanner}
          </button>
        </div>
      </div>

      <div className="support-grid">
        <section className="card support-form-card">
          {sentToEmail ? (
            <div className="support-success-box">
              <CheckCircle2 size={38} color="#1c7c54" />
              <h3>{t.supportSuccessTitle}</h3>
              <p>{fmtTemplate(t.supportSuccessBody, { email: sentToEmail })}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setSentToEmail(null)}
              >
                {t.supportSendAnother}
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {error && (
                <div className="error-box" role="alert" style={{ marginBottom: 0 }}>
                  {localizeDynamicText(error, lang)}
                </div>
              )}

              <div className="field-row">
                <div className="field">
                  <label htmlFor="sup-name">{t.authNameLabel}</label>
                  <input
                    id="sup-name"
                    className="input"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={SUPPORT_NAME_PH[lang]}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sup-email">{t.authEmailLabel}</label>
                  <input
                    id="sup-email"
                    type="email"
                    className="input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={SUPPORT_EMAIL_PH[lang]}
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="sup-cat">{t.supportCategory}</label>
                  <select
                    id="sup-cat"
                    className="select"
                    value={categoryIdx}
                    onChange={(e) => setCategoryIdx(Number(e.target.value) || 0)}
                  >
                    {categories.map((c, idx) => (
                      <option key={idx} value={idx}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="sup-subject">{t.supportSubject}</label>
                  <input
                    id="sup-subject"
                    className="input"
                    required
                    minLength={3}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t.supportSubjectPh}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="sup-msg">{t.supportMessage}</label>
                <textarea
                  id="sup-msg"
                  className="input support-textarea"
                  required
                  minLength={10}
                  maxLength={5000}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.supportMessagePh}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Send size={16} /> {submitting ? t.supportSending : t.supportSendBtn}
                </button>
              </div>
            </form>
          )}
        </section>

        <aside className="support-side">
          <div className="card summary-card">
            <h3>
              <Mail size={17} color="#0cafd5" style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              {t.supportDirectEmail}
            </h3>
            <p style={{ margin: '0 0 8px', fontSize: '0.96rem', fontWeight: 700 }}>
              <a href="mailto:support@fairtryp.com" style={{ color: '#0f2440', textDecoration: 'underline' }}>
                support@fairtryp.com
              </a>
            </p>
            <p className="hint-text" style={{ margin: 0 }}>
              {t.supportDirectHint}
            </p>
          </div>

          <div className="card summary-card">
            <h3>
              <HelpCircle size={17} color="#d46528" style={{ verticalAlign: '-3px', marginRight: '6px' }} />
              {t.supportFaqTitle}
            </h3>
            <div className="faq-list">
              <div className="faq-item">
                <strong>{t.supportFaq1Q}</strong>
                <p>{t.supportFaq1A}</p>
              </div>
              <div className="faq-item">
                <strong>{t.supportFaq2Q}</strong>
                <p>{t.supportFaq2A}</p>
              </div>
              <div className="faq-item">
                <strong>{t.supportFaq3Q}</strong>
                <p>{t.supportFaq3A}</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
