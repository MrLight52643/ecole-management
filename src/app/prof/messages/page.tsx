import { MessageSquare } from 'lucide-react';
import { getConversations, getContacts } from '@/lib/actions/messagerie';
import { ConversationsListe } from '@/components/messagerie/conversations-liste';
import { NouvelleConversation } from '@/components/messagerie/nouvelle-conversation';

export default async function ProfMessagesPage() {
  const [conversationsResult, contactsResult] = await Promise.all([getConversations(), getContacts()]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <MessageSquare className="h-7 w-7" />
            Messages
          </h1>
          <p className="text-muted-foreground mt-1">Échangez en privé avec les parents de vos élèves</p>
        </div>
        <NouvelleConversation contacts={contactsResult.data || []} baseHref="/prof/messages" libelleCible="parent" />
      </div>

      <ConversationsListe conversations={conversationsResult.data || []} baseHref="/prof/messages" />
    </div>
  );
}
