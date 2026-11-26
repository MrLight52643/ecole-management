import { MessageSquare } from 'lucide-react';
import { getFilsAdmin } from '@/lib/actions/messages-admin';
import { FilsAdminListe } from '@/components/messages-admin/fils-admin-liste';

export const dynamic = 'force-dynamic';

export default async function AdminMessagesProfsPage() {
  const result = await getFilsAdmin();

  if (!result.success) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700">{result.error}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <MessageSquare className="h-7 w-7" />
          Messages des professeurs
        </h1>
        <p className="text-muted-foreground mt-1">Comptes rendus, bilans et échanges avec les professeurs</p>
      </div>
      <FilsAdminListe fils={result.data ?? []} />
    </div>
  );
}
