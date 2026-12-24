import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { BookOpen, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  getAllRecitationsForParent,
  getDevoirsRecitationForParent,
  type NoteRecitation,
} from '@/lib/actions/recitations';
import { formaterNoteSur20 } from '@/lib/utils/note-sur-20';

export const dynamic = 'force-dynamic';

const NOTES: Record<NoteRecitation, { label: string; classe: string }> = {
  a_refaire: { label: 'À refaire', classe: 'bg-red-100 text-red-700 border-red-200' },
  assez_bien: { label: 'Assez bien', classe: 'bg-orange-100 text-orange-700 border-orange-200' },
  bien: { label: 'Bien', classe: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
  tres_bien: { label: 'Très bien', classe: 'bg-green-100 text-green-700 border-green-200' },
  excellent: { label: 'Excellent', classe: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
};

function plage(r: {
  sourate_debut_nom: string;
  sourate_fin_nom: string;
  verset_debut: number;
  verset_fin: number;
}) {
  return r.sourate_debut_nom === r.sourate_fin_nom
    ? `${r.sourate_debut_nom} ${r.verset_debut}-${r.verset_fin}`
    : `${r.sourate_debut_nom} v.${r.verset_debut} → ${r.sourate_fin_nom} v.${r.verset_fin}`;
}

export default async function ParentRecitationsPage() {
  const [recitationsResult, devoirsResult] = await Promise.all([
    getAllRecitationsForParent(),
    getDevoirsRecitationForParent(),
  ]);

  const { recitations = [], enfants = [] } = recitationsResult.data || {};
  const devoirs = devoirsResult.data?.devoirs || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          Récitations et révisions
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Les 30 derniers jours, et ce qu&apos;il reste à réviser
        </p>
      </div>

      {enfants.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Aucun enfant rattaché à votre compte
          </CardContent>
        </Card>
      )}

      {enfants.map((enfant) => {
        const siennes = recitations.filter((r) => r.eleve_id === enfant.id);
        const aReviser = devoirs.filter((d) => d.eleve_id === enfant.id && d.statut === 'a_faire');

        return (
          <Card key={enfant.id}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                {enfant.prenom} {enfant.nom}
              </CardTitle>
              {enfant.classe?.nom && (
                <p className="text-sm text-muted-foreground">{enfant.classe.nom}</p>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Ce que l'enfant doit reviser : l'information la plus utile au parent */}
              {aReviser.length > 0 && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-900 p-3">
                  <p className="text-xs font-medium text-blue-900 dark:text-blue-300 mb-1.5">
                    À réviser à la maison
                  </p>
                  {aReviser.map((devoir) => (
                    <div key={devoir.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">{plage(devoir)}</span>
                      {devoir.type_seance === 'revision' && (
                        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">Révision</Badge>
                      )}
                      <span className="text-blue-800 dark:text-blue-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        pour le{' '}
                        {format(new Date(devoir.date_prevue), 'EEEE d MMMM', { locale: fr })}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Historique, le plus recent en premier */}
              {siennes.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">
                  Aucune récitation ni révision ces 30 derniers jours
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {siennes.map((recitation) => (
                    <div
                      key={recitation.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm flex flex-wrap items-center gap-2">
                          {plage(recitation)}
                          {recitation.type_seance === 'revision' && (
                            <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">Révision</Badge>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(recitation.date_recitation), 'EEEE d MMMM', {
                            locale: fr,
                          })}
                          {recitation.remarque ? ` · ${recitation.remarque}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {recitation.note_sur_20 != null && (
                          <span className="text-sm font-semibold">{formaterNoteSur20(recitation.note_sur_20)}</span>
                        )}
                        <Badge variant="outline" className={NOTES[recitation.note].classe}>
                          {NOTES[recitation.note].label}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
