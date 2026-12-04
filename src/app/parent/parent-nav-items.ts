export interface ParentNavItem {
  href: string;
  label: string;
  match?: string[];
}

export const parentNavItems: ParentNavItem[] = [
  { href: '/parent/dashboard', label: 'Accueil' },
  {
    href: '/parent/enfants',
    label: 'Mes enfants',
    match: ['/parent/enfants', '/parent/prises-en-charge'],
  },
  {
    href: '/parent/recitations',
    label: 'Suivi',
    match: ['/parent/recitations', '/parent/poemes', '/parent/devoirs', '/parent/resultats'],
  },
  {
    href: '/parent/justifications',
    label: 'Absences',
    match: ['/parent/justifications', '/parent/absences'],
  },
  { href: '/parent/messages', label: 'Messages' },
  { href: '/parent/reunions', label: 'Réunions' },
  { href: '/parent/parametres', label: 'Paramètres' },
];

export interface ParentTab {
  href: string;
  label: string;
  // Affiche seulement si au moins un enfant est en filiere Coran (double filiere comprise)
  coranOnly?: boolean;
}

// Onglets d'un groupe. Le groupe actif est resolu par egalite stricte du
// pathname : la fiche d'un enfant (/parent/enfants/[id]) s'affiche sans onglets.
export const parentTabGroups: ParentTab[][] = [
  [
    { href: '/parent/enfants', label: 'Enfants' },
    { href: '/parent/prises-en-charge', label: 'Prises en charge' },
  ],
  [
    { href: '/parent/recitations', label: 'Récitations' },
    { href: '/parent/poemes', label: 'Poèmes', coranOnly: true },
    { href: '/parent/devoirs', label: 'Devoirs' },
    { href: '/parent/resultats', label: 'Résultats' },
  ],
  [
    { href: '/parent/justifications', label: 'Justifier une absence' },
    { href: '/parent/absences', label: "Prévenir d'une absence" },
  ],
];
