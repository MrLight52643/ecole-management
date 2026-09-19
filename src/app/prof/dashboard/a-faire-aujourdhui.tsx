import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Check, ChevronRight, Circle } from 'lucide-react';
import { getAFaireAujourdhui } from '@/lib/actions/professeur';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { CommencerSeanceButton } from './commencer-seance-button';

function Ligne({
  fait,
  libelle,
  detail,
  href,
}: {
  fait: boolean;
  libelle: string;
  detail: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 py-2.5 px-1 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
    >
      {fait ? (
        <Check className="h-5 w-5 text-green-600 flex-shrink-0" />
      ) : (
        <Circle className="h-5 w-5 text-gray-300 flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${fait ? 'text-gray-400 line-through' : ''}`}>
          {libelle}
        </p>
        <p className="text-xs text-gray-500">{detail}</p>
      </div>
      <ChevronRight className="h-4 w-4 text-gray-400 flex-shrink-0" />
    </Link>
  );
}

export async function AFaireAujourdhui() {
  const [result, orgType] = await Promise.all([
    getAFaireAujourdhui(),
    getCurrentUserOrganisationType(),
  ]);

  if (!result.success || !result.data) return null;

  const { cours, absencesAJustifier } = result.data;
  const isCoran = orgType !== 'arabe';

  if (cours.length === 0 && absencesAJustifier === 0) return null;

  return (
    <>
      {isCoran && cours.length > 0 && (
        <CommencerSeanceButton
          classes={cours.map((classe) => ({ id: classe.classeId, nom: classe.classeNom }))}
        />
      )}
      <Card>
        <CardHeader className="pb-1">
          <CardTitle className="text-lg">À faire aujourd&apos;hui</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {cours.map((classe) => (
            <div key={classe.classeId}>
              <Ligne
                fait={classe.appelFait}
                libelle={`Appel de ${classe.classeNom}`}
                detail={classe.appelFait ? 'Fait' : `${classe.elevesTotal} élèves`}
                href={`/prof/appel/${classe.classeId}`}
              />
              {isCoran && (
                <Ligne
                  fait={classe.recitationsNotees >= classe.elevesTotal && classe.elevesTotal > 0}
                  libelle={`Récitations de ${classe.classeNom}`}
                  detail={`${classe.recitationsNotees} / ${classe.elevesTotal} notées`}
                  href={`/prof/recitations/seance/${classe.classeId}`}
                />
              )}
            </div>
          ))}

          {absencesAJustifier > 0 && (
            <Ligne
              fait={false}
              libelle={`${absencesAJustifier} absence${absencesAJustifier > 1 ? 's' : ''} à justifier`}
              detail="Non justifiées à ce jour"
              href="/prof/presences"
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
