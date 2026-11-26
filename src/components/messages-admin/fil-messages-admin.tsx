'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ArrowLeft, ClipboardCheck, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { usePersistedState } from '@/hooks/use-persisted-state';
import {
  envoyerMessageAdmin,
  supprimerMessageAdmin,
  type FilAdminDetail,
  type MiniBilan,
} from '@/lib/actions/messages-admin';
import { CarteMiniBilan, MiniBilanEditeur } from './mini-bilan';

const RAFRAICHISSEMENT_MS = 15000;
const BILAN_VIDE: MiniBilan = { titre: '', lignes: [] };

function heure(date: string): string {
  return format(new Date(date), 'd MMM HH:mm', { locale: fr });
}

export function FilMessagesAdmin({ fil, retourHref }: { fil: FilAdminDetail; retourHref?: string }) {
  const router = useRouter();
  const cle = fil.id ?? `prof-${fil.professeur_id}`;
  const [contenu, setContenu] = usePersistedState(`messages-admin-brouillon:${cle}`, '');
  const [bilan, setBilan] = usePersistedState<MiniBilan | null>(`messages-admin-bilan:${cle}`, null);
  const [classeId, setClasseId] = useState<string>('aucune');
  const [loading, setLoading] = useState(false);
  const finRef = useRef<HTMLDivElement>(null);
  const estProf = fil.moi === 'professeur';

  useEffect(() => {
    finRef.current?.scrollIntoView({ block: 'end' });
  }, [fil.messages.length]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, RAFRAICHISSEMENT_MS);
    return () => clearInterval(id);
  }, [router]);

  const bilanPret = bilan !== null && bilan.titre.trim() !== '' && bilan.lignes.length > 0;
  const peutEnvoyer = !loading && (contenu.trim() !== '' || bilanPret) && (bilan === null || bilanPret);

  const envoyer = async () => {
    if (!peutEnvoyer) return;
    setLoading(true);
    const result = await envoyerMessageAdmin({
      filId: fil.id,
      contenu,
      classeId: classeId === 'aucune' ? null : classeId,
      bilan,
    });
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    setContenu('');
    setBilan(null);
    setClasseId('aucune');
    router.refresh();
  };

  const supprimer = async (id: string) => {
    if (!confirm('Supprimer ce message ?')) return;
    setLoading(true);
    const result = await supprimerMessageAdmin(id);
    setLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    router.refresh();
  };

  const dernierEnvoye = [...fil.messages].reverse().find((m) => m.auteur === fil.moi);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-3">
        {retourHref && (
          <Link href={retourHref} className="text-gray-500 hover:text-gray-900 dark:hover:text-gray-100" aria-label="Retour">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold text-gray-900 dark:text-gray-100">
            {estProf ? 'Administration' : fil.professeur_nom}
          </h1>
          <p className="truncate text-sm text-gray-500">
            {estProf
              ? 'Comptes rendus, bilans et échanges avec l’administration'
              : 'Échanges avec le professeur'}
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl bg-white p-4 dark:bg-gray-900 min-h-[40vh]">
        {fil.messages.length === 0 && (
          <p className="py-10 text-center text-sm text-gray-500">Aucun message. Écrivez le premier.</p>
        )}
        {fil.messages.map((m) => {
          const deMoi = m.auteur === fil.moi;
          return (
            <div key={m.id} className={`flex flex-col gap-1 ${deMoi ? 'items-end' : 'items-start'}`}>
              {(m.classe_nom || (m.auteur === 'admin' && !estProf && m.auteur_nom)) && (
                <span className="flex gap-1">
                  {m.classe_nom && <Badge variant="outline">{m.classe_nom}</Badge>}
                  {m.auteur === 'admin' && !estProf && m.auteur_nom && (
                    <span className="text-[11px] text-gray-400">{m.auteur_nom}</span>
                  )}
                </span>
              )}
              {m.contenu && (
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
              {m.bilan && <CarteMiniBilan bilan={m.bilan} />}
              <span className="flex items-center gap-1.5 text-[11px] text-gray-400">
                {heure(m.created_at)}
                {deMoi && m.id === dernierEnvoye?.id && m.lu_at && ' · Lu'}
                {deMoi && (
                  <button
                    type="button"
                    onClick={() => supprimer(m.id)}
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
        <div className="flex flex-wrap items-center gap-2">
          {estProf && fil.classes.length > 0 && (
            <Select value={classeId} onValueChange={setClasseId} disabled={loading}>
              <SelectTrigger className="w-auto min-w-[160px]">
                <SelectValue placeholder="Classe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="aucune">Sans classe</SelectItem>
                {fil.classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {bilan === null ? (
            <Button size="sm" variant="outline" onClick={() => setBilan(BILAN_VIDE)} disabled={loading}>
              <ClipboardCheck className="h-4 w-4 mr-1" />
              Joindre un mini-bilan
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setBilan(null)} disabled={loading}>
              <X className="h-4 w-4 mr-1" />
              Retirer le bilan
            </Button>
          )}
        </div>
        {bilan !== null && <MiniBilanEditeur bilan={bilan} onChange={setBilan} />}
        <div className="flex items-end gap-2">
          <Textarea
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder={bilan ? 'Commentaire (facultatif)…' : 'Votre message…'}
            rows={2}
            maxLength={2000}
            disabled={loading}
          />
          <Button onClick={envoyer} disabled={!peutEnvoyer} aria-label="Envoyer">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
