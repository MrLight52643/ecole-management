'use client';

import { useEffect, useState } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { Users, CalendarClock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { getSeanceRecitation, type SeanceRecitation, type TypeSeance } from '@/lib/actions/recitations';
import { getClassesProfesseur, type ClasseProfesseur } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';
import DevoirClasseCarrousel from './devoir-classe-carrousel';

// Devoirs de la classe élève par élève, comme en séance : la saisie en cours est gardée par le carrousel
export default function DevoirClasseButton({ type = 'recitation' }: { type?: TypeSeance }) {
  const router = useRouter();
  const revision = type === 'revision';
  const prefixe = revision ? 'devoir-classe-revision' : 'devoir-classe';
  const [open, setOpen] = usePersistedState(`${prefixe}:open`, false);
  const [classeId, setClasseId] = usePersistedState(`${prefixe}:classe`, '');

  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [seance, setSeance] = useState<SeanceRecitation | null>(null);
  const [loadingSeance, setLoadingSeance] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || classes.length > 0) return;
    setLoadingClasses(true);
    getClassesProfesseur().then((result) => {
      setLoadingClasses(false);
      if (result.success && result.data) setClasses(result.data);
      else setError(result.error || 'Erreur lors du chargement des classes');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Élèves, progression, dernière récitation et devoirs en attente de la classe choisie
  useEffect(() => {
    if (!open || !classeId || seance?.classe.id === classeId) return;
    setLoadingSeance(true);
    setError(null);
    getSeanceRecitation(classeId, type).then((result) => {
      setLoadingSeance(false);
      if (result.success && result.data) setSeance(result.data);
      else setError(result.error || 'Erreur lors du chargement de la classe');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, classeId]);

  const fermer = () => {
    setOpen(false);
    setClasseId('');
    setSeance(null);
    setError(null);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => (isOpen ? setOpen(true) : fermer())}>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <Users className="h-5 w-5 mr-2" />
          Devoir pour la classe
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-6 w-6" />
            {revision ? 'Devoir de révision pour la classe' : 'Devoir de récitation pour la classe'}
          </DialogTitle>
          <DialogDescription>
            {revision
              ? 'Indiquez pour chaque élève ce qu\'il doit réviser'
              : 'Un devoir est proposé pour chaque élève à la suite de sa progression'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="classe-devoir">Classe</Label>
          {loadingClasses ? (
            <p className="text-sm text-gray-500 py-2">Chargement de vos classes...</p>
          ) : (
            <Select value={classeId} onValueChange={setClasseId}>
              <SelectTrigger id="classe-devoir">
                <SelectValue placeholder="Sélectionnez une classe" />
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
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {loadingSeance && <p className="text-sm text-gray-500">Chargement des élèves...</p>}

        {seance && seance.classe.id === classeId && !loadingSeance && (
          <DevoirClasseCarrousel key={classeId} seance={seance} onFermer={fermer} />
        )}
      </DialogContent>
    </Dialog>
  );
}
