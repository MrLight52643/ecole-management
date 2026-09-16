import { Suspense } from 'react';
import NoterRecitationButton from './noter-recitation-button';
import NoterEvaluationButton from './noter-evaluation-button';
import DevoirsRecitationListe from './devoirs-recitation-liste';
import DevoirClasseButton from './devoir-classe-button';
import DemarrerSeanceButton from './demarrer-seance-button';
import CarteRepliable from './carte-repliable';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getClassesProfesseurAvecEleves } from '@/lib/actions/professeurs';
import { getCurrentProfesseurId } from '@/lib/helpers/auth-professeur';
import { logger } from '@/lib/utils/logger';

// Revalidation automatique toutes les 10 secondes (données fréquemment modifiées)
export const revalidate = 10;

export default async function RecitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ classe?: string }>;
}) {
  try {
    const { classe } = await searchParams;
    // Détection du type d'organisation
    const orgType = await getCurrentUserOrganisationType();
    const isArabe = orgType === 'arabe';

    // Récupérer les classes et le professeur ID pour le bouton de notation
    const professeurId = await getCurrentProfesseurId();
    const classesResult = await getClassesProfesseurAvecEleves();
    const classes = classesResult.success ? classesResult.data || [] : [];

  return (
    <div className="space-y-6">
      {/* Action principale : la séance de récitation, où la classe n'est choisie qu'une fois */}
      {!isArabe && <DemarrerSeanceButton classes={classes.map(c => ({ id: c.id, nom: c.nom }))} />}

      {/* Saisie ponctuelle, hors séance */}
      <div className="flex flex-col sm:flex-row gap-2">
        {isArabe && professeurId && (
          <NoterEvaluationButton classes={classes} professeurId={professeurId} />
        )}
        {/* Récitations disponibles pour TOUS (Arabe + Qoran) */}
        <NoterRecitationButton />
        {/* Devoir groupé : uniquement Coran, comme la carte "Devoirs de récitation" */}
        {!isArabe && <DevoirClasseButton />}
      </div>

      {/* Devoirs de récitation donnés à l'avance (pour TOUS : Arabe + Qoran) */}
      {!isArabe && (
        <CarteRepliable
          titre="Devoirs de récitation"
          description="Ce que chaque élève doit réciter à la prochaine séance — préremplit automatiquement le formulaire le jour venu"
          storageKey="prof-recitations-devoirs-ouvert"
        >
          <Suspense fallback={<div>Chargement...</div>}>
            <DevoirsRecitationListe classeId={classe} />
          </Suspense>
        </CarteRepliable>
      )}
    </div>
  );
  } catch (error) {
    logger.error('❌ [RecitationsPage] Erreur:', error);
    return (
      <div className="container mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-red-900 font-semibold text-lg mb-2">Erreur de chargement</h2>
          <p className="text-red-700">
            {error instanceof Error ? error.message : 'Une erreur est survenue'}
          </p>
        </div>
      </div>
    );
  }
}
