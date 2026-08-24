import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { InscriptionWizardEnfant } from './inscription-wizard-enfant';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { lireCodeValideDepuisCookie } from '@/lib/helpers/code-activation';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400','500','600','700','800'] });

// Force dynamic rendering (utilise cookies pour vérifier inscriptions ouvertes)
export const dynamic = 'force-dynamic';

export default async function InscriptionEnfantPage() {
  const inscriptionsActives = await isInscriptionsActives();

  if (!inscriptionsActives) {
    redirect('/inscription');
  }

  const codeActive = await lireCodeValideDepuisCookie();
  if (!codeActive) {
    redirect('/inscription');
  }

  return (
    <main
      className={jakarta.className}
      style={{ background: '#f0f4f8', minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '32px 20px 60px' }}
    >
      <div style={{ width: '100%', maxWidth: 720 }}>
        {/* Logo */}
        <div style={{ marginBottom: 24, paddingLeft: 4 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: '#2bbfa4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: 'white', fontWeight: 800, fontSize: 18, lineHeight: 1 }}>M</span>
          </div>
        </div>

        {/* Main card */}
        <div style={{ background: 'white', borderRadius: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.08)', padding: '40px 44px', width: '100%' }}>
          {/* Back link */}
          <Link
            href="/inscription"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#8a94a6', textDecoration: 'none', fontWeight: 500, marginBottom: 24 }}
          >
            ‹ Retour au choix
          </Link>

          {/* Header */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 32 }}>
            {/* Calligraphy frame */}
            <svg width="88" height="88" viewBox="0 0 180 180" fill="none">
              <rect x="4" y="4" width="172" height="172" rx="6" fill="#3b1e0c"/>
              <rect x="14" y="14" width="152" height="152" rx="4" fill="#c8a96e"/>
              <rect x="24" y="24" width="132" height="132" rx="3" fill="#f5eed8"/>
              <circle cx="90" cy="90" r="52" stroke="#3b1e0c" strokeWidth="2" fill="none"/>
              <circle cx="90" cy="90" r="47" stroke="#3b1e0c" strokeWidth="0.8" fill="none" strokeDasharray="3 3"/>
              {Array.from({length: 24}).map((_, i) => {
                const a = (i / 24) * Math.PI * 2;
                return <circle key={i} cx={90 + 50*Math.cos(a)} cy={90 + 50*Math.sin(a)} r="1.5" fill="#3b1e0c" opacity="0.7"/>;
              })}
              <g transform="translate(90,90)">
                <path d="M-28,-18 Q0,-38 28,-18" stroke="#1a0e05" strokeWidth="3" fill="none" strokeLinecap="round"/>
                <path d="M-28,-18 L-28,14" stroke="#1a0e05" strokeWidth="3" fill="none" strokeLinecap="round"/>
                <path d="M28,-18 L28,14" stroke="#1a0e05" strokeWidth="3" fill="none" strokeLinecap="round"/>
                <path d="M-32,14 Q0,28 32,14" stroke="#1a0e05" strokeWidth="3" fill="none" strokeLinecap="round"/>
                <path d="M-18,-4 Q0,-12 18,-4" stroke="#1a0e05" strokeWidth="2" fill="none" strokeLinecap="round"/>
                <circle cx="0" cy="-8" r="3" fill="#1a0e05"/>
                <circle cx="-10" cy="4" r="1.5" fill="#1a0e05" opacity="0.6"/>
                <circle cx="10" cy="4" r="1.5" fill="#1a0e05" opacity="0.6"/>
              </g>
            </svg>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a1f36', marginTop: 18, marginBottom: 6 }}>Inscription Enfant</h1>
            <p style={{ fontSize: 14, color: '#6b7280', marginBottom: 4, textAlign: 'center' }}>Remplissez le formulaire ci-dessous pour inscrire votre enfant</p>
            <p style={{ fontSize: 12.5, color: '#3b82f6', textAlign: 'center' }}>
              Tous les champs marqués d&apos;un astérisque (<span style={{ color: '#e05252', fontWeight: 700 }}>*</span>) sont obligatoires
            </p>
          </div>

          {/* Wizard */}
          <InscriptionWizardEnfant />
        </div>
      </div>
    </main>
  );
}
