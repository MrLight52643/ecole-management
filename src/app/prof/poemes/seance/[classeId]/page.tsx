import Link from 'next/link';
import { ScrollText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getSeancePoeme } from '@/lib/actions/poemes';
import SeancePoemeCarrousel from './seance-poeme-carrousel';

export const dynamic = 'force-dynamic';

export default async function SeancePoemePage({
  params,
  searchParams,
}: {
  params: Promise<{ classeId: string }>;
  searchParams: Promise<{ poeme?: string }>;
}) {
  const { classeId } = await params;
  const { poeme: poemeId } = await searchParams;
  const result = await getSeancePoeme(classeId, poemeId);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-red-900 font-semibold text-lg mb-2">Séance indisponible</h2>
          <p className="text-red-700">{result.error || 'Impossible de charger la classe'}</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/prof/poemes">Retour</Link>
        </Button>
      </div>
    );
  }

  const seance = result.data;

  if (seance.poeme) {
    return <SeancePoemeCarrousel key={seance.poeme.id} seance={{ ...seance, poeme: seance.poeme }} />;
  }

  // Choix du poeme ; un seul poeme disponible : on n'a rien a choisir
  if (seance.poemes.length === 1 && !poemeId) {
    const seanceUnique = await getSeancePoeme(classeId, seance.poemes[0].id);
    if (seanceUnique.success && seanceUnique.data?.poeme) {
      return (
        <SeancePoemeCarrousel
          key={seanceUnique.data.poeme.id}
          seance={{ ...seanceUnique.data, poeme: seanceUnique.data.poeme }}
        />
      );
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-semibold">Poème · {seance.classe.nom}</h1>
      {seance.poemes.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-gray-500">
            Aucun poème pour cette classe. Ajoutez-en un depuis l&apos;onglet Poèmes.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm text-gray-600">Quel poème aujourd&apos;hui ?</p>
          {seance.poemes.map((poeme) => (
            <Button key={poeme.id} asChild size="lg" variant="outline" className="justify-start h-auto py-3">
              <Link href={`/prof/poemes/seance/${classeId}?poeme=${poeme.id}`}>
                <ScrollText className="h-5 w-5 mr-3 text-green-600 flex-shrink-0" />
                <span className="text-left">
                  <span className="block font-medium">{poeme.titre}</span>
                  <span className="block text-xs text-gray-500">{poeme.nb_vers} vers</span>
                </span>
              </Link>
            </Button>
          ))}
        </div>
      )}
      <Button asChild variant="outline">
        <Link href="/prof/poemes">Retour</Link>
      </Button>
    </div>
  );
}
