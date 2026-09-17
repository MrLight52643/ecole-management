'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { formatDateTime } from '@/lib/utils/dates';
import type { CampagneResume } from '@/app/api/notifications/campagnes/route';
import type { DestinataireCampagne } from '@/app/api/notifications/campagnes/[id]/route';

const LIBELLES_STATUT: Record<DestinataireCampagne['statut'], string> = {
  envoye: 'Reçu',
  echec: 'Échec',
  sans_appareil: 'Sans appareil',
};

export function CampagnesHistorique() {
  const [campagnes, setCampagnes] = useState<CampagneResume[]>([]);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [destinataires, setDestinataires] = useState<DestinataireCampagne[]>([]);
  const [chargement, setChargement] = useState(true);
  const [relanceEnCours, setRelanceEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const chargerCampagnes = useCallback(async () => {
    setChargement(true);
    try {
      const res = await fetch('/api/notifications/campagnes');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur serveur');
      setCampagnes(data.campagnes);
    } catch (e: any) {
      setErreur(e.message);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    chargerCampagnes();
  }, [chargerCampagnes]);

  const chargerDestinataires = useCallback(async (campagneId: string) => {
    const res = await fetch(`/api/notifications/campagnes/${campagneId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erreur serveur');
    setDestinataires(data.destinataires);
  }, []);

  async function basculer(campagneId: string) {
    setErreur(null);

    if (ouverte === campagneId) {
      setOuverte(null);
      setDestinataires([]);
      return;
    }

    setOuverte(campagneId);
    setDestinataires([]);
    try {
      await chargerDestinataires(campagneId);
    } catch (e: any) {
      setErreur(e.message);
    }
  }

  async function relancer(campagneId: string) {
    setErreur(null);
    setRelanceEnCours(true);
    try {
      const res = await fetch(`/api/notifications/campagnes/${campagneId}/relancer`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur serveur');

      await chargerCampagnes();
      await chargerDestinataires(campagneId);
    } catch (e: any) {
      setErreur(e.message);
    } finally {
      setRelanceEnCours(false);
    }
  }

  if (chargement) {
    return <p className="text-sm text-muted-foreground">Chargement...</p>;
  }

  if (campagnes.length === 0) {
    return <p className="text-sm text-muted-foreground">Aucune notification envoyée pour le moment.</p>;
  }

  return (
    <div className="space-y-3">
      {erreur && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {erreur}
        </div>
      )}

      {campagnes.map((campagne) => {
        const nonRecus = campagne.echecs + campagne.sans_appareil;
        const estOuverte = ouverte === campagne.id;

        return (
          <Card key={campagne.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => basculer(campagne.id)}
                  className="flex items-start gap-2 text-left min-w-0 flex-1"
                >
                  {estOuverte ? (
                    <ChevronDown className="h-4 w-4 mt-1 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 mt-1 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <CardTitle className="text-base">{campagne.titre}</CardTitle>
                    <p className="text-sm text-muted-foreground mt-0.5 truncate">{campagne.corps}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDateTime(campagne.created_at)}
                    </p>
                  </div>
                </button>

                {nonRecus > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={relanceEnCours}
                    onClick={() => relancer(campagne.id)}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    {relanceEnCours ? 'Relance...' : `Relancer (${nonRecus})`}
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Badge variant="outline" className="text-green-700 border-green-300">
                  {campagne.envoyes} reçu(s)
                </Badge>
                {campagne.echecs > 0 && (
                  <Badge variant="outline" className="text-destructive border-destructive/40">
                    {campagne.echecs} échec(s)
                  </Badge>
                )}
                {campagne.sans_appareil > 0 && (
                  <Badge variant="outline" className="text-amber-700 border-amber-300">
                    {campagne.sans_appareil} sans appareil
                  </Badge>
                )}
                <Badge variant="secondary">{campagne.cliques} ouverture(s)</Badge>
              </div>
            </CardHeader>

            {estOuverte && (
              <CardContent className="pt-0">
                {destinataires.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Chargement des destinataires...</p>
                ) : (
                  <div className="space-y-1">
                    {destinataires.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {d.prenom || ''} {d.nom || 'Parent'}
                          </p>
                          {d.enfants && (
                            <p className="text-xs text-muted-foreground truncate">{d.enfants}</p>
                          )}
                          {d.erreur && (
                            <p className="text-xs text-muted-foreground truncate">{d.erreur}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {d.clique_at && (
                            <Badge variant="secondary" className="text-xs">Ouvert</Badge>
                          )}
                          <Badge
                            variant="outline"
                            className={
                              d.statut === 'envoye'
                                ? 'text-green-700 border-green-300'
                                : d.statut === 'echec'
                                ? 'text-destructive border-destructive/40'
                                : 'text-amber-700 border-amber-300'
                            }
                          >
                            {LIBELLES_STATUT[d.statut]}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
