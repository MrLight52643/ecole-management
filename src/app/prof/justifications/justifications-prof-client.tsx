'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, XCircle, Clock, FileText, Lock, Trash2 } from 'lucide-react';
import { ValiderJustificationModal } from '@/app/admin/justifications/valider-justification-modal';
import { RefuserJustificationModal } from '@/app/admin/justifications/refuser-justification-modal';
import { HistoriqueJustification } from '@/components/justifications/historique-justification';
import { cloturerJustification, masquerJustificationProf, type HistoriqueJustification as Historique } from '@/lib/actions/justifications';

type Justification = {
  id: string;
  motif: string;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  historique: Historique;
  cloturee: boolean;
  presence: {
    date: string;
    classe: { nom: string } | null;
  } | null;
  eleve: {
    prenom: string;
    nom: string;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
  } | null;
  valideur: { nom: string | null; prenom: string | null; role: string | null } | null;
};

type Props = {
  justifications: Justification[];
};

const FILTRES = [
  { valeur: 'en_attente', label: 'À traiter' },
  { valeur: 'traitees', label: 'Traitées' },
  { valeur: 'tous', label: 'Toutes' },
] as const;

export function JustificationsProfClient({ justifications }: Props) {
  const [filtre, setFiltre] = usePersistedState<'en_attente' | 'traitees' | 'tous'>('justifications-prof:filtre', 'en_attente');
  const [aValider, setAValider] = useState<Justification | null>(null);
  const [aRefuser, setARefuser] = useState<Justification | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const clore = (justification: Justification) => {
    if (!confirm('Clore cette justification ? Le parent ne pourra plus la compléter.')) return;
    startTransition(async () => {
      const result = await cloturerJustification(justification.id);
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la clôture');
        return;
      }
      toast.success('Justification clôturée');
      router.refresh();
    });
  };

  const supprimer = (justification: Justification) => {
    if (!confirm('Supprimer cette justification de votre historique ? L\'administration la conserve.')) return;
    startTransition(async () => {
      const result = await masquerJustificationProf(justification.id);
      if (!result.success) {
        toast.error(result.error || 'Erreur lors de la suppression');
        return;
      }
      toast.success('Justification supprimée de votre historique');
      router.refresh();
    });
  };

  const visibles = justifications.filter((j) => {
    if (filtre === 'tous') return true;
    if (filtre === 'en_attente') return j.statut === 'en_attente';
    return j.statut !== 'en_attente';
  });

  const nbEnAttente = justifications.filter((j) => j.statut === 'en_attente').length;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {FILTRES.map((f) => (
          <Button
            key={f.valeur}
            size="sm"
            variant={filtre === f.valeur ? 'default' : 'outline'}
            onClick={() => setFiltre(f.valeur)}
          >
            {f.label}
            {f.valeur === 'en_attente' && nbEnAttente > 0 && ` (${nbEnAttente})`}
          </Button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucune justification à afficher
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibles.map((justification) => {
            const enAttente = justification.statut === 'en_attente';

            return (
              <Card key={justification.id}>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {justification.eleve?.prenom} {justification.eleve?.nom}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {justification.presence?.classe?.nom || 'Classe inconnue'}
                        {' · Absence du '}
                        {justification.presence?.date
                          ? format(new Date(justification.presence.date), 'dd MMMM yyyy', { locale: fr })
                          : '-'}
                      </p>
                    </div>
                    {justification.statut === 'valide' && (
                      <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Validée
                      </Badge>
                    )}
                    {justification.statut === 'refuse' && (
                      <Badge variant="outline" className="border-red-300 bg-red-50 text-red-700">
                        <XCircle className="mr-1 h-3 w-3" />
                        Refusée
                      </Badge>
                    )}
                    {enAttente && (
                      <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
                        <Clock className="mr-1 h-3 w-3" />
                        À traiter
                      </Badge>
                    )}
                    {justification.cloturee && (
                      <Badge variant="outline">
                        <Lock className="mr-1 h-3 w-3" />
                        Clôturée
                      </Badge>
                    )}
                  </div>

                  <HistoriqueJustification historique={justification.historique} />

                  <div className="rounded-lg bg-muted p-3">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      Motif du parent
                    </p>
                    <p className="text-sm whitespace-pre-wrap mt-1">{justification.motif}</p>
                  </div>

                  {justification.raison_refus && (
                    <p className="text-sm text-red-700">Refus : {justification.raison_refus}</p>
                  )}
                  {justification.note_valideur && (
                    <p className="text-sm text-muted-foreground">Note : {justification.note_valideur}</p>
                  )}

                  {enAttente ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => setAValider(justification)}
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Valider
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setARefuser(justification)}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Refuser
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Traitée
                      {justification.valideur?.prenom || justification.valideur?.nom
                        ? ` par ${justification.valideur.prenom || ''} ${justification.valideur.nom || ''}`.trimEnd()
                        : ''}
                      {justification.date_traitement
                        ? ` le ${format(new Date(justification.date_traitement), 'dd/MM/yyyy')}`
                        : ''}
                    </p>
                    <div className="flex gap-2">
                      {!justification.cloturee && (
                        <Button size="sm" variant="outline" disabled={isPending} onClick={() => clore(justification)}>
                          <Lock className="mr-2 h-4 w-4" />
                          Clore
                        </Button>
                      )}
                      {justification.statut === 'valide' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700"
                          disabled={isPending}
                          onClick={() => supprimer(justification)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Supprimer
                        </Button>
                      )}
                    </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {aValider && (
        <ValiderJustificationModal justification={aValider} onClose={() => setAValider(null)} />
      )}
      {aRefuser && (
        <RefuserJustificationModal justification={aRefuser} onClose={() => setARefuser(null)} />
      )}
    </div>
  );
}
