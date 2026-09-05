'use client';

import { useState, useTransition } from 'react';
import { login, getCurrentUserRole } from '@/lib/auth/actions';
import { requestPasswordReset } from '@/lib/actions/auth-password';
import { logger } from '@/lib/utils/logger';

const TEAL = '#2bbfa4';

const PURGE_FLAG = 'login-cache-purged';

// Un build périmé servi par le service worker appelle des IDs de Server Action qui
// n'existent plus : l'appel rejette. On purge caches + SW et on recharge une seule fois.
async function purgeCachesAndReload() {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // purge best-effort : on recharge quand même
  }
  window.location.reload();
}

type View = 'login' | 'forgot' | 'forgot-sent';

function FloatingInput({
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  disabled,
  rightSlot,
}: {
  label: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  disabled?: boolean;
  rightSlot?: React.ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div
      className="flex items-center transition-all"
      style={{
        borderRadius: 10,
        background: focused ? '#fff' : '#f5f7fa',
        border: `1.5px solid ${focused ? TEAL : '#e8ecf0'}`,
      }}
    >
      <div className="flex-1">
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            color: '#8a94a6',
            paddingTop: 10,
            paddingLeft: 14,
            marginBottom: 2,
          }}
        >
          {label}
        </label>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoComplete={autoComplete}
          disabled={disabled}
          style={{
            width: '100%',
            border: 'none',
            outline: 'none',
            background: 'transparent',
            fontSize: 15,
            color: '#1a1f36',
            padding: '4px 14px 12px',
            fontWeight: 500,
            fontFamily: 'inherit',
          }}
        />
      </div>
      {rightSlot}
    </div>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="12" y="34" width="48" height="34" rx="8" fill="#2bbfa4"/>
      <path d="M22 34V24a14 14 0 0 1 28 0v10" stroke="#f5c842" strokeWidth="5" strokeLinecap="round"/>
      <circle cx="36" cy="51" r="5" fill="white"/>
      <rect x="34" y="51" width="4" height="7" rx="2" fill="white"/>
    </svg>
  );
}

export function LoginForm() {
  const [view, setView] = useState<View>('login');
  const [isPending, startTransition] = useTransition();
  const [isResetting, startResetTransition] = useTransition();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const result = await login(email, password, rememberMe);
        if (result.success) {
          sessionStorage.removeItem(PURGE_FLAG);
          const role = await getCurrentUserRole();
          let redirectUrl = '/admin/dashboard';
          if (role === 'admin_system') redirectUrl = '/admin-system';
          else if (role === 'admin') redirectUrl = '/admin/dashboard';
          else if (role === 'professeur') redirectUrl = '/prof/dashboard';
          else if (role === 'parent') redirectUrl = '/parent/dashboard';
          logger.log('[LOGIN FORM] Redirecting to', redirectUrl);
          window.location.href = redirectUrl;
        } else {
          setError(result.error || 'Erreur de connexion');
        }
      } catch (err) {
        logger.error('[LOGIN FORM] Server Action injoignable', err);
        if (sessionStorage.getItem(PURGE_FLAG)) {
          setError('Erreur de connexion. Videz le cache du navigateur puis réessayez.');
          return;
        }
        sessionStorage.setItem(PURGE_FLAG, '1');
        await purgeCachesAndReload();
      }
    });
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (!resetEmail) { setResetError('Veuillez saisir votre adresse e-mail.'); return; }
    startResetTransition(async () => {
      const result = await requestPasswordReset(resetEmail);
      if (result.success) {
        setView('forgot-sent');
      } else {
        setResetError(result.error || 'Erreur inattendue');
      }
    });
  };

  if (view === 'forgot') {
    return (
      <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <LockIcon />
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1f36', margin: '20px 0 10px', textAlign: 'center' }}>
          Mot de passe oublié ?
        </h2>
        <p style={{ fontSize: 13.5, color: '#8a94a6', textAlign: 'center', marginBottom: 28, maxWidth: 320, lineHeight: 1.6 }}>
          Saisissez l'adresse email associée à votre compte et nous vous enverrons un lien de réinitialisation.
        </p>

        <div style={{ width: '100%', marginBottom: 24 }}>
          <FloatingInput
            label="Adresse email"
            type="email"
            value={resetEmail}
            onChange={setResetEmail}
            autoComplete="email"
            disabled={isResetting}
          />
        </div>

        {resetError && (
          <p style={{ color: '#e05252', fontSize: 13, marginBottom: 14, fontWeight: 500, alignSelf: 'flex-start' }}>
            {resetError}
          </p>
        )}

        <button
          type="submit"
          disabled={isResetting}
          style={{
            width: '100%',
            padding: '15px',
            background: isResetting ? '#555' : '#1a1f36',
            color: 'white',
            border: 'none',
            borderRadius: 10,
            fontSize: 15,
            fontWeight: 700,
            fontFamily: 'inherit',
            cursor: isResetting ? 'not-allowed' : 'pointer',
            transition: 'background 0.2s',
            letterSpacing: '0.01em',
          }}
          onMouseOver={(e) => { if (!isResetting) e.currentTarget.style.background = '#2d3456'; }}
          onMouseOut={(e) => { if (!isResetting) e.currentTarget.style.background = '#1a1f36'; }}
        >
          {isResetting ? 'Envoi…' : 'Envoyer le lien de réinitialisation'}
        </button>

        <button
          type="button"
          onClick={() => { setView('login'); setResetError(null); }}
          style={{
            marginTop: 20,
            fontSize: 13.5,
            color: '#8a94a6',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
          onMouseOver={(e) => (e.currentTarget.style.color = TEAL)}
          onMouseOut={(e) => (e.currentTarget.style.color = '#8a94a6')}
        >
          ‹ Retour à la connexion
        </button>
      </form>
    );
  }

  if (view === 'forgot-sent') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          background: '#eaf7f4',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
        }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={TEAL} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1f36', marginBottom: 10 }}>E-mail envoyé !</h2>
        <p style={{ fontSize: 13.5, color: '#8a94a6', marginBottom: 28, maxWidth: 320, lineHeight: 1.6 }}>
          Vérifiez votre boîte mail. Un lien de réinitialisation a été envoyé à{' '}
          <strong style={{ color: '#1a1f36' }}>{resetEmail}</strong>.
        </p>
        <button
          type="button"
          onClick={() => { setView('login'); setResetEmail(''); }}
          style={{
            fontSize: 13.5,
            color: TEAL,
            fontWeight: 600,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
          onMouseOver={(e) => (e.currentTarget.style.textDecoration = 'underline')}
          onMouseOut={(e) => (e.currentTarget.style.textDecoration = 'none')}
        >
          ‹ Retour à la connexion
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1f36', marginBottom: 6 }}>
        Connectez-vous à votre compte
      </h2>
      <p style={{ fontSize: 13.5, color: '#8a94a6', marginBottom: 28, fontWeight: 400 }}>
        Accédez à votre espace de gestion
      </p>

      <div style={{ marginBottom: 16 }}>
        <FloatingInput
          label="Adresse e-mail"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          disabled={isPending}
        />
      </div>

      <div style={{ textAlign: 'right', marginBottom: 6 }}>
        <button
          type="button"
          onClick={() => setView('forgot')}
          style={{
            background: 'none',
            border: 'none',
            fontSize: 12.5,
            color: '#8a94a6',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 500,
          }}
          onMouseOver={(e) => (e.currentTarget.style.color = TEAL)}
          onMouseOut={(e) => (e.currentTarget.style.color = '#8a94a6')}
        >
          Mot de passe oublié ?
        </button>
      </div>

      <div style={{ marginBottom: 20 }}>
        <FloatingInput
          label="Mot de passe"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          disabled={isPending}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '0 14px',
                color: '#b0b8c8',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <EyeIcon open={showPassword} />
            </button>
          }
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <input
          id="remember-me"
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          disabled={isPending}
          style={{ width: 15, height: 15, accentColor: TEAL, cursor: 'pointer' }}
        />
        <label
          htmlFor="remember-me"
          style={{ fontSize: 13, color: '#8a94a6', cursor: 'pointer', fontWeight: 400 }}
        >
          Rester connecté (7 jours)
        </label>
      </div>

      {error && (
        <p style={{ color: '#e05252', fontSize: 13, marginBottom: 14, fontWeight: 500 }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        style={{
          width: '100%',
          padding: '15px',
          background: isPending ? '#555' : '#1a1f36',
          color: 'white',
          border: 'none',
          borderRadius: 10,
          fontSize: 15,
          fontWeight: 700,
          fontFamily: 'inherit',
          cursor: isPending ? 'not-allowed' : 'pointer',
          transition: 'background 0.2s',
          letterSpacing: '0.01em',
        }}
        onMouseOver={(e) => { if (!isPending) e.currentTarget.style.background = '#2d3456'; }}
        onMouseOut={(e) => { if (!isPending) e.currentTarget.style.background = '#1a1f36'; }}
      >
        {isPending ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  );
}
