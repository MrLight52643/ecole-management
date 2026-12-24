import Link from 'next/link';
import { FileCheck2, Printer } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getEleveOrganisationType } from '@/lib/helpers/organisation';
import { getVersionsBilanEleve } from '@/lib/actions/bilans';
import { formatDate } from '@/lib/utils/dates';
import AccuserLectureBilan from '@/components/bilans/accuser-lecture-bilan';

// Parent : seules les versions validées par l'administration existent ici, toutes conservées
// accuseLecture : le parent confirme sa lecture ; ailleurs, on affiche seulement l'état de lecture
export default async function BilansEleve({ eleveId, accuseLecture = false }: { eleveId: string; accuseLecture?: boolean }) {
  if ((await getEleveOrganisationType(eleveId)) !== 'arabe') return null;

  const result = await getVersionsBilanEleve(eleveId);
  const versions = result.data ?? [];
  if (versions.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileCheck2 className="h-5 w-5" />
          Bilans de compétences
        </CardTitle>
        <CardDescription>Bilans validés par l&apos;école, tous conservés et imprimables</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {versions.map((v) => (
          <div
            key={v.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border p-3"
          >
            <Link href={`/bilans/version/${v.id}`} target="_blank" className="flex items-center gap-2 hover:underline">
              <Printer className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span>
                <span className="font-medium">
                  {v.titre_periode}
                  {v.numero > 1 && ` – version ${v.numero}`}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {v.classe_nom} · validé le {formatDate(v.valide_le)}
                </span>
              </span>
            </Link>
            {v.lu_le ? (
              <span className="text-xs text-green-700">Lu le {formatDate(v.lu_le)}</span>
            ) : accuseLecture ? (
              <AccuserLectureBilan versionId={v.id} />
            ) : (
              <span className="text-xs text-muted-foreground">Pas encore lu par le parent</span>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
