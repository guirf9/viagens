import React, { useState } from 'react';
import { Check, Circle, Lock, Mail, ShieldCheck, User, X } from 'lucide-react';
import { loginUser, registerUser } from '../api';
import { useI18n } from '../i18n';
import type { AppLanguage, AuthUser } from '../types/trip';
import { localizeDynamicText } from '../utils/localizeDynamic';
import { evaluatePasswordRules, isValidDisplayName, isValidEmail } from '../utils/validation';

const EMAIL_PH: Record<AppLanguage, string> = {
  pt: 'nome@exemplo.com',
  en: 'name@example.com',
  es: 'nombre@ejemplo.com',
  fr: 'nom@exemple.com',
  de: 'name@beispiel.de',
};

const NAME_PH: Record<AppLanguage, string> = {
  pt: 'Ex: Maria Silva',
  en: 'e.g. Alex Smith',
  es: 'Ej: María García',
  fr: 'Ex : Camille Martin',
  de: 'z. B. Lukas Weber',
};

interface Props {
  initialMode: 'login' | 'register';
  contextMessage?: string | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthModal: React.FC<Props> = ({
  initialMode,
  contextMessage,
  onClose,
  onAuthenticated,
}) => {
  const { t, lang } = useI18n();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsBox, setShowTermsBox] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwRules = evaluatePasswordRules(password);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const canRegister =
    isValidDisplayName(name) &&
    isValidEmail(email) &&
    pwRules.allValid &&
    passwordsMatch &&
    acceptedTerms;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      if (!pwRules.allValid) {
        setError(t.rulesHeading);
        return;
      }
      if (!passwordsMatch) {
        setError(t.rulePasswordsMismatch);
        return;
      }
      if (!acceptedTerms) {
        setError(t.ruleAcceptTerms);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await registerUser({
              name: name.trim(),
              email: email.trim(),
              password,
              acceptedTerms,
              lang,
            })
          : await loginUser({ email: email.trim(), password });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorAuthFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const renderRule = (ok: boolean, label: string) => (
    <li className={`rule-item ${ok ? 'ok' : ''}`}>
      {ok ? <Check size={13} /> : <Circle size={11} />}
      <span>{label}</span>
    </li>
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? t.authWelcomeBack : t.authCreateTitle}
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-brand">
              <img src="/logo-mark.png" alt="FairTryp" className="modal-brand-logo" />
              <span className="brand-name" style={{ fontSize: '1.25rem' }}>
                <span className="brand-fair">Fair</span>
                <span className="brand-tryp">Tryp</span>
              </span>
            </div>
            <h2>{mode === 'login' ? t.authWelcomeBack : t.authCreateTitle}</h2>
            <p>{contextMessage || t.authDefaultSub}</p>
          </div>
          <button type="button" className="modal-close" aria-label={t.closeLabel} onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="segmented" style={{ width: '100%', marginBottom: '16px' }}>
          <button
            type="button"
            style={{ flex: 1 }}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            {t.authLoginTab}
          </button>
          <button
            type="button"
            style={{ flex: 1 }}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            {t.authRegisterTab}
          </button>
        </div>

        {error && (
          <div className="error-box" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
            {localizeDynamicText(error, lang)}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">
                <User size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                {t.authNameLabel}
              </label>
              <input
                id="auth-name"
                className="input"
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder={NAME_PH[lang]}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">
              <Mail size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              {t.authEmailLabel}
            </label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder={EMAIL_PH[lang]}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">
              <Lock size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              {t.authPasswordLabel}
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={t.authPasswordPlaceholder}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'register' && (
            <>
              <div className="rules-box">
                <div className="rules-head">
                  <ShieldCheck size={14} color="#0f2440" /> {t.rulesHeading}
                </div>
                <ul className="rules-list">
                  {renderRule(pwRules.minLength, t.ruleMin8)}
                  {renderRule(pwRules.hasUpper, t.ruleUpper)}
                  {renderRule(pwRules.hasLower, t.ruleLower)}
                  {renderRule(pwRules.hasNumber, t.ruleNumber)}
                  {renderRule(pwRules.hasSpecial, t.ruleSpecial)}
                </ul>
              </div>

              <div className="field">
                <label htmlFor="auth-password-confirm">
                  <Lock size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                  {t.authConfirmPasswordLabel}
                </label>
                <input
                  id="auth-password-confirm"
                  className="input"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder={t.authConfirmPlaceholder}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                {confirmPassword.length > 0 && (
                  <div className={`match-hint ${passwordsMatch ? 'ok' : 'bad'}`}>
                    {passwordsMatch ? `✓ ${t.rulePasswordsMatch}` : `✕ ${t.rulePasswordsMismatch}`}
                  </div>
                )}
              </div>

              <div className="terms-check-wrap">
                <label className="terms-check-label">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    required
                  />
                  <span>
                    {t.ruleAcceptTerms}{' '}
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => setShowTermsBox((v) => !v)}
                    >
                      ({showTermsBox ? t.ruleHideTerms : t.ruleViewTerms})
                    </button>
                  </span>
                </label>
                {showTermsBox && <div className="terms-summary">{t.termsBody}</div>}
              </div>
            </>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (mode === 'register' && !canRegister)}
            style={{ marginTop: '4px' }}
          >
            {submitting
              ? t.authProcessing
              : mode === 'login'
                ? t.authLoginBtn
                : t.authRegisterBtn}
          </button>
        </form>
      </div>
    </div>
  );
};
