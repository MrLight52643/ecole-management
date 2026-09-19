import Link from 'next/link';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { BellRing, MessageSquare } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { ConversationResume } from '@/lib/actions/messagerie';

function dateCourte(date: string): string {
  const d = new Date(date);
  return isToday(d) ? format(d, 'HH:mm') : format(d, 'd MMM', { locale: fr });
}

export function ConversationsListe({
  conversations,
  baseHref,
}: {
  conversations: ConversationResume[];
  baseHref: string;
}) {
  if (conversations.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Aucune conversation</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0 divide-y divide-gray-100 dark:divide-gray-800">
        {conversations.map((c) => (
          <Link
            key={c.id}
            href={`${baseHref}/${c.id}`}
            className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className={`truncate text-sm ${c.non_lus > 0 ? 'font-semibold text-gray-900 dark:text-gray-100' : 'font-medium text-gray-800 dark:text-gray-200'}`}>
                  {c.interlocuteur}
                  <span className="font-normal text-gray-500"> · {c.eleve_prenom} {c.eleve_nom}</span>
                </p>
                <span className="shrink-0 text-xs text-gray-500">{dateCourte(c.dernier_message_at)}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <p className="truncate text-sm text-gray-600 dark:text-gray-400 flex-1">{c.dernier_message}</p>
                {c.demandes_en_attente > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                    <BellRing className="h-3 w-3" />
                    {c.demandes_en_attente} demande{c.demandes_en_attente > 1 ? 's' : ''}
                  </span>
                )}
                {c.non_lus > 0 && (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#2dc5b2] px-1.5 text-xs font-semibold text-white">
                    {c.non_lus}
                  </span>
                )}
              </div>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
