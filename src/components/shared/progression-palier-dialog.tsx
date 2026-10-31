'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  enregistrerSouratesMaitrisees,
  supprimerProgressionPalier,
} from '@/lib/actions/progression-paliers';
import type { PalierProgression } from '@/lib/helpers/paliers-coran';

export default function ProgressionPalierDialog({
  eleveId,
  palier,
}: {
  eleveId: string;
  palier: PalierProgression;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [cochees, setCochees] = useState<number[]>([]);
  const [confirmation, setConfirmation] = useState(false);
  const [enCours, setEnCours] = useState(false);

  const ouvrir = (valeur: boolean) => {
    if (valeur) {
      setCochees(palier.sourates.filter((s) => s.maitrisee).map((s) => s.numero));
      setConfirmation(false);
    }
    setOuvert(valeur);
  };

  const basculer = (numero: number, coche: boolean) => {
    setCochees((actuelles) =>
      coche ? [...actuelles, numero] : actuelles.filter((n) => n !== numero)
    );
  };

  const valider = async (action: () => ReturnType<typeof supprimerProgressionPalier>, message: string) => {
    setEnCours(true);
    const result = await action();
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Impossible de modifier la progression');
      return;
    }

    toast.success(message);
    setOuvert(false);
    router.refresh();
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 px-2"
        onClick={() => ouvrir(true)}
      >
        <Pencil className="h-3.5 w-3.5 mr-1" />
        Modifier
      </Button>

      <Dialog open={ouvert} onOpenChange={ouvrir}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Palier {palier.numero} : {palier.nom}
            </DialogTitle>
            <DialogDescription>Cochez les sourates maîtrisées par l&apos;élève.</DialogDescription>
          </DialogHeader>

          <div className="max-h-[50vh] overflow-y-auto rounded-md border divide-y">
            {palier.sourates.map((sourate) => (
              <label
                key={sourate.numero}
                className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-accent"
              >
                <Checkbox
                  checked={cochees.includes(sourate.numero)}
                  onCheckedChange={(valeur) => basculer(sourate.numero, valeur === true)}
                />
                <span className="flex-1 min-w-0 text-sm">
                  {sourate.numero}. {sourate.nomFrancais}
                  {!sourate.maitrisee && sourate.versetsRecites > 0 && (
                    <span className="block text-xs text-gray-500">
                      {sourate.versetsRecites}/{sourate.nombreVersets} versets récités
                    </span>
                  )}
                </span>
                <span className="text-sm" dir="rtl">
                  {sourate.nomArabe}
                </span>
              </label>
            ))}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {confirmation ? (
              <Button
                type="button"
                variant="destructive"
                disabled={enCours}
                onClick={() =>
                  valider(() => supprimerProgressionPalier(eleveId, palier.numero), 'Progression du palier supprimée')
                }
              >
                Confirmer la suppression
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={enCours || palier.pourcentage === 0}
                onClick={() => setConfirmation(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Supprimer la progression
              </Button>
            )}
            <Button
              type="button"
              disabled={enCours}
              onClick={() =>
                valider(
                  () => enregistrerSouratesMaitrisees(eleveId, palier.numero, cochees),
                  'Progression du palier enregistrée'
                )
              }
            >
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
