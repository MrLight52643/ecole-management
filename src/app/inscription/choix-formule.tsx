'use client';

import { useState } from 'react';
import Link from 'next/link';

const BLUE = '#3b82f6';
const GREEN = '#22c55e';

function ChildIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#eff6ff"/>
      <circle cx="20" cy="14" r="5" stroke={BLUE} strokeWidth="1.8" fill="none"/>
      <path d="M10 32c0-5.523 4.477-10 10-10s10 4.477 10 10" stroke={BLUE} strokeWidth="1.8" strokeLinecap="round" fill="none"/>
      <circle cx="14" cy="14" r="5" stroke={BLUE} strokeWidth="1.8" fill="none" opacity="0.4"/>
    </svg>
  );
}

function AdultIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="20" fill="#f0fdf4"/>
      <circle cx="20" cy="14" r="5" stroke={GREEN} strokeWidth="1.8" fill="none"/>
      <path d="M10 32c0-5.523 4.477-10 10-10s10 4.477 10 10" stroke={GREEN} strokeWidth="1.8" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

function TypeCard({
  icon,
  title,
  subtitle,
  bullets,
  buttonLabel,
  buttonColor,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  bullets: string[];
  buttonLabel: string;
  buttonColor: string;
  href: string;
}) {
  const [hover, setHover] = useState(false);

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        flex: 1,
        minWidth: 260,
        background: 'white',
        borderRadius: 16,
        border: `1.5px solid ${hover ? buttonColor : '#e8ecf0'}`,
        padding: '36px 28px 28px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        boxShadow: hover ? `0 8px 32px ${buttonColor}22` : '0 2px 12px rgba(0,0,0,0.05)',
      }}
    >
      <div style={{ marginBottom: 16 }}>{icon}</div>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: '#1a1f36', marginBottom: 8, textAlign: 'center' }}>
        {title}
      </h3>
      <p style={{ fontSize: 13, color: '#8a94a6', textAlign: 'center', marginBottom: 20, lineHeight: 1.55 }}>
        {subtitle}
      </p>
      <ul style={{ listStyle: 'none', padding: 0, width: '100%', marginBottom: 28, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {bullets.map((b, i) => (
          <li key={i} style={{ fontSize: 13, color: '#4a5568', display: 'flex', alignItems: 'flex-start', gap: 8, lineHeight: 1.5 }}>
            <span style={{ color: buttonColor, fontWeight: 700, marginTop: 1, flexShrink: 0 }}>•</span>
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <Link
        href={href}
        style={{
          width: '100%',
          padding: '13px',
          background: buttonColor,
          color: 'white',
          borderRadius: 10,
          fontSize: 14,
          fontWeight: 600,
          fontFamily: 'inherit',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          textDecoration: 'none',
          transition: 'opacity 0.15s',
        }}
        className="hover:opacity-85"
      >
        {buttonLabel} <span style={{ fontSize: 16 }}>→</span>
      </Link>
    </div>
  );
}

export function ChoixFormule() {
  return (
    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
      <TypeCard
        icon={<ChildIcon />}
        title="Inscription Enfant"
        subtitle="Pour inscrire votre enfant aux cours de Coran ou d'Arabe"
        bullets={[
          'Cours adaptés aux enfants',
          'Informations sur le tuteur légal requises',
          'Autorisations parentales nécessaires',
        ]}
        buttonLabel="Inscrire un enfant"
        buttonColor={BLUE}
        href="/inscription/enfant"
      />
      <TypeCard
        icon={<AdultIcon />}
        title="Inscription Adulte"
        subtitle="Pour vous inscrire personnellement aux cours"
        bullets={[
          'Cours pour adultes (hommes et femmes)',
          'Formulaire simplifié',
          'Inscription en votre nom propre',
        ]}
        buttonLabel="M'inscrire en tant qu'adulte"
        buttonColor={GREEN}
        href="/inscription/adulte"
      />
    </div>
  );
}
