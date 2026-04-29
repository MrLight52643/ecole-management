import { redirect } from 'next/navigation';
import Link from 'next/link';
import { LoginForm } from './login-form';
import { auth } from '@/lib/auth/auth';
import { Plus_Jakarta_Sans } from 'next/font/google';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

function Illustration() {
  const TEAL = '#2bbfa4';
  return (
    <svg width="300" height="200" viewBox="0 0 320 220" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="50" y="40" width="160" height="130" rx="12" fill="white" filter="url(#shadow1)"/>
      <circle cx="66" cy="57" r="4" fill="#ff5f57"/>
      <circle cx="79" cy="57" r="4" fill="#febc2e"/>
      <circle cx="92" cy="57" r="4" fill="#28c840"/>
      <path d="M60 120 Q75 100 90 115 Q105 130 120 110 Q135 90 150 105 Q165 120 175 108" stroke={TEAL} strokeWidth="2.5" fill="none" strokeLinecap="round"/>
      <rect x="62" y="140" width="8" height="16" rx="2" fill={TEAL} opacity="0.3"/>
      <rect x="74" y="132" width="8" height="24" rx="2" fill={TEAL} opacity="0.5"/>
      <rect x="86" y="136" width="8" height="20" rx="2" fill={TEAL}/>
      <rect x="98" y="128" width="8" height="28" rx="2" fill={TEAL} opacity="0.7"/>
      <ellipse cx="135" cy="155" rx="10" ry="6" fill="#f4a56a" transform="rotate(-20 135 155)"/>
      <rect x="128" y="148" width="8" height="14" rx="4" fill="#f4a56a" transform="rotate(-20 135 155)"/>
      <rect x="170" y="20" width="110" height="80" rx="10" fill="white" filter="url(#shadow1)"/>
      <circle cx="235" cy="44" r="12" fill="#ffe07a"/>
      <polygon points="185,90 210,50 235,90" fill="#7ecfc0"/>
      <polygon points="205,90 228,58 250,90" fill={TEAL}/>
      <circle cx="264" cy="38" r="8" stroke="#ccc" strokeWidth="1.5" fill="white"/>
      <line x1="270" y1="44" x2="275" y2="49" stroke="#ccc" strokeWidth="1.5" strokeLinecap="round"/>
      <rect x="190" y="115" width="110" height="80" rx="10" fill="white" filter="url(#shadow1)"/>
      <circle cx="225" cy="153" r="22" fill="#eee"/>
      <path d="M225 153 L247 153 A22 22 0 0 0 236 133 Z" fill="#f4a56a"/>
      <path d="M225 153 L236 133 A22 22 0 0 0 209 142 Z" fill={TEAL}/>
      <path d="M225 153 L209 142 A22 22 0 0 0 225 175 A22 22 0 0 0 247 153 Z" fill="#7ecfc0"/>
      <rect x="256" y="140" width="30" height="4" rx="2" fill="#e8e8e8"/>
      <rect x="256" y="150" width="22" height="4" rx="2" fill="#e8e8e8"/>
      <rect x="256" y="160" width="26" height="4" rx="2" fill="#e8e8e8"/>
      <rect x="155" y="85" width="8" height="34" rx="3" fill="#f4a56a" transform="rotate(35 155 85)"/>
      <polygon points="155,85 163,85 159,77" fill="#e8936a" transform="rotate(35 155 85)"/>
      <rect x="155" y="116" width="8" height="5" rx="1" fill="#555" transform="rotate(35 155 85)"/>
      <defs>
        <filter id="shadow1" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="8" floodColor="#000" floodOpacity="0.08"/>
        </filter>
      </defs>
    </svg>
  );
}

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) {
    const role = session.user.role;
    if (role === 'admin_system') redirect('/admin-system');
    if (role === 'admin') redirect('/admin/dashboard');
    if (role === 'professeur') redirect('/prof/dashboard');
    if (role === 'parent') redirect('/parent/dashboard');
    redirect('/admin/dashboard');
  }

  return (
    <div
      className={`${jakarta.className} min-h-screen flex items-center justify-center p-5`}
      style={{ background: '#f0f4f8' }}
    >
      <div className="w-full" style={{ maxWidth: 900 }}>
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
          className="flex overflow-hidden w-full"
          style={{ borderRadius: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.08)', minHeight: 420, background: 'white' }}
        >
          {/* Left panel — masqué sur mobile */}
          <div
            className="hidden md:flex flex-1 flex-col items-center justify-center"
            style={{
              padding: '48px 40px',
              background: 'linear-gradient(150deg, #f7fbfa 0%, #eaf7f4 100%)',
            }}
          >
            <h1
              className="text-center font-extrabold mb-2"
              style={{ fontSize: 32, color: '#1a1f36' }}
            >
              Marhaba
            </h1>
            <p
              className="text-center font-medium mb-8"
              style={{ fontSize: 14, color: '#2bbfa4' }}
            >
              Bienvenue dans la mosquée Omar
            </p>
            <Illustration />
          </div>

          {/* Right panel — formulaire */}
          <div
            className="flex-1 flex flex-col justify-center"
            style={{ padding: '52px 48px' }}
          >
            <Link
              href="/"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, color: '#8a94a6', textDecoration: 'none', fontWeight: 500, marginBottom: 28 }}
            >
              ‹ Retour
            </Link>
            <LoginForm />
          </div>
        </div>
      </div>
    </div>
  );
}
