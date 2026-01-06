'use client';

import { useRouter } from 'next/navigation';
import { InscriptionWizardShared } from '@/components/shared/inscription-wizard-shared';
import { createEleve } from '@/lib/actions/eleves';
import type { EleveFormData } from '@/lib/validations/eleve';

type Props = {
  onSuccess?: () => void;
};

export function EleveFormWizard({ onSuccess }: Props) {
  const router = useRouter();

  const handleSubmit = async (data: EleveFormData, photoUrl: string, assuranceUrl: string) => {
    const eleveData = {
      ...data,
      photo_url: photoUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(data.prenom + ' ' + data.nom)}&size=200&background=3b82f6&color=fff`,
      assurance_url: assuranceUrl, // Obligatoire, validé avant
    };

    const result = await createEleve(eleveData);

    if (result.success) {
      router.refresh();
      onSuccess?.();
    }

    return result;
  };

  return (
    <InscriptionWizardShared
      onSubmit={handleSubmit}
      onSuccess={onSuccess}
      showBackButton={false}
      submitButtonText="Créer l'élève"
    />
  );
}
