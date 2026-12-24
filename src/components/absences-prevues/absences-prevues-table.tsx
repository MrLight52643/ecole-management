'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar, User, Check, X, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  validerAbsencePrevue,
  refuserAbsencePrevue,
  supprimerAbsencePrevue,
  type AbsencePrevueAvecDetails,
} from '@/lib/actions/absences-prevues';
import { VuChecks } from '@/components/shared/vu-checks';

export default function AbsencesPrevuesTable({
  absences,
  peutDecider = true,
  messageSuppression,
}: {
  absences: AbsencePrevueAvecDetails[];
  peutDecider?: boolean;
  messageSuppression: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState<{ absence: AbsencePrevueAvecDetails; type: 'valider' | 'refuser' } | null>(null);
  const [remarque, setRemarque] = useState('');
  const [aSupprimer, setASupprimer] = useState<AbsencePrevueAvecDetails | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const enAttente = absences.filter(a => a.statut === 'en_attente');
  const traitees = absences.filter(a => a.statut !== 'en_attente');

  const ouvrirDecision = (absence: AbsencePrevueAvecDetails, type: 'valider' | 'refuser') => {
    setDecision({ absence, type });
    setRemarque('');
  };

  const handleDecision = () => {
    if (!decision) return;
    setError(null);

    startTransition(async () => {
      const result = decision.type === 'valider'
        ? await validerAbsencePrevue(decision.absence.id, remarque)
        : await refuserAbsencePrevue(decision.absence.id, remarque);

      if (!result.success) {
        setError(result.error || (decision.type === 'valider' ? 'Erreur lors de la validation' : 'Erreur lors du refus'));
        return;
      }

      setDecision(null);
      setRemarque('');
      router.refresh();
    });
  };

  const handleSupprimer = () => {
    if (!aSupprimer) return;
    setError(null);

    startTransition(async () => {
      const result = await supprimerAbsencePrevue(aSupprimer.id);

      if (!result.success) {
        setError(result.error || 'Erreur lors de la suppression');
        return;
      }

      setASupprimer(null);
      router.refresh();
    });
  };

  const ligne = (absence: AbsencePrevueAvecDetails, actions: boolean) => (
    <div
      key={absence.id}
      className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b last:border-b-0 py-4"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-400" />
          <span className="font-medium">
            {absence.eleve_prenom} {absence.eleve_nom}
          </span>
          {absence.classe_nom && <span className="text-sm text-gray-500">- {absence.classe_nom}</span>}
          <VuChecks vu={absence.vu_parent} />
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Calendar className="h-4 w-4 text-gray-400" />
          {format(new Date(`${absence.date}T00:00:00`), 'EEEE d MMMM yyyy', { locale: fr })}
        </div>

        <p className="text-sm text-gray-700">{absence.motif}</p>

        {absence.remarque && (
          <p className="text-sm text-gray-600 italic">Remarque : {absence.remarque}</p>
        )}
      </div>

      {actions ? (
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={isPending} onClick={() => ouvrirDecision(absence, 'valider')}>
            <Check className="h-4 w-4 mr-1" />
            Valider
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={() => ouvrirDecision(absence, 'refuser')}
          >
            <X className="h-4 w-4 mr-1" />
            Refuser
          </Button>
        </div>
      ) : absence.statut === 'en_attente' ? (
        <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 self-start">
          En attente
        </Badge>
      ) : absence.statut === 'refuse' ? (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 self-start">
          Refusée
        </Badge>
      ) : (
        <div className="flex items-center gap-2 self-start">
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            Validée
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            disabled={isPending}
            onClick={() => setASupprimer(absence)}
            aria-label="Supprimer"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">{error}</div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>En attente ({enAttente.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {enAttente.length === 0 ? (
            <p className="text-sm text-gray-600 py-4">Aucune demande en attente</p>
          ) : (
            enAttente.map((absence) => ligne(absence, peutDecider))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historique des demandes traitées ({traitees.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {traitees.length === 0 ? (
            <p className="text-sm text-gray-600 py-4">Aucune demande traitée</p>
          ) : (
            traitees.map((absence) => ligne(absence, false))
          )}
        </CardContent>
      </Card>

      <Dialog open={decision !== null} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {decision?.type === 'valider' ? 'Valider cette demande ?' : 'Refuser cette demande ?'}
            </DialogTitle>
            <DialogDescription>
              Le parent est prévenu par notification et retrouve la remarque dans ses absences annoncées.
            </DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor="remarque">Remarque pour le parent (facultatif)</Label>
            <Textarea
              id="remarque"
              placeholder={decision?.type === 'valider'
                ? 'Ex: pensez à faire réviser la leçon à la maison...'
                : 'Ex: motif insuffisant, contrôle prévu ce jour...'}
              value={remarque}
              onChange={(e) => setRemarque(e.target.value)}
              rows={3}
              disabled={isPending}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDecision(null)} disabled={isPending}>
              Annuler
            </Button>
            {decision?.type === 'valider' ? (
              <Button onClick={handleDecision} disabled={isPending}>
                {isPending ? 'Validation...' : 'Confirmer la validation'}
              </Button>
            ) : (
              <Button variant="destructive" onClick={handleDecision} disabled={isPending}>
                {isPending ? 'Refus...' : 'Confirmer le refus'}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={aSupprimer !== null} onOpenChange={(open) => !open && setASupprimer(null)}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>Supprimer cette absence de l&apos;historique ?</DialogTitle>
            <DialogDescription>{messageSuppression}</DialogDescription>
          </DialogHeader>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setASupprimer(null)} disabled={isPending}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleSupprimer} disabled={isPending}>
              {isPending ? 'Suppression...' : 'Supprimer'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
