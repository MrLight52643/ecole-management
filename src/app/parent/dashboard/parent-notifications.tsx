'use client';

import { useEffect, useState, useCallback } from 'react';
import { X, AlertCircle, BookOpen, TrendingDown, Clock } from 'lucide-react';
import { getNotificationsRecentes } from '@/lib/actions/parent';

type NotificationType = 'absence' | 'retard' | 'recitation' | 'deduction';

type Notification = {
  id: string;
  type: NotificationType;
  message: string;
  enfant: string;
  timestamp: string;
  isJustified?: boolean; // Pour les absences/retards
};

const STORAGE_KEY = 'parent_dismissed_notifications';

export default function ParentNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [isLoaded, setIsLoaded] = useState(false);

  // Charger les IDs dismissés depuis localStorage au montage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          // Nettoyer les anciennes entrées (plus de 7 jours)
          const now = Date.now();
          const validEntries = Object.entries(parsed).filter(
            ([, timestamp]) => now - (timestamp as number) < 7 * 24 * 60 * 60 * 1000
          );
          const validIds = new Set(validEntries.map(([id]) => id));
          setDismissedIds(validIds);
        }
      } catch (e) {
        console.error('Erreur chargement notifications dismissées:', e);
      }
      setIsLoaded(true);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    const result = await getNotificationsRecentes();

    if (!result.success || !result.data) return;

    const { absences, recitations, deductions } = result.data;
    const newNotifications: Notification[] = [];

    // Absences (non justifiées)
    absences.forEach((absence: any) => {
      if (absence.statut === 'absent') {
        newNotifications.push({
          id: `absence-${absence.id}`,
          type: 'absence',
          message: `était absent(e) le ${new Date(absence.date).toLocaleDateString('fr-FR')}`,
          enfant: `${absence.eleve?.prenom} ${absence.eleve?.nom}`,
          timestamp: absence.date,
          isJustified: absence.justifie,
        });
      }
    });

    // Retards (non justifiés)
    absences.forEach((absence: any) => {
      if (absence.statut === 'retard') {
        newNotifications.push({
          id: `retard-${absence.id}`,
          type: 'retard',
          message: `était en retard le ${new Date(absence.date).toLocaleDateString('fr-FR')}`,
          enfant: `${absence.eleve?.prenom} ${absence.eleve?.nom}`,
          timestamp: absence.date,
          isJustified: absence.justifie,
        });
      }
    });

    // Récitations
    recitations.forEach((recitation: any) => {
      // Support ancien format (sourate/juzz/hizb) et nouveau format (sourate_debut_nom)
      let parts = '';
      if (recitation.sourate_debut_nom) {
        parts = `${recitation.sourate_debut_nom} (v.${recitation.verset_debut || 1}-${recitation.verset_fin || 1})`;
      } else {
        const souratePart = recitation.sourate ? `Sourate ${recitation.sourate}` : '';
        const juzzPart = recitation.juzz ? `Juzz ${recitation.juzz}` : '';
        const hizbPart = recitation.hizb ? `Hizb ${recitation.hizb}` : '';
        parts = [souratePart, juzzPart, hizbPart].filter(Boolean).join(', ');
      }

      // Support nouveau format de note (a_refaire, bien, etc.) et ancien format (/20)
      let noteDisplay = '';
      if (typeof recitation.note === 'number') {
        noteDisplay = `${recitation.note}/20`;
      } else if (recitation.note) {
        const noteLabels: Record<string, string> = {
          a_refaire: 'À refaire',
          assez_bien: 'Assez bien',
          bien: 'Bien',
          tres_bien: 'Très bien',
          excellent: 'Excellent',
        };
        noteDisplay = noteLabels[recitation.note] || recitation.note;
      }

      newNotifications.push({
        id: `recitation-${recitation.id}`,
        type: 'recitation',
        message: `a récité ${parts}${noteDisplay ? ` - ${noteDisplay}` : ''}`,
        enfant: `${recitation.eleve?.prenom} ${recitation.eleve?.nom}`,
        timestamp: recitation.date_recitation,
      });
    });

    // Déductions de points
    deductions.forEach((deduction: any) => {
      let message = deduction.points_deduits > 0
        ? `a perdu ${deduction.points_deduits} point(s) - ${deduction.motif}`
        : `a reçu ${Math.abs(deduction.points_deduits)} point(s) - ${deduction.motif}`;

      if (deduction.punition) {
        message += ` | Punition: ${deduction.punition}`;
      }

      newNotifications.push({
        id: `deduction-${deduction.id}`,
        type: 'deduction',
        message,
        enfant: `${deduction.eleve?.prenom} ${deduction.eleve?.nom}`,
        timestamp: deduction.date_deduction,
      });
    });

    // Trier par timestamp décroissant
    newNotifications.sort((a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    setNotifications(newNotifications);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      loadNotifications();
    }
  }, [isLoaded, loadNotifications]);

  const handleDismiss = (notif: Notification) => {
    // Les absences/retards non justifiés ne peuvent pas être dismissés définitivement
    if ((notif.type === 'absence' || notif.type === 'retard') && !notif.isJustified) {
      // Juste masquer temporairement pour cette session
      setDismissedIds(prev => new Set([...prev, notif.id]));
      return;
    }

    // Pour les autres notifications, persister dans localStorage
    setDismissedIds(prev => {
      const newSet = new Set([...prev, notif.id]);

      // Sauvegarder dans localStorage
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          const parsed = stored ? JSON.parse(stored) : {};
          parsed[notif.id] = Date.now();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        } catch (e) {
          console.error('Erreur sauvegarde notification dismissée:', e);
        }
      }

      return newSet;
    });
  };

  // Filtrer les notifications visibles
  const visibleNotifications = notifications.filter(n => {
    // Les absences/retards non justifiés sont TOUJOURS visibles sauf si dismissés cette session
    if ((n.type === 'absence' || n.type === 'retard') && !n.isJustified) {
      return !dismissedIds.has(n.id);
    }
    // Les autres notifications peuvent être dismissées définitivement
    return !dismissedIds.has(n.id);
  });

  if (visibleNotifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-md">
      {visibleNotifications.map((notif) => {
        const Icon = notif.type === 'absence'
          ? AlertCircle
          : notif.type === 'retard'
          ? Clock
          : notif.type === 'recitation'
          ? BookOpen
          : TrendingDown;

        const bgColor = notif.type === 'absence'
          ? 'bg-orange-50 border-orange-200 dark:bg-orange-950/50 dark:border-orange-800'
          : notif.type === 'retard'
          ? 'bg-yellow-50 border-yellow-200 dark:bg-yellow-950/50 dark:border-yellow-800'
          : notif.type === 'recitation'
          ? 'bg-green-50 border-green-200 dark:bg-green-950/50 dark:border-green-800'
          : 'bg-red-50 border-red-200 dark:bg-red-950/50 dark:border-red-800';

        const iconColor = notif.type === 'absence'
          ? 'text-orange-600 dark:text-orange-400'
          : notif.type === 'retard'
          ? 'text-yellow-600 dark:text-yellow-400'
          : notif.type === 'recitation'
          ? 'text-green-600 dark:text-green-400'
          : 'text-red-600 dark:text-red-400';

        const textColor = notif.type === 'absence'
          ? 'text-orange-900 dark:text-orange-100'
          : notif.type === 'retard'
          ? 'text-yellow-900 dark:text-yellow-100'
          : notif.type === 'recitation'
          ? 'text-green-900 dark:text-green-100'
          : 'text-red-900 dark:text-red-100';

        // Indicateur si l'absence/retard n'est pas justifié
        const showWarning = (notif.type === 'absence' || notif.type === 'retard') && !notif.isJustified;

        return (
          <div
            key={notif.id}
            className={`${bgColor} border rounded-lg shadow-lg p-4 flex items-start gap-3 animate-slide-in-right`}
          >
            <Icon className={`h-5 w-5 ${iconColor} mt-0.5 flex-shrink-0`} />
            <div className="flex-1 min-w-0">
              <p className={`font-semibold ${textColor} text-sm`}>{notif.enfant}</p>
              <p className={`${textColor} text-sm mt-0.5 break-words`}>{notif.message}</p>
              {showWarning && (
                <p className={`${textColor} text-xs mt-1 opacity-75`}>
                  Non justifié(e) - Cette notification réapparaîtra
                </p>
              )}
            </div>
            <button
              onClick={() => handleDismiss(notif)}
              className={`${iconColor} hover:opacity-70 transition-opacity flex-shrink-0`}
              aria-label="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
