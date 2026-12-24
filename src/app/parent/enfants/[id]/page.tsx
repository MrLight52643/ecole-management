import { getEnfantAvecStats, getPresencesEnfant, getJustificationsEnfant } from '@/lib/actions/parent';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import Link from 'next/link';
import { ArrowLeft, Calendar, TrendingUp, AlertCircle, CheckCircle, XCircle, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import ProgressionWrapper from './progression-wrapper';
import ComportementSolde from './comportement-solde';
import DocumentsEnfant from './documents-enfant';
import ProgressionPaliers from '@/components/shared/progression-paliers';
import ResultatsControles from '@/components/shared/resultats-controles';
import BilansEleve from '@/components/bilans/bilans-eleve';

export default async function EnfantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Récupérer les données
  const [enfantResult, presencesResult, justificationsResult] = await Promise.all([
    getEnfantAvecStats(id),
    getPresencesEnfant(id, { limit: 30 }),
    getJustificationsEnfant(id),
  ]);

  if (!enfantResult.success || !enfantResult.data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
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
  const justifications = justificationsResult.data || [];

  const age = enfant.date_naissance
    ? Math.floor(
        (new Date().getTime() - new Date(enfant.date_naissance).getTime()) /
          (365.25 * 24 * 60 * 60 * 1000)
      )
    : null;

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
          <BackButton fallbackHref="/parent/dashboard" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Retour
          </BackButton>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {enfant.prenom} {enfant.nom}
            </h1>
            {age !== null && (
              <p className="text-gray-600 mt-1">{age} ans</p>
            )}
          </div>
        </div>
        <Badge
          variant={
            enfant.formule_inscription === 'Coran Homme'
              ? 'default'
              : enfant.formule_inscription === 'Coran Femme'
              ? 'secondary'
              : enfant.formule_inscription === 'Coran Enfant'
              ? 'outline'
              : 'destructive'
          }
          className="text-base px-4 py-1"
        >
          {enfant.formule_inscription}
        </Badge>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taux de présence</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{enfant.taux_presence}%</div>
            <p className="text-xs text-muted-foreground">
              {/* total_presences inclut déjà les retards (present + retard) */}
              {/* Donc total = (present + retard) + absent = total_presences + total_absences */}
              Sur {enfant.total_presences + enfant.total_absences} cours
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Présences</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-700">{enfant.total_presences}</div>
            <p className="text-xs text-muted-foreground">Cours suivis</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Absences</CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-700">{enfant.total_absences}</div>
            <p className="text-xs text-muted-foreground">
              Dont {enfant.absences_non_justifiees} non justifiées
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Retards</CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-700">{enfant.total_retards}</div>
            <p className="text-xs text-muted-foreground">Arrivées tardives</p>
          </CardContent>
        </Card>
      </div>

      <ProgressionPaliers eleveId={id} />

      <ResultatsControles eleveId={id} />

      <BilansEleve eleveId={id} accuseLecture />

      {/* Informations personnelles */}
      <Card>
        <CardHeader>
          <CardTitle>Informations personnelles</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm text-gray-600">Date de naissance</p>
            <p className="font-medium">
              {format(new Date(enfant.date_naissance), 'dd MMMM yyyy', { locale: fr })}
            </p>
          </div>
          {enfant.lieu_naissance && (
            <div>
              <p className="text-sm text-gray-600">Lieu de naissance</p>
              <p className="font-medium">{enfant.lieu_naissance}</p>
            </div>
          )}
          <div>
            <p className="text-sm text-gray-600">Sexe</p>
            <p className="font-medium">{enfant.sexe === 'M' ? 'Garçon' : 'Fille'}</p>
          </div>
          {enfant.classe && (
            <div>
              <p className="text-sm text-gray-600">Classe</p>
              <p className="font-medium">{enfant.classe.nom}</p>
            </div>
          )}
          {enfant.allergies && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-600">Allergies</p>
              <p className="font-medium text-red-600">{enfant.allergies}</p>
            </div>
          )}
          {enfant.handicap && (
            <div className="md:col-span-2">
              <p className="text-sm text-gray-600">Besoins spécifiques</p>
              <p className="font-medium text-orange-600">{enfant.handicap}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents (photo & assurance) */}
      <DocumentsEnfant
        enfantId={enfant.id}
        prenom={enfant.prenom}
        nom={enfant.nom}
        photoUrl={enfant.photo_url ?? null}
        assuranceUrl={enfant.assurance_url ?? null}
      />

      {/* Dernières présences */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Dernières présences</CardTitle>
              <CardDescription>30 derniers cours</CardDescription>
            </div>
            <Link href={`/parent/enfants/${id}/presences`}>
              <Button variant="outline" size="sm">
                Voir tout
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {presences.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p>Aucune présence enregistrée</p>
            </div>
          ) : (
            <div className="space-y-2">
              {presences.slice(0, 10).map((presence) => (
                <div
                  key={presence.id}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div className="flex-1">
                    <p className="font-medium">
                      {format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                    </p>
                    {presence.classe && (
                      <p className="text-sm text-gray-600">{presence.classe.nom}</p>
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

      {/* Justifications en cours */}
      {justifications.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Justifications en cours</CardTitle>
            <CardDescription>Vos demandes de justification</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {justifications.slice(0, 5).map((justif) => (
                <div
                  key={justif.id}
                  className="flex items-start justify-between p-3 border rounded-lg"
                >
                  <div className="flex-1">
                    <p className="font-medium">
                      {justif.presence &&
                        format(new Date(justif.presence.date), 'dd MMMM yyyy', { locale: fr })}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">{justif.motif}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Demandé le {format(new Date(justif.date_demande!), 'dd/MM/yyyy', { locale: fr })}
                    </p>
                  </div>
                  <Badge
                    variant={
                      justif.statut === 'valide'
                        ? 'default'
                        : justif.statut === 'refuse'
                        ? 'destructive'
                        : 'secondary'
                    }
                  >
                    {justif.statut === 'en_attente'
                      ? 'En attente'
                      : justif.statut === 'valide'
                      ? 'Validé'
                      : 'Refusé'}
                  </Badge>
                </div>
              ))}
              {justifications.length > 5 && (
                <Link href="/parent/justifications" className="block">
                  <Button variant="outline" size="sm" className="w-full">
                    Voir toutes les justifications
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Récitations du Coran */}
      <ProgressionWrapper eleveId={id} />

      {/* Points de comportement */}
      <ComportementSolde eleveId={id} />

      {/* Action rapide */}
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
