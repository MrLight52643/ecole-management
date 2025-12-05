'use client';

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CheckCircle, AlertCircle } from 'lucide-react';
import { marquerBesoinPriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Props = {
  eleveId: string;
  besoinPriseEnCharge: boolean;
  eleveNom: string;
};

export function ElevePriseEnChargeToggle({ eleveId, besoinPriseEnCharge, eleveNom }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleChange = async (value: string) => {
    const nouveauStatut = value === 'non_pris_en_charge';

    setLoading(true);
    try {
      const result = await marquerBesoinPriseEnCharge(eleveId, nouveauStatut);

      if (result.success) {
        toast.success(
          nouveauStatut
            ? `${eleveNom} est maintenant en état "Non pris en charge"`
            : `${eleveNom} est maintenant en état "Pris en charge"`
        );
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
      }
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  const etatActuel = besoinPriseEnCharge ? 'non_pris_en_charge' : 'pris_en_charge';

  return (
    <div className="flex items-center gap-3">
      <Label htmlFor="etat-prise-en-charge" className="text-sm font-medium">
        État de prise en charge :
      </Label>
      <Select
        value={etatActuel}
        onValueChange={handleChange}
        disabled={loading}
      >
        <SelectTrigger id="etat-prise-en-charge" className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="pris_en_charge">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span>Pris en charge</span>
            </div>
          </SelectItem>
          <SelectItem value="non_pris_en_charge">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <span>Non pris en charge</span>
            </div>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
