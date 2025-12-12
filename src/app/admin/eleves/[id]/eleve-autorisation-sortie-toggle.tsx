'use client';

import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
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
      const supabase = createClient();

      const { error } = await supabase
        .from('eleves')
        .update({ autorisation_sortie: value })
        .eq('id', eleveId);

      if (error) throw error;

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
    <div className="flex items-center space-x-2">
      <Switch
        id={`autorisation-sortie-${eleveId}`}
        checked={checked}
        onCheckedChange={handleToggle}
        disabled={loading}
      />
      <Label
        htmlFor={`autorisation-sortie-${eleveId}`}
        className="text-sm font-medium cursor-pointer"
      >
        Peut sortir seul après les cours
      </Label>
    </div>
  );
}
