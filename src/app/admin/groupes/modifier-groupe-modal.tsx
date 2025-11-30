'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Edit2 } from 'lucide-react';
import { modifierGroupe } from '@/lib/actions/groupes';
import { getProfesseurs } from '@/lib/actions/professeurs-admin';
import { useToast } from '@/hooks/use-toast';
import type { GroupeAvecDetails } from '@/lib/actions/groupes';

type Professeur = {
  id: string;
  nom: string;
  prenom: string;
};

const JOURS_SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

interface ModifierGroupeModalProps {
  groupe: GroupeAvecDetails;
}

export function ModifierGroupeModal({ groupe }: ModifierGroupeModalProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [professeurs, setProfesseurs] = useState<Professeur[]>([]);
  const router = useRouter();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    nom: groupe.nom,
    niveau: groupe.niveau || '',
    description: groupe.description || '',
    capacite_max: groupe.capacite_max?.toString() || '',
    horaire_debut: groupe.horaire_debut || '',
    horaire_fin: groupe.horaire_fin || '',
    jours_semaine: groupe.jours_semaine || [],
    professeur_id: groupe.professeur?.id || '',
  });

  // Charger la liste des professeurs au montage
  useEffect(() => {
    const loadProfesseurs = async () => {
      const result = await getProfesseurs();
      if (result.success && result.data) {
        setProfesseurs(result.data);
      }
    };
    loadProfesseurs();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await modifierGroupe(groupe.id, {
        nom: formData.nom,
        niveau: formData.niveau || null,
        description: formData.description || null,
        capacite_max: formData.capacite_max ? parseInt(formData.capacite_max) : null,
        horaire_debut: formData.horaire_debut || null,
        horaire_fin: formData.horaire_fin || null,
        jours_semaine: formData.jours_semaine.length > 0 ? formData.jours_semaine : null,
        professeur_id: formData.professeur_id || null,
      });

      if (result.success) {
        toast({
          title: 'Groupe modifié',
          description: `Le groupe "${formData.nom}" a été modifié avec succès.`,
        });
        setOpen(false);
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error,
          variant: 'destructive',
        });
      }
    } catch (error) {
      toast({
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la modification du groupe.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleJour = (jour: string) => {
    setFormData((prev) => ({
      ...prev,
      jours_semaine: prev.jours_semaine.includes(jour)
        ? prev.jours_semaine.filter((j) => j !== jour)
        : [...prev.jours_semaine, jour],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Edit2 className="h-4 w-4 mr-2" />
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Modifier le groupe</DialogTitle>
          <DialogDescription>
            Modifiez les informations du groupe "{groupe.nom}".
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="nom">
                Nom du groupe <span className="text-red-500">*</span>
              </Label>
              <Input
                id="nom"
                value={formData.nom}
                onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                placeholder="Ex: Groupe A"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="niveau">Niveau</Label>
              <Input
                id="niveau"
                value={formData.niveau}
                onChange={(e) => setFormData({ ...formData, niveau: e.target.value })}
                placeholder="Ex: Débutant, Intermédiaire"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Description du groupe..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="professeur">Professeur affecté</Label>
            <Select
              value={formData.professeur_id || 'none'}
              onValueChange={(value) => setFormData({ ...formData, professeur_id: value === 'none' ? '' : value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner un professeur (optionnel)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun professeur</SelectItem>
                {professeurs.map((prof) => (
                  <SelectItem key={prof.id} value={prof.id}>
                    {prof.prenom} {prof.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="capacite_max">Capacité maximale</Label>
              <Input
                id="capacite_max"
                type="number"
                min="1"
                value={formData.capacite_max}
                onChange={(e) => setFormData({ ...formData, capacite_max: e.target.value })}
                placeholder="Ex: 30"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="horaire_debut">Heure début</Label>
              <Input
                id="horaire_debut"
                type="time"
                value={formData.horaire_debut}
                onChange={(e) => setFormData({ ...formData, horaire_debut: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="horaire_fin">Heure fin</Label>
              <Input
                id="horaire_fin"
                type="time"
                value={formData.horaire_fin}
                onChange={(e) => setFormData({ ...formData, horaire_fin: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Jours de la semaine</Label>
            <div className="flex flex-wrap gap-2">
              {JOURS_SEMAINE.map((jour) => (
                <Button
                  key={jour}
                  type="button"
                  variant={formData.jours_semaine.includes(jour) ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => toggleJour(jour)}
                >
                  {jour.substring(0, 3)}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Modification...' : 'Enregistrer'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
