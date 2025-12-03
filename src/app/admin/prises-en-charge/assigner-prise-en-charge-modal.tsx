'use client';

import { useState } from 'react';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UserPlus } from 'lucide-react';
import { assignerPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type ParentDisponible = {
  id: string;
  user_id: string;
  accepte_prise_en_charge: boolean | null;
  nombre_prises_en_charge?: number;
};

type Props = {
  parentsDisponibles: ParentDisponible[];
};

export function AssignerPriseEnChargeModal({ parentsDisponibles }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [eleveId, setEleveId] = useState('');
  const [parentId, setParentId] = useState('');
  const [noteAdmin, setNoteAdmin] = useState('');
  const [rechercheEleve, setRechercheEleve] = useState('');
  const [elevesRecherches, setElevesRecherches] = useState<any[]>([]);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);

  const handleRechercheEleve = async (searchTerm: string) => {
    setRechercheEleve(searchTerm);

    if (searchTerm.length < 2) {
      setElevesRecherches([]);
      return;
    }

    setRechercheEnCours(true);
    try {
      // Appel API pour rechercher les élèves
      const response = await fetch(`/api/admin/eleves/search?q=${encodeURIComponent(searchTerm)}`);
      if (response.ok) {
        const data = await response.json();
        setElevesRecherches(data);
      }
    } catch (error) {
      console.error('Erreur recherche:', error);
    } finally {
      setRechercheEnCours(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!eleveId || !parentId) {
      toast.error('Veuillez sélectionner un élève et un parent');
      return;
    }

    setLoading(true);
    try {
      const result = await assignerPriseEnCharge({
        eleveId,
        parentResponsableId: parentId,
        noteAdmin: noteAdmin || undefined,
      });

      if (result.success) {
        toast.success('Prise en charge assignée avec succès');
        setOpen(false);
        setEleveId('');
        setParentId('');
        setNoteAdmin('');
        setRechercheEleve('');
        setElevesRecherches([]);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de l\'assignation');
      }
    } catch (error) {
      toast.error('Erreur lors de l\'assignation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 h-4 w-4" />
          Assigner une prise en charge
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Assigner une prise en charge</DialogTitle>
            <DialogDescription>
              Assignez un élève à un parent volontaire pour prise en charge
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Recherche élève */}
            <div className="space-y-2">
              <Label htmlFor="eleve">Élève à prendre en charge *</Label>
              <div className="relative">
                <input
                  id="eleve"
                  type="text"
                  placeholder="Rechercher un élève..."
                  value={rechercheEleve}
                  onChange={(e) => handleRechercheEleve(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                {rechercheEnCours && (
                  <div className="absolute right-3 top-2.5">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600"></div>
                  </div>
                )}
              </div>

              {/* Résultats recherche */}
              {elevesRecherches.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-md border border-gray-200 bg-white">
                  {elevesRecherches.map((eleve) => (
                    <button
                      key={eleve.id}
                      type="button"
                      onClick={() => {
                        setEleveId(eleve.id);
                        setRechercheEleve(`${eleve.prenom} ${eleve.nom}`);
                        setElevesRecherches([]);
                      }}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                    >
                      <div className="font-medium">
                        {eleve.prenom} {eleve.nom}
                      </div>
                      <div className="text-xs text-gray-500">
                        {eleve.classe?.nom || 'Non affecté'} • {eleve.formule_inscription}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <p className="text-xs text-gray-500">
                Saisissez au moins 2 caractères pour rechercher
              </p>
            </div>

            {/* Sélection parent */}
            <div className="space-y-2">
              <Label htmlFor="parent">Parent responsable *</Label>
              <Select value={parentId} onValueChange={setParentId} required>
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un parent" />
                </SelectTrigger>
                <SelectContent>
                  {parentsDisponibles.length === 0 ? (
                    <div className="p-2 text-center text-sm text-gray-500">
                      Aucun parent disponible
                    </div>
                  ) : (
                    parentsDisponibles.map((parent) => (
                      <SelectItem key={parent.id} value={parent.id}>
                        Parent {parent.id.slice(0, 8)}...
                        {parent.nombre_prises_en_charge !== undefined &&
                          ` (${parent.nombre_prises_en_charge} en charge)`
                        }
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                {parentsDisponibles.length} parent{parentsDisponibles.length > 1 ? 's' : ''} disponible{parentsDisponibles.length > 1 ? 's' : ''}
              </p>
            </div>

            {/* Note admin */}
            <div className="space-y-2">
              <Label htmlFor="note">Note (optionnelle)</Label>
              <Textarea
                id="note"
                value={noteAdmin}
                onChange={(e) => setNoteAdmin(e.target.value)}
                placeholder="Ajoutez une note pour cette prise en charge..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={loading || !eleveId || !parentId}>
              {loading ? 'Assignation...' : 'Assigner'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
