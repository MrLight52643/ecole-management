'use client';

import { useState, useTransition } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Megaphone, Trash2 } from 'lucide-react';
import { formatDateTime } from '@/lib/utils/dates';
import { marquerMessageEcoleLu, supprimerMessageEcole, type MessageEcole } from '@/lib/actions/parent';

export default function MessagesEcole({ messages }: { messages: MessageEcole[] }) {
  const [lus, setLus] = useState<Set<string>>(new Set());
  const [supprimes, setSupprimes] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  const visibles = messages.filter((message) => !supprimes.has(message.id));

  if (visibles.length === 0) {
    return null;
  }

  const marquerLu = (message: MessageEcole) => {
    if (message.lu || lus.has(message.id)) return;

    setLus((prev) => new Set([...prev, message.id]));
    startTransition(() => {
      marquerMessageEcoleLu(message.id);
    });
  };

  const supprimer = (message: MessageEcole) => {
    setSupprimes((prev) => new Set([...prev, message.id]));
    startTransition(() => {
      supprimerMessageEcole(message.id);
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
        {visibles.map((message) => {
          const nonLu = !message.lu && !lus.has(message.id);

          return (
            <div
              key={message.id}
              className={`flex items-start gap-1 rounded-lg border transition-colors ${
                nonLu ? 'border-primary/40 bg-primary/5' : 'hover:bg-muted/50'
              }`}
            >
              <button
                type="button"
                onClick={() => marquerLu(message)}
                className="min-w-0 flex-1 text-left px-3 py-2"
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
              <button
                type="button"
                aria-label="Supprimer le message"
                onClick={() => supprimer(message)}
                className="shrink-0 p-3 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
