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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { creerJustification, getPresencesEnfant } from '@/lib/actions/parent';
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
  const [presenceId, setPresenceId] = useState<string>('');
  const [motif, setMotif] = useState('');
  const [fichiers, setFichiers] = useState<FileList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingAbsences, setLoadingAbsences] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Charger les absences quand enfant sélectionné
  const handleEnfantChange = async (value: string) => {
    setEnfantId(value);
    setPresenceId('');
    setAbsences([]);
    setError(null);

    if (!value) return;

    setLoadingAbsences(true);
    const result = await getPresencesEnfant(value, {});
    setLoadingAbsences(false);

    if (!result.success || !result.data) {
      setError(result.error || 'Erreur lors du chargement des absences');
      return;
    }

    // Filtrer uniquement les absences non justifiées
    const absencesNonJustifiees = result.data.filter(
      (p) => p.statut === 'absent' && !p.justifie
    );

    setAbsences(absencesNonJustifiees);

    if (absencesNonJustifiees.length === 0) {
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
        console.error('Erreur upload fichier:', result.error);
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

    if (!enfantId || !presenceId || !motif.trim()) {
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
        presenceId,
        eleveId: enfantId,
        motif: motif.trim(),
        piecesJointes: piecesJointes.length > 0 ? piecesJointes : undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la création');
        return;
      }

      // Succès : reset form + close modal
      setOpen(false);
      setEnfantId('');
      setPresenceId('');
      setMotif('');
      setFichiers(null);
      setAbsences([]);

      // Revalide automatiquement (fait par server action)
      router.refresh();
    });
  };

  const resetForm = () => {
    setEnfantId('');
    setPresenceId('');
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
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle justification
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Justifier une absence</DialogTitle>
          <DialogDescription>
            Sélectionnez l&apos;enfant et l&apos;absence à justifier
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
              <Label htmlFor="absence">Absence à justifier *</Label>
              {loadingAbsences ? (
                <p className="text-sm text-gray-500">Chargement des absences...</p>
              ) : absences.length === 0 ? (
                <p className="text-sm text-orange-600">Aucune absence non justifiée</p>
              ) : (
                <Select value={presenceId} onValueChange={setPresenceId} disabled={isPending}>
                  <SelectTrigger id="absence">
                    <SelectValue placeholder="Sélectionnez une date" />
                  </SelectTrigger>
                  <SelectContent>
                    {absences.map((absence) => (
                      <SelectItem key={absence.id} value={absence.id}>
                        {new Date(absence.date).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                        {absence.classe && ` - ${absence.classe.nom}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
              disabled={isPending || !enfantId || !presenceId || !motif.trim()}
            >
              {isPending ? 'Envoi...' : 'Soumettre la justification'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
