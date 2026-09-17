'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Megaphone } from 'lucide-react';
import { formatDateTime } from '@/lib/utils/dates';
import { marquerMessageEcoleLu, type MessageEcole } from '@/lib/actions/parent';

export default function MessagesEcole({ messages }: { messages: MessageEcole[] }) {
  const [lus, setLus] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  if (messages.length === 0) {
    return null;
  }

  const marquerLu = (message: MessageEcole) => {
    if (message.lu || lus.has(message.id)) return;

    setLus((prev) => new Set([...prev, message.id]));
    startTransition(() => {
      marquerMessageEcoleLu(message.id);
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Megaphone className="h-4 w-4" />
          Messages de l&apos;école
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {messages.map((message) => {
          const nonLu = !message.lu && !lus.has(message.id);

          return (
            <button
              key={message.id}
              type="button"
              onClick={() => marquerLu(message)}
              className={`w-full text-left rounded-lg border px-3 py-2 transition-colors ${
                nonLu ? 'border-primary/40 bg-primary/5' : 'hover:bg-muted/50'
              }`}
            >
              <div className="flex items-start gap-2">
                {nonLu && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${nonLu ? 'font-semibold' : 'font-medium'}`}>
                    {message.titre}
                  </p>
                  <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap break-words">
                    {message.corps}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDateTime(message.created_at)}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
