'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { marquerDevoirVu } from '@/lib/actions/devoirs';
import { DEVOIR_STATUTS, type DevoirStatut } from '@/lib/validations/devoir';
import { useToast } from '@/hooks/use-toast';
import { Calendar, Users, User, Check, Eye } from 'lucide-react';

const STATUT_BADGE_CLASSES: Record<DevoirStatut, string> = {
  fait: 'bg-green-100 text-green-700 border-green-300',
  partiel: 'bg-orange-100 text-orange-700 border-orange-300',
  non_fait: 'bg-red-100 text-red-700 border-red-300',
};

interface DevoirsParentListProps {
  devoirs: any[];
  mesEnfants: any[]; // Liste des enfants du parent connecté
  onRefresh?: () => void;
}

export function DevoirsParentList({
  devoirs,
  mesEnfants,
  onRefresh,
}: DevoirsParentListProps) {
  const { toast } = useToast();
  const [markingVu, setMarkingVu] = useState<string | null>(null);

  const handleMarquerVu = async (devoirId: string, eleveId: string) => {
    setMarkingVu(devoirId);

    const result = await marquerDevoirVu({
      devoir_id: devoirId,
      eleve_id: eleveId,
    });

    if (result.success) {
      toast({
        title: 'Devoir marqué comme vu',
        description: 'Le statut a été mis à jour',
      });
      onRefresh?.();
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de marquer comme vu',
        variant: 'destructive',
      });
    }

    setMarkingVu(null);
  };

  // Validation du prof pour cet enfant
  const getValidation = (devoir: any, eleveId: string) =>
    devoir.devoirs_validations?.find((v: any) => v.eleve_id === eleveId);

  // Vérifier si un devoir est vu pour un enfant
  const isDevoirVu = (devoir: any, eleveId: string) => {
    return devoir.devoirs_vus?.some(
      (vu: any) => vu.eleve_id === eleveId
    );
  };

  // Regrouper les devoirs par enfant
  const devoirsParEnfant = mesEnfants.map((enfant) => {
    const devoirsEnfant = devoirs.filter((devoir) => {
      // Devoir individuel pour cet enfant
      if (devoir.eleve_id === enfant.id) return true;

      // Devoir de classe
      if (devoir.classe_id === enfant.classe_id) return true;

      return false;
    });

    return {
      enfant,
      devoirs: devoirsEnfant,
    };
  });

  if (mesEnfants.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Aucun enfant inscrit
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {devoirsParEnfant.map(({ enfant, devoirs: devoirsEnfant }) => (
        <div key={enfant.id}>
          <h3 className="text-lg font-semibold mb-3">
            {enfant.prenom} {enfant.nom}
            {enfant.classe && (
              <span className="text-sm font-normal text-muted-foreground ml-2">
                ({enfant.classe.nom})
              </span>
            )}
          </h3>

          {devoirsEnfant.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-muted-foreground">
                Aucun devoir pour le moment
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {devoirsEnfant.map((devoir) => {
                const estVu = isDevoirVu(devoir, enfant.id);
                const validation = getValidation(devoir, enfant.id);
                const isPastDeadline =
                  devoir.deadline && new Date(devoir.deadline) < new Date();

                return (
                  <Card
                    key={devoir.id}
                    className={estVu ? 'border-green-200 bg-green-50/30' : ''}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg">
                              {devoir.titre}
                            </CardTitle>
                            {estVu && (
                              <Badge
                                variant="outline"
                                className="bg-green-100 text-green-700 border-green-300"
                              >
                                <Check className="h-3 w-3 mr-1" />
                                Vu
                              </Badge>
                            )}
                            {validation && (
                              <Badge
                                variant="outline"
                                className={STATUT_BADGE_CLASSES[validation.statut as DevoirStatut]}
                              >
                                {DEVOIR_STATUTS[validation.statut as DevoirStatut]}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                            {/* Type */}
                            {devoir.classe ? (
                              <div className="flex items-center gap-1">
                                <Users className="h-4 w-4" />
                                <span>Classe: {devoir.classe.nom}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <User className="h-4 w-4" />
                                <span>Devoir individuel</span>
                              </div>
                            )}

                            {/* Deadline */}
                            {devoir.deadline && (
                              <div
                                className={`flex items-center gap-1 ${
                                  isPastDeadline ? 'text-red-600' : ''
                                }`}
                              >
                                <Calendar className="h-4 w-4" />
                                <span>
                                  {format(
                                    new Date(devoir.deadline),
                                    'dd MMM yyyy',
                                    { locale: fr }
                                  )}
                                  {isPastDeadline && ' (Passée)'}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Bouton marquer comme vu */}
                        {!estVu && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleMarquerVu(devoir.id, enfant.id)}
                            disabled={markingVu === devoir.id}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            {markingVu === devoir.id ? 'En cours...' : 'Marquer vu'}
                          </Button>
                        )}
                      </div>
                    </CardHeader>

                    {(devoir.description || devoir.note || validation?.commentaire) && (
                      <CardContent className="space-y-3">
                        {devoir.description && (
                          <div>
                            <p className="text-sm font-medium">Description:</p>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {devoir.description}
                            </p>
                          </div>
                        )}

                        {devoir.note && (
                          <div>
                            <p className="text-sm font-medium">Note:</p>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {devoir.note}
                            </p>
                          </div>
                        )}

                        {validation?.commentaire && (
                          <div>
                            <p className="text-sm font-medium">Retour du professeur:</p>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                              {validation.commentaire}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
