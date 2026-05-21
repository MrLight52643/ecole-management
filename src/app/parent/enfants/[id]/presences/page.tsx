import { getEnfantAvecStats, getPresencesEnfant } from '@/lib/actions/parent';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import Link from 'next/link';
import { ArrowLeft, Calendar, CheckCircle, XCircle, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default async function PresencesCompletesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Récupérer les données
  const [enfantResult, presencesResult] = await Promise.all([
    getEnfantAvecStats(id),
    getPresencesEnfant(id), // Sans limite pour afficher tout
  ]);

  if (!enfantResult.success || !enfantResult.data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{enfantResult.error}</p>
              <Link href="/parent/dashboard">
                <Button variant="outline">Retour au dashboard</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const enfant = enfantResult.data;
  const presences = presencesResult.data || [];

  // Fonction helper pour le badge statut
  const getStatutBadge = (statut: string) => {
    if (statut === 'present') {
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
          <CheckCircle className="h-3 w-3 mr-1" />
          Présent
        </Badge>
      );
    }
    if (statut === 'absent') {
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          <XCircle className="h-3 w-3 mr-1" />
          Absent
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
        <Clock className="h-3 w-3 mr-1" />
        Retard
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <BackButton fallbackHref={`/parent/enfants/${id}`} variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </BackButton>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Présences de {enfant.prenom}
            </h1>
            <p className="text-gray-600 mt-1">
              Historique complet des présences et absences
            </p>
          </div>
        </div>
      </div>

      {/* Statistiques récapitulatives */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Taux de présence</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{enfant.taux_presence}%</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Présences</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-700">{enfant.total_presences}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Absences</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-700">{enfant.total_absences}</div>
            <p className="text-xs text-muted-foreground">
              Dont {enfant.absences_non_justifiees} non justifiées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Retards</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-700">{enfant.total_retards}</div>
          </CardContent>
        </Card>
      </div>

      {/* Liste complète des présences */}
      <Card>
        <CardHeader>
          <CardTitle>Historique complet</CardTitle>
          <CardDescription>
            {presences.length} enregistrement{presences.length > 1 ? 's' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {presences.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Calendar className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p>Aucune présence enregistrée</p>
            </div>
          ) : (
            <div className="space-y-2">
              {presences.map((presence) => (
                <div
                  key={presence.id}
                  className="flex items-center justify-between py-3 border-b last:border-0"
                >
                  <div className="flex-1">
                    <p className="font-medium">
                      {format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                    </p>
                    {presence.classe && (
                      <p className="text-sm text-gray-600">{presence.classe.nom}</p>
                    )}
                    {presence.notes && (
                      <p className="text-xs text-gray-500 mt-1">Note: {presence.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    {getStatutBadge(presence.statut)}
                    {presence.statut === 'absent' && (
                      <Badge variant={presence.justifie ? 'outline' : 'destructive'} className="text-xs">
                        {presence.justifie ? '✓ Justifié' : '✗ Non justifié'}
                      </Badge>
                    )}
                    {presence.statut === 'retard' && presence.duree_retard && (
                      <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                        {presence.duree_retard} min
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action rapide justification */}
      {enfant.absences_non_justifiees > 0 && (
        <Card className="bg-orange-50 border-orange-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-orange-900">
                  {enfant.absences_non_justifiees} absence{enfant.absences_non_justifiees > 1 ? 's' : ''} à justifier
                </h3>
                <p className="text-sm text-orange-700 mt-1">
                  Justifiez les absences pour tenir la Mosquée informée
                </p>
              </div>
              <Link href="/parent/justifications">
                <Button className="bg-orange-600 hover:bg-orange-700">
                  Justifier maintenant
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
