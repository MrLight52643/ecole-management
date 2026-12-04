import Link from 'next/link';
import { ChevronRight, ScrollText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Poeme } from '@/lib/actions/poemes';

// Liste des poemes (prof et admin), chaque poeme menant a sa page de suivi
export default function ListePoemes({ poemes, base }: { poemes: Poeme[]; base: string }) {
  if (poemes.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-gray-500">Aucun poème pour l&apos;instant</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <ul className="divide-y">
          {poemes.map((poeme) => (
            <li key={poeme.id}>
              <Link
                href={`${base}/${poeme.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-900"
              >
                <ScrollText className="h-5 w-5 text-green-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{poeme.titre}</p>
                  <p className="text-sm text-gray-500 truncate">
                    {poeme.nb_vers} vers
                    {poeme.auteur && ` · ${poeme.auteur}`}
                    {poeme.classes.length > 0 && ` · ${poeme.classes.map((c) => c.nom).join(', ')}`}
                  </p>
                </div>
                {poeme.toutes_classes && <Badge variant="secondary">Toutes les classes</Badge>}
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
