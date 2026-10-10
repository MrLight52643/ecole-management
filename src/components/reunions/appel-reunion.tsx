'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LiveKitRoom, VideoConference, useRemoteParticipants } from '@livekit/components-react';
import { DisconnectReason, Track } from 'livekit-client';
import '@livekit/components-styles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import {
  couperMicroParticipant,
  exclureParticipant,
  type AppelReunion as Appel,
} from '@/lib/actions/reunions';
import { ArrowLeft, MicOff, UserX } from 'lucide-react';

/**
 * Commandes du prof sur les autres participants : couper le micro, exclure
 */
function GestionParticipants({ reunionId }: { reunionId: string }) {
  const participants = useRemoteParticipants();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  if (participants.length === 0) {
    return null;
  }

  const executer = (action: () => Promise<{ success: boolean; error?: string }>, succes: string) => {
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        toast({ title: succes });
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
    });
  };

  return (
    <div className="max-h-40 space-y-2 overflow-y-auto border-t border-white/10 p-3">
      {participants.map((participant) => {
        const micro = participant.getTrackPublication(Track.Source.Microphone);
        const nom = participant.name || participant.identity;

        return (
          <div key={participant.identity} className="flex items-center justify-between gap-2">
            <span className="truncate text-sm">{nom}</span>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={isPending || !micro || micro.isMuted}
                onClick={() =>
                  executer(
                    () => couperMicroParticipant(reunionId, participant.identity, micro!.trackSid),
                    `Micro de ${nom} coupé`
                  )
                }
              >
                <MicOff className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Couper le micro</span>
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={isPending}
                onClick={() =>
                  executer(() => exclureParticipant(reunionId, participant.identity), `${nom} exclu de l'appel`)
                }
              >
                <UserX className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Exclure</span>
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AppelReunion({
  reunionId,
  appel,
  retour,
}: {
  reunionId: string;
  appel: Appel;
  retour: string;
}) {
  const router = useRouter();
  const [exclu, setExclu] = useState(false);

  if (exclu) {
    return (
      <Card>
        <CardContent className="space-y-4 py-12 text-center">
          <p className="text-gray-600">Le professeur vous a retiré de l&apos;appel.</p>
          <Link href={retour}>
            <Button variant="outline">Retour aux réunions</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Link href={retour}>
          <Button variant="ghost" size="icon" aria-label="Retour">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="truncate text-xl font-bold">{appel.titre}</h1>
      </div>

      <LiveKitRoom
        serverUrl={appel.serverUrl}
        token={appel.token}
        connect
        audio
        video
        data-lk-theme="default"
        className="h-[75dvh] overflow-hidden rounded-lg"
        onDisconnected={(reason) => {
          if (reason === DisconnectReason.PARTICIPANT_REMOVED) {
            setExclu(true);
          } else {
            router.push(retour);
          }
        }}
      >
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1">
            <VideoConference />
          </div>
          {appel.estProf && <GestionParticipants reunionId={reunionId} />}
        </div>
      </LiveKitRoom>
    </div>
  );
}
