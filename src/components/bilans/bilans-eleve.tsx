import Link from 'next/link';
import { FileCheck2, Printer } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { getVersionsBilanEleve } from '@/lib/actions/bilans';
import { formatDate } from '@/lib/utils/dates';

// Parent : seules les versions validées par l'administration existent ici
export default async function BilansEleve({ eleveId }: { eleveId: string }) {
  if ((await getCurrentUserOrganisationType()) !== 'arabe') return null;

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
        <CardDescription>Fiches validées par l&apos;école, imprimables</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {versions.map((v) => (
          <Link
            key={v.id}
            href={`/bilans/version/${v.id}`}
            target="_blank"
            className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 hover:bg-muted/50"
          >
            <span>
              <span className="font-medium">
                {v.titre_periode}
                {v.numero > 1 && ` – version ${v.numero}`}
              </span>
              <span className="block text-sm text-muted-foreground">
                {v.classe_nom} · validé le {formatDate(v.valide_le)}
              </span>
            </span>
            <Printer className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
