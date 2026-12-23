import React, { useState } from 'react';
import { Lock, Mail, User, X } from 'lucide-react';
import { loginUser, registerUser } from '../api';
import type { AuthUser } from '../types/trip';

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
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await registerUser({ name: name.trim(), email: email.trim(), password })
          : await loginUser({ email: email.trim(), password });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Iniciar sessão na FairTryp' : 'Criar conta na FairTryp'}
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
            <h2>{mode === 'login' ? 'Bem-vindo de volta' : 'Criar conta FairTryp'}</h2>
            <p>
              {contextMessage ||
                'Guarde viagens completas (transportes, alojamentos e guia PDF) nos favoritos do seu perfil.'}
            </p>
          </div>
          <button type="button" className="modal-close" aria-label="Fechar" onClick={onClose}>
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
            Entrar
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
            Registar
          </button>
        </div>

        {error && (
          <div className="error-box" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">
                <User size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                Nome
              </label>
              <input
                id="auth-name"
                className="input"
                type="text"
                required
                minLength={2}
                placeholder="Ex: Guilherme Ferreira"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">
              <Mail size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Email
            </label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder="nome@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">
              <Lock size={13} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
              Palavra-passe
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ marginTop: '6px' }}>
            {submitting
              ? 'A processar…'
              : mode === 'login'
                ? 'Entrar na minha conta'
                : 'Criar conta gratuita'}
          </button>
        </form>
      </div>
    </div>
  );
};
