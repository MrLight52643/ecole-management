'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CarouselLayout,
  Chat,
  ConnectionStateToast,
  ControlBar,
  FocusLayout,
  FocusLayoutContainer,
  GridLayout,
  LayoutContextProvider,
  LiveKitRoom,
  ParticipantTile,
  PreJoin,
  RoomAudioRenderer,
  isTrackReference,
  useCreateLayoutContext,
  useLocalParticipant,
  useParticipantAttribute,
  useParticipants,
  usePinnedTracks,
  useTracks,
  type LocalUserChoices,
  type TrackReferenceOrPlaceholder,
} from '@livekit/components-react';
import {
  DisconnectReason,
  RoomEvent,
  Track,
  VideoPresets,
  type Participant,
  type RoomOptions,
} from 'livekit-client';
import '@livekit/components-styles';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  baisserMain,
  couperMicroParticipant,
  exclureParticipant,
  type AppelReunion as Appel,
} from '@/lib/actions/reunions';
import { Hand, Mic, MicOff, UserX, Users, X } from 'lucide-react';

const MAIN_LEVEE = 'main_levee';

// Caméra en 1080p et VP9 (plus net que VP8 à débit égal, repli VP8 si non supporté).
// adaptiveStream/dynacast : chacun reçoit la qualité adaptée à sa vignette et à sa connexion.
const optionsSalle: RoomOptions = {
  adaptiveStream: true,
  dynacast: true,
  videoCaptureDefaults: { resolution: VideoPresets.h1080.resolution },
  publishDefaults: {
    videoCodec: 'vp9',
    backupCodec: true,
    videoEncoding: { maxBitrate: 3_000_000, maxFramerate: 30 },
  },
};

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
      variant="secondary"
      className={`h-11 rounded-full px-4 ${levee ? 'bg-amber-500 text-white hover:bg-amber-600' : ''}`}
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
function PanneauParticipants({
  reunionId,
  ouvert,
  onFermer,
}: {
  reunionId: string;
  ouvert: boolean;
  onFermer: () => void;
}) {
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
    <aside
      className={`absolute inset-0 z-20 flex-col bg-[#1e1e1e] md:static md:m-3 md:w-80 md:rounded-xl ${ouvert ? 'flex' : 'hidden'}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4" />
          Présents ({participants.length})
        </span>
        <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10" title="Fermer" onClick={onFermer}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="border-b border-white/10 p-3">
        <Button
          className="w-full"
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
          Couper tous les micros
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

function memePiste(a: TrackReferenceOrPlaceholder, b?: TrackReferenceOrPlaceholder) {
  return !!b && a.participant.identity === b.participant.identity && a.source === b.source;
}

/**
 * Scène, panneaux et barre de commandes, à la manière de Google Meet
 */
function Salle({ reunionId, titre, estProf }: { reunionId: string; titre: string; estProf: boolean }) {
  const layoutContext = useCreateLayoutContext();
  const [chatOuvert, setChatOuvert] = useState(false);
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const participants = useParticipants({ updateOnlyOn: evenementsParticipants });
  const mainsLevees = participants.filter(aLaMainLevee).length;

  const pistes = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false }
  );
  const partages = pistes
    .filter(isTrackReference)
    .filter((piste) => piste.publication.source === Track.Source.ScreenShare);
  const epingle = usePinnedTracks(layoutContext)?.[0];
  // Un partage d'écran passe au premier plan, sauf si une autre vidéo est épinglée
  const focus = epingle ?? partages[0];
  const autres = pistes.filter((piste) => !memePiste(piste, focus));

  return (
    <LayoutContextProvider value={layoutContext} onWidgetChange={(etat) => setChatOuvert(etat.showChat)}>
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3">
          <h1 className="truncate text-base font-medium">{titre}</h1>
          <span className="flex shrink-0 items-center gap-1.5 text-sm text-gray-300">
            <Users className="h-4 w-4" />
            {participants.length}
          </span>
        </header>

        <main className="relative flex min-h-0 flex-1">
          <div className="min-w-0 flex-1">
            {focus ? (
              <div className="lk-focus-layout-wrapper h-full">
                <FocusLayoutContainer>
                  <CarouselLayout tracks={autres}>
                    <ParticipantTile />
                  </CarouselLayout>
                  <FocusLayout trackRef={focus} />
                </FocusLayoutContainer>
              </div>
            ) : (
              <div className="lk-grid-layout-wrapper h-full">
                <GridLayout tracks={pistes}>
                  <ParticipantTile />
                </GridLayout>
              </div>
            )}
          </div>

          <Chat
            className="lk-chat absolute inset-0 z-20 md:static md:m-3 md:w-80 md:rounded-xl"
            style={{ display: chatOuvert ? 'grid' : 'none' }}
          />
          {estProf && (
            <PanneauParticipants reunionId={reunionId} ouvert={panneauOuvert} onFermer={() => setPanneauOuvert(false)} />
          )}
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-2 px-2 pb-2">
          <ControlBar variation="minimal" controls={{ chat: true, settings: false }} />
          {estProf ? (
            <Button
              variant="secondary"
              className={`relative h-11 rounded-full px-4 ${panneauOuvert ? 'bg-blue-200 text-blue-900 hover:bg-blue-300' : ''}`}
              title="Participants"
              onClick={() => setPanneauOuvert((o) => !o)}
            >
              <Users className="h-5 w-5" />
              {mainsLevees > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-xs text-white">
                  {mainsLevees}
                </span>
              )}
            </Button>
          ) : (
            <BoutonMainLevee />
          )}
        </footer>
      </div>
      <RoomAudioRenderer />
      <ConnectionStateToast />
    </LayoutContextProvider>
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
  const { toast } = useToast();
  const [exclu, setExclu] = useState(false);
  const [choix, setChoix] = useState<LocalUserChoices | null>(null);

  // Onglet dédié : le fermer, sinon revenir aux réunions
  const quitter = () => {
    window.close();
    router.push(retour);
  };

  if (exclu) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-gray-300">Le professeur vous a retiré de l&apos;appel.</p>
        <Button variant="secondary" onClick={quitter}>
          Fermer
        </Button>
      </div>
    );
  }

  // Avant-appel : micro et caméra coupés par défaut, l'autorisation n'est demandée qu'au clic
  if (!choix) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-4" data-lk-theme="default">
        <h1 className="text-center text-xl font-medium">{appel.titre}</h1>
        <PreJoin
          className="w-full max-w-xl [&_#username]:hidden"
          defaults={{ audioEnabled: false, videoEnabled: false }}
          persistUserChoices={false}
          // Le nom affiché vient du jeton : le champ masqué ne doit pas bloquer « Participer »
          onValidate={() => true}
          joinLabel="Participer"
          micLabel="Micro"
          camLabel="Caméra"
          onSubmit={setChoix}
          onError={(error) =>
            toast({
              title: 'Micro ou caméra inaccessible',
              description: error.message,
              variant: 'destructive',
            })
          }
        />
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={appel.serverUrl}
      token={appel.token}
      connect
      audio={choix.audioEnabled ? { deviceId: choix.audioDeviceId } : false}
      video={
        choix.videoEnabled
          ? { deviceId: choix.videoDeviceId, resolution: VideoPresets.h1080.resolution }
          : false
      }
      options={optionsSalle}
      data-lk-theme="default"
      className="h-full"
      style={{ background: '#111' }}
      onDisconnected={(reason) => {
        if (reason === DisconnectReason.PARTICIPANT_REMOVED) {
          setExclu(true);
        } else {
          quitter();
        }
      }}
    >
      <Salle reunionId={reunionId} titre={appel.titre} estProf={appel.estProf} />
    </LiveKitRoom>
  );
}
