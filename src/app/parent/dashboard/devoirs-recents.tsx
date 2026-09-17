'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useDevoirsAutoVus } from '@/hooks/use-devoirs-auto-vus';
import { BookOpen, Calendar } from 'lucide-react';

const MAX_DEVOIRS = 5;

interface DevoirsRecentsProps {
  devoirs: any[];
  enfants: any[];
}

export default function DevoirsRecents({ devoirs, enfants }: DevoirsRecentsProps) {
  // Devoirs encore d'actualite : deadline a venir ou absente
  const lignes = useMemo(() => {
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);

    return enfants
      .flatMap((enfant) =>
        devoirs
          .filter(
            (devoir) =>
              (devoir.eleve_id === enfant.id ||
                (devoir.classe_id && devoir.classe_id === enfant.classe_id)) &&
              (!devoir.deadline || new Date(devoir.deadline) >= debutJour)
          )
          .map((devoir) => ({ devoir, enfant }))
      )
      .slice(0, MAX_DEVOIRS);
  }, [devoirs, enfants]);

  // Afficher le devoir sur l'accueil vaut accuse de lecture pour le prof
  const pairesAMarquer = useMemo(
    () =>
      lignes
        .filter(
          ({ devoir, enfant }) =>
            !devoir.devoirs_vus?.some((vu: any) => vu.eleve_id === enfant.id)
        )
        .map(({ devoir, enfant }) => ({ devoir_id: devoir.id, eleve_id: enfant.id })),
    [lignes]
  );

  useDevoirsAutoVus(pairesAMarquer);

  if (lignes.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Devoirs
          </CardTitle>
          <Link
            href="/parent/devoirs"
            className="text-sm text-muted-foreground hover:underline"
          >
            Tout voir
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {lignes.map(({ devoir, enfant }) => (
          <div
            key={`${devoir.id}-${enfant.id}`}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 border rounded-lg"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{devoir.titre}</p>
              <p className="text-xs text-muted-foreground">{enfant.prenom}</p>
            </div>
            {devoir.deadline && (
              <Badge
                variant="outline"
                className="bg-blue-50 text-blue-700 border-blue-200 flex-shrink-0 w-fit"
              >
                <Calendar className="h-3 w-3 mr-1" />
                {format(new Date(devoir.deadline), 'dd/MM/yyyy', { locale: fr })}
              </Badge>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
