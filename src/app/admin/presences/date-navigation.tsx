'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useState } from 'react';

interface DateNavigationProps {
  currentDate: string; // Format YYYY-MM-DD
}

export function DateNavigation({ currentDate }: DateNavigationProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  const date = new Date(currentDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isToday = date.toDateString() === today.toDateString();
  const formattedDate = format(date, 'EEEE d MMMM yyyy', { locale: fr });

  const navigateToDate = (newDate: Date) => {
    const dateStr = format(newDate, 'yyyy-MM-dd');
    const params = new URLSearchParams(searchParams.toString());

    // Si c'est aujourd'hui, on supprime le paramètre date
    if (newDate.toDateString() === today.toDateString()) {
      params.delete('date');
    } else {
      params.set('date', dateStr);
    }

    const queryString = params.toString();
    router.push(`/admin/presences${queryString ? `?${queryString}` : ''}`);
  };

  const goToPreviousDay = () => {
    navigateToDate(subDays(date, 1));
  };

  const goToNextDay = () => {
    navigateToDate(addDays(date, 1));
  };

  const goToToday = () => {
    navigateToDate(today);
  };

  const handleCalendarSelect = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      navigateToDate(selectedDate);
      setOpen(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {/* Flèche gauche - Jour précédent */}
      <Button
        variant="outline"
        size="icon"
        onClick={goToPreviousDay}
        title="Jour précédent"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      {/* Sélecteur de date avec calendrier */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="min-w-[280px] justify-start text-left font-normal"
          >
            <CalendarDays className="mr-2 h-4 w-4" />
            <span className="capitalize">{formattedDate}</span>
            {isToday && (
              <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                Aujourd'hui
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={handleCalendarSelect}
            defaultMonth={date}
            locale={fr}
          />
          {!isToday && (
            <div className="border-t p-2">
              <Button
                variant="ghost"
                className="w-full"
                onClick={goToToday}
              >
                Revenir à aujourd'hui
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Flèche droite - Jour suivant */}
      <Button
        variant="outline"
        size="icon"
        onClick={goToNextDay}
        disabled={isToday}
        title="Jour suivant"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
