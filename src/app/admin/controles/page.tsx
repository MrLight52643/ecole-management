import ControlesListe from '@/components/shared/controles-liste';
import { getControles } from '@/lib/actions/controles';
import { getClassesActives } from '@/lib/actions/groupes';

export const dynamic = 'force-dynamic';

export default async function ControlesPage() {
  const [controlesResult, classesResult] = await Promise.all([getControles(), getClassesActives()]);

  if (!controlesResult.success) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700">{controlesResult.error}</p>
      </div>
    );
  }

  return (
    <ControlesListe
      controles={controlesResult.data ?? []}
      classes={classesResult.data ?? []}
      basePath="/admin/controles"
    />
  );
}
