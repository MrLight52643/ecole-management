import BilanImpression from '@/components/bilans/bilan-impression';
import { getBilanImprimable } from '@/lib/actions/bilans';

export const dynamic = 'force-dynamic';

export default async function ImprimerBilanPage({
  params,
}: {
  params: Promise<{ bilanId: string }>;
}) {
  const { bilanId } = await params;
  const result = await getBilanImprimable(bilanId);

  if (!result.success || !result.data) {
    return <p className="p-6 text-red-700">{result.error || 'Bilan introuvable'}</p>;
  }

  return <BilanImpression bilan={result.data} />;
}
