export interface AdminNavLink {
  href: string;
  label: string;
}

export function getAdminNavLinks(organisationType: 'coran' | 'arabe' | null): AdminNavLink[] {
  const groupesLabel = organisationType === 'arabe' ? 'Classes' : 'Groupes';

  return [
    { href: '/admin/dashboard', label: 'Tableau de bord' },
    { href: '/admin/eleves', label: 'Élèves' },
    { href: '/admin/professeurs', label: 'Professeurs' },
    { href: '/admin/groupes', label: groupesLabel },
    { href: '/admin/presences', label: 'Présences' },
    { href: '/admin/heures-professeurs', label: 'Heures Prof' },
    { href: '/admin/inscriptions', label: 'Inscriptions' },
    { href: '/admin/prises-en-charge', label: 'Prises en charge' },
    { href: '/admin/justifications', label: 'Justifications' },
    { href: '/admin/absences-prevues', label: 'Absences annoncées' },
    { href: '/admin/comportements', label: 'Comportement' },
    { href: '/admin/recitations', label: 'Récitations' },
    { href: '/admin/devoirs', label: 'Devoirs' },
    { href: '/admin/archives', label: 'Archives' },
    { href: '/admin/notifications', label: 'Notifications' },
    { href: '/admin/parametres', label: 'Paramètres' },
  ];
}
