'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, DoorOpen, DoorClosed, CheckCircle, BookOpenText, ClipboardCheck } from 'lucide-react';
import { logger } from '@/lib/utils/logger';
import type { CoursDuJour as Cours } from '@/lib/actions/sessions-cours';
import {
  enMinutes,
  FERMETURE_ANTICIPEE_MIN,
  OUVERTURE_POINTAGE_MIN,
  TOLERANCE_RETARD_MIN,
} from '@/lib/constants/sessions-cours';

type ProchainCours = {
  jourNom: string;
  nom: string;
  horaire_debut: string | null;
  horaire_fin: string | null;
};

function formatHeure(minutes: number): string {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, '0');
  return `${h}:${(minutes % 60).toString().padStart(2, '0')}`;
}

export function CoursDuJour({
  cours,
  prochainCours,
  isCoran,
}: {
  cours: Cours[];
  prochainCours: ProchainCours | null;
  isCoran: boolean;
}) {
  const router = useRouter();
  const [maintenant, setMaintenant] = useState(new Date());
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setMaintenant(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const appelerApi = async (url: string, body: Record<string, string>, erreur: string) => {
    setEnCours(true);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        router.refresh();
      } else {
        const data = await response.json();
        toast.error(data.error || erreur);
      }
    } catch (error) {
      logger.error('Erreur session:', error);
      toast.error(erreur);
    } finally {
      setEnCours(false);
    }
  };

  const heureCourte = () =>
    `${maintenant.getHours().toString().padStart(2, '0')}:${maintenant.getMinutes().toString().padStart(2, '0')}`;

  const demarrer = (classeId: string) =>
    appelerApi(
      '/api/sessions/demarrer',
      { classeId, heureArrivee: heureCourte() },
      'Impossible de démarrer la session'
    );

  const quitter = (sessionId: string) =>
    appelerApi(
      '/api/sessions/terminer',
      { sessionId, heureDepart: heureCourte() },
      'Impossible de terminer la session'
    );

  const minutesActuelles = maintenant.getHours() * 60 + maintenant.getMinutes();

  const tempsEcoule = (heureArrivee: string) => {
    const diff = minutesActuelles - enMinutes(heureArrivee);
    return `${Math.floor(diff / 60)}h ${(diff % 60).toString().padStart(2, '0')}min`;
  };

  const badgeRetard = (retardMinutes: number | null) => {
    if (!retardMinutes) return <Badge className="bg-green-500">À l&apos;heure</Badge>;
    if (retardMinutes > 0) return <Badge className="bg-orange-500">+{retardMinutes} min</Badge>;
    return <Badge className="bg-blue-500">{Math.abs(retardMinutes)} min d&apos;avance</Badge>;
  };

  // Aucun cours aujourd'hui : on oriente vers le prochain de la semaine
  if (cours.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center space-y-1">
          <p className="text-sm text-gray-500">Pas de cours aujourd&apos;hui</p>
          {prochainCours ? (
            <p className="text-lg font-semibold">
              Prochain cours : {prochainCours.jourNom}
              {prochainCours.horaire_debut ? ` à ${prochainCours.horaire_debut}` : ''} ·{' '}
              {prochainCours.nom}
            </p>
          ) : (
            <p className="text-gray-500">Aucun cours programmé cette semaine</p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {cours.map(({ classe, sessionEnCours, sessionTerminee }) => {
        const actions = (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
            <Button asChild variant="outline">
              <Link href={`/prof/appel/${classe.id}`}>
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Faire l&apos;appel
              </Link>
            </Button>
            {isCoran && (
              <Button asChild variant="outline">
                <Link href={`/prof/recitations/seance/${classe.id}`}>
                  <BookOpenText className="h-4 w-4 mr-2" />
                  Démarrer la séance
                </Link>
              </Button>
            )}
          </div>
        );

        if (sessionTerminee) {
          return (
            <Card key={classe.id} className="border-green-200 bg-green-50/40 dark:bg-green-900/10">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{classe.nom}</span>
                  <span className="text-sm text-gray-600">
                    {classe.horaire_debut} - {classe.horaire_fin}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-2 text-sm text-green-700 dark:text-green-400">
                  <CheckCircle className="h-4 w-4" />
                  Cours terminé à {sessionTerminee.heure_depart}
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {badgeRetard(sessionTerminee.retard_minutes)}
                  {sessionTerminee.duree_effective_minutes && (
                    <Badge variant="outline">
                      {Math.floor(sessionTerminee.duree_effective_minutes / 60)}h
                      {(sessionTerminee.duree_effective_minutes % 60).toString().padStart(2, '0')} de
                      cours
                    </Badge>
                  )}
                </div>
                {actions}
              </CardContent>
            </Card>
          );
        }

        if (sessionEnCours) {
          return (
            <Card key={classe.id} className="border-green-500 border-2 bg-green-50/60 dark:bg-green-900/10">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge className="bg-green-600 text-white">EN COURS</Badge>
                  <span className="text-sm text-gray-600">
                    {classe.horaire_debut} - {classe.horaire_fin}
                  </span>
                </div>

                <p className="text-2xl font-bold mt-2">{classe.nom}</p>

                <div className="grid grid-cols-3 gap-2 mt-3 text-center text-sm">
                  <div className="p-2 rounded border border-border bg-card">
                    <p className="text-xs text-gray-500">Arrivée</p>
                    <p className="font-semibold">{sessionEnCours.heure_arrivee}</p>
                  </div>
                  <div className="p-2 rounded border border-border bg-card">
                    <p className="text-xs text-gray-500">Écoulé</p>
                    <p className="font-semibold">{tempsEcoule(sessionEnCours.heure_arrivee)}</p>
                  </div>
                  <div className="p-2 rounded border border-border bg-card">
                    <p className="text-xs text-gray-500">Fin prévue</p>
                    <p className="font-semibold">{sessionEnCours.heure_prevue_fin}</p>
                  </div>
                </div>

                {actions}

                {(() => {
                  const ouvertureSortie =
                    enMinutes(sessionEnCours.heure_prevue_fin) - FERMETURE_ANTICIPEE_MIN;
                  const peutQuitter = minutesActuelles >= ouvertureSortie;

                  return (
                    <>
                      <Button
                        onClick={() => quitter(sessionEnCours.id)}
                        disabled={enCours || !peutQuitter}
                        variant="destructive"
                        className="w-full mt-2"
                      >
                        <DoorClosed className="h-4 w-4 mr-2" />
                        Quitter le cours
                      </Button>
                      {!peutQuitter && (
                        <p className="text-xs text-gray-500 text-center mt-1.5">
                          Clôture possible à partir de {formatHeure(ouvertureSortie)}
                        </p>
                      )}
                    </>
                  );
                })()}
              </CardContent>
            </Card>
          );
        }

        // Cours à venir ou démarré sans que le prof ait pointé
        const debut = classe.horaire_debut ? enMinutes(classe.horaire_debut) : null;
        const minutesAvant = debut !== null ? debut - minutesActuelles : null;
        const ouverturePointage = debut !== null ? debut - OUVERTURE_POINTAGE_MIN : null;
        const peutEntrer = ouverturePointage === null || minutesActuelles >= ouverturePointage;

        return (
          <Card key={classe.id} className="border-blue-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-lg">{classe.nom}</span>
                <span className="text-sm text-gray-600 flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {classe.horaire_debut} - {classe.horaire_fin}
                </span>
              </div>

              {minutesAvant !== null && (
                <p
                  className={`text-sm mt-2 ${
                    minutesAvant > -TOLERANCE_RETARD_MIN
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-orange-700 dark:text-orange-400'
                  }`}
                >
                  {minutesAvant > 0
                    ? `Démarre dans ${minutesAvant} min`
                    : minutesAvant >= -TOLERANCE_RETARD_MIN
                      ? `Commencé il y a ${Math.abs(minutesAvant)} min — encore à l'heure`
                      : `Commencé il y a ${Math.abs(minutesAvant)} min`}
                </p>
              )}

              <Button
                onClick={() => demarrer(classe.id)}
                disabled={enCours || !peutEntrer}
                className="w-full mt-3"
              >
                <DoorOpen className="h-4 w-4 mr-2" />
                Entrer en cours
              </Button>

              {!peutEntrer && ouverturePointage !== null && (
                <p className="text-xs text-gray-500 text-center mt-1.5">
                  Pointage possible à partir de {formatHeure(ouverturePointage)}
                </p>
              )}

              {actions}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
