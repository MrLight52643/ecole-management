import { CheckCircle2, ClipboardCheck, EyeOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getEleveOrganisationType } from '@/lib/helpers/organisation';
import { getResultatsControlesEleve } from '@/lib/actions/controles';
import { getCurrentUserRole } from '@/lib/auth/actions';
import ValiderResultatControle from '@/components/shared/valider-resultat-controle';
import { MATIERE_CORAN, libelleMatiere, libelleRecites } from '@/lib/constants/matieres-controle';
import { formatDate } from '@/lib/utils/dates';

// Seuils exprimés sur 20, appliqués au pourcentage du barème
function couleurNote(note: number, bareme: number): string {
  const sur20 = (note / bareme) * 20;
  if (sur20 >= 16) return 'text-green-700 dark:text-green-400';
  if (sur20 >= 12) return 'text-blue-700 dark:text-blue-400';
  if (sur20 >= 10) return 'text-orange-700 dark:text-orange-400';
  return 'text-red-700 dark:text-red-400';
}

// Parent : seuls les contrôles rendus visibles par le prof sont renvoyés
export default async function ResultatsControles({ eleveId }: { eleveId: string }) {
  if ((await getEleveOrganisationType(eleveId)) !== 'coran') return null;

  const [result, role] = await Promise.all([getResultatsControlesEleve(eleveId), getCurrentUserRole()]);
  const estParent = role === 'parent';
  const controles = result.data ?? [];
  if (controles.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" />
          Contrôles
        </CardTitle>
        <CardDescription>Notes par matière</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {controles.map((controle) => (
          <div key={controle.id} className="rounded-lg border border-border p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">
                {controle.titre || 'Contrôle'}
                <span className="text-sm font-normal text-muted-foreground">
                  {' '}
                  · {formatDate(controle.date_controle)}
                </span>
              </p>
              {!controle.visible && (
                <Badge variant="outline" className="flex-shrink-0">
                  <EyeOff className="h-3 w-3 mr-1" />
                  Masqué aux parents
                </Badge>
              )}
            </div>
            <div className="grid gap-1 sm:grid-cols-2">
              {controle.notes.map((n) => (
                <div key={n.matiere} className="flex items-center justify-between text-sm">
                  <span>{libelleMatiere(n.matiere)}</span>
                  <span className="text-right">
                    <span className={`font-semibold ${couleurNote(n.note, n.bareme)}`}>
                      {n.note.toLocaleString('fr-FR')} / {n.bareme}
                    </span>
                    {n.unite && n.nb_recites !== null && (
                      <span className="text-muted-foreground"> · {libelleRecites(n.nb_recites, n.unite)}</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
            {controle.questions_coran.length > 0 && controle.notes.some((n) => n.matiere === MATIERE_CORAN) && (
              <div className="rounded-md bg-muted/50 p-2 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {libelleMatiere(MATIERE_CORAN)} · détail des questions
                </p>
                {controle.questions_coran.map((q, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">
                      Question {i + 1}
                    </span>
                    <span className={`flex-shrink-0 font-medium ${couleurNote(q.note, q.points_max)}`}>
                      {q.note.toLocaleString('fr-FR')} / {q.points_max.toLocaleString('fr-FR')}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {controle.tajwid && (
              <div className="flex items-center justify-between rounded-md bg-muted/50 p-2 text-sm">
                <span>Tajwid</span>
                <span className={`font-semibold ${couleurNote(controle.tajwid.note, controle.tajwid.bareme)}`}>
                  {controle.tajwid.note.toLocaleString('fr-FR')} / {controle.tajwid.bareme}
                </span>
              </div>
            )}
            {controle.valide_le ? (
              <p className="flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {estParent ? 'Vu' : 'Vu par le parent'} le {formatDate(controle.valide_le)}
              </p>
            ) : estParent ? (
              <ValiderResultatControle controleId={controle.id} eleveId={eleveId} />
            ) : (
              controle.visible && (
                <p className="text-xs text-muted-foreground">Pas encore vu par le parent</p>
              )
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
