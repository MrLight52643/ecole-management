'use client';

import { useState, useEffect } from 'react';
import { BookOpen, Calendar, Star, MessageSquare } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { getRecitationsEleve, type RecitationAvecDetails } from '@/lib/actions/recitations';

type Props = {
  eleveId: string;
};

const NOTE_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  a_refaire: { label: 'À refaire', color: 'bg-red-100 text-red-800 border-red-300', icon: '❌' },
  assez_bien: { label: 'Assez bien', color: 'bg-orange-100 text-orange-800 border-orange-300', icon: '👍' },
  bien: { label: 'Bien', color: 'bg-yellow-100 text-yellow-800 border-yellow-300', icon: '✨' },
  tres_bien: { label: 'Très bien', color: 'bg-blue-100 text-blue-800 border-blue-300', icon: '⭐' },
  excellent: { label: 'Excellent', color: 'bg-green-100 text-green-800 border-green-300', icon: '🌟' },
};

export default function RecitationsHistorique({ eleveId }: Props) {
  const [recitations, setRecitations] = useState<RecitationAvecDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function chargerRecitations() {
      setLoading(true);
      const result = await getRecitationsEleve(eleveId, { limit: 10 });
      setLoading(false);

      if (!result.success) {
        setError(result.error || 'Erreur de chargement');
        return;
      }

      setRecitations(result.data || []);
    }

    chargerRecitations();
  }, [eleveId]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Récitations du Coran
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">Chargement...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Récitations du Coran
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Récitations du Coran
        </CardTitle>
        <CardDescription>
          Historique des récitations et progression
        </CardDescription>
      </CardHeader>
      <CardContent>
        {recitations.length === 0 ? (
          <div className="text-center py-8">
            <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600">Aucune récitation enregistrée</p>
          </div>
        ) : (
          <div className="space-y-4">
            {recitations.map((recitation, index) => {
              const noteConfig = NOTE_CONFIG[recitation.note];
              return (
                <div key={recitation.id}>
                  {index > 0 && <Separator className="my-4" />}

                  <div className="space-y-3">
                    {/* Date et Note */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4" />
                        {new Date(recitation.date_recitation).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </div>
                      <div className="flex items-center gap-2">
                        {recitation.type_seance === 'revision' && (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">Révision</Badge>
                        )}
                        <Badge className={`${noteConfig.color} flex items-center gap-1`}>
                          <span>{noteConfig.icon}</span>
                          <span>{noteConfig.label}</span>
                        </Badge>
                      </div>
                    </div>

                    {/* Sourate et Versets */}
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <BookOpen className="h-5 w-5 text-blue-600 mt-1 flex-shrink-0" />
                        <div className="flex-1">
                          {recitation.sourate_debut_numero === recitation.sourate_fin_numero ? (
                            // Une seule sourate
                            <>
                              <p className="font-semibold text-gray-900">
                                {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom}
                              </p>
                              <p className="text-sm text-gray-600 mt-1">
                                Versets {recitation.verset_debut} à {recitation.verset_fin}
                                <span className="text-gray-400 ml-2">
                                  ({Math.max(0, recitation.verset_fin - Math.max(recitation.verset_debut, 1) + 1)} verset
                                  {Math.max(0, recitation.verset_fin - Math.max(recitation.verset_debut, 1) + 1) > 1 ? 's' : ''})
                                </span>
                              </p>
                            </>
                          ) : (
                            // Plusieurs sourates
                            <>
                              <p className="font-semibold text-gray-900">
                                {recitation.sourate_debut_numero}. {recitation.sourate_debut_nom} → {recitation.sourate_fin_numero}. {recitation.sourate_fin_nom}
                              </p>
                              <p className="text-sm text-gray-600 mt-1">
                                De la sourate {recitation.sourate_debut_numero} (v.{recitation.verset_debut}) à la sourate {recitation.sourate_fin_numero} (v.{recitation.verset_fin})
                              </p>
                              <Badge variant="outline" className="mt-2 text-xs">
                                Récitation multi-sourates
                              </Badge>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Remarque professeur */}
                    {recitation.remarque && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                          <MessageSquare className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <div className="flex-1">
                            <p className="text-xs font-medium text-blue-900 mb-1">
                              Remarque du professeur
                            </p>
                            <p className="text-sm text-blue-800 break-words">
                              {recitation.remarque}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {recitations.length > 0 && (
          <p className="text-xs text-gray-500 text-center mt-6">
            Affichage des {recitations.length} dernières récitations
          </p>
        )}
      </CardContent>
    </Card>
  );
}
