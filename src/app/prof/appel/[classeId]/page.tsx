import { notFound } from 'next/navigation';
import { getMesClasses, getElevesClasse, getPresencesDuJour, getAbsencesPrevuesValideesDuJour } from '@/lib/actions/professeur';
import { fermerSessionsAutomatiquement } from '@/lib/actions/sessions-cours';
import AppelInterface from './appel-interface';
import { HeureArriveeInput } from './heure-arrivee-input';

export default async function AppelClassePage({
  params,
}: {
  params: Promise<{ classeId: string }>;
}) {
  const { classeId } = await params;

  // Fermer automatiquement les sessions dépassées
  await fermerSessionsAutomatiquement();

  // Récupérer les classes du professeur pour vérifier l'accès
  const classesResult = await getMesClasses();
  const mesClasses = classesResult.data || [];

  // Vérifier que la classe appartient au professeur
  const classe = mesClasses.find((c) => c.id === classeId);

  if (!classe) {
    notFound();
  }

  // Récupérer les élèves de la classe
  const elevesResult = await getElevesClasse(classeId);
  const eleves = elevesResult.data || [];

  // Récupérer les présences du jour (si déjà faites)
  const presencesResult = await getPresencesDuJour(classeId);
  const presencesExistantes = presencesResult.data || [];

  // Créer une map des présences par élève
  const presencesMap = new Map(
    presencesExistantes.map((p) => [p.eleve_id, p.statut as 'present' | 'absent' | 'retard'])
  );

  // Absences déjà justifiées (case pré-cochée)
  const justificationsSet = new Set(
    presencesExistantes.filter((p) => p.statut === 'absent' && p.justifie).map((p) => p.eleve_id)
  );

  // Élèves masqués par défaut : déjà marqués présents, ou absence prévue validée
  const absencesPrevuesResult = await getAbsencesPrevuesValideesDuJour(classeId);
  const elevesMasquesInitiaux = new Set([
    ...presencesExistantes.filter((p) => p.statut === 'present').map((p) => p.eleve_id),
    ...(absencesPrevuesResult.data || []),
  ]);

  return (
    <div className="space-y-6">
      {/* Saisie heure d'arrivée */}
      <HeureArriveeInput
        classeId={classe.id}
        classeNom={classe.nom}
        horairePrevuDebut={classe.horaire_debut || '09:00'}
        horairePrevuFin={classe.horaire_fin || '17:00'}
      />

      {/* Interface d'appel */}
      <AppelInterface
        classe={classe}
        eleves={eleves}
        presencesInitiales={presencesMap}
        justificationsInitiales={justificationsSet}
        elevesMasquesInitiaux={elevesMasquesInitiaux}
      />
    </div>
  );
}
