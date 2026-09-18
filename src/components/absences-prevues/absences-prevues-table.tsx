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
import { Calendar, User, Check, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  validerAbsencePrevue,
  refuserAbsencePrevue,
  type AbsencePrevueAvecDetails,
} from '@/lib/actions/absences-prevues';

export default function AbsencesPrevuesTable({
  absences,
  peutDecider = true,
}: {
  absences: AbsencePrevueAvecDetails[];
  peutDecider?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [demandeRefus, setDemandeRefus] = useState<AbsencePrevueAvecDetails | null>(null);
  const [raisonRefus, setRaisonRefus] = useState('');
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const enAttente = absences.filter(a => a.statut === 'en_attente');
  const validees = absences.filter(a => a.statut === 'valide');

  const handleValider = (id: string) => {
    setError(null);

    startTransition(async () => {
      const result = await validerAbsencePrevue(id);

      if (!result.success) {
        setError(result.error || 'Erreur lors de la validation');
        return;
      }

      router.refresh();
    });
  };

  const handleRefuser = () => {
    if (!demandeRefus) return;
    setError(null);

    startTransition(async () => {
      const result = await refuserAbsencePrevue(demandeRefus.id, raisonRefus);

      if (!result.success) {
        setError(result.error || 'Erreur lors du refus');
        return;
      }

      setDemandeRefus(null);
      setRaisonRefus('');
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
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Calendar className="h-4 w-4 text-gray-400" />
          {format(new Date(`${absence.date}T00:00:00`), 'EEEE d MMMM yyyy', { locale: fr })}
        </div>

        <p className="text-sm text-gray-700">{absence.motif}</p>
      </div>

      {actions ? (
        <div className="flex items-center gap-2">
          <Button size="sm" disabled={isPending} onClick={() => handleValider(absence.id)}>
            <Check className="h-4 w-4 mr-1" />
            Valider
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={() => {
              setDemandeRefus(absence);
              setRaisonRefus('');
            }}
          >
            <X className="h-4 w-4 mr-1" />
            Refuser
          </Button>
        </div>
      ) : absence.statut === 'en_attente' ? (
        <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 self-start">
          En attente
        </Badge>
      ) : (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 self-start">
          Validée
        </Badge>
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
          <CardTitle>Historique des absences validées ({validees.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {validees.length === 0 ? (
            <p className="text-sm text-gray-600 py-4">Aucune absence validée</p>
          ) : (
            validees.map((absence) => ligne(absence, false))
          )}
        </CardContent>
      </Card>

      <Dialog open={demandeRefus !== null} onOpenChange={(open) => !open && setDemandeRefus(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Refuser cette demande ?</DialogTitle>
            <DialogDescription>
              La demande sera définitivement supprimée : elle n&apos;apparaîtra dans aucun historique.
              Le parent est prévenu du refus.
            </DialogDescription>
          </DialogHeader>

          <div>
            <Label htmlFor="raison">Raison du refus (facultatif)</Label>
            <Textarea
              id="raison"
              placeholder="Ex: motif insuffisant, contrôle prévu ce jour..."
              value={raisonRefus}
              onChange={(e) => setRaisonRefus(e.target.value)}
              rows={3}
              disabled={isPending}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDemandeRefus(null)} disabled={isPending}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleRefuser} disabled={isPending}>
              {isPending ? 'Refus...' : 'Confirmer le refus'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
