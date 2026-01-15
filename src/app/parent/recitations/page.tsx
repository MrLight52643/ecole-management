'use client';

import { useState, useEffect, useCallback } from 'react';
import { format, addDays, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getRecitationsForParentByDate, type RecitationAvecDetails } from '@/lib/actions/recitations';
import { BookOpen, ChevronLeft, ChevronRight, Calendar, User, Star } from 'lucide-react';

// Mapping des notes vers des labels et couleurs
const noteLabels: Record<string, { label: string; color: string; stars: number }> = {
  a_refaire: { label: 'À refaire', color: 'bg-red-100 text-red-700 border-red-200', stars: 1 },
  assez_bien: { label: 'Assez bien', color: 'bg-orange-100 text-orange-700 border-orange-200', stars: 2 },
  bien: { label: 'Bien', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', stars: 3 },
  tres_bien: { label: 'Très bien', color: 'bg-green-100 text-green-700 border-green-200', stars: 4 },
  excellent: { label: 'Excellent', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', stars: 5 },
};

export default function ParentRecitationsPage() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [recitations, setRecitations] = useState<RecitationAvecDetails[]>([]);
  const [enfants, setEnfants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const result = await getRecitationsForParentByDate(dateStr);

    if (result.success && result.data) {
      setRecitations(result.data.recitations);
      setEnfants(result.data.enfants);
    }
    setLoading(false);
  }, [selectedDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const goToPreviousDay = () => setSelectedDate(subDays(selectedDate, 1));
  const goToNextDay = () => setSelectedDate(addDays(selectedDate, 1));
  const goToToday = () => setSelectedDate(new Date());

  const isToday = format(selectedDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');

  // Grouper les récitations par enfant
  const recitationsParEnfant = enfants.map((enfant) => ({
    enfant,
    recitations: recitations.filter((r) => r.eleve_id === enfant.id),
  }));

  return (
    <div className="container mx-auto py-6 px-4 max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-7 w-7" />
          Récitations
        </h1>
        <p className="text-muted-foreground mt-1">
          Suivez les récitations de vos enfants
        </p>
      </div>

      {/* Sélecteur de date */}
      <Card className="mb-6">
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="icon"
              onClick={goToPreviousDay}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>

            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-muted-foreground" />
                <span className="text-lg font-semibold">
                  {format(selectedDate, 'EEEE d MMMM yyyy', { locale: fr })}
                </span>
              </div>
              {!isToday && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={goToToday}
                  className="text-blue-600 h-auto p-0 mt-1"
                >
                  Revenir à aujourd&apos;hui
                </Button>
              )}
            </div>

            <Button
              variant="outline"
              size="icon"
              onClick={goToNextDay}
              disabled={isToday}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Contenu */}
      {loading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Chargement...
          </CardContent>
        </Card>
      ) : enfants.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Aucun enfant inscrit
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {recitationsParEnfant.map(({ enfant, recitations: recitationsEnfant }) => (
            <div key={enfant.id}>
              <div className="flex items-center gap-2 mb-3">
                <User className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-lg font-semibold">
                  {enfant.prenom} {enfant.nom}
                </h3>
                {enfant.classe && (
                  <span className="text-sm text-muted-foreground">
                    ({enfant.classe.nom})
                  </span>
                )}
              </div>

              {recitationsEnfant.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-6 text-center text-muted-foreground">
                    Aucune récitation ce jour
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {recitationsEnfant.map((recitation) => {
                    const noteInfo = noteLabels[recitation.note] || noteLabels.bien;

                    return (
                      <Card key={recitation.id} className="overflow-hidden">
                        <CardHeader className="pb-3 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-teal-950/20">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <CardTitle className="text-base flex items-center gap-2">
                                <span className="text-emerald-700 dark:text-emerald-400">
                                  {recitation.sourate_debut_nom}
                                </span>
                                {recitation.sourate_debut_numero !== recitation.sourate_fin_numero && (
                                  <>
                                    <span className="text-muted-foreground">→</span>
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      {recitation.sourate_fin_nom}
                                    </span>
                                  </>
                                )}
                              </CardTitle>
                              <p className="text-sm text-muted-foreground mt-1">
                                Versets {recitation.verset_debut} - {recitation.verset_fin}
                              </p>
                            </div>

                            <Badge
                              variant="outline"
                              className={`${noteInfo.color} flex items-center gap-1`}
                            >
                              {Array.from({ length: noteInfo.stars }).map((_, i) => (
                                <Star key={i} className="h-3 w-3 fill-current" />
                              ))}
                              <span className="ml-1">{noteInfo.label}</span>
                            </Badge>
                          </div>
                        </CardHeader>

                        {recitation.remarque && (
                          <CardContent className="pt-3">
                            <p className="text-sm">
                              <span className="font-medium">Remarque :</span>{' '}
                              <span className="text-muted-foreground">
                                {recitation.remarque}
                              </span>
                            </p>
                          </CardContent>
                        )}

                        <CardContent className={recitation.remarque ? 'pt-0' : 'pt-3'}>
                          <p className="text-xs text-muted-foreground">
                            Par {recitation.professeur?.prenom} {recitation.professeur?.nom}
                          </p>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {/* Message si aucune récitation pour tous les enfants */}
          {recitations.length === 0 && (
            <Card className="mt-4 border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
              <CardContent className="py-6 text-center">
                <BookOpen className="h-12 w-12 mx-auto text-blue-400 mb-3" />
                <p className="text-blue-700 dark:text-blue-300 font-medium">
                  Aucune récitation enregistrée ce jour
                </p>
                <p className="text-sm text-blue-600/70 dark:text-blue-400/70 mt-1">
                  Utilisez les flèches pour consulter d&apos;autres jours
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
