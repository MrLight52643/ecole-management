import { getMesEnfantsAvecStatsMensuelles, getAbsencesNonJustifiees, getAbsencesNonJustifieesDetails, getPresencesMoisCalendrier, getMesEnfants, getMessagesEcole } from '@/lib/actions/parent';
import { getDevoirsForParent } from '@/lib/actions/devoirs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AlertCircle, Users, AlertTriangle } from 'lucide-react';
import EnfantCard from './enfant-card';
import ParentNotifications from './parent-notifications';
import MessagesEcole from './messages-ecole';
import JustificationsRecentes from './justifications-recentes';
import CalendrierPresences from './calendrier-presences';
import AbsencesParEnfant from './absences-par-enfant';
import ProchainsCours from './prochains-cours';
import DevoirsRecents from './devoirs-recents';

// Revalidation automatique toutes les 20 secondes (dashboard parent)
export const revalidate = 20;

export default async function ParentDashboardPage() {
  const [result, absencesResult, absencesDetailsResult, calendrierResult, devoirsResult, enfantsResult, messagesResult] = await Promise.all([
    getMesEnfantsAvecStatsMensuelles(),
    getAbsencesNonJustifiees(),
    getAbsencesNonJustifieesDetails(),
    getPresencesMoisCalendrier(),
    getDevoirsForParent(),
    getMesEnfants(),
    getMessagesEcole(),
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

  return (
    <>
      <ParentNotifications />
      <div className="space-y-6">
        {/* Messages de l'ecole : le push a pu etre manque, pas le message */}
        <MessagesEcole messages={messagesResult.data || []} />

        {/* Absences a justifier : un seul bloc, avec le detail par enfant et l'action */}
      {absencesNonJustifiees > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-5 space-y-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-orange-900">
                  {absencesNonJustifiees} absence{absencesNonJustifiees > 1 ? 's' : ''} à justifier
                </h3>
                <Link href="/parent/justifications" className="mt-2 inline-block">
                  <Button size="sm" className="bg-orange-600 hover:bg-orange-700">
                    Justifier maintenant
                  </Button>
                </Link>
              </div>
            </div>
            <AbsencesParEnfant absences={absencesDetails} />
          </CardContent>
        </Card>
      )}

      {/* Prochains cours */}
      <ProchainsCours />

      {/* Devoirs : les afficher ici vaut accuse de lecture pour le prof */}
      <DevoirsRecents
        devoirs={devoirsResult.success ? devoirsResult.data || [] : []}
        enfants={enfantsResult.success ? enfantsResult.data || [] : []}
      />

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
