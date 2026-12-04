export interface AdminNavLink {
  href: string;
  label: string;
  match?: string[];
}

export interface AdminTab {
  href: string;
  label: string;
}

export function getAdminNavLinks(organisationType: 'coran' | 'arabe' | null): AdminNavLink[] {
  if (organisationType === 'arabe') {
    return [
      { href: '/admin/dashboard', label: 'Tableau de bord' },
      { href: '/admin/eleves', label: 'Élèves' },
      { href: '/admin/parents', label: 'Parents' },
      { href: '/admin/professeurs', label: 'Professeurs' },
      { href: '/admin/prises-en-charge', label: 'Prises en charge' },
      { href: '/admin/groupes', label: 'Classes' },
      { href: '/admin/presences', label: 'Présences' },
      { href: '/admin/justifications', label: 'Justifications' },
      { href: '/admin/absences-prevues', label: 'Absences annoncées' },
      { href: '/admin/comportements', label: 'Comportement' },
      { href: '/admin/recitations', label: 'Récitations' },
      { href: '/admin/devoirs', label: 'Devoirs' },
      { href: '/admin/bilans', label: 'Bilans' },
      { href: '/admin/messages-profs', label: 'Messages profs' },
      { href: '/admin/inscriptions', label: 'Inscriptions' },
      { href: '/admin/cycle-scolaire', label: 'Cycle scolaire' },
      { href: '/admin/archives', label: 'Archives' },
      { href: '/admin/notifications', label: 'Notifications' },
      { href: '/admin/parametres', label: 'Paramètres' },
    ];
  }

  return [
    { href: '/admin/dashboard', label: "Aujourd'hui" },
    {
      href: '/admin/presences',
      label: 'Présences',
      match: ['/admin/presences', '/admin/justifications', '/admin/absences-prevues'],
    },
    {
      href: '/admin/eleves',
      label: 'Élèves',
      match: [
        '/admin/eleves',
        '/admin/parents',
        '/admin/professeurs',
        '/admin/prises-en-charge',
      ],
    },
    {
      href: '/admin/groupes',
      label: 'Groupes',
      match: ['/admin/groupes', '/admin/recitations', '/admin/poemes', '/admin/devoirs', '/admin/controles', '/admin/comportements'],
    },
    {
      href: '/admin/inscriptions',
      label: 'Inscriptions',
      match: ['/admin/inscriptions', '/admin/cycle-scolaire'],
    },
    {
      href: '/admin/parametres',
      label: 'Réglages',
      match: ['/admin/parametres', '/admin/notifications', '/admin/archives'],
    },
  ];
}

// Onglets d'un domaine. Le groupe actif est resolu par prefixe : la fiche d'un
// eleve (/admin/eleves/[id]) garde les onglets de son domaine pour revenir.
// Cote arabe la nav est a plat (une entree par page) : pas d'onglets.
export function getAdminTabGroups(organisationType: 'coran' | 'arabe' | null): AdminTab[][] {
  if (organisationType === 'arabe') return [];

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
      { href: '/admin/prises-en-charge', label: 'Parents référents' },
    ],
    [
      { href: '/admin/groupes', label: 'Groupes' },
      { href: '/admin/recitations', label: 'Récitations' },
      { href: '/admin/poemes', label: 'Poèmes' },
      { href: '/admin/devoirs', label: 'Devoirs' },
      { href: '/admin/controles', label: 'Contrôles' },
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
    ],
  ];
}
