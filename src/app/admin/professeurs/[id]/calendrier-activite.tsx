'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { getCalendrierActivite } from '@/lib/actions/professeurs-admin';
import { Calendar, Loader2 } from 'lucide-react';

interface CalendrierActiviteProps {
  professeurId: string;
}

type ActivityData = {
  date: string;
  sessionsCount: number;
};

export function CalendrierActivite({ professeurId }: CalendrierActiviteProps) {
  const [activities, setActivities] = useState<ActivityData[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    async function fetchData() {
      const result = await getCalendrierActivite(professeurId);
      if (result.success && result.data) {
        setActivities(result.data);
      }
      setLoading(false);
    }
    fetchData();
  }, [professeurId]);

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay();

    return { daysInMonth, startDayOfWeek, year, month };
  };

  const getActivityForDate = (year: number, month: number, day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return activities.find(a => a.date === dateStr);
  };

  const { daysInMonth, startDayOfWeek, year, month } = getDaysInMonth(currentMonth);

  const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
                       'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-[300px]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const days: (number | null)[] = [];
  // Ajouter les cases vides pour le début du mois
  for (let i = 0; i < startDayOfWeek; i++) {
    days.push(null);
  }
  // Ajouter les jours du mois
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Calendrier d'activité
            </CardTitle>
            <CardDescription>Sessions des 6 derniers mois</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={prevMonth}
              className="p-1 hover:bg-gray-100 rounded"
            >
              ←
            </button>
            <span className="text-sm font-medium min-w-[120px] text-center">
              {monthNames[month]} {year}
            </span>
            <button
              onClick={nextMonth}
              className="p-1 hover:bg-gray-100 rounded"
            >
              →
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1">
          {/* Header des jours */}
          {dayNames.map(day => (
            <div key={day} className="text-center text-xs font-medium text-muted-foreground p-1">
              {day}
            </div>
          ))}
          {/* Cases du calendrier */}
          {days.map((day, index) => {
            const activity = day ? getActivityForDate(year, month, day) : null;
            const isToday = day &&
              new Date().getDate() === day &&
              new Date().getMonth() === month &&
              new Date().getFullYear() === year;

            return (
              <div
                key={index}
                className={`
                  aspect-square p-1 text-center text-sm rounded-md
                  ${!day ? '' : 'hover:bg-gray-50'}
                  ${isToday ? 'ring-2 ring-blue-500' : ''}
                  ${activity ? 'bg-green-100' : ''}
                `}
                title={activity ? `${activity.sessionsCount} session(s)` : ''}
              >
                {day && (
                  <div className="relative h-full flex flex-col items-center justify-center">
                    <span className={activity ? 'font-medium text-green-700' : 'text-gray-600'}>
                      {day}
                    </span>
                    {activity && activity.sessionsCount > 1 && (
                      <span className="absolute bottom-0 text-[10px] text-green-600">
                        {activity.sessionsCount}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-100 rounded" />
            <span>Jour avec session(s)</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 ring-2 ring-blue-500 rounded" />
            <span>Aujourd'hui</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
