'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { logger } from '@/lib/utils/logger';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { creerJustification, getAbsencesJustifiables } from '@/lib/actions/parent';
import { getCurrentAccount } from '@/lib/auth/actions';
import { useRouter } from 'next/navigation';
import { Plus, AlertCircle, Upload, X } from 'lucide-react';
import { uploadFile } from '@/lib/utils/upload';

type Enfant = {
  id: string;
  prenom: string;
  nom: string;
};

type Presence = {
  id: string;
  date: string;
  statut: string;
  justifie: boolean | null;
  classe: { nom: string } | null;
};

export default function NouvelleJustificationButton({ enfants }: { enfants: Enfant[] }) {
  const [open, setOpen] = useState(false);
  const [enfantId, setEnfantId] = useState<string>('');
  const [absences, setAbsences] = useState<Presence[]>([]);
  const [presenceIds, setPresenceIds] = useState<string[]>([]);
  const [motif, setMotif] = useState('');
  const [fichiers, setFichiers] = useState<FileList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingAbsences, setLoadingAbsences] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Charger les absences quand enfant sélectionné
  const handleEnfantChange = async (value: string) => {
    setEnfantId(value);
    setPresenceIds([]);
    setAbsences([]);
    setError(null);

    if (!value) return;

    setLoadingAbsences(true);
    const result = await getAbsencesJustifiables(value);
    setLoadingAbsences(false);

    if (!result.success || !result.data) {
      setError(result.error || 'Erreur lors du chargement des absences');
      return;
    }

    setAbsences(result.data);

    if (result.data.length === 0) {
      setError('Aucune absence à justifier pour cet enfant');
    }
  };

  // Upload fichiers vers Supabase Storage
  const uploadFichiers = async (parentAccountId: string): Promise<string[]> => {
    if (!fichiers || fichiers.length === 0) return [];

    const urls: string[] = [];
    const files = Array.from(fichiers);

    for (const file of files) {
      const result = await uploadFile(file, 'justifications', parentAccountId);

      if (!result.success) {
        logger.error('Erreur upload fichier:', result.error);
        setError(`Erreur upload ${file.name}: ${result.error}`);
        continue;
      }

      if (result.url) {
        urls.push(result.url);
      }
    }

    return urls;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!enfantId || presenceIds.length === 0 || !motif.trim()) {
      setError('Tous les champs sont obligatoires');
      return;
    }

    startTransition(async () => {
      // Récupérer l'account ID du parent pour l'upload
      const account = await getCurrentAccount();
      if (!account) {
        setError('Erreur d\'authentification');
        return;
      }

      // Upload fichiers si présents
      const piecesJointes = await uploadFichiers(account.id);

      // Créer justification
      const result = await creerJustification({
        presenceIds,
        eleveId: enfantId,
        motif: motif.trim(),
        piecesJointes: piecesJointes.length > 0 ? piecesJointes : undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la création');
        return;
      }

      if (result.data && result.data.erreurs.length > 0) {
        setError(result.data.erreurs.join(' - '));
        return;
      }

      // Succès : reset form + close modal
      setOpen(false);
      setEnfantId('');
      setPresenceIds([]);
      setMotif('');
      setFichiers(null);
      setAbsences([]);

      // Revalide automatiquement (fait par server action)
      router.refresh();
    });
  };

  const resetForm = () => {
    setEnfantId('');
    setPresenceIds([]);
    setMotif('');
    setFichiers(null);
    setAbsences([]);
    setError(null);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        <Button disabled={enfants.length === 0}>
          <Plus className="h-4 w-4 mr-2" />
          {enfants.length === 0 ? 'Aucune absence à justifier' : 'Nouvelle justification'}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Justifier une absence</DialogTitle>
          <DialogDescription>
            Sélectionnez l&apos;enfant et la ou les absences à justifier
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sélection enfant */}
          <div>
            <Label htmlFor="enfant">Enfant *</Label>
            <Select value={enfantId} onValueChange={handleEnfantChange} disabled={isPending}>
              <SelectTrigger id="enfant">
                <SelectValue placeholder="Sélectionnez un enfant" />
              </SelectTrigger>
              <SelectContent>
                {enfants.map((enfant) => (
                  <SelectItem key={enfant.id} value={enfant.id}>
                    {enfant.prenom} {enfant.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Sélection absence */}
          {enfantId && (
            <div>
              <Label htmlFor="absence">
                Absences à justifier *
                {presenceIds.length > 0 && (
                  <span className="ml-1 font-normal text-gray-500">
                    ({presenceIds.length} sélectionnée{presenceIds.length > 1 ? 's' : ''})
                  </span>
                )}
              </Label>
              {loadingAbsences ? (
                <p className="text-sm text-gray-500">Chargement des absences...</p>
              ) : absences.length === 0 ? (
                <p className="text-sm text-orange-600">Aucune absence non justifiée</p>
              ) : (
                <div className="border rounded-md divide-y max-h-48 overflow-y-auto">
                  <label className="flex items-center gap-2 p-2 cursor-pointer bg-gray-50">
                    <Checkbox
                      checked={presenceIds.length === absences.length}
                      onCheckedChange={(checked) =>
                        setPresenceIds(checked ? absences.map((a) => a.id) : [])
                      }
                      disabled={isPending}
                    />
                    <span className="text-sm font-medium">Tout sélectionner</span>
                  </label>
                  {absences.map((absence) => (
                    <label
                      key={absence.id}
                      className="flex items-center gap-2 p-2 cursor-pointer hover:bg-gray-50"
                    >
                      <Checkbox
                        checked={presenceIds.includes(absence.id)}
                        onCheckedChange={(checked) =>
                          setPresenceIds((prev) =>
                            checked ? [...prev, absence.id] : prev.filter((id) => id !== absence.id)
                          )
                        }
                        disabled={isPending}
                      />
                      <span className="text-sm">
                        {new Date(absence.date).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                        {absence.classe && ` - ${absence.classe.nom}`}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Motif */}
          <div>
            <Label htmlFor="motif">Motif de l&apos;absence *</Label>
            <Textarea
              id="motif"
              placeholder="Ex: Rendez-vous médical, maladie..."
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              rows={4}
              disabled={isPending}
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Soyez précis pour faciliter la validation
            </p>
          </div>

          {/* Pièces jointes (OPTIONNEL) */}
          <div>
            <Label htmlFor="fichiers">Pièces jointes (optionnel)</Label>
            <Input
              id="fichiers"
              type="file"
              accept="image/*,.pdf"
              multiple
              onChange={(e) => setFichiers(e.target.files)}
              disabled={isPending}
            />
            <p className="text-xs text-gray-500 mt-1">
              Certificat médical, justificatif (PDF, images)
            </p>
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
              disabled={isPending || !enfantId || presenceIds.length === 0 || !motif.trim()}
            >
              {isPending
                ? 'Envoi...'
                : presenceIds.length > 1
                  ? 'Soumettre les justifications'
                  : 'Soumettre la justification'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
