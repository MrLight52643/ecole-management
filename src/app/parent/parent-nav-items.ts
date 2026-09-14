export interface ParentNavItem {
  href: string;
  label: string;
}

export const parentNavItems: ParentNavItem[] = [
  { href: '/parent/dashboard', label: 'Dashboard' },
  { href: '/parent/enfants', label: 'Mes enfants' },
  { href: '/parent/recitations', label: 'Récitations' },
  { href: '/parent/devoirs', label: 'Devoirs' },
  { href: '/parent/reunions', label: 'Réunions' },
  { href: '/parent/justifications', label: 'Justifications' },
  { href: '/parent/absences', label: 'Absences annoncées' },
  { href: '/parent/parametres', label: 'Paramètres' },
];
