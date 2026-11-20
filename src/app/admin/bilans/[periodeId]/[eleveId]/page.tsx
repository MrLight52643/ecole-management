import Link from 'next/link';
import { Button } from '@/components/ui/button';
import BilanSaisie from '@/components/bilans/bilan-saisie';
import { getBilanEleve } from '@/lib/actions/bilans';

export const dynamic = 'force-dynamic';

export default async function BilanElevePage({
  params,
}: {
  params: Promise<{ periodeId: string; eleveId: string }>;
}) {
  const { periodeId, eleveId } = await params;
  const result = await getBilanEleve(periodeId, eleveId);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <p className="text-red-700">{result.error || 'Bilan introuvable'}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/admin/bilans/${periodeId}`}>Retour</Link>
        </Button>
      </div>
    );
  }

  return <BilanSaisie bilan={result.data} basePath="/admin/bilans" />;
}
