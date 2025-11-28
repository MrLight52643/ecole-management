import { notFound } from 'next/navigation';
import { getMesClasses, getElevesClasse, getPresencesDuJour } from '@/lib/actions/professeur';
import AppelInterface from './appel-interface';

export default async function AppelClassePage({
  params,
}: {
  params: Promise<{ classeId: string }>;
}) {
  const { classeId } = await params;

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

  return (
    <AppelInterface
      classe={classe}
      eleves={eleves}
      presencesInitiales={presencesMap}
    />
  );
}
