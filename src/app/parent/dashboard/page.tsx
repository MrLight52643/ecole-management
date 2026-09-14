import { getMesEnfantsAvecStatsMensuelles, getAbsencesNonJustifiees, getAbsencesNonJustifieesDetails, getPresencesMoisCalendrier } from '@/lib/actions/parent';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AlertCircle, TrendingUp, Users, AlertTriangle } from 'lucide-react';
import EnfantCard from './enfant-card';
import ParentNotifications from './parent-notifications';
import JustificationsRecentes from './justifications-recentes';
import CalendrierPresences from './calendrier-presences';
import AbsencesParEnfant from './absences-par-enfant';
import ProchainsCours from './prochains-cours';

// Revalidation automatique toutes les 20 secondes (dashboard parent)
export const revalidate = 20;

export default async function ParentDashboardPage() {
  const [result, absencesResult, absencesDetailsResult, calendrierResult] = await Promise.all([
    getMesEnfantsAvecStatsMensuelles(),
    getAbsencesNonJustifiees(),
    getAbsencesNonJustifieesDetails(),
    getPresencesMoisCalendrier(),
  ]);

  if (!result.success || !result.data) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{result.error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const enfants = result.data;
  const absencesNonJustifiees = absencesResult.data || 0;
  const absencesDetails = absencesDetailsResult.data || [];

  // Calculer statistiques globales
  const totalEnfants = enfants.length;

  return (
    <>
      <ParentNotifications />
      <div className="space-y-6">
        {/* Header */}
        <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard Parent</h1>
        <p className="text-gray-600 mt-2">
          Vue d'ensemble de vos {totalEnfants} enfant{totalEnfants > 1 ? 's' : ''}
        </p>
      </div>

      {/* Alerte absences non justifiées */}
      {absencesNonJustifiees > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-6">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-semibold text-orange-900">
                  {absencesNonJustifiees} absence{absencesNonJustifiees > 1 ? 's' : ''} non justifiée{absencesNonJustifiees > 1 ? 's' : ''}
                </h3>
                <p className="text-sm text-orange-800 mt-1">
                  Vos enfants ont {absencesNonJustifiees} absence{absencesNonJustifiees > 1 ? 's' : ''} qui n'ont pas encore été justifiée{absencesNonJustifiees > 1 ? 's' : ''}.
                  Veuillez soumettre une justification pour régulariser la situation.
                </p>
                <Link href="/parent/justifications" className="mt-3 inline-block">
                  <Button size="sm" className="bg-orange-600 hover:bg-orange-700">
                    Justifier maintenant
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Absences non justifiées regroupées par enfant */}
      <AbsencesParEnfant absences={absencesDetails} />

      {/* Statistiques globales */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mes enfants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEnfants}</div>
            <p className="text-xs text-muted-foreground">
              Inscrits à la Mosquée
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classes actives</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(enfants.map(e => e.classe_id).filter(Boolean)).size}
            </div>
            <p className="text-xs text-muted-foreground">
              Différentes classes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Accès rapide</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Link href="/parent/justifications">
              <Button variant="outline" size="sm" className="w-full">
                Justifier une absence
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Prochains cours */}
      <ProchainsCours />

      {/* Justifications récentes et Calendrier côte à côte sur desktop */}
      <div className="grid gap-4 md:grid-cols-2">
        <JustificationsRecentes />
        <CalendrierPresences presencesInitiales={calendrierResult.data || []} />
      </div>

      {/* Liste des enfants */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Mes enfants</h2>

        {enfants.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-8">
                <Users className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-4 text-lg font-medium text-gray-900">
                  Aucun enfant enregistré
                </h3>
                <p className="mt-2 text-sm text-gray-600">
                  Contactez l'administration pour lier vos enfants à votre compte.
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enfants.map((enfant) => (
              <EnfantCard key={enfant.id} enfant={enfant} />
            ))}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
