import Link from 'next/link';
import Image from 'next/image';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { lireCodeValideDepuisCookie } from '@/lib/helpers/code-activation';
import { ChoixFormule } from './choix-formule';
import { CodeActivationForm } from './code-activation-form';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const dynamic = 'force-dynamic';

const TEAL = '#2bbfa4';

export default async function InscriptionPage() {
  const inscriptionsActives = await isInscriptionsActives();
  const codeActive = await lireCodeValideDepuisCookie();

  if (!inscriptionsActives) {
    return (
      <main
        className={`${jakarta.className} min-h-screen flex flex-col items-center justify-center p-5`}
        style={{ background: '#f0f4f8' }}
      >
        <div className="w-full" style={{ maxWidth: 780 }}>
          <div className="mb-6 pl-1">
            <div className="w-9 h-9 flex items-center justify-center" style={{ background: TEAL, borderRadius: 8 }}>
              <span className="text-white font-extrabold text-lg leading-none">M</span>
            </div>
          </div>
          <div style={{ background: 'white', borderRadius: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.08)', padding: '52px 48px 40px' }}>
            <Link
              href="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13.5, color: '#8a94a6', textDecoration: 'none', fontWeight: 500, marginBottom: 32 }}
              className="hover:text-[#2bbfa4] transition-colors"
            >
              ‹ Retour
            </Link>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#fff3e0', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: '#1a1f36', marginBottom: 10 }}>Inscriptions fermées</h1>
              <p style={{ fontSize: 14, color: '#8a94a6', marginBottom: 8, maxWidth: 360, lineHeight: 1.6 }}>
                Les inscriptions ne sont pas ouvertes pour le moment.
              </p>
              <p style={{ fontSize: 13, color: '#8a94a6', maxWidth: 360, lineHeight: 1.6 }}>
                Veuillez revenir ultérieurement ou contacter l'administration.
              </p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`${jakarta.className} min-h-screen flex flex-col items-center justify-center p-5`}
      style={{ background: '#f0f4f8' }}
    >
      <div className="w-full" style={{ maxWidth: 780 }}>
        {/* Logo */}
        <div className="mb-6 pl-1">
          <div className="w-9 h-9 flex items-center justify-center" style={{ background: TEAL, borderRadius: 8 }}>
            <span className="text-white font-extrabold text-lg leading-none">M</span>
          </div>
        </div>

        {/* Card */}
        <div style={{ background: 'white', borderRadius: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.08)', padding: '52px 48px 40px' }}>
          {/* Back link */}
          <Link
            href="/"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13.5, color: '#8a94a6', textDecoration: 'none', fontWeight: 500, marginBottom: 32 }}
            className="hover:text-[#2bbfa4] transition-colors"
          >
            ‹ Retour
          </Link>

          {/* Header */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 40 }}>
            <Image src="/logo.png" alt="Logo" width={100} height={100} priority className="object-contain" />
            <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1a1f36', marginTop: 24, marginBottom: 8 }}>
              Inscription
            </h1>
            <p style={{ fontSize: 14.5, color: '#8a94a6', fontWeight: 500, textAlign: 'center' }}>
              {codeActive
                ? "Choisissez le type d'inscription qui vous correspond"
                : "Saisissez votre code d'activation pour accéder au formulaire"}
            </p>
          </div>

          {/* Code d'activation ou choix du type */}
          {codeActive ? <ChoixFormule /> : <CodeActivationForm />}

          {/* Footer note */}
          {codeActive && (
            <p style={{ fontSize: 12.5, color: '#8a94a6', textAlign: 'center', marginTop: 28 }}>
              Tous les champs marqués d'un astérisque (<span style={{ color: '#e05252', fontWeight: 700 }}>*</span>) sont{' '}
              <span style={{ color: TEAL, fontWeight: 600 }}>obligatoires</span>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
