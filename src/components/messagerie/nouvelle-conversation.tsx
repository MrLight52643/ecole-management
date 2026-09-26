'use client';

import { useMemo, useState } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { PenSquare, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { ouvrirConversation, type Contact } from '@/lib/actions/messagerie';

export function NouvelleConversation({
  contacts,
  baseHref,
  libelleCible,
}: {
  contacts: Contact[];
  baseHref: string;
  libelleCible: string;
}) {
  const router = useRouter();
  // Recherche conservee 5 min dans la session (rafraichissement, mise a jour)
  const [ouvert, setOuvert] = usePersistedState('nouvelle-conversation:ouvert', false);
  const [recherche, setRecherche] = usePersistedState('nouvelle-conversation:recherche', '');
  const [enCours, setEnCours] = useState<string | null>(null);

  const filtres = useMemo(() => {
    const q = recherche.toLowerCase().trim();
    if (!q) return contacts;
    return contacts.filter((c) =>
      `${c.eleve_prenom} ${c.eleve_nom} ${c.cible_nom} ${c.classe_nom}`.toLowerCase().includes(q)
    );
  }, [contacts, recherche]);

  const ouvrir = async (contact: Contact) => {
    const cle = `${contact.eleve_id}-${contact.cible_id}`;
    setEnCours(cle);
    const result = await ouvrirConversation(contact.eleve_id, contact.cible_id);
    if (!result.success || !result.data) {
      toast.error(result.error || 'Erreur');
      setEnCours(null);
      return;
    }
    router.push(`${baseHref}/${result.data.id}`);
  };

  if (!ouvert) {
    return (
      <Button onClick={() => setOuvert(true)} disabled={contacts.length === 0}>
        <PenSquare className="h-4 w-4 mr-2" />
        Nouveau message
      </Button>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <div className="flex items-center gap-2">
          <Input
            autoFocus
            placeholder={`Rechercher un élève ou un ${libelleCible}`}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <Button variant="ghost" size="icon" onClick={() => setOuvert(false)} aria-label="Fermer">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
          {filtres.length === 0 && (
            <p className="py-4 text-center text-sm text-gray-500">Aucun résultat</p>
          )}
          {filtres.map((c) => {
            const cle = `${c.eleve_id}-${c.cible_id}`;
            return (
              <button
                key={cle}
                type="button"
                onClick={() => ouvrir(c)}
                disabled={enCours !== null}
                className="flex w-full items-center justify-between gap-3 px-1 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-900 disabled:opacity-60"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{c.cible_nom}</p>
                  <p className="truncate text-xs text-gray-500">
                    {c.eleve_prenom} {c.eleve_nom} · {c.classe_nom}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-[#2dc5b2]">{enCours === cle ? 'Ouverture…' : 'Écrire'}</span>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
