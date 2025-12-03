'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Plus, X, CheckCircle } from 'lucide-react';
import { ajouterAffectationProfesseur, terminerAffectationProfesseur } from '@/lib/actions/professeurs-admin';
import { getTousLesGroupes } from '@/lib/actions/groupes';
import { useToast } from '@/hooks/use-toast';
import type { Tables } from '@/types/database.types';

type Affectation = {
  id: string;
  classe: Tables<'classes'>;
  date_debut: string;
  date_fin: string | null;
  actif: boolean;
};

interface ProfesseurClassesManagerProps {
  professeurId: string;
  affectations: Affectation[];
}

export function ProfesseurClassesManager({ professeurId, affectations }: ProfesseurClassesManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedClasseId, setSelectedClasseId] = useState<string>('');
  const [availableClasses, setAvailableClasses] = useState<Tables<'classes'>[]>([]);
  const { toast } = useToast();

  // Filtrer les affectations actives
  const affectationsActives = affectations.filter(a => a.actif && !a.date_fin);

  // Charger les classes disponibles lors de l'ouverture du dialog
  const handleOpenDialog = async () => {
    setIsDialogOpen(true);
    const result = await getTousLesGroupes({ actif: true });

    if (result.success && result.data) {
      // Filtrer les classes qui ne sont pas déjà affectées
      const classesAffectees = affectationsActives.map(a => a.classe.id);
      const classesDisponibles = result.data
        .filter(classe => !classesAffectees.includes(classe.id))
        .map(groupe => ({
          id: groupe.id,
          nom: groupe.nom,
          niveau: groupe.niveau,
          description: groupe.description,
          capacite_max: groupe.capacite_max,
          horaire_debut: groupe.horaire_debut,
          horaire_fin: groupe.horaire_fin,
          jours_semaine: groupe.jours_semaine,
          actif: groupe.actif,
          created_at: groupe.created_at,
          updated_at: null,
        }));
      setAvailableClasses(classesDisponibles);
    }
  };

  const handleAjouterClasse = () => {
    if (!selectedClasseId) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner une classe',
        variant: 'destructive',
      });
      return;
    }

    startTransition(async () => {
      const result = await ajouterAffectationProfesseur(professeurId, selectedClasseId);

      if (result.success) {
        toast({
          title: 'Succès',
          description: result.message,
        });
        setIsDialogOpen(false);
        setSelectedClasseId('');
        window.location.reload(); // Recharger la page pour voir les changements
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    });
  };

  const handleTerminerAffectation = (affectationId: string, nomClasse: string) => {
    if (!confirm(`Êtes-vous sûr de vouloir terminer l'affectation à la classe "${nomClasse}" ?`)) {
      return;
    }

    startTransition(async () => {
      const result = await terminerAffectationProfesseur(affectationId);

      if (result.success) {
        toast({
          title: 'Succès',
          description: result.message,
        });
        window.location.reload(); // Recharger la page pour voir les changements
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Classes Affectées</CardTitle>
            <CardDescription>
              Gérer les affectations de classes du professeur
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={handleOpenDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Ajouter une classe
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ajouter une classe</DialogTitle>
                <DialogDescription>
                  Sélectionnez une classe à affecter à ce professeur
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label htmlFor="classe" className="text-sm font-medium">
                    Classe
                  </label>
                  <Select value={selectedClasseId} onValueChange={setSelectedClasseId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner une classe" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableClasses.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">
                          Aucune classe disponible
                        </div>
                      ) : (
                        availableClasses.map((classe) => (
                          <SelectItem key={classe.id} value={classe.id}>
                            {classe.nom}
                            {classe.niveau && ` - ${classe.niveau}`}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setSelectedClasseId('');
                  }}
                >
                  Annuler
                </Button>
                <Button onClick={handleAjouterClasse} disabled={isPending || !selectedClasseId}>
                  {isPending ? 'Ajout...' : 'Ajouter'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {affectationsActives.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Aucune classe affectée</p>
            <p className="text-sm mt-2">Cliquez sur "Ajouter une classe" pour commencer</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {affectationsActives.map((affectation) => (
              <div
                key={affectation.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <div className="font-medium">{affectation.classe.nom}</div>
                  </div>
                  {affectation.classe.niveau && (
                    <div className="text-sm text-gray-600 ml-6">
                      {affectation.classe.niveau}
                    </div>
                  )}
                  <div className="text-xs text-gray-500 ml-6 mt-1">
                    Depuis le {new Date(affectation.date_debut).toLocaleDateString('fr-FR')}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleTerminerAffectation(affectation.id, affectation.classe.nom)}
                  disabled={isPending}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
