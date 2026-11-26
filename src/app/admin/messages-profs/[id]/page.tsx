import { redirect } from 'next/navigation';
import { getFilAdminDetail } from '@/lib/actions/messages-admin';
import { FilMessagesAdmin } from '@/components/messages-admin/fil-messages-admin';

export const dynamic = 'force-dynamic';

export default async function AdminFilMessagesProfPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getFilAdminDetail(id);

  if (!result.success || !result.data) {
    redirect('/admin/messages-profs');
  }

  return <FilMessagesAdmin fil={result.data} retourHref="/admin/messages-profs" />;
}
