'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, Play, StopCircle, AlertCircle } from 'lucide-react';
import { demarrerSession, terminerSession, getSessionEnCours, type SessionCours } from '@/lib/actions/sessions-cours';
import { useToast } from '@/hooks/use-toast';

interface SessionTimerProps {
  classeId: string;
  classeNom: string;
  horairePrevuDebut: string;
  horairePrevuFin: string;
}

export function SessionTimer({ classeId, classeNom, horairePrevuDebut, horairePrevuFin }: SessionTimerProps) {
  const [session, setSession] = useState<SessionCours | null>(null);
  const [loading, setLoading] = useState(true);
  const [heureActuelle, setHeureActuelle] = useState('');
  const { toast } = useToast();

  // Charger la session en cours au montage
  useEffect(() => {
    loadSession();
  }, [classeId]);

  // Mettre à jour l'heure actuelle chaque seconde
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setHeureActuelle(now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const loadSession = async () => {
    setLoading(true);
    const result = await getSessionEnCours(classeId);
    if (result.success) {
      setSession(result.data || null);
    }
    setLoading(false);
  };

  const handleDemarrer = async () => {
    const now = new Date();
    const heureArrivee = now.toTimeString().slice(0, 5); // Format HH:MM

    const result = await demarrerSession(classeId, heureArrivee);

    if (result.success) {
      setSession(result.data || null);
      toast({
        title: 'Session démarrée',
        description: result.message,
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: result.error,
      });
    }
  };

  const handleTerminer = async () => {
    if (!session) return;

    const now = new Date();
    const heureDepart = now.toTimeString().slice(0, 5); // Format HH:MM

    const result = await terminerSession(session.id, heureDepart);

    if (result.success) {
      setSession(result.data || null);
      toast({
        title: 'Session terminée',
        description: result.message,
      });
    } else {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: result.error,
      });
    }
  };

  const calculerRetard = () => {
    if (!session) return null;
    const retard = session.retard_minutes || 0;
    if (retard > 0) {
      return { minutes: Math.floor(retard), type: 'retard' };
    } else if (retard < 0) {
      return { minutes: Math.floor(Math.abs(retard)), type: 'avance' };
    }
    return { minutes: 0, type: 'ponctuel' };
  };

  const calculerDepartAnticipe = () => {
    if (!session || !session.heure_depart) return null;
    const anticipe = session.depart_anticipe_minutes || 0;
    if (anticipe > 0) {
      return { minutes: Math.floor(anticipe), type: 'anticipe' };
    } else if (anticipe < 0) {
      return { minutes: Math.floor(Math.abs(anticipe)), type: 'prolonge' };
    }
    return { minutes: 0, type: 'ponctuel' };
  };

  const formatDuree = (minutes: number | null) => {
    if (!minutes) return '0min';
    const h = Math.floor(minutes / 60);
    const m = Math.floor(minutes % 60);
    return h > 0 ? `${h}h${m > 0 ? ` ${m}min` : ''}` : `${m}min`;
  };

  if (loading) {
    return (
      <Card className="bg-slate-50">
        <CardContent className="py-4">
          <p className="text-center text-sm text-muted-foreground">Chargement...</p>
        </CardContent>
      </Card>
    );
  }

  const retard = calculerRetard();
  const departAnticipe = calculerDepartAnticipe();

  return (
    <Card className={`${session && session.statut === 'en_cours' ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}>
      <CardContent className="py-4 space-y-4">
        {/* Titre et heure */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-slate-600" />
            <span className="font-semibold text-slate-900">Session de cours</span>
          </div>
          <div className="text-right">
            <div className="text-2xl font-mono font-bold text-slate-900">{heureActuelle}</div>
            <div className="text-xs text-slate-600">
              Prévu: {horairePrevuDebut} - {horairePrevuFin}
            </div>
          </div>
        </div>

        {/* Pas de session en cours */}
        {!session && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <AlertCircle className="h-4 w-4" />
              <span>Aucune session en cours pour ce cours</span>
            </div>
            <Button onClick={handleDemarrer} className="w-full" size="lg">
              <Play className="h-5 w-5 mr-2" />
              Démarrer la session
            </Button>
          </div>
        )}

        {/* Session en cours */}
        {session && session.statut === 'en_cours' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg p-3 border border-[#e5e7eb]">
                <div className="text-xs text-slate-600 mb-1">Arrivée</div>
                <div className="text-xl font-mono font-bold text-slate-900">
                  {session.heure_arrivee}
                </div>
                {retard && retard.type === 'retard' && (
                  <Badge variant="destructive" className="mt-1 text-xs">
                    +{retard.minutes} min de retard
                  </Badge>
                )}
                {retard && retard.type === 'avance' && (
                  <Badge className="mt-1 text-xs bg-green-600">
                    -{retard.minutes} min d'avance
                  </Badge>
                )}
                {retard && retard.type === 'ponctuel' && (
                  <Badge className="mt-1 text-xs bg-blue-600">
                    À l'heure
                  </Badge>
                )}
              </div>

              <div className="bg-white rounded-lg p-3 border border-[#e5e7eb]">
                <div className="text-xs text-slate-600 mb-1">Durée prévue</div>
                <div className="text-xl font-mono font-bold text-slate-900">
                  {formatDuree(session.duree_prevue_minutes)}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {horairePrevuDebut} - {horairePrevuFin}
                </div>
              </div>
            </div>

            <Button onClick={handleTerminer} variant="destructive" className="w-full" size="lg">
              <StopCircle className="h-5 w-5 mr-2" />
              Terminer la session
            </Button>
          </div>
        )}

        {/* Session terminée */}
        {session && session.statut === 'termine' && (
          <div className="space-y-3">
            <Badge className="w-full justify-center py-2" variant="outline">
              Session terminée
            </Badge>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg p-3 border border-[#e5e7eb]">
                <div className="text-xs text-slate-600 mb-1">Arrivée</div>
                <div className="text-lg font-mono font-bold text-slate-900">
                  {session.heure_arrivee}
                </div>
                {retard && retard.type === 'retard' && (
                  <Badge variant="destructive" className="mt-1 text-xs">
                    +{retard.minutes} min
                  </Badge>
                )}
                {retard && retard.type === 'avance' && (
                  <Badge className="mt-1 text-xs bg-green-600">
                    -{retard.minutes} min
                  </Badge>
                )}
              </div>

              <div className="bg-white rounded-lg p-3 border border-[#e5e7eb]">
                <div className="text-xs text-slate-600 mb-1">Départ</div>
                <div className="text-lg font-mono font-bold text-slate-900">
                  {session.heure_depart}
                </div>
                {departAnticipe && departAnticipe.type === 'anticipe' && (
                  <Badge variant="destructive" className="mt-1 text-xs">
                    -{departAnticipe.minutes} min
                  </Badge>
                )}
                {departAnticipe && departAnticipe.type === 'prolonge' && (
                  <Badge className="mt-1 text-xs bg-blue-600">
                    +{departAnticipe.minutes} min
                  </Badge>
                )}
              </div>
            </div>

            <div className="bg-white rounded-lg p-3 border border-[#e5e7eb]">
              <div className="text-xs text-slate-600 mb-1">Durée effective</div>
              <div className="text-2xl font-mono font-bold text-slate-900">
                {formatDuree(session.duree_effective_minutes)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Prévu: {formatDuree(session.duree_prevue_minutes)}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
