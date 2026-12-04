import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getSuiviPoeme } from '@/lib/actions/poemes';
import { getClasses } from '@/lib/actions/recitations';
import SuiviPoemeVue from '@/components/poemes/suivi-poeme-vue';

export const dynamic = 'force-dynamic';

export default async function PoemeAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [result, classesResult] = await Promise.all([getSuiviPoeme(id), getClasses()]);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{result.error || 'Poème introuvable'}</p>
        <Button asChild variant="outline">
          <Link href="/admin/poemes">Retour</Link>
        </Button>
      </div>
    );
  }

  return (
    <SuiviPoemeVue
      suivi={result.data}
      retour="/admin/poemes"
      gerable
      admin
      classesChoix={classesResult.data || []}
    />
  );
}
