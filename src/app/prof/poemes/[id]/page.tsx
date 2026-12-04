import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { getCurrentAccount } from '@/lib/auth/actions';
import { getSuiviPoeme } from '@/lib/actions/poemes';
import SuiviPoemeVue from '@/components/poemes/suivi-poeme-vue';

export const dynamic = 'force-dynamic';

export default async function PoemeProfPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [result, account] = await Promise.all([getSuiviPoeme(id), getCurrentAccount()]);

  if (!result.success || !result.data) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{result.error || 'Poème introuvable'}</p>
        <Button asChild variant="outline">
          <Link href="/prof/poemes">Retour</Link>
        </Button>
      </div>
    );
  }

  return (
    <SuiviPoemeVue
      suivi={result.data}
      retour="/prof/poemes"
      supprimable={!!account?.professeur_id && result.data.poeme.professeur_id === account.professeur_id}
    />
  );
}
