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
    // Pour les enfants, la photo est obligatoire (validation dans le schéma)
    // Pas de fallback avatar - l'utilisateur DOIT uploader une photo
    const eleveData = {
      ...data,
      photo_url: photoUrl, // Obligatoire pour les enfants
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
