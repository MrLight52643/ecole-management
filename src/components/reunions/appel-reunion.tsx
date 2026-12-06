'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LiveKitRoom,
  VideoConference,
  useLocalParticipant,
  useParticipantAttribute,
  useParticipants,
} from '@livekit/components-react';
import { DisconnectReason, RoomEvent, Track, type Participant } from 'livekit-client';
import '@livekit/components-styles';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import {
  baisserMain,
  couperMicroParticipant,
  exclureParticipant,
  type AppelReunion as Appel,
} from '@/lib/actions/reunions';
import { ArrowLeft, Hand, Mic, MicOff, UserX, Users } from 'lucide-react';

const MAIN_LEVEE = 'main_levee';

const evenementsParticipants = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.ParticipantAttributesChanged,
  RoomEvent.TrackPublished,
  RoomEvent.TrackUnpublished,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
];

const aLaMainLevee = (participant: Participant) => participant.attributes[MAIN_LEVEE] === '1';

/**
 * Bouton « Lever la main » des parents
 */
function BoutonMainLevee() {
  const { localParticipant } = useLocalParticipant();
  const levee = useParticipantAttribute(MAIN_LEVEE, { participant: localParticipant }) === '1';

  return (
    <Button
      size="sm"
      variant={levee ? 'default' : 'secondary'}
      className={levee ? 'bg-amber-500 text-white hover:bg-amber-600' : undefined}
      onClick={() => localParticipant.setAttributes({ [MAIN_LEVEE]: levee ? '' : '1' })}
    >
      <Hand className="mr-2 h-4 w-4" />
      {levee ? 'Baisser la main' : 'Lever la main'}
    </Button>
  );
}

/**
 * Panneau du prof : présents, mains levées, micros, exclusion
 */
function PanneauParticipants({ reunionId }: { reunionId: string }) {
  const participants = useParticipants({ updateOnlyOn: evenementsParticipants });
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const mainsConnues = useRef<Set<string>>(new Set());

  // Notifier le prof à chaque nouvelle main levée
  useEffect(() => {
    const mains = new Set(participants.filter(aLaMainLevee).map((p) => p.identity));
    mains.forEach((identite) => {
      if (!mainsConnues.current.has(identite)) {
        const participant = participants.find((p) => p.identity === identite)!;
        toast({ title: `${participant.name || identite} lève la main` });
      }
    });
    mainsConnues.current = mains;
  }, [participants, toast]);

  const executer = (actions: (() => Promise<{ success: boolean; error?: string }>)[], succes: string) => {
    startTransition(async () => {
      const resultats = await Promise.all(actions.map((action) => action()));
      const echec = resultats.find((r) => !r.success);
      if (echec) {
        toast({ title: 'Erreur', description: echec.error, variant: 'destructive' });
      } else {
        toast({ title: succes });
      }
    });
  };

  const distants = participants.filter((p) => !p.isLocal);
  const trie = [...participants].sort((a, b) => Number(aLaMainLevee(b)) - Number(aLaMainLevee(a)));
  const microsOuverts = distants
    .map((p) => ({ p, micro: p.getTrackPublication(Track.Source.Microphone) }))
    .filter(({ micro }) => micro && !micro.isMuted);

  return (
    <aside className="flex max-h-56 flex-col border-t border-white/10 md:max-h-none md:w-72 md:border-l md:border-t-0">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4" />
          Présents ({participants.length})
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={isPending || microsOuverts.length === 0}
          onClick={() =>
            executer(
              microsOuverts.map(({ p, micro }) => () => couperMicroParticipant(reunionId, p.identity, micro!.trackSid)),
              'Micros coupés'
            )
          }
        >
          <MicOff className="mr-2 h-4 w-4" />
          Tout couper
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {trie.map((participant) => {
          const micro = participant.getTrackPublication(Track.Source.Microphone);
          const nom = participant.name || participant.identity;
          const main = aLaMainLevee(participant);

          return (
            <div
              key={participant.identity}
              className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 ${main ? 'bg-amber-500/20' : ''}`}
            >
              <span className="flex min-w-0 items-center gap-2 text-sm">
                {main && <Hand className="h-4 w-4 shrink-0 text-amber-400" />}
                <span className="truncate">
                  {nom}
                  {participant.isLocal && ' (vous)'}
                </span>
                {participant.isMicrophoneEnabled ? (
                  <Mic className="h-3.5 w-3.5 shrink-0 text-green-400" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 shrink-0 text-red-400" />
                )}
              </span>

              {!participant.isLocal && (
                <div className="flex shrink-0 gap-1">
                  {main && (
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8"
                      title="Baisser la main"
                      disabled={isPending}
                      onClick={() => executer([() => baisserMain(reunionId, participant.identity)], `Main de ${nom} baissée`)}
                    >
                      <Hand className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="secondary"
                    className="h-8 w-8"
                    title="Couper le micro"
                    disabled={isPending || !micro || micro.isMuted}
                    onClick={() =>
                      executer(
                        [() => couperMicroParticipant(reunionId, participant.identity, micro!.trackSid)],
                        `Micro de ${nom} coupé`
                      )
                    }
                  >
                    <MicOff className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="destructive"
                    className="h-8 w-8"
                    title="Exclure"
                    disabled={isPending}
                    onClick={() =>
                      executer([() => exclureParticipant(reunionId, participant.identity)], `${nom} exclu de l'appel`)
                    }
                  >
                    <UserX className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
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
            // L'appel est ouvert dans un onglet dédié : le fermer, sinon revenir aux réunions
            window.close();
            router.push(retour);
          }
        }}
      >
        <div className="flex h-full flex-col md:flex-row">
          <div className="relative min-h-0 flex-1">
            {!appel.estProf && (
              <div className="absolute right-3 top-3 z-10">
                <BoutonMainLevee />
              </div>
            )}
            <VideoConference />
          </div>
          {appel.estProf && <PanneauParticipants reunionId={reunionId} />}
        </div>
      </LiveKitRoom>
    </div>
  );
}
