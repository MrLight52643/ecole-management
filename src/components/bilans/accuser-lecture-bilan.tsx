'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { accuserLectureBilan } from '@/lib/actions/bilans';

export default function AccuserLectureBilan({ versionId }: { versionId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const confirmer = () =>
    startTransition(async () => {
      const result = await accuserLectureBilan(versionId);
      if (!result.success) {
        toast.error(result.error || 'Erreur');
        return;
      }
      toast.success('Lecture du bilan confirmée');
      router.refresh();
    });

  return (
    <Button size="sm" onClick={confirmer} disabled={isPending}>
      <Check className="h-4 w-4 mr-2" />
      J&apos;ai lu ce bilan
    </Button>
  );
}
