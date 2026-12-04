export interface ProfNavLink {
  href: string;
  label: string;
  match?: string[];
}

export const profNavLinks: ProfNavLink[] = [
  { href: '/prof/dashboard', label: "Aujourd'hui" },
  {
    href: '/prof/appel',
    label: 'Présences',
    match: ['/prof/appel', '/prof/presences', '/prof/absences-prevues', '/prof/justifications'],
  },
  {
    href: '/prof/recitations',
    label: 'Suivi',
    match: ['/prof/recitations', '/prof/revisions', '/prof/poemes', '/prof/devoirs', '/prof/controles', '/prof/bilans'],
  },
  {
    href: '/prof/eleves',
    label: 'Mes élèves',
    match: ['/prof/eleves', '/prof/comportement'],
  },
  { href: '/prof/messages', label: 'Messages' },
  { href: '/prof/reunions', label: 'Réunions' },
  { href: '/prof/parametres', label: 'Paramètres' },
];

export interface ProfTab {
  href: string;
  label: string;
  // Onglet reserve a la filiere Coran : cote Arabe la validation reste a l'admin
  coranOnly?: boolean;
  arabeOnly?: boolean;
}

// Onglets d'un groupe de navigation. Le groupe actif est resolu par egalite stricte
// du pathname : les ecrans de saisie (/prof/appel/[classeId], /prof/recitations/seance/...,
// /prof/eleves/[id]) n'appartiennent a aucun groupe et s'affichent donc sans onglets.
export const profTabGroups: ProfTab[][] = [
  [
    { href: '/prof/appel', label: "Faire l'appel" },
    { href: '/prof/presences', label: 'Historique' },
    { href: '/prof/absences-prevues', label: 'Annoncées' },
    { href: '/prof/justifications', label: 'Justifications', coranOnly: true },
  ],
  [
    { href: '/prof/recitations', label: 'À noter' },
    { href: '/prof/revisions', label: 'Révision', coranOnly: true },
    { href: '/prof/poemes', label: 'Poèmes', coranOnly: true },
    { href: '/prof/devoirs', label: 'Devoirs donnés' },
    { href: '/prof/recitations/historique', label: 'Historique' },
    { href: '/prof/controles', label: 'Contrôles', coranOnly: true },
    { href: '/prof/bilans', label: 'Bilans', arabeOnly: true },
  ],
  [
    { href: '/prof/eleves', label: 'Élèves' },
    { href: '/prof/comportement', label: 'Points & punitions' },
  ],
  [
    { href: '/prof/messages', label: 'Parents' },
    { href: '/prof/messages/administration', label: 'Administration', arabeOnly: true },
  ],
];
