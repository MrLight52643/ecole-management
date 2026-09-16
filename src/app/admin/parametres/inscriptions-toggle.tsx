'use client';

import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toggleInscriptionsOuvertes } from '@/lib/actions/archive';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type Props = {
  initialValue: boolean;
};

export function InscriptionsToggle({ initialValue }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(initialValue);
  const [showDialog, setShowDialog] = useState(false);
  const [pendingValue, setPendingValue] = useState<boolean | null>(null);

  useEffect(() => setChecked(initialValue), [initialValue]);

  // Deux admins peuvent piloter la periode en meme temps : on relit l'etat
  // serveur au retour sur l'onglet plutot que de faire confiance a la copie locale.
  useEffect(() => {
    const resynchroniser = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', resynchroniser);
    window.addEventListener('focus', resynchroniser);
    return () => {
      document.removeEventListener('visibilitychange', resynchroniser);
      window.removeEventListener('focus', resynchroniser);
    };
  }, [router]);

  const handleToggle = async (value: boolean) => {
    // Si on OUVRE les inscriptions, demander confirmation
    if (value === true) {
      setPendingValue(value);
      setShowDialog(true);
      return;
    }

    // Si on FERME les inscriptions, exécuter directement
    await executeToggle(value, false);
  };

  const handleConfirmWithArchive = async () => {
    setShowDialog(false);
    if (pendingValue !== null) {
      await executeToggle(pendingValue, true); // Transférer les élèves
    }
  };

  const handleConfirmWithoutArchive = async () => {
    setShowDialog(false);
    if (pendingValue !== null) {
      await executeToggle(pendingValue, false); // Ne pas transférer
    }
  };

  const handleCancel = () => {
    setShowDialog(false);
    setPendingValue(null);
  };

  const executeToggle = async (value: boolean, transfererEleves: boolean) => {
    setLoading(true);
    setChecked(value);

    try {
      const result = await toggleInscriptionsOuvertes(value, transfererEleves);

      if (result.success) {
        toast.success(result.message || 'Mise à jour effectuée');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
        setChecked(!value);
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
      setChecked(!value);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="flex items-center space-x-3">
        <Switch
          id="inscriptions-toggle"
          checked={checked}
          onCheckedChange={handleToggle}
          disabled={loading}
        />
        <Label
          htmlFor="inscriptions-toggle"
          className="text-base font-medium cursor-pointer"
        >
          {checked ? 'Inscriptions ouvertes' : 'Inscriptions fermées'}
        </Label>
      </div>

      {/* Dialog de confirmation */}
      <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
        <AlertDialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg">Ouverture des inscriptions</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 text-sm">
              <p className="text-gray-700 font-medium">
                Voulez-vous mettre tous les élèves actifs en réinscription ?
              </p>
              <div className="rounded-md bg-blue-50 p-2 text-xs text-blue-900">
                <p className="font-semibold mb-1">Option "Oui" :</p>
                <ul className="list-disc list-inside space-y-0.5 ml-1">
                  <li>Élèves archivés</li>
                  <li>Transférés en inscription</li>
                  <li>Données conservées</li>
                </ul>
              </div>
              <div className="rounded-md bg-gray-50 p-2 text-xs text-gray-900">
                <p className="font-semibold mb-1">Option "Non" :</p>
                <ul className="list-disc list-inside space-y-0.5 ml-1">
                  <li>Inscriptions publiques ouvertes</li>
                  <li>Élèves non touchés</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={handleCancel} className="w-full sm:w-auto">
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmWithoutArchive}
              className="bg-gray-600 hover:bg-gray-700 w-full sm:w-auto text-xs sm:text-sm"
            >
              Non
            </AlertDialogAction>
            <AlertDialogAction
              onClick={handleConfirmWithArchive}
              className="bg-orange-600 hover:bg-orange-700 w-full sm:w-auto text-xs sm:text-sm"
            >
              Oui
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
