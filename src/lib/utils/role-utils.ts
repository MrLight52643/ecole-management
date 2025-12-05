export type UserRole = 'admin' | 'professeur' | 'parent'

/**
 * Obtient l'URL du dashboard correspondant à un rôle
 */
export function getRoleDashboardUrl(role: UserRole): string {
  const dashboardUrls: Record<UserRole, string> = {
    admin: '/admin/dashboard',
    professeur: '/prof/dashboard',
    parent: '/parent/dashboard',
  }

  return dashboardUrls[role] || '/login'
}

/**
 * Obtient le label d'affichage d'un rôle
 */
export function getRoleLabel(role: UserRole): string {
  const roleLabels: Record<UserRole, string> = {
    admin: 'Administrateur',
    professeur: 'Professeur',
    parent: 'Parent',
  }

  return roleLabels[role] || role
}

/**
 * Obtient l'icône d'un rôle (emoji)
 */
export function getRoleIcon(role: UserRole): string {
  const roleIcons: Record<UserRole, string> = {
    admin: '👨‍💼',
    professeur: '👨‍🏫',
    parent: '👪',
  }

  return roleIcons[role] || '👤'
}
