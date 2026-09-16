import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getSeanceRecitation } from '@/lib/actions/recitations';
import SeanceCarrousel from './seance-carrousel';

export const dynamic = 'force-dynamic';

export default async function SeancePage({
  params,
}: {
  params: Promise<{ classeId: string }>;
}) {
  const { classeId } = await params;
  const result = await getSeanceRecitation(classeId);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-red-900 font-semibold text-lg mb-2">Séance indisponible</h2>
          <p className="text-red-700">{result.error || 'Impossible de charger la classe'}</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/prof/recitations">Retour</Link>
        </Button>
      </div>
    );
  }

  return <SeanceCarrousel seance={result.data} />;
}
