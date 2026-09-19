import { redirect } from 'next/navigation';
import { getConversation } from '@/lib/actions/messagerie';
import { FilConversation } from '@/components/messagerie/fil-conversation';

export default async function ParentConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getConversation(id);

  // Conversation supprimee par l'autre participant (ou inaccessible) : retour a la liste
  if (!result.success || !result.data) {
    redirect('/parent/messages');
  }

  return <FilConversation conversation={result.data} baseHref="/parent/messages" />;
}
