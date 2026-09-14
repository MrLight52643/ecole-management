export interface ProfNavLink {
  href: string;
  label: string;
}

export const profNavLinks: ProfNavLink[] = [
  { href: '/prof/dashboard', label: 'Dashboard' },
  { href: '/prof/appel', label: "Faire l'appel" },
  { href: '/prof/eleves', label: 'Mes élèves' },
  { href: '/prof/recitations', label: 'Récitations' },
  { href: '/prof/comportement', label: 'Comportement' },
  { href: '/prof/devoirs', label: 'Devoirs' },
  { href: '/prof/reunions', label: 'Réunions' },
  { href: '/prof/presences', label: 'Présences' },
  { href: '/prof/absences-prevues', label: 'Absences annoncées' },
  { href: '/prof/parametres', label: 'Paramètres' },
];
