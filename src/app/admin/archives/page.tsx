import { getElevesArchives } from '@/lib/actions/eleves-archives';
import { getElevesDesactives } from '@/lib/actions/eleves';
import { getProfsDesactives } from '@/lib/actions/professeurs-admin';
import { Archive, Calendar, Users } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { ElevesDesactivesSection } from './eleves-desactives-section';
import { ProfsDesactivesSection } from './profs-desactives-section';

export default async function ArchivesPage() {
  const result = await getElevesArchives();
  const elevesArchives = result.success ? result.data || [] : [];

  const resultDesactives = await getElevesDesactives();
  const elevesDesactives = resultDesactives.success ? resultDesactives.data || [] : [];

  const resultProfsDesactives = await getProfsDesactives();
  const profsDesactives = resultProfsDesactives.success ? resultProfsDesactives.data || [] : [];

  // Grouper par année scolaire
  const archivesParAnnee = elevesArchives.reduce((acc, eleve) => {
    const annee = eleve.annee_scolaire || 'Non spécifiée';
    if (!acc[annee]) {
      acc[annee] = [];
    }
    acc[annee].push(eleve);
    return acc;
  }, {} as Record<string, typeof elevesArchives>);

  const anneesTriees = Object.keys(archivesParAnnee).sort().reverse();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Archive className="h-8 w-8 text-orange-600 dark:text-orange-400" />
            Archives des élèves
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Consultez les données archivées des années précédentes
          </p>
        </div>
      </div>

      {/* Stats globales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-orange-100 dark:bg-orange-950 p-3">
              <Users className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total élèves archivés</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {elevesArchives.length}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-blue-100 dark:bg-blue-950 p-3">
              <Calendar className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Années scolaires</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {anneesTriees.length}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-purple-100 dark:bg-purple-950 p-3">
              <Archive className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Dernière archive</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {anneesTriees[0] || '-'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section Élèves désactivés */}
      <ElevesDesactivesSection elevesDesactives={elevesDesactives} />

      {/* Section Professeurs désactivés */}
      <ProfsDesactivesSection profsDesactives={profsDesactives} />

      {/* Archives par année */}
      {anneesTriees.length === 0 ? (
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-12 text-center">
          <Archive className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
            Aucune archive
          </h3>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Les élèves archivés apparaîtront ici après ouverture d une nouvelle période d inscription.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {anneesTriees.map((annee) => {
            const eleves = archivesParAnnee[annee];
            return (
              <div key={annee} className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                {/* Header année */}
                <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                      <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                        Année {annee}
                      </h2>
                    </div>
                    <span className="rounded-full bg-orange-100 dark:bg-orange-950 px-3 py-1 text-sm font-medium text-orange-700 dark:text-orange-300">
                      {eleves.length} élève{eleves.length > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Liste des élèves */}
                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                  {eleves.map((eleve) => (
                    <div
                      key={eleve.id}
                      className="flex items-center justify-between p-6 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        {/* Photo */}
                        <div className="relative h-12 w-12 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700">
                          {eleve.photo_url ? (
                            <Image
                              src={getProxiedImageUrl(eleve.photo_url)}
                              alt={`${eleve.prenom} ${eleve.nom}`}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-gray-400 dark:text-gray-500">
                              {eleve.prenom?.[0]}{eleve.nom?.[0]}
                            </div>
                          )}
                        </div>

                        {/* Infos */}
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {eleve.prenom} {eleve.nom}
                          </p>
                          <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
                            {eleve.date_naissance && (
                              <span>
                                Né(e) le{' '}
                                {new Date(eleve.date_naissance).toLocaleDateString('fr-FR')}
                              </span>
                            )}
                            {eleve.classe && (
                              <span className="text-blue-600 dark:text-blue-400">
                                Classe: {eleve.classe.nom}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Bouton détails */}
                      <Link href={`/admin/archives/${eleve.id}`}>
                        <Button variant="outline" size="sm">
                          Voir détails
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
