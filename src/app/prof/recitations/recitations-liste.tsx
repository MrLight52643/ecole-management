import { getClassesProfesseur } from '@/lib/actions/professeur-classes';
import { getRecitationsClasse, type TypeSeance } from '@/lib/actions/recitations';
import RecitationsListeClient from './recitations-liste-client';
import { BookOpen } from 'lucide-react';

export default async function RecitationsListe({
  classeId,
  type = 'recitation',
}: {
  classeId?: string;
  type?: TypeSeance;
}) {
  // Charger les classes du professeur
  const classesResult = await getClassesProfesseur();

  if (!classesResult.success || !classesResult.data || classesResult.data.length === 0) {
    return (
      <div className="text-center py-12">
        <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Aucune classe affectée
        </h3>
        <p className="text-gray-600">
          Vous devez être affecté à une classe pour voir les récitations
        </p>
      </div>
    );
  }

  const classes = classesResult.data;

  // Classe demandée dans l'URL si le professeur y est affecté, sinon la première
  const classeActive = classes.find(c => c.id === classeId) ?? classes[0];
  const recitationsResult = await getRecitationsClasse(classeActive.id, { type });
  const recitations = recitationsResult.success && recitationsResult.data ? recitationsResult.data : [];

  return <RecitationsListeClient classes={classes} initialRecitations={recitations} type={type} />;
}
