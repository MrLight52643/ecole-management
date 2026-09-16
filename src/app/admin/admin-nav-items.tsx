export interface AdminNavLink {
  href: string;
  label: string;
  match?: string[];
}

export interface AdminTab {
  href: string;
  label: string;
}

export function getAdminNavLinks(): AdminNavLink[] {
  return [
    { href: '/admin/dashboard', label: "Aujourd'hui" },
    {
      href: '/admin/presences',
      label: 'Présences',
      match: ['/admin/presences', '/admin/justifications', '/admin/absences-prevues'],
    },
    {
      href: '/admin/eleves',
      label: 'Personnes',
      match: [
        '/admin/eleves',
        '/admin/parents',
        '/admin/professeurs',
        '/admin/heures-professeurs',
        '/admin/prises-en-charge',
      ],
    },
    {
      href: '/admin/groupes',
      label: 'Pédagogie',
      match: ['/admin/groupes', '/admin/recitations', '/admin/devoirs', '/admin/comportements'],
    },
    {
      href: '/admin/inscriptions',
      label: 'Inscriptions',
      match: ['/admin/inscriptions', '/admin/cycle-scolaire'],
    },
    {
      href: '/admin/parametres',
      label: 'Réglages',
      match: ['/admin/parametres', '/admin/notifications', '/admin/archives', '/admin/fix-profs'],
    },
  ];
}

// Onglets d'un domaine. Le groupe actif est resolu par prefixe : la fiche d'un
// eleve (/admin/eleves/[id]) garde les onglets de son domaine pour revenir.
export function getAdminTabGroups(organisationType: 'coran' | 'arabe' | null): AdminTab[][] {
  const groupesLabel = organisationType === 'arabe' ? 'Classes' : 'Groupes';

  return [
    [
      { href: '/admin/presences', label: 'Appel du jour' },
      { href: '/admin/justifications', label: 'Justificatifs' },
      { href: '/admin/absences-prevues', label: 'Absences prévenues' },
    ],
    [
      { href: '/admin/eleves', label: 'Élèves' },
      { href: '/admin/parents', label: 'Parents' },
      { href: '/admin/professeurs', label: 'Professeurs' },
      { href: '/admin/heures-professeurs', label: 'Heures enseignées' },
      { href: '/admin/prises-en-charge', label: 'Parents référents' },
    ],
    [
      { href: '/admin/groupes', label: groupesLabel },
      { href: '/admin/recitations', label: 'Récitations' },
      { href: '/admin/devoirs', label: 'Devoirs' },
      { href: '/admin/comportements', label: 'Points & sanctions' },
    ],
    [
      { href: '/admin/inscriptions', label: 'Demandes' },
      { href: '/admin/cycle-scolaire', label: 'Cycle scolaire' },
    ],
    [
      { href: '/admin/parametres', label: 'Paramètres' },
      { href: '/admin/notifications', label: 'Diffusion' },
      { href: '/admin/archives', label: 'Archives' },
      { href: '/admin/fix-profs', label: 'Maintenance' },
    ],
  ];
}
