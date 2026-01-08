/**
 * Logger centralisé pour l'application
 *
 * En développement : affiche tous les logs
 * En production : affiche seulement les erreurs et warnings
 *
 * Usage:
 * import { logger } from '@/lib/utils/logger';
 * logger.log('Message de debug');
 * logger.error('Erreur critique');
 */

const isDev = process.env.NODE_ENV === 'development';

export const logger = {
  /**
   * Logs de debug - Seulement en développement
   */
  log: (...args: any[]) => {
    if (isDev) {
      console.log(...args);
    }
  },

  /**
   * Logs d'information - Seulement en développement
   */
  info: (...args: any[]) => {
    if (isDev) {
      console.info(...args);
    }
  },

  /**
   * Warnings - Toujours affichés (important même en prod)
   */
  warn: (...args: any[]) => {
    console.warn(...args);
  },

  /**
   * Erreurs - Toujours affichées (critique en prod)
   */
  error: (...args: any[]) => {
    console.error(...args);
  },

  /**
   * Logs de debug - Alias de log()
   */
  debug: (...args: any[]) => {
    if (isDev) {
      console.debug(...args);
    }
  },

  /**
   * Groupes de logs - Seulement en développement
   */
  group: (label: string) => {
    if (isDev) {
      console.group(label);
    }
  },

  groupEnd: () => {
    if (isDev) {
      console.groupEnd();
    }
  },

  /**
   * Mesure de performance - Seulement en développement
   */
  time: (label: string) => {
    if (isDev) {
      console.time(label);
    }
  },

  timeEnd: (label: string) => {
    if (isDev) {
      console.timeEnd(label);
    }
  },
};
