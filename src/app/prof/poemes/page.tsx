import Link from 'next/link';
import { Play, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getPoemes } from '@/lib/actions/poemes';
import { getClassesProfesseurAvecEleves } from '@/lib/actions/professeurs';
import AjouterPoemeButton from '@/components/poemes/ajouter-poeme-button';
import ListePoemes from '@/components/poemes/liste-poemes';

export const dynamic = 'force-dynamic';

export default async function PoemesProfPage() {
  const [poemesResult, classesResult] = await Promise.all([getPoemes(), getClassesProfesseurAvecEleves()]);
  const poemes = poemesResult.data || [];
  const classes = (classesResult.data || []).map((c) => ({ id: c.id, nom: c.nom }));

  return (
    <div className="space-y-6">
      {classes.length > 0 && poemes.length > 0 && (
        <Card className="border-green-200 bg-green-50 dark:bg-green-900/10 dark:border-green-900">
          <CardContent className="p-4 space-y-3">
            <div>
              <p className="font-semibold text-green-900 dark:text-green-300">Séance de poème</p>
              <p className="text-sm text-green-800 dark:text-green-400">
                Un élève à l&apos;écran, en partant du vers où il s&apos;est arrêté
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {classes.map((classe) => (
                <Button
                  key={classe.id}
                  asChild
                  variant="outline"
                  className="justify-start bg-white dark:bg-gray-950"
                >
                  <Link href={`/prof/poemes/seance/${classe.id}`}>
                    {classes.length === 1 ? (
                      <Play className="h-4 w-4 mr-2 flex-shrink-0" />
                    ) : (
                      <Users className="h-4 w-4 mr-2 flex-shrink-0" />
                    )}
                    <span className="truncate">{classe.nom}</span>
                  </Link>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Poèmes</h2>
        {classes.length > 0 && <AjouterPoemeButton classes={classes} />}
      </div>

      {poemesResult.success ? (
        <ListePoemes poemes={poemes} base="/prof/poemes" />
      ) : (
        <p className="text-red-600">{poemesResult.error}</p>
      )}
    </div>
  );
}
