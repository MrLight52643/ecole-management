import { ScrollText } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getPoemesForParent } from '@/lib/actions/poemes';
import BarreAvancement from '@/components/poemes/barre-avancement';
import HistoriquePoeme from '@/components/poemes/historique-poeme';
import LecteurPoeme from '@/components/poemes/lecteur-poeme';

export const dynamic = 'force-dynamic';

export default async function ParentPoemesPage() {
  const result = await getPoemesForParent();
  const enfants = (result.data || []).filter((e) => e.poemes.length > 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ScrollText className="h-6 w-6" />
          Poèmes
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Les poèmes à apprendre et où en est chaque enfant
        </p>
      </div>

      {!result.success && <p className="text-red-600">{result.error}</p>}

      {result.success && enfants.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Aucun poème pour le moment
          </CardContent>
        </Card>
      )}

      {enfants.map((enfant) => (
        <section key={enfant.id} className="space-y-3">
          {enfants.length > 1 && (
            <h2 className="text-lg font-semibold">
              {enfant.prenom} {enfant.nom}
            </h2>
          )}
          {enfant.poemes.map((poeme) => (
            <Card key={poeme.id}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{poeme.titre}</CardTitle>
                <CardDescription>{poeme.nb_vers} vers</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <BarreAvancement position={poeme.position} nbVers={poeme.nb_vers} />
                <LecteurPoeme poemeId={poeme.id} />
                {poeme.historique.length > 0 && (
                  <details>
                    <summary className="text-sm font-medium cursor-pointer">
                      Historique ({poeme.historique.length})
                    </summary>
                    <div className="pt-2">
                      <HistoriquePoeme recitations={poeme.historique} />
                    </div>
                  </details>
                )}
              </CardContent>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}
