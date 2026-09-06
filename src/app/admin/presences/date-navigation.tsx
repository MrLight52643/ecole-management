'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';

interface DateNavigationProps {
  currentDate: string; // Format YYYY-MM-DD
}

export function DateNavigation({ currentDate }: DateNavigationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const date = new Date(currentDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isToday = date.toDateString() === today.toDateString();
  const todayStr = format(today, 'yyyy-MM-dd');

  const navigateToDate = (dateStr: string) => {
    // Conserver les autres filtres actifs (statut, recherche) lors du changement de date
    const params = new URLSearchParams(searchParams.toString());
    const newDate = new Date(dateStr + 'T00:00:00');

    if (newDate.toDateString() === today.toDateString()) {
      params.delete('date');
    } else {
      params.set('date', dateStr);
    }

    const qs = params.toString();
    router.push(`/admin/presences${qs ? `?${qs}` : ''}`);
  };

  const goToPreviousDay = () => {
    const prevDate = format(subDays(date, 1), 'yyyy-MM-dd');
    navigateToDate(prevDate);
  };

  const goToNextDay = () => {
    const nextDate = format(addDays(date, 1), 'yyyy-MM-dd');
    navigateToDate(nextDate);
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedDate = e.target.value;
    if (selectedDate) {
      navigateToDate(selectedDate);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Flèche gauche - Jour précédent */}
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={goToPreviousDay}
        title="Jour précédent"
        className="h-10 w-10 rounded-full border-2 hover:bg-muted transition-colors"
      >
        <ChevronLeft className="h-5 w-5" />
      </Button>

      {/* Input date natif visible */}
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={currentDate}
          max={todayStr}
          onChange={handleDateChange}
          className="h-10 px-3 border-2 rounded-md bg-background text-foreground cursor-pointer hover:bg-muted transition-colors"
          aria-label="Sélectionner une date"
        />
        {isToday && (
          <span className="rounded-full bg-green-500 px-3 py-1 text-xs text-white font-medium">
            Aujourd'hui
          </span>
        )}
      </div>

      {/* Flèche droite - Jour suivant */}
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={goToNextDay}
        disabled={isToday}
        title="Jour suivant"
        className="h-10 w-10 rounded-full border-2 hover:bg-muted transition-colors disabled:opacity-40"
      >
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
