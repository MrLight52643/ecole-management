'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { validerResultatControle } from '@/lib/actions/controles';

export default function ValiderResultatControle({
  controleId,
  eleveId,
}: {
  controleId: string;
  eleveId: string;
}) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  const valider = async () => {
    setEnCours(true);
    const result = await validerResultatControle(controleId, eleveId);
    setEnCours(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Résultat validé');
    router.refresh();
  };

  return (
    <Button size="sm" className="w-full sm:w-auto" onClick={valider} disabled={enCours}>
      <Check className="h-4 w-4 mr-1" />
      J&apos;ai vu la note
    </Button>
  );
}
