import { getClassesProfesseur } from '@/lib/actions/professeur-classes';
import { getDevoirsRecitationClasse, type TypeSeance } from '@/lib/actions/recitations';
import DevoirsRecitationListeClient from './devoirs-recitation-liste-client';

export default async function DevoirsRecitationListe({
  classeId,
  type = 'recitation',
}: {
  classeId?: string;
  type?: TypeSeance;
}) {
  const classesResult = await getClassesProfesseur();

  if (!classesResult.success || !classesResult.data || classesResult.data.length === 0) {
    return null;
  }

  const classes = classesResult.data;
  const classeActive = classes.find((c) => c.id === classeId) ?? classes[0];
  const devoirsResult = await getDevoirsRecitationClasse(classeActive.id, type);
  const devoirs = devoirsResult.success && devoirsResult.data ? devoirsResult.data : [];

  return (
    <DevoirsRecitationListeClient devoirs={devoirs} classes={classes} classeActiveId={classeActive.id} type={type} />
  );
}
