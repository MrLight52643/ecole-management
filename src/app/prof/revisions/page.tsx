import { Suspense } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import NoterRecitationButton from '../recitations/noter-recitation-button';
import DevoirsRecitationListe from '../recitations/devoirs-recitation-liste';
import DevoirClasseButton from '../recitations/devoir-classe-button';
import DemarrerSeanceButton from '../recitations/demarrer-seance-button';
import CarteRepliable from '../recitations/carte-repliable';
import RecitationsListe from '../recitations/recitations-liste';
import { getClassesProfesseurAvecEleves } from '@/lib/actions/professeurs';

export const revalidate = 10;

// Même système que la récitation, mais une révision ne fait pas avancer la progression
export default async function RevisionsPage({
  searchParams,
}: {
  searchParams: Promise<{ classe?: string }>;
}) {
  const { classe } = await searchParams;
  const classesResult = await getClassesProfesseurAvecEleves();
  const classes = classesResult.success ? classesResult.data || [] : [];

  return (
    <div className="space-y-6">
      <DemarrerSeanceButton type="revision" classes={classes.map((c) => ({ id: c.id, nom: c.nom }))} />

      <div className="flex flex-col sm:flex-row gap-2">
        <NoterRecitationButton type="revision" />
        <DevoirClasseButton type="revision" />
      </div>

      <CarteRepliable
        titre="Devoirs de révision"
        description="Ce que chaque élève doit réviser à la prochaine séance — préremplit automatiquement la séance le jour venu"
        storageKey="prof-revisions-devoirs-ouvert"
      >
        <Suspense fallback={<div>Chargement...</div>}>
          <DevoirsRecitationListe classeId={classe} type="revision" />
        </Suspense>
      </CarteRepliable>

      <Card>
        <CardHeader>
          <CardTitle>Révisions récentes</CardTitle>
          <CardDescription>Historique des révisions de vos classes</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<div>Chargement...</div>}>
            <RecitationsListe classeId={classe} type="revision" />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
