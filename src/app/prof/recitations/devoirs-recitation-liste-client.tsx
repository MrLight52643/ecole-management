'use client';

import { useState, useTransition } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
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
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trash2, CalendarClock, Search } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import { supprimerDevoirRecitation, type DevoirRecitationAvecDetails, type TypeSeance } from '@/lib/actions/recitations';
import type { ClasseProfesseur } from '@/lib/actions/professeur-classes';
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

const normaliser = (valeur: string) =>
  valeur.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function DevoirsRecitationListeClient({
  devoirs: tousDevoirs,
  classes,
  classeActiveId,
  type = 'recitation',
}: {
  devoirs: DevoirRecitationAvecDetails[];
  classes: ClasseProfesseur[];
  classeActiveId: string;
  type?: TypeSeance;
}) {
  const router = useRouter();
  const revision = type === 'revision';
  const [filtre, setFiltre] = usePersistedState<'a_faire' | 'fait' | 'tous'>('devoirs-recitation:filtre', 'a_faire');
  const [nomFiltre, setNomFiltre] = useState('');

  const recherche = normaliser(nomFiltre.trim());
  const devoirs = recherche
    ? tousDevoirs.filter((d) =>
        normaliser(`${d.eleve?.prenom} ${d.eleve?.nom}`).includes(recherche) ||
        normaliser(`${d.eleve?.nom} ${d.eleve?.prenom}`).includes(recherche)
      )
    : tousDevoirs;
  const aFaire = devoirs.filter((d) => d.statut === 'a_faire');
  const faits = devoirs.filter((d) => d.statut === 'fait');
  const filtres = [
    { valeur: 'a_faire', label: 'À faire', nombre: aFaire.length },
    { valeur: 'fait', label: 'Faits', nombre: faits.length },
    { valeur: 'tous', label: 'Tous', nombre: devoirs.length },
  ] as const;
  const visibles = filtre === 'a_faire' ? aFaire : filtre === 'fait' ? faits : devoirs;

  const choixClasseEtNom = (
    <div className="flex flex-col sm:flex-row gap-2">
      {classes.length > 1 && (
        <Select
          value={classeActiveId}
          onValueChange={(id) => router.replace(`?classe=${id}`, { scroll: false })}
        >
          <SelectTrigger className="sm:w-[220px]">
            <SelectValue placeholder="Classe" />
          </SelectTrigger>
          <SelectContent>
            {classes.map((classe) => (
              <SelectItem key={classe.id} value={classe.id}>
                {classe.nom}
                {classe.niveau && ` - ${classe.niveau}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          value={nomFiltre}
          onChange={(e) => setNomFiltre(e.target.value)}
          placeholder="Rechercher un élève..."
          className="pl-9"
        />
      </div>
    </div>
  );

  if (tousDevoirs.length === 0) {
    return (
      <div className="space-y-4">
        {classes.length > 1 && choixClasseEtNom}
        <div className="text-center py-8 text-sm text-gray-500">
          Aucun devoir de {revision ? 'révision' : 'récitation'} donné pour cette classe
        </div>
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
            {revision ? 'Révisé' : 'Récité'}
          </Badge>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {choixClasseEtNom}

      <div className="flex flex-wrap gap-2">
        {filtres.map((f) => (
          <Button
            key={f.valeur}
            size="sm"
            variant={filtre === f.valeur ? 'default' : 'outline'}
            onClick={() => setFiltre(f.valeur)}
          >
            {f.label} ({f.nombre})
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        {visibles.length === 0 ? (
          <p className="text-sm text-gray-500">
            {filtre === 'a_faire' ? 'Aucun devoir en attente' : revision ? 'Aucun devoir révisé' : 'Aucun devoir récité'}
          </p>
        ) : (
          visibles.map(ligne)
        )}
      </div>
    </div>
  );
}
