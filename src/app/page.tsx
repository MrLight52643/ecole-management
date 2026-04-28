import Link from 'next/link';
import Image from 'next/image';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { isInscriptionsActives } from '@/lib/actions/parametres-systeme';
import { RefreshButton } from '@/components/refresh-button';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const dynamic = 'force-dynamic';

const TEAL = '#2bbfa4';

export default async function Home() {
  const inscriptionsActives = await isInscriptionsActives();

  return (
    <main
      className={`${jakarta.className} min-h-screen flex flex-col items-center justify-center p-5`}
      style={{ background: '#f0f4f8' }}
    >
      <RefreshButton />
      <div className="w-full" style={{ maxWidth: 700 }}>
        {/* Logo */}
        <div className="mb-6 pl-1">
          <div
            className="w-9 h-9 flex items-center justify-center"
            style={{ background: TEAL, borderRadius: 8 }}
          >
            <span className="text-white font-extrabold text-lg leading-none">M</span>
          </div>
        </div>

        {/* Card */}
        <div
          className="flex flex-col items-center"
          style={{
            background: 'white',
            borderRadius: 20,
            boxShadow: '0 8px 40px rgba(0,0,0,0.08)',
            padding: '60px 48px 52px',
          }}
        >
          {/* Image */}
          <div className="mb-8">
            <Image
              src="/logo.png"
              alt="Logo Mosquée Omar"
              width={160}
              height={160}
              priority
              className="object-contain"
            />
          </div>

          {/* Title */}
          <h1 style={{ fontSize: 30, fontWeight: 800, color: '#1a1f36', marginBottom: 8, textAlign: 'center' }}>
            Mosquée Omar
          </h1>

          {/* Subtitle */}
          <p style={{ fontSize: 15, color: '#8a94a6', fontWeight: 500, marginBottom: 36, textAlign: 'center' }}>
            Accueil
          </p>

          {/* Buttons */}
          <div className="flex gap-3 flex-wrap justify-center">
            <Link href="/login">
              <button
                style={{
                  padding: '12px 32px',
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  background: 'white',
                  color: '#1a1f36',
                  border: '1.5px solid #d0d7e2',
                  transition: 'background 0.18s',
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = '#f5f7fa')}
                onMouseOut={(e) => (e.currentTarget.style.background = 'white')}
              >
                Se connecter
              </button>
            </Link>
            {inscriptionsActives && (
              <Link href="/inscription">
                <button
                  style={{
                    padding: '12px 32px',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                    background: '#1a1f36',
                    color: 'white',
                    border: 'none',
                    transition: 'background 0.18s',
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.background = '#2d3456')}
                  onMouseOut={(e) => (e.currentTarget.style.background = '#1a1f36')}
                >
                  Nouvelle inscription
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
