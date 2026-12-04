'use client';

import { useEffect, useState } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { Plus, BookOpen } from 'lucide-react';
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
import SeanceCarrousel from './seance/[classeId]/seance-carrousel';

interface NoterRecitationButtonProps {
  eleveId?: string;
  eleveNom?: string;
  classeId?: string;
  classeNom?: string;
  triggerVariant?: 'default' | 'row';
  type?: TypeSeance;
}

// Une fiche du carrousel de séance pour un seul élève : même saisie que pendant la séance
export default function NoterRecitationButton({
  eleveId: eleveIdProp,
  eleveNom,
  classeId: classeIdProp,
  classeNom,
  triggerVariant = 'default',
  type = 'recitation',
}: NoterRecitationButtonProps) {
  const prefill = Boolean(eleveIdProp && classeIdProp);
  const router = useRouter();
  const revision = type === 'revision';

  // Fenêtre et choix conservés 5 min dans la session ; la saisie l'est par le carrousel
  const cle = (champ: string) =>
    `${revision ? 'noter-revision' : 'noter-recitation'}:${eleveIdProp ?? 'libre'}:${champ}`;
  const [open, setOpen] = usePersistedState(cle('open'), false);
  const [classeId, setClasseId] = usePersistedState<string>(cle('classe'), classeIdProp || '');
  const [eleveId, setEleveId] = usePersistedState<string>(cle('eleve'), eleveIdProp || '');

  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [seance, setSeance] = useState<SeanceRecitation | null>(null);
  const [loadingSeance, setLoadingSeance] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Classes du professeur, au premier affichage de la fenêtre
  useEffect(() => {
    if (!open || prefill || classes.length > 0) return;
    setLoadingClasses(true);
    getClassesProfesseur().then((result) => {
      setLoadingClasses(false);
      if (result.success && result.data) setClasses(result.data);
      else setError(result.error || 'Erreur lors du chargement des classes');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Élèves, devoirs attendus et dernière récitation de la classe choisie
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
    setClasseId(classeIdProp || '');
    setEleveId(eleveIdProp || '');
    setSeance(null);
    setError(null);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => (isOpen ? setOpen(true) : fermer())}>
      <DialogTrigger asChild>
        {triggerVariant === 'row' ? (
          <Button variant="outline" size="sm">
            <BookOpen className="h-4 w-4 mr-2" />
            {revision ? 'Réviser' : 'Réciter'}
          </Button>
        ) : (
          <Button size="lg">
            <Plus className="h-5 w-5 mr-2" />
            {revision ? 'Noter une révision' : 'Noter une récitation'}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-6 w-6" />
            {revision ? 'Noter une révision' : 'Noter une récitation'}
          </DialogTitle>
          <DialogDescription>
            {prefill ? `${eleveNom ?? ''}${classeNom ? ` — ${classeNom}` : ''}` : 'Choisissez la classe puis l\'élève'}
          </DialogDescription>
        </DialogHeader>

        {!prefill && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="classe">Classe</Label>
              {loadingClasses ? (
                <p className="text-sm text-gray-500 py-2">Chargement de vos classes...</p>
              ) : (
                <Select
                  value={classeId}
                  onValueChange={(valeur) => {
                    setClasseId(valeur);
                    setEleveId('');
                  }}
                >
                  <SelectTrigger id="classe">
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

            {classeId && (
              <div className="space-y-1.5">
                <Label htmlFor="eleve">Élève</Label>
                <Select value={eleveId} onValueChange={setEleveId} disabled={loadingSeance || !seance}>
                  <SelectTrigger id="eleve">
                    <SelectValue placeholder={loadingSeance ? 'Chargement...' : 'Sélectionnez un élève'} />
                  </SelectTrigger>
                  <SelectContent>
                    {seance?.eleves.map((eleve) => (
                      <SelectItem key={eleve.id} value={eleve.id}>
                        {eleve.prenom} {eleve.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {prefill && loadingSeance && <p className="text-sm text-gray-500">Chargement...</p>}

        {seance && seance.classe.id === classeId && eleveId && (
          <SeanceCarrousel key={eleveId} seance={seance} eleveId={eleveId} onFermer={fermer} />
        )}
      </DialogContent>
    </Dialog>
  );
}
