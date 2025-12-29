'use client';

import { useRouter } from 'next/navigation';
import { InscriptionWizardShared } from '@/components/shared/inscription-wizard-shared';
import { createInscription } from '@/lib/actions/inscriptions';
import type { EleveFormData } from '@/lib/validations/eleve';

type Props = {
  onSuccess?: () => void;
};

export function InscriptionFormWizard({ onSuccess }: Props) {
  const router = useRouter();

  const handleSubmit = async (data: EleveFormData, photoUrl: string, assuranceUrl: string) => {
    const result = await createInscription({
      // Identité élève
      nom: data.nom,
      prenom: data.prenom,
      date_naissance: data.date_naissance,
      lieu_naissance: data.lieu_naissance || null,
      sexe: data.sexe,
      // Tuteur
      nom_tuteur: data.nom_tuteur,
      prenom_tuteur: data.prenom_tuteur,
      telephone_tuteur: data.telephone_tuteur,
      telephone_maman: data.telephone_maman,
      email_tuteur: data.email_tuteur || null,
      adresse: data.adresse,
      code_postal: data.code_postal || null,
      ville: data.ville || null,
      // Situation familiale
      situation_parents: data.situation_parents || null,
      nombre_freres_soeurs: data.nombre_freres_soeurs,
      // Informations spécifiques
      handicap: data.handicap || null,
      allergies: data.allergies || null,
      autorisation_sortie: data.autorisation_sortie,
      autorisation_photo: data.autorisation_photo,
      accepte_prise_en_charge: data.accepte_prise_en_charge,
      // Inscription
      formule_inscription: data.formule_inscription,
      // Photo
      photo_url: photoUrl || null,
      // Assurance
      assurance_url: assuranceUrl, // Obligatoire, validé avant
    });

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
      submitButtonText="Créer l'inscription"
    />
  );
}
