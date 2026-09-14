'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CarteRepliableProps {
  titre: string;
  description?: string;
  // Mémorise l'état ouvert/fermé pour les prochaines visites
  storageKey: string;
  children: ReactNode;
}

export default function CarteRepliable({
  titre,
  description,
  storageKey,
  children,
}: CarteRepliableProps) {
  const [ouvert, setOuvert] = useState(true);

  // Reprendre le dernier choix du professeur
  useEffect(() => {
    const memorise = window.localStorage.getItem(storageKey);
    if (memorise === 'ferme') {
      setOuvert(false);
    }
  }, [storageKey]);

  const basculer = () => {
    setOuvert((prev) => {
      const suivant = !prev;
      window.localStorage.setItem(storageKey, suivant ? 'ouvert' : 'ferme');
      return suivant;
    });
  };

  return (
    <Card>
      <CardHeader>
        <button type="button" onClick={basculer} className="flex items-start gap-3 text-left w-full">
          {ouvert ? (
            <ChevronDown className="h-5 w-5 shrink-0 text-gray-500 mt-0.5" />
          ) : (
            <ChevronRight className="h-5 w-5 shrink-0 text-gray-500 mt-0.5" />
          )}
          <div>
            <CardTitle>{titre}</CardTitle>
            {description && <CardDescription className="mt-1.5">{description}</CardDescription>}
          </div>
        </button>
      </CardHeader>
      {ouvert && <CardContent>{children}</CardContent>}
    </Card>
  );
}
