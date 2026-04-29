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
            style={{ background: '#2bbfa4', borderRadius: 8 }}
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
          <Link
              href="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13.5, color: '#8a94a6', textDecoration: 'none', fontWeight: 500, marginBottom: 32 }}
              className="hover:text-[#2bbfa4] transition-colors"
            >
              ‹ Retour
            </Link>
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

          <h1 style={{ fontSize: 30, fontWeight: 800, color: '#1a1f36', marginBottom: 8, textAlign: 'center' }}>
            Mosquée Omar
          </h1>

          <p style={{ fontSize: 15, color: '#8a94a6', fontWeight: 500, marginBottom: 36, textAlign: 'center' }}>
            Accueil
          </p>

          <div className="flex gap-3 flex-wrap justify-center">
            <Link
              href="/login"
              style={{
                padding: '12px 32px',
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 600,
                fontFamily: 'inherit',
                background: 'white',
                color: '#1a1f36',
                border: '1.5px solid #d0d7e2',
                textDecoration: 'none',
                display: 'inline-block',
                transition: 'background 0.18s',
              }}
              className="hover:bg-gray-50"
            >
              Se connecter
            </Link>
            {inscriptionsActives && (
              <Link
                href="/inscription"
                style={{
                  padding: '12px 32px',
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: 'inherit',
                  background: '#1a1f36',
                  color: 'white',
                  border: 'none',
                  textDecoration: 'none',
                  display: 'inline-block',
                  transition: 'background 0.18s',
                }}
                className="hover:opacity-90"
              >
                Nouvelle inscription
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
