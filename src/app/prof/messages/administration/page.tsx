import { redirect } from 'next/navigation';
import { getMonFilAdmin } from '@/lib/actions/messages-admin';
import { FilMessagesAdmin } from '@/components/messages-admin/fil-messages-admin';

export const dynamic = 'force-dynamic';

export default async function ProfMessagesAdministrationPage() {
  const result = await getMonFilAdmin();

  // Réservé à la filière Arabe
  if (!result.success || !result.data) {
    redirect('/prof/messages');
  }

  return <FilMessagesAdmin fil={result.data} />;
}
