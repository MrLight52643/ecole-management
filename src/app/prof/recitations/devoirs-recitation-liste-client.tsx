'use client';

import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Trash2, CalendarClock } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import { supprimerDevoirRecitation, type DevoirRecitationAvecDetails } from '@/lib/actions/recitations';
import { VuChecks } from '@/components/shared/vu-checks';
import DevoirRecitationDialog from './devoir-recitation-dialog';

function SupprimerDevoirButton({ devoirId }: { devoirId: string }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleDelete = () => {
    startTransition(async () => {
      await supprimerDevoirRecitation(devoirId);
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Trash2 className="h-4 w-4 text-red-600" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer ce devoir ?</AlertDialogTitle>
          <AlertDialogDescription>Cette action est irréversible.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={isPending}>
            {isPending ? 'Suppression...' : 'Supprimer'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function DevoirsRecitationListeClient({
  devoirs,
}: {
  devoirs: DevoirRecitationAvecDetails[];
}) {
  const aFaire = devoirs.filter((d) => d.statut === 'a_faire');
  const faits = devoirs.filter((d) => d.statut === 'fait');

  if (devoirs.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-gray-500">
        Aucun devoir de récitation donné pour cette classe
      </div>
    );
  }

  const ligne = (devoir: DevoirRecitationAvecDetails) => (
    <div
      key={devoir.id}
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 border rounded-lg"
    >
      <div>
        <p className="font-medium text-sm flex items-center gap-2">
          {devoir.eleve?.prenom} {devoir.eleve?.nom}
          <VuChecks vu={devoir.vu_parent} />
        </p>
        <p className="text-sm text-gray-700">
          {devoir.sourate_debut_nom}
          {devoir.sourate_fin_numero !== devoir.sourate_debut_numero && ` → ${devoir.sourate_fin_nom}`}
          {' '}(v.{devoir.verset_debut}-{devoir.verset_fin})
        </p>
        {devoir.consignes && <p className="text-xs text-gray-500">{devoir.consignes}</p>}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
          <CalendarClock className="h-3 w-3 mr-1" />
          {format(new Date(devoir.date_prevue), 'dd/MM/yyyy', { locale: fr })}
        </Badge>
        {devoir.statut === 'a_faire' ? (
          <>
            <DevoirRecitationDialog
              devoir={devoir}
              eleveNom={`${devoir.eleve?.prenom} ${devoir.eleve?.nom}`}
            />
            <SupprimerDevoirButton devoirId={devoir.id} />
          </>
        ) : (
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
            Récité
          </Badge>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-700">À faire ({aFaire.length})</p>
        {aFaire.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun devoir en attente</p>
        ) : (
          aFaire.map(ligne)
        )}
      </div>

      {faits.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700">Honorés ({faits.length})</p>
          {faits.map(ligne)}
        </div>
      )}
    </div>
  );
}
