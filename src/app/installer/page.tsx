'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { Download, Smartphone, Monitor, Apple, CheckCircle2, Share, PlusSquare } from 'lucide-react';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function StepNumber({ n }: { n: number }) {
  return (
    <div
      style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: '#f0f4f8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        fontWeight: 700,
        color: '#1a1f36',
        flexShrink: 0,
      }}
    >
      {n}
    </div>
  );
}

function SectionCard({
  title,
  icon,
  badge,
  highlighted,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  badge?: boolean;
  highlighted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        background: 'white',
        borderRadius: 16,
        boxShadow: highlighted
          ? '0 0 0 2px #2bbfa4, 0 4px 20px rgba(0,0,0,0.06)'
          : '0 2px 12px rgba(0,0,0,0.06)',
        padding: '20px 24px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <span style={{ color: '#2bbfa4' }}>{icon}</span>
        <span style={{ fontWeight: 700, fontSize: 15, color: '#1a1f36' }}>{title}</span>
        {badge && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              background: '#2bbfa4',
              color: 'white',
              padding: '2px 8px',
              borderRadius: 20,
            }}
          >
            Votre appareil
          </span>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
      <StepNumber n={n} />
      <p style={{ fontSize: 14, color: '#4a5568', lineHeight: 1.5, margin: 0 }}>{children}</p>
    </div>
  );
}

export default function InstallerPage() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const userAgent = navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);

    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);
    setIsDesktop(!isIOSDevice && !isAndroidDevice);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setIsInstalled(true);
    setDeferredPrompt(null);
  };

  return (
    <main
      className={jakarta.className}
      style={{ minHeight: '100vh', background: '#f0f4f8', padding: '40px 20px 60px' }}
    >
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        {/* Logo */}
        <div style={{ marginBottom: 24 }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <div
              style={{
                width: 36,
                height: 36,
                background: '#2bbfa4',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ color: 'white', fontWeight: 800, fontSize: 18, lineHeight: 1 }}>M</span>
            </div>
          </Link>
        </div>

        {/* Card principale */}
        <div
          style={{
            background: 'white',
            borderRadius: 20,
            boxShadow: '0 8px 40px rgba(0,0,0,0.08)',
            padding: '40px 36px 36px',
            marginBottom: 20,
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 32 }}>
            <Image
              src="/logo.png"
              alt="Logo Mosquée Omar"
              width={80}
              height={80}
              priority
              className="object-contain"
              style={{ marginBottom: 16 }}
            />
            <h1 style={{ fontSize: 24, fontWeight: 800, color: '#1a1f36', margin: 0, textAlign: 'center' }}>
              Installer l'application
            </h1>
            <p style={{ fontSize: 14, color: '#8a94a6', fontWeight: 500, marginTop: 6, textAlign: 'center' }}>
              Accédez rapidement depuis votre écran d'accueil
            </p>
          </div>

          {/* Statut installé */}
          {isInstalled && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                background: '#f0fdf4',
                border: '1.5px solid #86efac',
                borderRadius: 12,
                padding: '14px 18px',
                marginBottom: 24,
              }}
            >
              <CheckCircle2 style={{ color: '#16a34a', width: 22, height: 22, flexShrink: 0 }} />
              <div>
                <p style={{ fontWeight: 700, fontSize: 14, color: '#15803d', margin: 0 }}>Application installée</p>
                <p style={{ fontSize: 13, color: '#22c55e', margin: 0 }}>Ouvrez-la depuis votre écran d'accueil</p>
              </div>
            </div>
          )}

          {/* Bouton install direct (Chrome/Edge) */}
          {deferredPrompt && !isInstalled && (
            <div style={{ marginBottom: 28, textAlign: 'center' }}>
              <button
                onClick={handleInstall}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '13px 32px',
                  borderRadius: 10,
                  fontSize: 15,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                  background: '#1a1f36',
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                <Download style={{ width: 18, height: 18 }} />
                Installer l'application
              </button>
              <p style={{ fontSize: 12, color: '#8a94a6', marginTop: 8 }}>
                Votre navigateur supporte l'installation directe
              </p>
            </div>
          )}

          {/* Instructions par plateforme */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: '#8a94a6', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Instructions
            </p>

            {/* iOS */}
            <SectionCard
              title="iPhone / iPad (Safari)"
              icon={<Apple style={{ width: 18, height: 18 }} />}
              badge={isIOS}
              highlighted={isIOS}
            >
              <Step n={1}>
                Appuyez sur le bouton <strong>Partager</strong>{' '}
                <Share style={{ width: 14, height: 14, display: 'inline', verticalAlign: 'middle', color: '#2bbfa4' }} />
              </Step>
              <Step n={2}>
                Faites défiler et appuyez sur <strong>"Sur l'écran d'accueil"</strong>{' '}
                <PlusSquare style={{ width: 14, height: 14, display: 'inline', verticalAlign: 'middle', color: '#8a94a6' }} />
              </Step>
              <Step n={3}>Appuyez sur <strong>"Ajouter"</strong></Step>
            </SectionCard>

            {/* Android */}
            <SectionCard
              title="Android (Chrome)"
              icon={<Smartphone style={{ width: 18, height: 18 }} />}
              badge={isAndroid}
              highlighted={isAndroid && !deferredPrompt}
            >
              {deferredPrompt ? (
                <p style={{ fontSize: 14, color: '#16a34a', fontWeight: 600, margin: 0 }}>
                  Utilisez le bouton "Installer l'application" ci-dessus
                </p>
              ) : (
                <>
                  <Step n={1}>Appuyez sur le menu <strong>(3 points)</strong> en haut à droite</Step>
                  <Step n={2}>Appuyez sur <strong>"Installer l'application"</strong> ou <strong>"Ajouter à l'écran d'accueil"</strong></Step>
                  <Step n={3}>Confirmez en appuyant sur <strong>"Installer"</strong></Step>
                </>
              )}
            </SectionCard>

            {/* Desktop */}
            <SectionCard
              title="Ordinateur (Chrome / Edge)"
              icon={<Monitor style={{ width: 18, height: 18 }} />}
              badge={isDesktop}
              highlighted={isDesktop && !deferredPrompt}
            >
              {deferredPrompt ? (
                <p style={{ fontSize: 14, color: '#16a34a', fontWeight: 600, margin: 0 }}>
                  Utilisez le bouton "Installer l'application" ci-dessus
                </p>
              ) : (
                <>
                  <Step n={1}>Cherchez l'icône d'installation dans la barre d'adresse (à droite)</Step>
                  <Step n={2}>Ou cliquez sur le menu <strong>(3 points)</strong> puis <strong>"Installer..."</strong></Step>
                  <Step n={3}>Confirmez l'installation</Step>
                </>
              )}
            </SectionCard>
          </div>
        </div>

        {/* Avantages */}
        <div
          style={{
            background: 'white',
            borderRadius: 16,
            boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
            padding: '20px 24px',
            marginBottom: 24,
          }}
        >
          <p style={{ fontSize: 13, fontWeight: 700, color: '#1a1f36', marginBottom: 12 }}>
            Pourquoi installer ?
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              'Accès rapide depuis l'écran d'accueil',
              'Fonctionne hors connexion (mode limité)',
              'Notifications push',
              'Expérience plein écran',
            ].map((item) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 style={{ width: 16, height: 16, color: '#2bbfa4', flexShrink: 0 }} />
                <span style={{ fontSize: 14, color: '#4a5568' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Retour */}
        <div style={{ textAlign: 'center' }}>
          <Link
            href="/"
            style={{ fontSize: 13, color: '#8a94a6', textDecoration: 'none', fontWeight: 500 }}
          >
            ‹ Retour à l'accueil
          </Link>
        </div>
      </div>
    </main>
  );
}
