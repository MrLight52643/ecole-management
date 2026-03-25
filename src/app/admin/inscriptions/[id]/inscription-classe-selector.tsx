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
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { updateInscriptionClasse, updateInscriptionFormule } from '@/lib/actions/inscriptions';

// Type partiel pour les classes (seulement les champs nécessaires)
type ClassePartielle = {
  id: string;
  nom: string;
  niveau: string | null;
  organisation_nom?: string | null;
};

const FORMULES = [
  'Coran Homme',
  'Coran Enfant',
  'Coran Femme Semaine',
  'Coran Femme Weekend',
  'Arabe Enfant',
  'Arabe Adulte',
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
  const { toast } = useToast();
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
        toast({
          title: newClasseId
            ? 'Classe assignée avec succès'
            : 'Classe retirée avec succès',
        });
        router.refresh();
      } else {
        toast({
          title: result.error || 'Erreur lors de l\'assignation de la classe',
          variant: 'destructive',
        });
      }
    });
  };

  const handleFormuleChange = (newFormule: string) => {
    console.log('[FormuleChange] Début - newFormule:', newFormule, '| formuleActuelle:', formuleActuelle);
    setSelectedFormule(newFormule);
    if (newFormule === (formuleActuelle || '')) {
      console.log('[FormuleChange] Même formule, skip');
      return;
    }

    console.log('[FormuleChange] Lancement startTransition...');
    startTransition(async () => {
      try {
        console.log('[FormuleChange] Appel updateInscriptionFormule - id:', inscriptionId, 'formule:', newFormule);
        const result = await updateInscriptionFormule(inscriptionId, newFormule);
        console.log('[FormuleChange] Résultat:', JSON.stringify(result));

        if (result.success) {
          toast({ title: 'Formule mise à jour avec succès' });
          if ((result as { data?: { organisationChanged?: boolean } }).data?.organisationChanged) {
            router.push('/admin/inscriptions');
          } else {
            router.refresh();
          }
        } else {
          console.error('[FormuleChange] Erreur retournée:', result.error);
          toast({
            title: result.error || 'Erreur lors de la mise à jour de la formule',
            variant: 'destructive',
          });
        }
      } catch (err) {
        console.error('[FormuleChange] Exception:', err);
        toast({
          title: 'Erreur inattendue : ' + String(err),
          variant: 'destructive',
        });
      }
    });
  };

  const hasChanged = selectedClasseId !== (classeIdActuel || 'none');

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
                onValueChange={handleFormuleChange}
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
                      {classe.nom} {classe.niveau && `(${classe.niveau})`} {classe.organisation_nom && `— ${classe.organisation_nom}`}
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
