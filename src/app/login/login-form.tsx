'use client';

import { useState, useTransition } from 'react';
import { login, getCurrentUserRole } from '@/lib/auth/actions';
import { ForgotPasswordDialog } from '@/components/forgot-password-dialog';
import { logger } from '@/lib/utils/logger';

const TEAL = '#2bbfa4';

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

export function LoginForm() {
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await login(email, password, rememberMe);
      if (result.success) {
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
    });
  };

  return (
    <>
      <form onSubmit={handleSubmit}>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1f36', marginBottom: 6 }}>
          Connectez-vous à votre compte
        </h2>
        <p style={{ fontSize: 13.5, color: '#8a94a6', marginBottom: 28, fontWeight: 400 }}>
          Accédez à votre espace de gestion
        </p>

        {/* Email */}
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

        {/* Mot de passe oublié */}
        <div style={{ textAlign: 'right', marginBottom: 6 }}>
          <button
            type="button"
            onClick={() => setShowForgotPassword(true)}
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

        {/* Password */}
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

        {/* Remember me */}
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

        {/* Submit */}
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

      <ForgotPasswordDialog
        open={showForgotPassword}
        onOpenChange={setShowForgotPassword}
      />
    </>
  );
}
