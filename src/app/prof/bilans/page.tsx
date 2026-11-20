import BilansListe from '@/components/bilans/bilans-liste';
import { getBilanPeriodes } from '@/lib/actions/bilans';
import { getClassesActives } from '@/lib/actions/groupes';

export const dynamic = 'force-dynamic';

export default async function BilansPage() {
  const [periodesResult, classesResult] = await Promise.all([getBilanPeriodes(), getClassesActives()]);

  if (!periodesResult.success) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700">{periodesResult.error}</p>
      </div>
    );
  }

  return (
    <BilansListe
      periodes={periodesResult.data ?? []}
      classes={classesResult.data ?? []}
      basePath="/prof/bilans"
      estAdmin={false}
    />
  );
}
