'use client';

import { useEffect, useRef, useState } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ArrowLeft, BellRing, Check, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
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
import {
  envoyerMessage,
  deciderDemande,
  supprimerConversation,
  supprimerMessage,
  type ConversationDetail,
  type MessageFil,
} from '@/lib/actions/messagerie';

const RAFRAICHISSEMENT_MS = 15000;

function heure(date: string): string {
  return format(new Date(date), 'd MMM HH:mm', { locale: fr });
}

function CarteDemande({
  message,
  peutDecider,
}: {
  message: MessageFil;
  peutDecider: boolean;
}) {
  const router = useRouter();
  const [commentaire, setCommentaire] = usePersistedState(`message-commentaire:${message.id}`, '');
  const [loading, setLoading] = useState(false);

  const decider = async (decision: 'validee' | 'refusee') => {
    setLoading(true);
    const result = await deciderDemande({ messageId: message.id, decision, commentaire });
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success(decision === 'validee' ? 'Demande validée' : 'Demande refusée');
    router.refresh();
  };

  const statut = {
    en_attente: { texte: 'En attente de réponse', classe: 'text-orange-700 dark:text-orange-300' },
    validee: { texte: 'Validée', classe: 'text-green-700 dark:text-green-400' },
    refusee: { texte: 'Refusée', classe: 'text-red-700 dark:text-red-400' },
  }[message.statut_demande ?? 'en_attente'];

  return (
    <div className="w-full max-w-md rounded-xl border-2 border-orange-300 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-950/40">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-300">
        <BellRing className="h-3.5 w-3.5" />
        Demande
      </p>
      <p className="mt-1.5 whitespace-pre-wrap text-sm text-gray-900 dark:text-gray-100">{message.contenu}</p>
      <p className={`mt-2 text-xs font-medium ${statut.classe}`}>{statut.texte}</p>
      {message.commentaire_decision && (
        <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
          « {message.commentaire_decision} »
        </p>
      )}
      {peutDecider && message.statut_demande === 'en_attente' && (
        <div className="mt-3 space-y-2">
          <Input
            placeholder="Commentaire (facultatif)"
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            disabled={loading}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => decider('validee')} disabled={loading} className="bg-green-600 hover:bg-green-700">
              <Check className="h-4 w-4 mr-1" />
              Valider
            </Button>
            <Button size="sm" variant="outline" onClick={() => decider('refusee')} disabled={loading}>
              <X className="h-4 w-4 mr-1" />
              Refuser
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function FilConversation({
  conversation,
  baseHref,
}: {
  conversation: ConversationDetail;
  baseHref: string;
}) {
  const router = useRouter();
  // Brouillon conserve 5 min dans la session (rafraichissement, mise a jour)
  const [contenu, setContenu] = usePersistedState(`message-brouillon:${conversation.id}`, '');
  const [type, setType] = usePersistedState<'message' | 'demande'>(`message-type:${conversation.id}`, 'message');
  const [loading, setLoading] = useState(false);
  // 'conversation' ou l'id du message a supprimer, en attente de confirmation
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const finRef = useRef<HTMLDivElement>(null);
  const estParent = conversation.moi === 'parent';

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: 'end' });
  }, [conversation.messages.length]);

  // Pas de temps reel : on relit le fil regulierement tant que l'onglet est visible
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, RAFRAICHISSEMENT_MS);
    return () => clearInterval(id);
  }, [router]);

  const envoyer = async () => {
    if (!contenu.trim()) return;
    setLoading(true);
    const result = await envoyerMessage({ conversationId: conversation.id, contenu, type });
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    setContenu('');
    setType('message');
    if (type === 'demande') toast.success('Demande envoyée au professeur');
    router.refresh();
  };

  const supprimer = async () => {
    const cible = aSupprimer;
    setASupprimer(null);
    if (!cible) return;
    setLoading(true);
    const result = cible === 'conversation'
      ? await supprimerConversation(conversation.id)
      : await supprimerMessage(cible);
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    if (cible === 'conversation') {
      toast.success('Conversation supprimée');
      router.push(baseHref);
      return;
    }
    toast.success('Message supprimé');
    router.refresh();
  };

  const dernierEnvoye = [...conversation.messages].reverse().find((m) => m.auteur === conversation.moi);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link href={baseHref} className="text-gray-500 hover:text-gray-900 dark:hover:text-gray-100" aria-label="Retour">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-gray-900 dark:text-gray-100">{conversation.interlocuteur}</h1>
          <p className="truncate text-sm text-gray-500">
            {conversation.eleve_prenom} {conversation.eleve_nom} · Conversation privée
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setASupprimer('conversation')}
          disabled={loading}
          aria-label="Supprimer la conversation"
          title="Supprimer la conversation"
          className="text-gray-500 hover:text-red-600"
        >
          <Trash2 className="h-5 w-5" />
        </Button>
      </div>

      <div className="space-y-3 rounded-xl bg-white p-4 dark:bg-gray-900 min-h-[40vh]">
        {conversation.messages.length === 0 && (
          <p className="py-10 text-center text-sm text-gray-500">Aucun message. Écrivez le premier.</p>
        )}
        {conversation.messages.map((m) => {
          const deMoi = m.auteur === conversation.moi;
          // Une demande deja tranchee par le prof reste dans le fil
          const supprimable = deMoi && (m.type === 'message' || m.statut_demande === 'en_attente');
          return (
            <div key={m.id} className={`flex flex-col ${deMoi ? 'items-end' : 'items-start'}`}>
              {m.type === 'demande' ? (
                <CarteDemande message={m} peutDecider={!estParent} />
              ) : (
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm ${
                    deMoi
                      ? 'bg-[#2dc5b2] text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-100 rounded-bl-sm'
                  }`}
                >
                  {m.contenu}
                </div>
              )}
              <span className="mt-1 flex items-center gap-1.5 text-[11px] text-gray-400">
                {heure(m.created_at)}
                {deMoi && m.id === dernierEnvoye?.id && m.lu_at && ' · Lu'}
                {supprimable && (
                  <button
                    type="button"
                    onClick={() => setASupprimer(m.id)}
                    disabled={loading}
                    aria-label="Supprimer le message"
                    className="hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            </div>
          );
        })}
        <div ref={finRef} />
      </div>

      <div className="space-y-2 rounded-xl bg-white p-3 dark:bg-gray-900">
        {estParent && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={type === 'message' ? 'default' : 'outline'}
              onClick={() => setType('message')}
              disabled={loading}
            >
              Message
            </Button>
            <Button
              size="sm"
              variant={type === 'demande' ? 'default' : 'outline'}
              onClick={() => setType('demande')}
              disabled={loading}
              className={type === 'demande' ? 'bg-orange-600 hover:bg-orange-700' : ''}
            >
              <BellRing className="h-4 w-4 mr-1" />
              Demande
            </Button>
          </div>
        )}
        {type === 'demande' && (
          <p className="text-xs text-orange-700 dark:text-orange-300">
            Le professeur recevra une notification urgente et pourra valider ou refuser votre demande.
          </p>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder={type === 'demande' ? 'Décrivez votre demande…' : 'Votre message…'}
            rows={2}
            maxLength={2000}
            disabled={loading}
          />
          <Button onClick={envoyer} disabled={loading || !contenu.trim()} aria-label="Envoyer">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <AlertDialog open={aSupprimer !== null} onOpenChange={(open) => !open && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {aSupprimer === 'conversation' ? 'Supprimer la conversation ?' : 'Supprimer ce message ?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {aSupprimer === 'conversation'
                ? `Tous les messages seront supprimés définitivement, pour vous et pour ${conversation.interlocuteur}.`
                : `Le message sera supprimé définitivement, pour vous et pour ${conversation.interlocuteur}.`}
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
    </div>
  );
}
