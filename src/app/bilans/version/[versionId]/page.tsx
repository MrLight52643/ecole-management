import BilanImpression from '@/components/bilans/bilan-impression';
import { getVersionBilanImprimable } from '@/lib/actions/bilans';

export const dynamic = 'force-dynamic';

export default async function VersionBilanPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  const { versionId } = await params;
  const result = await getVersionBilanImprimable(versionId);

  if (!result.success || !result.data) {
    return <p className="p-6 text-red-700">{result.error || 'Bilan introuvable'}</p>;
  }

  return <BilanImpression bilan={result.data} />;
}
