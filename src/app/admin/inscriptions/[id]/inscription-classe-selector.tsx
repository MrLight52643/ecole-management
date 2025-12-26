'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { updateInscriptionClasse } from '@/lib/actions/inscriptions';
import type { Tables } from '@/types/database.types';

// Type partiel pour les classes (seulement les champs nécessaires)
type ClassePartielle = {
  id: string;
  nom: string;
  niveau: string | null;
};

interface InscriptionClasseSelectorProps {
  inscriptionId: string;
  classeIdActuel: string | null;
  nomClasseActuel: string | null;
  classes: ClassePartielle[];
  inscriptionStatut: string;
}

export function InscriptionClasseSelector({
  inscriptionId,
  classeIdActuel,
  nomClasseActuel,
  classes,
  inscriptionStatut,
}: InscriptionClasseSelectorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedClasseId, setSelectedClasseId] = useState<string>(classeIdActuel || 'none');

  // Bloquer la modification si inscription déjà validée ou refusée
  const isLocked = inscriptionStatut === 'valide' || inscriptionStatut === 'refuse';

  const handleUpdate = () => {
    const newClasseId = selectedClasseId === 'none' ? null : selectedClasseId;

    startTransition(async () => {
      const result = await updateInscriptionClasse(inscriptionId, newClasseId);

      if (result.success) {
        toast.success(
          newClasseId
            ? 'Classe assignée avec succès'
            : 'Classe retirée avec succès'
        );
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de l\'assignation de la classe');
      }
    });
  };

  const hasChanged = selectedClasseId !== (classeIdActuel || 'none');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assignation de classe</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLocked ? (
          <div className="text-sm text-gray-600">
            <p className="font-medium">
              {nomClasseActuel || 'Aucune classe assignée'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              L'inscription est {inscriptionStatut === 'valide' ? 'validée' : 'refusée'},
              l'assignation de classe ne peut plus être modifiée.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Select
                value={selectedClasseId}
                onValueChange={setSelectedClasseId}
                disabled={isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une classe" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px] overflow-y-auto">
                  <SelectItem value="none">
                    <span className="text-gray-500">Aucune classe (nouvel élève)</span>
                  </SelectItem>
                  {classes.map((classe) => (
                    <SelectItem key={classe.id} value={classe.id}>
                      {classe.nom} {classe.niveau && `(${classe.niveau})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {hasChanged && (
              <Button
                onClick={handleUpdate}
                disabled={isPending}
                size="sm"
                className="w-full"
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Enregistrer la classe
                  </>
                )}
              </Button>
            )}

            <div className="text-xs text-gray-500 bg-blue-50 p-3 rounded border border-blue-200">
              <p className="font-medium text-blue-900">ℹ️ Information</p>
              <p className="mt-1">
                Si vous sélectionnez une classe, l'élève sera automatiquement assigné
                à cette classe lors de la validation de l'inscription.
              </p>
              <p className="mt-1">
                Si vous choisissez "Aucune classe", l'élève sera créé sans classe
                (nouvel élève en attente d'affectation).
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
