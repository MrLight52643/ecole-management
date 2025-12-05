'use client';

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toggleInscriptions } from '@/lib/actions/parametres-systeme';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  initialValue: boolean;
};

export function InscriptionsToggle({ initialValue }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(initialValue);

  const handleToggle = async (value: boolean) => {
    setLoading(true);
    setChecked(value);

    try {
      const result = await toggleInscriptions(value);

      if (result.success) {
        toast.success(
          value
            ? 'Inscriptions ouvertes - Le bouton est maintenant visible sur la page d\'accueil'
            : 'Inscriptions fermées - Le bouton est maintenant masqué'
        );
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
        setChecked(!value); // Revenir à l'état précédent
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
      setChecked(!value); // Revenir à l'état précédent
    } finally {
      setLoading(false);
    }
  };

  return (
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
  );
}
