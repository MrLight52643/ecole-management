import Link from 'next/link';
import { Button } from '@/components/ui/button';
import ControleSaisie from '@/components/shared/controle-saisie';
import { getControleSaisie } from '@/lib/actions/controles';

export const dynamic = 'force-dynamic';

export default async function ControleSaisiePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getControleSaisie(id);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <p className="text-red-700">{result.error || 'Contrôle introuvable'}</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/admin/controles">Retour</Link>
        </Button>
      </div>
    );
  }

  return <ControleSaisie saisie={result.data} basePath="/admin/controles" />;
}
