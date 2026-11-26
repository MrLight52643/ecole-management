'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { MessageSquare } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { FilAdminResume } from '@/lib/actions/messages-admin';

function dateCourte(date: string): string {
  const d = new Date(date);
  return isToday(d) ? format(d, 'HH:mm') : format(d, 'd MMM', { locale: fr });
}

export function FilsAdminListe({ fils }: { fils: FilAdminResume[] }) {
  const [classeId, setClasseId] = useState('toutes');

  const classes = Array.from(
    new Map(fils.flatMap((f) => f.classes).map((c) => [c.id, c])).values()
  ).sort((a, b) => a.nom.localeCompare(b.nom));
  const visibles = classeId === 'toutes' ? fils : fils.filter((f) => f.classes.some((c) => c.id === classeId));

  if (fils.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Aucun message de professeur</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {classes.length > 0 && (
        <Select value={classeId} onValueChange={setClasseId}>
          <SelectTrigger className="w-auto min-w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="toutes">Toutes les classes</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nom}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Card>
        <CardContent className="p-0 divide-y divide-gray-100 dark:divide-gray-800">
          {visibles.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">Aucun message pour cette classe.</p>
          )}
          {visibles.map((f) => (
            <Link
              key={f.id}
              href={`/admin/messages-profs/${f.id}`}
              className="block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`truncate text-sm ${
                    f.non_lus > 0
                      ? 'font-semibold text-gray-900 dark:text-gray-100'
                      : 'font-medium text-gray-800 dark:text-gray-200'
                  }`}
                >
                  {f.professeur_nom}
                  {f.classes.length > 0 && (
                    <span className="font-normal text-gray-500"> · {f.classes.map((c) => c.nom).join(', ')}</span>
                  )}
                </p>
                <span className="shrink-0 text-xs text-gray-500">{dateCourte(f.dernier_message_at)}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="truncate text-sm text-gray-600 dark:text-gray-400 flex-1">{f.dernier_message}</p>
                {f.non_lus > 0 && (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#2dc5b2] px-1.5 text-xs font-semibold text-white">
                    {f.non_lus}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
