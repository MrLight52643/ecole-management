'use client';

import { Switch } from '@/components/ui/switch';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';

interface EleveToggleProps {
  eleveId: string;
  field: string;
  initialValue: boolean;
  label: string;
  description?: string;
}

export function EleveToggle({
  eleveId,
  field,
  initialValue,
  label,
  description,
}: EleveToggleProps) {
  const { toast } = useToast();
  const [isChecked, setIsChecked] = useState(initialValue);
  const [isLoading, setIsLoading] = useState(false);

  // Synchroniser isChecked avec initialValue quand il change (après revalidation)
  useEffect(() => {
    setIsChecked(initialValue);
  }, [initialValue]);

  const handleToggle = async (checked: boolean) => {
    setIsLoading(true);
    setIsChecked(checked);

    const result = await updateEleve(eleveId, { [field]: checked } as any);

    if (result.success) {
      toast({
        title: 'Mise à jour réussie',
        description: `${label} mis à jour.`,
      });
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de mettre à jour.',
        variant: 'destructive',
      });
      // Rollback
      setIsChecked(!checked);
    }

    setIsLoading(false);
  };

  return (
    <div className="flex items-center justify-between space-x-2">
      <div className="flex-1">
        <Label htmlFor={`toggle-${field}`} className="text-sm font-medium">
          {label}
        </Label>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-medium ${isChecked ? 'text-green-600' : 'text-gray-400'}`}>
          {isLoading ? '...' : isChecked ? 'Oui' : 'Non'}
        </span>
        <Switch
          id={`toggle-${field}`}
          checked={isChecked}
          onCheckedChange={handleToggle}
          disabled={isLoading}
        />
      </div>
    </div>
  );
}
