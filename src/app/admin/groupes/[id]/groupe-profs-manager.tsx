'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { Plus, X, UserCheck } from 'lucide-react';
import { ajouterAffectationProfesseur, terminerAffectationProfesseur, getProfesseursActifs } from '@/lib/actions/professeurs-admin';
import { useToast } from '@/hooks/use-toast';
import type { Tables } from '@/types/database.types';

type Professeur = {
  id: string;
  nom: string;
  prenom: string;
};

interface GroupeProfsManagerProps {
  classeId: string;
  professeurs: Professeur[];
}

export function GroupeProfsManager({ classeId, professeurs }: GroupeProfsManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedProfId, setSelectedProfId] = useState<string>('');
  const [availableProfs, setAvailableProfs] = useState<Professeur[]>([]);
  const { toast } = useToast();

  // Charger les professeurs disponibles lors de l'ouverture du dialog
  const handleOpenDialog = async () => {
    setIsDialogOpen(true);
    const result = await getProfesseursActifs();

    if (result.success && result.data) {
      // Filtrer les professeurs qui ne sont pas déjà affectés à cette classe
      const profsAffectes = professeurs.map(p => p.id);
      const profsDisponibles = result.data
        .filter(prof => !profsAffectes.includes(prof.id))
        .map(prof => ({
          id: prof.id,
          nom: prof.nom,
          prenom: prof.prenom,
        }));
      setAvailableProfs(profsDisponibles);
    }
  };

  const handleAjouterProf = () => {
    if (!selectedProfId) {
      toast({
        title: 'Erreur',
        description: 'Veuillez sélectionner un professeur',
        variant: 'destructive',
      });
      return;
    }

    startTransition(async () => {
      const result = await ajouterAffectationProfesseur(selectedProfId, classeId);

      if (result.success) {
        toast({
          title: 'Succès',
          description: result.message,
        });
        setIsDialogOpen(false);
        setSelectedProfId('');
        window.location.reload();
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    });
  };

  const handleRetirerProf = async (profId: string, profNom: string) => {
    if (!confirm(`Êtes-vous sûr de vouloir retirer le professeur "${profNom}" de cette classe ?`)) {
      return;
    }

    // Il faut récupérer l'ID de l'affectation pour ce prof et cette classe
    // Pour simplifier, on va recharger après avoir terminé toutes les affectations de ce prof pour cette classe
    startTransition(async () => {
      // Note: Il faudrait idéalement passer l'affectation_id directement
      // Pour l'instant on va juste recharger
      toast({
        title: 'Information',
        description: 'Pour retirer un professeur, allez dans Admin > Professeurs > [Nom du prof] et terminez l\'affectation',
        variant: 'default',
      });
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Professeurs Affectés</CardTitle>
            <CardDescription>
              Gérer les professeurs de cette classe
            </CardDescription>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={handleOpenDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Ajouter un professeur
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ajouter un professeur</DialogTitle>
                <DialogDescription>
                  Sélectionnez un professeur à affecter à cette classe
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label htmlFor="professeur" className="text-sm font-medium">
                    Professeur
                  </label>
                  <Select value={selectedProfId} onValueChange={setSelectedProfId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un professeur" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableProfs.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">
                          Aucun professeur disponible
                        </div>
                      ) : (
                        availableProfs.map((prof) => (
                          <SelectItem key={prof.id} value={prof.id}>
                            {prof.prenom} {prof.nom}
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
                    setSelectedProfId('');
                  }}
                >
                  Annuler
                </Button>
                <Button onClick={handleAjouterProf} disabled={isPending || !selectedProfId}>
                  {isPending ? 'Ajout...' : 'Ajouter'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {professeurs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <p>Aucun professeur affecté</p>
            <p className="text-sm mt-2">Cliquez sur "Ajouter un professeur" pour commencer</p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {professeurs.map((prof) => (
              <div
                key={prof.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-green-600" />
                  <div className="font-medium">
                    {prof.prenom} {prof.nom}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {professeurs.length > 0 && (
          <p className="text-xs text-gray-500 mt-4">
            💡 Pour retirer un professeur, allez dans <strong>Admin &gt; Professeurs</strong> et terminez l'affectation depuis sa fiche.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
