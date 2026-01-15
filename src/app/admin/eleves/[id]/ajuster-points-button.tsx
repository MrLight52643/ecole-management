'use client';

import { useState, useEffect, useTransition } from 'react';
import { Plus, Minus, AlertCircle } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ajusterPointsAdmin, getMotifsComportement, type MotifComportement } from '@/lib/actions/comportement';
import { useRouter } from 'next/navigation';

type Props = {
  eleveId: string;
  soldeActuel: number;
};

export default function AjusterPointsButton({ eleveId, soldeActuel }: Props) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Form state
  const [type, setType] = useState<'ajout' | 'retrait'>('retrait');
  const [motifId, setMotifId] = useState<string>('');
  const [points, setPoints] = useState<string>('');
  const [motif, setMotif] = useState('');
  const [remarque, setRemarque] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Data
  const [motifs, setMotifs] = useState<MotifComportement[]>([]);

  // Charger motifs au montage
  useEffect(() => {
    async function chargerMotifs() {
      const result = await getMotifsComportement();
      if (result.success && result.data) {
        setMotifs(result.data);
      }
    }
    chargerMotifs();
  }, []);

  // Gérer changement de type (ajout/retrait)
  const handleTypeChange = (newType: 'ajout' | 'retrait') => {
    setType(newType);
    setMotifId('');
    setPoints('');
    setMotif('');
  };

  // Gérer sélection motif
  const handleMotifChange = (value: string) => {
    setMotifId(value);

    if (value === 'libre') {
      // Motif libre : l'utilisateur saisira texte + points
      setMotif('');
      setPoints('');
      return;
    }

    // Motif prédéfini sélectionné (pour retrait uniquement)
    const motifSelectionne = motifs.find(m => m.id === value);
    if (motifSelectionne && type === 'retrait') {
      setMotif(motifSelectionne.motif);
      setPoints(motifSelectionne.points_deduits.toString());
    }
  };

  const nouveauSolde = points
    ? type === 'ajout'
      ? Math.min(100, soldeActuel + parseInt(points))
      : Math.max(0, soldeActuel - parseInt(points))
    : soldeActuel;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (points === '' || parseInt(points) < 0) {
      setError('Le nombre de points ne peut pas être négatif');
      return;
    }

    if (!motif.trim()) {
      setError('Le motif est obligatoire');
      return;
    }

    startTransition(async () => {
      const result = await ajusterPointsAdmin({
        eleveId,
        type,
        points: parseInt(points),
        motif: motif.trim(),
        remarque: remarque.trim() || undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de l\'ajustement');
        return;
      }

      // Succès : reset + close
      setOpen(false);
      resetForm();
      router.refresh();
    });
  };

  const resetForm = () => {
    setType('retrait');
    setMotifId('');
    setPoints('');
    setMotif('');
    setRemarque('');
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Modifier Points
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Ajuster les Points de Comportement</DialogTitle>
          <DialogDescription>
            Ajouter ou retirer manuellement des points (récompense, correction, etc.)
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type d'ajustement */}
          <div>
            <Label>Type d'ajustement</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
              <Button
                type="button"
                variant={type === 'ajout' ? 'default' : 'outline'}
                className={type === 'ajout' ? 'bg-green-600 hover:bg-green-700' : ''}
                onClick={() => handleTypeChange('ajout')}
                disabled={isPending}
              >
                <Plus className="h-4 w-4 mr-2" />
                Ajouter des points
              </Button>
              <Button
                type="button"
                variant={type === 'retrait' ? 'default' : 'outline'}
                className={type === 'retrait' ? 'bg-red-600 hover:bg-red-700' : ''}
                onClick={() => handleTypeChange('retrait')}
                disabled={isPending}
              >
                <Minus className="h-4 w-4 mr-2" />
                Retirer des points
              </Button>
            </div>
          </div>

          {/* Sélection motif (UNIQUEMENT pour retrait) */}
          {type === 'retrait' && motifs.length > 0 && (
            <div>
              <Label htmlFor="type-motif">Type de motif *</Label>
              <Select value={motifId} onValueChange={handleMotifChange} disabled={isPending}>
                <SelectTrigger id="type-motif">
                  <SelectValue placeholder="Choisir un motif..." />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  <SelectItem value="libre">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">✍️ Motif libre (saisie manuelle)</span>
                    </div>
                  </SelectItem>
                  <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
                    Motifs prédéfinis
                  </div>
                  {motifs.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      <div className="flex items-center justify-between w-full gap-2">
                        <span>{m.motif}</span>
                        <Badge className="bg-red-600 text-white hover:bg-red-700 ml-2">
                          -{m.points_deduits} pts
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Affichage motif prédéfini sélectionné */}
          {type === 'retrait' && motifId && motifId !== 'libre' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm font-medium text-blue-900">Motif sélectionné :</p>
              <p className="text-sm text-blue-800 mt-1">{motif}</p>
              <div className="mt-2">
                <Badge className="bg-red-600 text-white hover:bg-red-700">
                  -{points} points
                </Badge>
              </div>
              {motifs.find(m => m.id === motifId)?.description && (
                <p className="text-xs text-blue-700 mt-2">
                  {motifs.find(m => m.id === motifId)?.description}
                </p>
              )}
            </div>
          )}

          {/* Champs pour motif libre OU ajout */}
          {(type === 'ajout' || motifId === 'libre') && (
            <>
              <div>
                <Label htmlFor="points">
                  Nombre de points {type === 'ajout' ? 'à ajouter' : 'à retirer'} *
                </Label>
                <Input
                  id="points"
                  type="number"
                  min="0"
                  max="100"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder="Ex: 0, 5, 10, 20..."
                />
              </div>

              <div>
                <Label htmlFor="motif">Motif * (sera préfixé par [ADMIN {type.toUpperCase()}])</Label>
                <Input
                  id="motif"
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  disabled={isPending}
                  required
                  placeholder={
                    type === 'ajout'
                      ? 'Ex: Excellent comportement ce mois-ci'
                      : 'Ex: Déduction administrative'
                  }
                  maxLength={200}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Aperçu : [ADMIN {type.toUpperCase()}] {motif || '...'}
                </p>
              </div>
            </>
          )}

          {/* Aperçu solde */}
          {points && (
            <div className={`p-3 rounded-lg ${
              type === 'ajout' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
            }`}>
              <p className="text-sm">
                <span className="font-medium">Solde actuel :</span> {soldeActuel} points
              </p>
              <p className="text-sm mt-1">
                <span className="font-medium">Nouveau solde :</span>{' '}
                <span className={`font-bold ${
                  type === 'ajout' ? 'text-green-700' : 'text-red-700'
                }`}>
                  {nouveauSolde} points
                </span>
                {' '}
                ({type === 'ajout' ? '+' : '-'}{points})
              </p>
            </div>
          )}

          {/* Remarque optionnelle */}
          <div>
            <Label htmlFor="remarque">Remarque (optionnel)</Label>
            <Textarea
              id="remarque"
              value={remarque}
              onChange={(e) => setRemarque(e.target.value)}
              disabled={isPending}
              placeholder="Détails supplémentaires..."
              rows={2}
              maxLength={500}
            />
          </div>

          {/* Erreur */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start">
              <AlertCircle className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={isPending || !points || !motif.trim()}
              className={type === 'ajout' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
            >
              {isPending
                ? 'Enregistrement...'
                : type === 'ajout'
                ? `Ajouter ${points || '...'} points`
                : `Retirer ${points || '...'} points`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
