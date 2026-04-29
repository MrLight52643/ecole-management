'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, DoorOpen, DoorClosed, CheckCircle, AlertCircle } from 'lucide-react';
import { logger } from '@/lib/utils/logger';

type CoursWidgetProps = {
  coursAujourdhui: any[];
};

export function CoursWidget({ coursAujourdhui }: CoursWidgetProps) {
  const router = useRouter();
  const [currentTime, setCurrentTime] = useState(new Date());

  // Si aucun cours aujourd'hui, ne rien afficher
  if (!coursAujourdhui || coursAujourdhui.length === 0) {
    return null;
  }

  // Mise à jour de l'heure chaque seconde
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Démarrer une session
  const handleDemarrerSession = async (classeId: string) => {
    try {
      const now = new Date();
      const heureArrivee = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      const response = await fetch('/api/sessions/demarrer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classeId, heureArrivee }),
      });

      if (response.ok) {
        router.refresh();
      } else {
        const error = await response.json();
        alert(error.error || 'Erreur lors du démarrage de la session');
      }
    } catch (error) {
      logger.error('Erreur:', error);
      alert('Erreur lors du démarrage de la session');
    }
  };

  // Quitter la session
  const handleQuitterSession = async (sessionId: string) => {
    try {
      const now = new Date();
      const heureDepart = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      const response = await fetch('/api/sessions/terminer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, heureDepart }),
      });

      if (response.ok) {
        router.refresh();
      } else {
        const error = await response.json();
        alert(error.error || 'Erreur lors de la fin de la session');
      }
    } catch (error) {
      logger.error('Erreur:', error);
      alert('Erreur lors de la fin de la session');
    }
  };

  // Calculer le temps écoulé depuis l'arrivée
  const getTempsEcoule = (heureArrivee: string) => {
    const [h, m] = heureArrivee.split(':').map(Number);
    const arriveeTimestamp = h * 60 + m;
    const nowTimestamp = currentTime.getHours() * 60 + currentTime.getMinutes();
    const diffMinutes = nowTimestamp - arriveeTimestamp;

    const hours = Math.floor(diffMinutes / 60);
    const minutes = diffMinutes % 60;

    return `${hours}h ${minutes.toString().padStart(2, '0')}min`;
  };

  // Formater le badge de retard
  const getBadgeRetard = (retardMinutes: number | null) => {
    if (retardMinutes === null || retardMinutes === 0) {
      return <Badge className="bg-green-500">🟢 À l'heure</Badge>;
    }
    if (retardMinutes > 0) {
      return <Badge className="bg-orange-500">🟠 +{retardMinutes}min</Badge>;
    }
    return <Badge className="bg-blue-500">🔵 {retardMinutes}min d'avance</Badge>;
  };

  return (
    <Card className="border-2 border-blue-200 bg-blue-50/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          📚 Mes cours aujourd'hui
          <Badge variant="outline">
            {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {coursAujourdhui.map((cours) => {
          const { classe, sessionEnCours, sessionTerminee } = cours;

          // Cours terminé
          if (sessionTerminee) {
            return (
              <Card key={classe.id} className="border-green-200 bg-green-50/30">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span className="font-semibold">{classe.nom}</span>
                    </div>
                    <span className="text-sm text-gray-600">
                      {classe.horaire_debut} - {classe.horaire_fin}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm text-green-700">Session terminée à {sessionTerminee.heure_depart}</span>
                  </div>
                  <div className="flex gap-2 mt-2">
                    {getBadgeRetard(sessionTerminee.retard_minutes)}
                    {sessionTerminee.duree_effective_minutes && (
                      <Badge variant="outline">
                        {Math.floor(sessionTerminee.duree_effective_minutes / 60)}h
                        {sessionTerminee.duree_effective_minutes % 60}min de cours
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          }

          // Session en cours
          if (sessionEnCours) {
            return (
              <Card key={classe.id} className="border-green-500 bg-green-50">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <Badge className="bg-green-500 text-white">🟢 SESSION EN COURS</Badge>
                    <span className="text-lg font-mono font-bold">
                      {currentTime.toLocaleTimeString('fr-FR')}
                    </span>
                  </div>

                  <div className="mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-lg">📚 {classe.nom}</span>
                      <span className="text-sm text-gray-600">
                        • {sessionEnCours.heure_prevue_debut} - {sessionEnCours.heure_prevue_fin}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="text-center p-2 bg-white rounded border border-[#e5e7eb]">
                      <div className="text-xs text-gray-600 mb-1">Arrivée</div>
                      <div className="font-bold">{sessionEnCours.heure_arrivee}</div>
                      <div className="mt-1">{getBadgeRetard(sessionEnCours.retard_minutes)}</div>
                    </div>
                    <div className="text-center p-2 bg-white rounded border border-[#e5e7eb]">
                      <div className="text-xs text-gray-600 mb-1">Temps écoulé</div>
                      <div className="font-bold">{getTempsEcoule(sessionEnCours.heure_arrivee)}</div>
                    </div>
                    <div className="text-center p-2 bg-white rounded border border-[#e5e7eb]">
                      <div className="text-xs text-gray-600 mb-1">Fin prévue</div>
                      <div className="font-bold">{sessionEnCours.heure_prevue_fin}</div>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleQuitterSession(sessionEnCours.id)}
                    className="w-full"
                    variant="destructive"
                  >
                    <DoorClosed className="h-4 w-4 mr-2" />
                    Quitter le cours
                  </Button>
                </CardContent>
              </Card>
            );
          }

          // Cours à venir (pas encore démarré)
          const now = new Date();
          const [heureDebutH, heureDebutM] = classe.horaire_debut.split(':').map(Number);
          const debutTimestamp = heureDebutH * 60 + heureDebutM;
          const nowTimestamp = now.getHours() * 60 + now.getMinutes();
          const minutesAvantDebut = debutTimestamp - nowTimestamp;

          return (
            <Card key={classe.id} className="border-blue-200">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span className="font-semibold">{classe.nom}</span>
                  </div>
                  <span className="text-sm text-gray-600">
                    {classe.horaire_debut} - {classe.horaire_fin}
                  </span>
                </div>

                {minutesAvantDebut > 0 ? (
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <AlertCircle className="h-4 w-4 text-orange-500" />
                      <span className="text-sm text-orange-700">
                        Démarre dans {minutesAvantDebut} minutes
                      </span>
                    </div>
                    <Button
                      onClick={() => handleDemarrerSession(classe.id)}
                      className="w-full"
                      variant="default"
                    >
                      <DoorOpen className="h-4 w-4 mr-2" />
                      Entrer en cours
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      <span className="text-sm text-red-700">
                        ⚠️ Cours commencé il y a {Math.abs(minutesAvantDebut)} minutes
                      </span>
                    </div>
                    <Button
                      onClick={() => handleDemarrerSession(classe.id)}
                      className="w-full"
                      variant="default"
                    >
                      <DoorOpen className="h-4 w-4 mr-2" />
                      Entrer en cours
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </CardContent>
    </Card>
  );
}
