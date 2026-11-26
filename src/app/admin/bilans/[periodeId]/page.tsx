import Link from 'next/link';
import { Button } from '@/components/ui/button';
import BilanClasse from '@/components/bilans/bilan-classe';
import { getBilanPeriode } from '@/lib/actions/bilans';

export const dynamic = 'force-dynamic';

export default async function BilanClassePage({
  params,
}: {
  params: Promise<{ periodeId: string }>;
}) {
  const { periodeId } = await params;
  const result = await getBilanPeriode(periodeId);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <p className="text-red-700">{result.error || 'Bilan introuvable'}</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/admin/bilans">Retour</Link>
        </Button>
      </div>
    );
  }

  return (
    <BilanClasse periode={result.data.periode} eleves={result.data.eleves} basePath="/admin/bilans" role={result.data.role} />
  );
}
