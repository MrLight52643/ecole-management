import { notFound } from 'next/navigation';
import { getConversation } from '@/lib/actions/messagerie';
import { FilConversation } from '@/components/messagerie/fil-conversation';

export default async function ParentConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getConversation(id);

  if (!result.success || !result.data) {
    notFound();
  }

  return <FilConversation conversation={result.data} baseHref="/parent/messages" />;
}
