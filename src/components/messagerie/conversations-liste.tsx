'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format, isToday } from 'date-fns';
import { fr } from 'date-fns/locale';
import { BellRing, MessageSquare, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supprimerConversation, type ConversationResume } from '@/lib/actions/messagerie';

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
  const router = useRouter();
  const [aSupprimer, setASupprimer] = useState<ConversationResume | null>(null);
  const [loading, setLoading] = useState(false);

  const supprimer = async () => {
    const cible = aSupprimer;
    setASupprimer(null);
    if (!cible) return;
    setLoading(true);
    const result = await supprimerConversation(cible.id);
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Conversation supprimée');
    router.refresh();
  };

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
          <div key={c.id} className="flex items-center hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
            <Link
              href={`${baseHref}/${c.id}`}
              className="flex min-w-0 flex-1 items-start gap-3 py-3 pl-4 pr-2"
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
            <button
              type="button"
              onClick={() => setASupprimer(c)}
              disabled={loading}
              aria-label="Supprimer la conversation"
              title="Supprimer la conversation"
              className="shrink-0 self-stretch px-3 text-gray-400 hover:text-red-600 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </CardContent>

      <AlertDialog open={aSupprimer !== null} onOpenChange={(open) => !open && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer la conversation ?</AlertDialogTitle>
            <AlertDialogDescription>
              Tous les messages seront supprimés définitivement, pour vous et pour {aSupprimer?.interlocuteur}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={supprimer} className="bg-red-600 hover:bg-red-700">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
