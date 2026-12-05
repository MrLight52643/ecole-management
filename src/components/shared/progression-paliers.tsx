import { BookOpen } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { queryOne } from '@/lib/db';
import { chargerTableauSourates } from '@/lib/helpers/progression-eleve';
import { NOTES_MAITRISE, type CaseSourate, type SensPalier1 } from '@/lib/helpers/paliers-coran';
import ProgressionPalierDialog from './progression-palier-dialog';
import SensPalierSelect from './sens-palier-select';

// Sourate faite sans récitation notée : palier dépassé ou validée à la main
const SANS_NOTE = 'bg-teal-600';

function classesCase(s: CaseSourate): string {
  const commencee = s.versetsRecites > 0 || s.note !== null;
  if (!commencee) return 'bg-muted text-muted-foreground';
  const fond = s.note?.couleur ?? SANS_NOTE;
  const texte = fond === 'bg-yellow-500' ? 'text-yellow-950' : 'text-white';
  const contour = s.maitrisee ? 'border-transparent' : 'border-dashed border-foreground/70 opacity-80';
  return `${fond} ${texte} ${contour}`;
}

function infoBulle(s: CaseSourate): string {
  const versets = s.maitrisee
    ? `${s.nombreVersets} versets`
    : `${s.versetsRecites} / ${s.nombreVersets} versets`;
  return `${s.numero}. ${s.nomFrancais} · ${versets}${s.note ? ` · ${s.note.label}` : ''}`;
}

// À rendre seulement après avoir validé l'accès à l'élève
export default async function ProgressionPaliers({
  eleveId,
  modifiable = false,
  className,
}: {
  eleveId: string;
  modifiable?: boolean;
  className?: string;
}) {
  const orgType = await getCurrentUserOrganisationType();
  if (orgType === 'arabe') return null;

  const groupes = await chargerTableauSourates(eleveId);
  const eleve = modifiable
    ? await queryOne<{ sens_palier1: SensPalier1 | null }>(
        `SELECT sens_palier1 FROM eleves WHERE id = $1`,
        [eleveId]
      )
    : null;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Sourates
        </CardTitle>
        <CardDescription>Couleur : moyenne des notes de récitation de la sourate</CardDescription>
        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
          {NOTES_MAITRISE.map((n) => (
            <span key={n.value} className="flex items-center gap-1">
              <span className={`h-3 w-3 rounded-sm ${n.couleur}`} />
              {n.label}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span className={`h-3 w-3 rounded-sm ${SANS_NOTE}`} />
            Faite, sans note
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm border border-dashed border-foreground/70" />
            En cours
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-muted" />
            Pas faite
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {modifiable && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium">Sens du palier 1</p>
            <SensPalierSelect cible="eleve" id={eleveId} sens={eleve?.sens_palier1 ?? null} />
          </div>
        )}
        {groupes.map(({ palier, sourates }) => (
          <div key={palier?.numero ?? 'hors-parcours'} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 min-h-7">
              <p className="text-sm font-medium">
                {palier ? `Palier ${palier.numero} : ${palier.nom}` : 'Hors parcours'}
                {palier && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                    {palier.pourcentage} %
                  </span>
                )}
              </p>
              {modifiable && palier && <ProgressionPalierDialog eleveId={eleveId} palier={palier} />}
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1">
              {sourates.map((s) => (
                <div
                  key={s.numero}
                  title={infoBulle(s)}
                  className={`rounded-md border-2 px-1 py-1 text-center leading-tight ${classesCase(s)}`}
                >
                  <span className="block text-[10px] tabular-nums opacity-80">{s.numero}</span>
                  <span className="block truncate text-xs" dir="rtl">
                    {s.nomArabe}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
