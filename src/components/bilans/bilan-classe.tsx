import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ModifierFicheBilan } from '@/components/bilans/grille-editeur';
import type { BilanPeriode, EleveBilanResume } from '@/lib/actions/bilans';
import { GRILLE_BILAN_ARABE } from '@/lib/constants/grille-bilan-arabe';

function StatutBadge({ eleve }: { eleve: EleveBilanResume }) {
  if (!eleve.statut) return <Badge variant="outline">À remplir</Badge>;
  if (eleve.statut === 'valide') {
    return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Validé</Badge>;
  }
  if (!eleve.complet) return <Badge variant="outline">Incomplet</Badge>;
  return (
    <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">
      {eleve.nb_versions > 0 ? 'Modifié – à revalider' : 'À valider'}
    </Badge>
  );
}

export default function BilanClasse({
  periode,
  eleves,
  basePath,
  role,
}: {
  periode: BilanPeriode;
  eleves: EleveBilanResume[];
  basePath: string;
  role: 'admin' | 'professeur';
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{periode.titre}</h1>
          <p className="text-sm text-muted-foreground">
            {periode.classe_nom} · {periode.ouvert ? 'Saisie ouverte' : 'Saisie fermée'}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {(role === 'admin' || periode.ouvert) && (
            <ModifierFicheBilan
              periodeId={periode.id}
              grilleInitiale={periode.grille ?? GRILLE_BILAN_ARABE}
              nbFichesEnregistrees={eleves.filter((e) => e.bilan_id).length}
            />
          )}
          <Button asChild variant="outline">
            <Link href={basePath}>Retour</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {eleves.length === 0 && (
            <p className="p-6 text-center text-muted-foreground">Aucun élève dans cette classe.</p>
          )}
          {eleves.map((e) => (
            <Link
              key={e.id}
              href={`${basePath}/${periode.id}/${e.id}`}
              className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-muted/50"
            >
              <span className="font-medium">
                {e.prenom} {e.nom}
              </span>
              <span className="flex items-center gap-2">
                {e.nb_versions > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {e.nb_versions} version{e.nb_versions > 1 ? 's' : ''} envoyée
                    {e.nb_versions > 1 ? 's' : ''}
                  </span>
                )}
                <StatutBadge eleve={e} />
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
