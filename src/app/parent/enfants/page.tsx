import { getMesEnfants } from '@/lib/actions/parent';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Users, Calendar, AlertCircle } from 'lucide-react';

// Revalidation automatique toutes les 20 secondes (liste enfants)
export const revalidate = 20;

export default async function MesEnfantsPage() {
  const result = await getMesEnfants();

  if (!result.success || !result.data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{result.error || 'Impossible de charger vos enfants'}</p>
              <Link href="/parent/dashboard">
                <Button variant="outline">Retour au dashboard</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const enfants = result.data;

  const getFormuleBadgeVariant = (formule: string | null) => {
    if (!formule) return 'outline';
    if (formule.includes('Homme')) return 'default';
    if (formule.includes('Femme')) return 'secondary';
    if (formule.includes('Enfant')) return 'outline';
    return 'destructive';
  };

  const calculateAge = (dateNaissance: string | null) => {
    if (!dateNaissance) return null;
    const age = Math.floor(
      (new Date().getTime() - new Date(dateNaissance).getTime()) /
        (365.25 * 24 * 60 * 60 * 1000)
    );
    return age;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Mes enfants</h1>
        <p className="text-gray-600 mt-2">
          Vous avez {enfants.length} enfant{enfants.length > 1 ? 's' : ''} inscrit{enfants.length > 1 ? 's' : ''}
        </p>
      </div>

      {/* Liste des enfants */}
      {enfants.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4 py-8">
              <Users className="h-12 w-12 text-gray-400" />
              <div>
                <h3 className="text-lg font-medium">Aucun enfant enregistré</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Contactez l&apos;administration pour lier vos enfants à votre compte
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {enfants.map((enfant) => {
            const age = calculateAge(enfant.date_naissance);

            return (
              <Link key={enfant.id} href={`/parent/enfants/${enfant.id}`}>
                <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-xl">
                          {enfant.prenom} {enfant.nom}
                        </CardTitle>
                        {age !== null && (
                          <CardDescription className="mt-1">
                            {age} ans
                          </CardDescription>
                        )}
                      </div>
                      <Badge variant={getFormuleBadgeVariant(enfant.formule_inscription)}>
                        {enfant.formule_inscription || 'Non défini'}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent>
                    <div className="space-y-3">
                      {/* Classe */}
                      <div className="flex items-center text-sm">
                        <Calendar className="h-4 w-4 mr-2 text-gray-500" />
                        {enfant.classe ? (
                          <div>
                            <span className="font-medium">{enfant.classe.nom}</span>
                            {enfant.classe.niveau && (
                              <span className="text-gray-600 ml-1">({enfant.classe.niveau})</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-500">Non affecté à une classe</span>
                        )}
                      </div>

                      {/* Bouton */}
                      <div className="pt-2">
                        <Button variant="outline" className="w-full" size="sm">
                          Voir le détail
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Info supplémentaire */}
      {enfants.length > 0 && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-6">
            <div className="flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-900">
                <p className="font-medium">Information</p>
                <p className="mt-1">
                  Cliquez sur une carte pour voir les détails complets : présences, statistiques, justifications, etc.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
