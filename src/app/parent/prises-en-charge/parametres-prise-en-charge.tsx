'use client';

import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { updateAcceptePriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Props = {
  acceptePriseEnCharge: boolean;
};

export function ParametresPriseEnCharge({ acceptePriseEnCharge }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(acceptePriseEnCharge);

  const handleChange = async (newValue: boolean) => {
    setLoading(true);
    setChecked(newValue);

    try {
      const result = await updateAcceptePriseEnCharge(newValue);
      if (result.success) {
        toast.success(
          newValue
            ? 'Vous acceptez maintenant les prises en charge'
            : 'Vous n\'acceptez plus les prises en charge'
        );
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
        setChecked(!newValue);
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
      setChecked(!newValue);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Paramètres de prise en charge</CardTitle>
        <CardDescription>
          Indiquez si vous acceptez de prendre en charge des élèves
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="accepte-prise-en-charge" className="text-base font-medium">
              Accepter les prises en charge
            </Label>
            <p className="text-sm text-gray-600">
              L&apos;administration pourra vous assigner des élèves à prendre en charge
            </p>
          </div>
          <Switch
            id="accepte-prise-en-charge"
            checked={checked}
            onCheckedChange={handleChange}
            disabled={loading}
          />
        </div>
      </CardContent>
    </Card>
  );
}
