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
import { updateInscriptionClasse, updateInscriptionFormule } from '@/lib/actions/inscriptions';

// Type partiel pour les classes (seulement les champs nécessaires)
type ClassePartielle = {
  id: string;
  nom: string;
  niveau: string | null;
};

const FORMULES = [
  'Coran Homme',
  'Coran Femme',
  'Coran Enfant',
  'Arabe',
];

interface InscriptionClasseSelectorProps {
  inscriptionId: string;
  classeIdActuel: string | null;
  nomClasseActuel: string | null;
  classes: ClassePartielle[];
  inscriptionStatut: string;
  formuleActuelle: string | null;
}

export function InscriptionClasseSelector({
  inscriptionId,
  classeIdActuel,
  nomClasseActuel,
  classes,
  inscriptionStatut,
  formuleActuelle,
}: InscriptionClasseSelectorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedClasseId, setSelectedClasseId] = useState<string>(classeIdActuel || 'none');
  const [selectedFormule, setSelectedFormule] = useState<string>(formuleActuelle || '');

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

  const handleFormuleUpdate = () => {
    console.log('[FormuleUpdate] Click détecté - inscriptionId:', inscriptionId, 'formule:', selectedFormule);
    startTransition(async () => {
      try {
        console.log('[FormuleUpdate] Appel server action...');
        const result = await updateInscriptionFormule(inscriptionId, selectedFormule);
        console.log('[FormuleUpdate] Résultat:', result);

        if (result.success) {
          toast.success('Formule mise à jour avec succès');
          router.refresh();
        } else {
          toast.error(result.error || 'Erreur lors de la mise à jour de la formule');
        }
      } catch (err) {
        console.error('[FormuleUpdate] Exception:', err);
        toast.error('Erreur inattendue lors de la mise à jour');
      }
    });
  };

  const hasChanged = selectedClasseId !== (classeIdActuel || 'none');
  const formuleHasChanged = selectedFormule !== (formuleActuelle || '');

  return (
    <Card>
      <CardHeader>
        <CardTitle>Formule et classe</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLocked ? (
          <div className="text-sm text-gray-600">
            <p className="font-medium">
              Formule : {formuleActuelle || 'Non spécifiée'} — Classe : {nomClasseActuel || 'Aucune classe assignée'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              L&apos;inscription est {inscriptionStatut === 'valide' ? 'validée' : 'refusée'},
              ces informations ne peuvent plus être modifiées.
            </p>
          </div>
        ) : (
          <>
            {/* Formule */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Formule</label>
              <Select
                value={selectedFormule}
                onValueChange={setSelectedFormule}
                disabled={isPending}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner une formule" />
                </SelectTrigger>
                <SelectContent>
                  {FORMULES.map((formule) => (
                    <SelectItem key={formule} value={formule}>
                      {formule}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {formuleHasChanged && (
                <Button
                  onClick={handleFormuleUpdate}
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
                      Enregistrer la formule
                    </>
                  )}
                </Button>
              )}
            </div>

            <hr className="border-gray-200" />

            {/* Classe */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Classe</label>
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
            </div>

            <div className="text-xs text-gray-500 bg-blue-50 p-3 rounded border border-blue-200">
              <p className="font-medium text-blue-900">Information</p>
              <p className="mt-1">
                Si vous sélectionnez une classe, l&apos;élève sera automatiquement assigné
                à cette classe lors de la validation de l&apos;inscription.
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
