'use client';

import { useEffect, useState } from 'react';
import { X, AlertCircle, BookOpen, TrendingDown } from 'lucide-react';
import { getNotificationsRecentes } from '@/lib/actions/parent';

type Notification = {
  id: string;
  type: 'absence' | 'recitation' | 'deduction';
  message: string;
  enfant: string;
  timestamp: string;
};

export default function ParentNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    const result = await getNotificationsRecentes();

    if (!result.success || !result.data) return;

    const { absences, recitations, deductions } = result.data;
    const newNotifications: Notification[] = [];

    // Absences
    absences.forEach((absence: any) => {
      newNotifications.push({
        id: `absence-${absence.id}`,
        type: 'absence',
        message: `était absent(e) le ${new Date(absence.date).toLocaleDateString('fr-FR')}`,
        enfant: `${absence.eleve?.prenom} ${absence.eleve?.nom}`,
        timestamp: absence.date,
      });
    });

    // Récitations
    recitations.forEach((recitation: any) => {
      const souratePart = recitation.sourate ? `Sourate ${recitation.sourate}` : '';
      const juzzPart = recitation.juzz ? `Juzz ${recitation.juzz}` : '';
      const hizbPart = recitation.hizb ? `Hizb ${recitation.hizb}` : '';
      const parts = [souratePart, juzzPart, hizbPart].filter(Boolean).join(', ');

      newNotifications.push({
        id: `recitation-${recitation.id}`,
        type: 'recitation',
        message: `a récité ${parts} - Note: ${recitation.note}/20`,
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
  };

  const handleDismiss = (id: string) => {
    setDismissedIds(prev => new Set([...prev, id]));
  };

  useEffect(() => {
    // Auto-dismiss après 8 secondes pour chaque notification
    const timers: NodeJS.Timeout[] = [];

    notifications.forEach((notif) => {
      if (!dismissedIds.has(notif.id)) {
        const timer = setTimeout(() => {
          handleDismiss(notif.id);
        }, 8000); // 8 secondes
        timers.push(timer);
      }
    });

    return () => {
      timers.forEach(timer => clearTimeout(timer));
    };
  }, [notifications, dismissedIds]);

  const visibleNotifications = notifications.filter(n => !dismissedIds.has(n.id));

  if (visibleNotifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-50 space-y-3 max-w-md">
      {visibleNotifications.map((notif) => {
        const Icon = notif.type === 'absence'
          ? AlertCircle
          : notif.type === 'recitation'
          ? BookOpen
          : TrendingDown;

        const bgColor = notif.type === 'absence'
          ? 'bg-orange-50 border-orange-200'
          : notif.type === 'recitation'
          ? 'bg-green-50 border-green-200'
          : 'bg-red-50 border-red-200';

        const iconColor = notif.type === 'absence'
          ? 'text-orange-600'
          : notif.type === 'recitation'
          ? 'text-green-600'
          : 'text-red-600';

        const textColor = notif.type === 'absence'
          ? 'text-orange-900'
          : notif.type === 'recitation'
          ? 'text-green-900'
          : 'text-red-900';

        return (
          <div
            key={notif.id}
            className={`${bgColor} border rounded-lg shadow-lg p-4 flex items-start gap-3 animate-slide-in-right`}
          >
            <Icon className={`h-5 w-5 ${iconColor} mt-0.5 flex-shrink-0`} />
            <div className="flex-1 min-w-0">
              <p className={`font-semibold ${textColor} text-sm`}>{notif.enfant}</p>
              <p className={`${textColor} text-sm mt-0.5`}>{notif.message}</p>
            </div>
            <button
              onClick={() => handleDismiss(notif.id)}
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
