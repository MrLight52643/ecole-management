'use client';

import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { updateAutorisationSortie } from '@/lib/actions/eleves';
import { useRouter } from 'next/navigation';

type Props = {
  eleveId: string;
  autorisationSortie: boolean;
};

export function EleveAutorisationSortieToggle({ eleveId, autorisationSortie }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(autorisationSortie);

  const handleToggle = async (value: boolean) => {
    setLoading(true);
    setChecked(value);

    try {
      const result = await updateAutorisationSortie(eleveId, value);

      if (!result.success) {
        throw new Error(result.error);
      }

      toast.success(
        value
          ? 'Autorisation de sortie seul activée'
          : 'Autorisation de sortie seul désactivée'
      );
      router.refresh();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
      setChecked(!value);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-between space-x-2">
      <Label
        htmlFor={`autorisation-sortie-${eleveId}`}
        className="text-sm font-medium cursor-pointer"
      >
        Peut sortir seul après les cours
      </Label>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-medium ${checked ? 'text-green-600' : 'text-gray-400'}`}>
          {loading ? '...' : checked ? 'Oui' : 'Non'}
        </span>
        <Switch
          id={`autorisation-sortie-${eleveId}`}
          checked={checked}
          onCheckedChange={handleToggle}
          disabled={loading}
        />
      </div>
    </div>
  );
}
