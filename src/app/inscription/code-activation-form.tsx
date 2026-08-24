'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { verifierCodeActivation } from '@/lib/actions/codes-activation';

const TEAL = '#2bbfa4';

export function CodeActivationForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setLoading(true);

    const result = await verifierCodeActivation(code);

    if (!result.success) {
      setErreur(result.error || 'Code invalide');
      setLoading(false);
      return;
    }

    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 420, margin: '0 auto' }}>
      <label
        htmlFor="code-activation"
        style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: '#1a1f36', marginBottom: 8 }}
      >
        Code d&apos;activation <span style={{ color: '#e05252' }}>*</span>
      </label>
      <input
        id="code-activation"
        name="code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="XXXX-XXXX"
        autoComplete="off"
        maxLength={20}
        disabled={loading}
        style={{
          width: '100%',
          padding: '13px 16px',
          borderRadius: 10,
          border: `1.5px solid ${erreur ? '#e05252' : '#e8ecf0'}`,
          fontSize: 16,
          fontWeight: 600,
          letterSpacing: 2,
          textAlign: 'center',
          fontFamily: 'inherit',
          color: '#1a1f36',
          outline: 'none',
        }}
      />

      {erreur && (
        <p style={{ fontSize: 13, color: '#e05252', marginTop: 10, textAlign: 'center' }}>{erreur}</p>
      )}

      <button
        type="submit"
        disabled={loading || !code.trim()}
        style={{
          width: '100%',
          marginTop: 20,
          padding: '13px',
          background: TEAL,
          color: 'white',
          borderRadius: 10,
          fontSize: 14,
          fontWeight: 600,
          fontFamily: 'inherit',
          border: 'none',
          cursor: loading || !code.trim() ? 'not-allowed' : 'pointer',
          opacity: loading || !code.trim() ? 0.6 : 1,
          transition: 'opacity 0.15s',
        }}
      >
        {loading ? 'Vérification...' : 'Valider le code'}
      </button>

      <p style={{ fontSize: 12.5, color: '#8a94a6', textAlign: 'center', marginTop: 18, lineHeight: 1.6 }}>
        Ce code vous est remis par l&apos;administration de l&apos;école. Contactez-le au{' '}
        <a href="tel:0679794756" style={{ color: TEAL, fontWeight: 600, textDecoration: 'none' }}>
          06 79 79 47 56
        </a>{' '}
        si vous n&apos;en avez pas.
      </p>
    </form>
  );
}
