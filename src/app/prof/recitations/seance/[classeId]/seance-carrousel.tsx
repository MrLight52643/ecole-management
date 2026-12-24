'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  creerRecitation,
  creerDevoirRecitation,
  modifierRecitation,
  supprimerDevoirRecitation,
  type EleveSeance,
  type NoteRecitation,
  type PlageSourate,
  type SeanceRecitation,
} from '@/lib/actions/recitations';
import {
  choisirPoemeSeance,
  getPoemeSeance,
  type EleveSeancePoeme,
  type SeancePoeme,
} from '@/lib/actions/poemes';
import type { SensPalier1 } from '@/lib/helpers/paliers-coran';
import {
  calculerPlageSuivante,
  dansSeptJours,
  resumePlage,
} from '@/lib/helpers/recitation-suivante';
import { dateLocale, formatDate } from '@/lib/utils/dates';
import { effacerPersistance, ecrirePersistance, lirePersistance } from '@/hooks/use-persisted-state';
import PlageEditor from './plage-editor';
import BlocPoemeSeance from './bloc-poeme-seance';
import { formaterNoteSur20, lireNoteSur20 } from '@/lib/utils/note-sur-20';

const SANS_POEME = 'aucun';

const NOTES: { value: NoteRecitation; label: string; couleur: string }[] = [
  { value: 'a_refaire', label: 'À refaire', couleur: 'bg-red-500 hover:bg-red-600' },
  { value: 'assez_bien', label: 'Assez bien', couleur: 'bg-orange-500 hover:bg-orange-600' },
  { value: 'bien', label: 'Bien', couleur: 'bg-yellow-500 hover:bg-yellow-600' },
  { value: 'tres_bien', label: 'Très bien', couleur: 'bg-blue-500 hover:bg-blue-600' },
  { value: 'excellent', label: 'Excellent', couleur: 'bg-green-500 hover:bg-green-600' },
];

const LIBELLE_NOTE = Object.fromEntries(NOTES.map((n) => [n.value, n.label]));

// Clé stable par plage : supprimer une plage ne doit pas décaler l'état des éditeurs
type PlageDevoir = { cle: string; plage: PlageSourate | null };

let compteurCles = 0;
const nouvelleCle = () => `plage-${++compteurCles}`;

// Une plage à réciter : une ligne de devoir attendu (ou la suite proposée), notée à part
type PlageRecitee = {
  cle: string;
  plage: PlageSourate | null;
  devoirId?: string;
  recitationId?: string;
  noteAvant?: NoteRecitation;
  note?: NoteRecitation;
  ignoree?: boolean;
};

type Saisie = {
  plages: PlageRecitee[];
  etape: number;
  remarque: string;
  noteSur20?: string;
  punitionType: 'petite' | 'grosse';
  punitionDescription: string;
  devoirs: PlageDevoir[];
  devoirTouche: boolean;
  devoirDate: string;
  sansDevoir: boolean;
};

// Récitations enregistrées pendant la séance (ou avant le chargement), gardées pour les corriger
type Faite = {
  recitations: { recitationId?: string; plage: PlageSourate; note: NoteRecitation }[];
  remarque: string;
  noteSur20?: string;
  devoirIds: string[];
  devoirs: PlageSourate[];
  devoirDate: string;
};

function plagesValides(devoirs: PlageDevoir[]): PlageSourate[] {
  return devoirs
    .map((d) => d.plage)
    .filter((plage): plage is PlageSourate => Boolean(plage && plage.sourateDebutNumero));
}

function plageDepuisLigne(ligne: {
  sourate_debut_numero: number;
  sourate_debut_nom: string;
  sourate_fin_numero: number;
  sourate_fin_nom: string;
  verset_debut: number;
  verset_fin: number;
}): PlageSourate {
  return {
    sourateDebutNumero: ligne.sourate_debut_numero,
    sourateDebutNom: ligne.sourate_debut_nom,
    sourateFinNumero: ligne.sourate_fin_numero,
    sourateFinNom: ligne.sourate_fin_nom,
    versetDebut: ligne.verset_debut,
    versetFin: ligne.verset_fin,
  };
}

// Révision : rien n'est proposé d'après la progression, le prof choisit ce qui est révisé
function plagesDepuisEleve(eleve: EleveSeance, revision: boolean): PlageRecitee[] {
  if (eleve.devoirs_attendus.length > 0) {
    return eleve.devoirs_attendus.map((devoir) => ({
      cle: nouvelleCle(),
      plage: plageDepuisLigne(devoir),
      devoirId: devoir.id,
    }));
  }

  const plage = eleve.progression && !revision
    ? calculerPlageSuivante(
        {
          sourateDebutNumero: eleve.progression.sourate_debut_numero,
          sourateFinNumero: eleve.progression.sourate_fin_numero,
          versetDebut: eleve.progression.dernier_verset_fin,
          versetFin: eleve.progression.dernier_verset_fin,
        },
        10,
        eleve.sens_palier1
      )
    : null;

  return [{ cle: nouvelleCle(), plage }];
}

// Prochaine plage ni notée ni ignorée, en partant de celle qui suit l'étape courante
function prochaineANoter(plages: PlageRecitee[], etape: number): number {
  for (let i = 1; i <= plages.length; i++) {
    const k = (etape + i) % plages.length;
    if (!plages[k].note && !plages[k].ignoree) return k;
  }
  return -1;
}

// Le devoir suivant reprend les plages à refaire, puis la suite de la dernière plage récitée si elle est acquise
function devoirDepuisPlages(plages: PlageRecitee[], sensPalier1: SensPalier1 | undefined, revision: boolean): PlageDevoir[] {
  if (revision) return [];
  const recitees = plages.filter((p) => !p.ignoree && p.plage && p.plage.sourateDebutNumero);
  const aRefaire = (p: PlageRecitee) => (p.note ?? p.noteAvant) === 'a_refaire';
  const devoirs: PlageDevoir[] = recitees
    .filter(aRefaire)
    .map((p, i) => ({ cle: `propose-refaire-${i}`, plage: p.plage }));
  const derniere = recitees[recitees.length - 1];
  const suivante = derniere && !aRefaire(derniere) ? calculerPlageSuivante(derniere.plage!, undefined, sensPalier1) : null;
  if (suivante) devoirs.push({ cle: 'propose', plage: suivante });
  return devoirs;
}

function saisieInitiale(eleve: EleveSeance, revision: boolean): Saisie {
  return {
    plages: eleve.id ? plagesDepuisEleve(eleve, revision) : [{ cle: nouvelleCle(), plage: null }],
    etape: 0,
    remarque: '',
    punitionType: 'petite',
    punitionDescription: '',
    devoirs: [],
    devoirTouche: false,
    devoirDate: dansSeptJours(),
    sansDevoir: false,
  };
}

function saisieDepuisFaite(faite: Faite): Saisie {
  return {
    plages: faite.recitations.map((r) => ({
      cle: nouvelleCle(),
      plage: r.plage,
      recitationId: r.recitationId,
      noteAvant: r.note,
    })),
    etape: 0,
    remarque: faite.remarque,
    noteSur20: faite.noteSur20,
    punitionType: 'petite',
    punitionDescription: '',
    devoirs: faite.devoirs.map((plage) => ({ cle: nouvelleCle(), plage })),
    devoirTouche: faite.devoirs.length > 0,
    devoirDate: faite.devoirDate,
    sansDevoir: faite.devoirs.length === 0,
  };
}

// Séance en cours conservée 5 min dans la session : un rafraîchissement reprend sur le même élève
type SeancePersistee = {
  notesInitiaux: string[];
  eleveId: string | null;
  saisie: Saisie;
  afficherTous: boolean;
  afficherNotes: boolean;
  passes: string[];
};

function faiteDepuisEleve(eleve: EleveSeance): Faite | null {
  if (eleve.recitations_du_jour.length === 0) return null;
  return {
    recitations: eleve.recitations_du_jour.map((r) => ({
      recitationId: r.id,
      plage: plageDepuisLigne(r),
      note: r.note,
    })),
    remarque: eleve.recitations_du_jour.find((r) => r.remarque)?.remarque ?? '',
    noteSur20: eleve.recitations_du_jour.find((r) => r.note_sur_20 != null)?.note_sur_20?.toString() ?? '',
    devoirIds: eleve.devoirs_donnes.map((d) => d.id),
    devoirs: eleve.devoirs_donnes.map(plageDepuisLigne),
    devoirDate: eleve.devoirs_donnes[0]?.date_prevue.slice(0, 10) ?? dansSeptJours(),
  };
}

// Avec eleveId : fiche d'un seul élève (fenêtre « Noter une récitation »), sans navigation de séance
export default function SeanceCarrousel({
  seance,
  eleveId: eleveFiche,
  onFermer,
}: {
  seance: SeanceRecitation;
  eleveId?: string;
  onFermer?: () => void;
}) {
  const router = useRouter();
  const revision = seance.type === 'revision';
  const base = revision ? '/prof/revisions' : '/prof/recitations';

  // Comme à l'appel : les élèves déjà notés au chargement sont masqués ; ceux notés pendant
  // la séance restent dans la liste pour ne pas décaler la navigation
  const [notesInitiaux, setNotesInitiaux] = useState(
    () => new Set(seance.eleves.filter((e) => e.recitations_du_jour.length > 0).map((e) => e.id))
  );
  const [afficherTous, setAfficherTous] = useState(false);
  const [afficherNotes, setAfficherNotes] = useState(false);
  const filtrer = (tous: boolean, notesVisibles: boolean) =>
    seance.eleves.filter((e) =>
      eleveFiche
        ? e.id === eleveFiche
        : (tous || e.presence_statut !== 'absent') && (notesVisibles || !notesInitiaux.has(e.id))
    );
  const eleves = filtrer(afficherTous, afficherNotes);

  const [index, setIndex] = useState(0);
  const eleve = eleves[index];

  const [saisie, setSaisie] = useState<Saisie>(() =>
    eleves[0] ? saisieInitiale(eleves[0], revision) : saisieInitiale({} as EleveSeance, revision)
  );
  const [faites, setFaites] = useState<Record<string, Faite>>(() =>
    Object.fromEntries(
      seance.eleves.flatMap((e) => {
        const faite = faiteDepuisEleve(e);
        return faite ? [[e.id, faite]] : [];
      })
    )
  );
  const majFaite = (eleveId: string, modif: Partial<Faite>) =>
    setFaites((precedent) =>
      precedent[eleveId]
        ? { ...precedent, [eleveId]: { ...precedent[eleveId], ...modif } }
        : precedent
    );
  const [passes, setPasses] = useState<string[]>([]);
  const [remarqueOuverte, setRemarqueOuverte] = useState(false);
  const [devoirOuvert, setDevoirOuvert] = useState(false);
  const [notePunition, setNotePunition] = useState(false);
  const [reprise, setReprise] = useState(false);
  const [debutToucher, setDebutToucher] = useState<{ x: number; y: number } | null>(null);
  const [confirmerPasser, setConfirmerPasser] = useState(false);
  // Plusieurs élèves passés d'affilée : pas de confirmation dans les 3 s qui suivent un passage
  const dernierPassageRef = useRef(0);

  const clePersistance = `seance:${revision ? 'revision:' : ''}${seance.classe.id}:${dateLocale()}${eleveFiche ? `:eleve:${eleveFiche}` : ''}`;
  const restaureRef = useRef(false);

  // Reprise après rafraîchissement : la liste d'élèves masqués d'origine est reprise telle quelle,
  // sinon ceux notés pendant la séance disparaîtraient et décaleraient la navigation
  useLayoutEffect(() => {
    const stockee = lirePersistance<SeancePersistee>(clePersistance);
    restaureRef.current = true;
    if (!stockee) return;
    const masques = new Set(stockee.notesInitiaux);
    const liste = seance.eleves.filter((e) =>
      eleveFiche
        ? e.id === eleveFiche
        : (stockee.afficherTous || e.presence_statut !== 'absent') &&
          (stockee.afficherNotes || !masques.has(e.id))
    );
    const position = stockee.eleveId ? liste.findIndex((e) => e.id === stockee.eleveId) : liste.length;
    setNotesInitiaux(masques);
    setAfficherTous(stockee.afficherTous);
    setAfficherNotes(stockee.afficherNotes);
    setPasses(stockee.passes);
    setIndex(position === -1 ? 0 : position);
    if (position !== -1 && stockee.eleveId) {
      // Nouvelles clés : le compteur repart de zéro au rechargement et créerait des doublons
      setSaisie({
        ...stockee.saisie,
        plages: stockee.saisie.plages.map((p) => ({ ...p, cle: nouvelleCle() })),
        devoirs: stockee.saisie.devoirs.map((d) => (d.cle === 'propose' ? d : { ...d, cle: nouvelleCle() })),
      });
    } else if (liste[0]) {
      setSaisie(saisieInitiale(liste[0], revision));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaureRef.current) return;
    ecrirePersistance(clePersistance, {
      notesInitiaux: [...notesInitiaux],
      eleveId: eleves[index]?.id ?? null,
      saisie,
      afficherTous,
      afficherNotes,
      passes,
    } satisfies SeancePersistee);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saisie, index, afficherTous, afficherNotes, passes, notesInitiaux]);

  // Poème choisi pour la classe : bloc affiché sur chaque élève, réglage mémorisé par classe
  const [poemeSeance, setPoemeSeance] = useState<SeancePoeme | null>(null);
  const chargerPoeme = () =>
    getPoemeSeance(seance.classe.id).then((res) => {
      if (res.success && res.data) setPoemeSeance(res.data);
    });
  useEffect(() => {
    chargerPoeme();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seance.classe.id]);

  const changerPoeme = async (valeur: string) => {
    const res = await choisirPoemeSeance(seance.classe.id, valeur === SANS_POEME ? null : valeur);
    if (!res.success) {
      toast.error(res.error || 'Erreur lors du changement de poème');
      return;
    }
    await chargerPoeme();
  };

  const majElevePoeme = (maj: EleveSeancePoeme) =>
    setPoemeSeance((p) => p && { ...p, eleves: p.eleves.map((e) => (e.id === maj.id ? maj : e)) });

  // La liste change : on reste sur le même élève plutôt que sur le même rang
  const changerFiltre = (tous: boolean, notesVisibles: boolean) => {
    const courant = eleves[index];
    const nouvelleListe = filtrer(tous, notesVisibles);
    const nouvelIndex = courant
      ? nouvelleListe.findIndex((e) => e.id === courant.id)
      : nouvelleListe.length;

    setAfficherTous(tous);
    setAfficherNotes(notesVisibles);
    setIndex(nouvelIndex === -1 ? 0 : nouvelIndex);
    const cible = nouvelleListe[nouvelIndex === -1 ? 0 : nouvelIndex];
    if (cible) setSaisie(saisieInitiale(cible, revision));
    setRemarqueOuverte(false);
    setDevoirOuvert(false);
    setNotePunition(false);
    setReprise(false);
  };

  const aller = (cible: number) => {
    const borne = Math.min(Math.max(cible, 0), eleves.length);
    setIndex(borne);
    if (eleves[borne]) setSaisie(saisieInitiale(eleves[borne], revision));
    setRemarqueOuverte(false);
    setDevoirOuvert(false);
    setNotePunition(false);
    setReprise(false);
  };

  // Le devoir de la prochaine séance suit la plage récitée tant que le prof n'y touche pas
  const devoirPropose: PlageDevoir[] = saisie.devoirTouche
    ? saisie.devoirs
    : devoirDepuisPlages(saisie.plages, eleve?.sens_palier1, revision);
  const devoirsAEnregistrer = saisie.sansDevoir ? [] : plagesValides(devoirPropose);

  // Toucher au devoir le fige : il ne suit plus la plage récitée
  const modifierDevoirs = (maj: (devoirs: PlageDevoir[]) => PlageDevoir[]) =>
    setSaisie((etat) => ({
      ...etat,
      devoirs: maj(etat.devoirTouche ? etat.devoirs : devoirDepuisPlages(etat.plages, eleve?.sens_palier1, revision)),
      devoirTouche: true,
    }));

  // Le prof peut réciter l'élève sur une plage supplémentaire, non prévue au devoir
  const ajouterPlage = () =>
    setSaisie((etat) => {
      const plages = [...etat.plages, { cle: nouvelleCle(), plage: null }];
      return { ...etat, plages, etape: plages.length - 1 };
    });

  const plageValide = (p: PlageRecitee): p is PlageRecitee & { plage: PlageSourate } =>
    Boolean(p.plage && p.plage.sourateDebutNumero);

  // Passe à la prochaine plage à noter ; quand il n'y en a plus, enregistre
  const avancer = (plages: PlageRecitee[]) => {
    const suivante = prochaineANoter(plages, saisie.etape);
    setNotePunition(false);

    if (suivante !== -1) {
      setSaisie((etat) => ({ ...etat, plages, etape: suivante }));
      return;
    }

    if (reprise) corriger(plages);
    else enregistrer(plages);
  };

  const noter = (note: NoteRecitation) => {
    const courante = saisie.plages[saisie.etape];
    if (!plageValide(courante)) {
      toast.error('Indiquez la plage récitée');
      return;
    }

    const plages = saisie.plages.map((p, i) =>
      i === saisie.etape ? { ...p, note, ignoree: false } : p
    );

    if (note === 'a_refaire' && !reprise && !notePunition) {
      setSaisie((etat) => ({ ...etat, plages }));
      setNotePunition(true);
      return;
    }

    avancer(plages);
  };

  const ignorer = () => {
    avancer(
      saisie.plages.map((p, i) =>
        i === saisie.etape ? { ...p, note: undefined, ignoree: true } : p
      )
    );
  };

  const fermerFiche = () => {
    effacerPersistance(clePersistance);
    onFermer?.();
  };

  const enregistrer = (plages: PlageRecitee[]) => {
    const notees = plages.filter(
      (p): p is PlageRecitee & { plage: PlageSourate; note: NoteRecitation } =>
        plageValide(p) && Boolean(p.note)
    );
    if (notees.length === 0) {
      if (eleveFiche) fermerFiche();
      else passer();
      return;
    }

    const eleveId = eleve.id;
    const prenom = eleve.prenom;
    const devoirs = saisie.sansDevoir
      ? []
      : plagesValides(saisie.devoirTouche ? saisie.devoirs : devoirDepuisPlages(plages, eleve.sens_palier1, revision));
    const devoirDate = saisie.devoirDate;
    const remarque = saisie.remarque.trim();
    const noteSur20 = seance.noteSur20 ? lireNoteSur20(saisie.noteSur20) : null;
    if (noteSur20 === 'invalide') {
      toast.error('La note doit être comprise entre 0 et 20');
      return;
    }
    const description = saisie.punitionDescription.trim();
    const punitionType = saisie.punitionType;
    const indexPunition = notees.findIndex((p) => p.note === 'a_refaire');

    // Passage immédiat à l'élève suivant : l'écriture se termine en arrière-plan
    setFaites((precedent) => ({
      ...precedent,
      [eleveId]: {
        recitations: notees.map((p) => ({ plage: p.plage, note: p.note })),
        remarque,
        noteSur20: noteSur20?.toString() ?? '',
        devoirIds: [],
        devoirs,
        devoirDate,
      },
    }));
    // Fiche seule : la fenêtre se ferme une fois l'écriture terminée, pour rafraîchir des listes à jour
    if (!eleveFiche) aller(index + 1);

    (async (): Promise<boolean> => {
      const enregistrees: Faite['recitations'] = [];

      for (const [i, p] of notees.entries()) {
        const result = await creerRecitation({
          eleveId,
          classeId: seance.classe.id,
          sourateDebutNumero: p.plage.sourateDebutNumero,
          sourateDebutNom: p.plage.sourateDebutNom,
          sourateFinNumero: p.plage.sourateFinNumero,
          sourateFinNom: p.plage.sourateFinNom,
          versetDebut: p.plage.versetDebut,
          versetFin: p.plage.versetFin,
          note: p.note,
          noteSur20,
          remarque: remarque || undefined,
          devoirId: p.devoirId,
          punition:
            i === indexPunition && description ? { type: punitionType, description } : undefined,
          type: seance.type,
        });

        if (!result.success || !result.data) {
          toast.error(
            `${prenom} (${resumePlage(p.plage)}) : ${result.error || 'enregistrement impossible'}`
          );
          continue;
        }

        enregistrees.push({ recitationId: result.data.id, plage: p.plage, note: p.note });
      }

      if (enregistrees.length === 0) {
        setFaites((precedent) => {
          const copie = { ...precedent };
          delete copie[eleveId];
          return copie;
        });
        return false;
      }

      majFaite(eleveId, { recitations: enregistrees });

      if (devoirs.length > 0) {
        const devoirResult = await creerDevoirRecitation({
          eleveId,
          classeId: seance.classe.id,
          plages: devoirs,
          datePrevue: devoirDate,
          type: seance.type,
        });
        if (!devoirResult.success) {
          majFaite(eleveId, { devoirs: [] });
          toast.error(`${prenom} : devoir non enregistré`);
        } else if (devoirResult.data) {
          majFaite(eleveId, { devoirIds: devoirResult.data.map((d) => d.id) });
        }
      }
      return true;
    })().then((ok) => {
      if (eleveFiche && ok) fermerFiche();
    });
  };

  const commencerCorrection = () => {
    const faite = faites[eleve.id];
    if (!faite) return;
    setSaisie(saisieDepuisFaite(faite));
    setRemarqueOuverte(Boolean(faite.remarque));
    setDevoirOuvert(false);
    setNotePunition(false);
    setReprise(true);
  };

  const corriger = async (plages: PlageRecitee[]) => {
    const eleveId = eleve.id;
    const prenom = eleve.prenom;
    const avant = faites[eleveId];
    if (!avant) return;

    const recitations = plages
      .filter((p): p is PlageRecitee & { plage: PlageSourate } => plageValide(p))
      .map((p) => ({
        recitationId: p.recitationId,
        plage: p.plage,
        note: p.note ?? p.noteAvant!,
      }));
    const remarque = saisie.remarque.trim();
    const noteSur20 = seance.noteSur20 ? lireNoteSur20(saisie.noteSur20) : null;
    if (noteSur20 === 'invalide') {
      toast.error('La note doit être comprise entre 0 et 20');
      return;
    }
    const devoirs = devoirsAEnregistrer;
    const devoirDate = saisie.devoirDate;
    const devoirChange =
      devoirs.map(resumePlage).join('|') !== avant.devoirs.map(resumePlage).join('|') ||
      (devoirs.length > 0 && devoirDate !== avant.devoirDate);

    majFaite(eleveId, { recitations, remarque, noteSur20: noteSur20?.toString() ?? '', devoirs, devoirDate });
    setReprise(false);

    for (const r of recitations) {
      const result = await modifierRecitation(r.recitationId!, {
        sourateDebutNumero: r.plage.sourateDebutNumero,
        sourateDebutNom: r.plage.sourateDebutNom,
        sourateFinNumero: r.plage.sourateFinNumero,
        sourateFinNom: r.plage.sourateFinNom,
        versetDebut: r.plage.versetDebut,
        versetFin: r.plage.versetFin,
        note: r.note,
        remarque,
        ...(seance.noteSur20 ? { noteSur20 } : {}),
      });
      if (!result.success) {
        toast.error(`${prenom} : ${result.error || 'correction impossible'}`);
        return;
      }
    }

    if (!devoirChange) return;

    for (const devoirId of avant.devoirIds) {
      const suppression = await supprimerDevoirRecitation(devoirId);
      if (!suppression.success) {
        toast.error(`${prenom} : ancien devoir non supprimé`);
        return;
      }
    }
    majFaite(eleveId, { devoirIds: [] });

    if (devoirs.length > 0) {
      const devoirResult = await creerDevoirRecitation({
        eleveId,
        classeId: seance.classe.id,
        plages: devoirs,
        datePrevue: devoirDate,
        type: seance.type,
      });
      if (!devoirResult.success) {
        majFaite(eleveId, { devoirs: [] });
        toast.error(`${prenom} : devoir non enregistré`);
      } else if (devoirResult.data) {
        majFaite(eleveId, { devoirIds: devoirResult.data.map((d) => d.id) });
      }
    }
  };

  const passer = () => {
    setPasses((precedent) =>
      precedent.includes(eleve.id) ? precedent : [...precedent, eleve.id]
    );
    aller(index + 1);
  };

  const passerConfirme = () => {
    dernierPassageRef.current = Date.now();
    passer();
  };

  const demanderPasser = () => {
    if (Date.now() - dernierPassageRef.current < 3000) passerConfirme();
    else setConfirmerPasser(true);
  };

  const quitter = () => {
    effacerPersistance(clePersistance);
    router.push(base);
    router.refresh();
  };

  const nombreNotes = eleves.filter((e) => faites[e.id]).length;

  if (eleveFiche && eleves.length === 0) {
    return <p className="text-center text-gray-600 py-6">Élève introuvable dans {seance.classe.nom}.</p>;
  }

  if (eleves.length === 0) {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-gray-600">
              Aucun élève à noter dans {seance.classe.nom} aujourd&apos;hui.
            </p>
            {!afficherTous && (
              <Button variant="outline" onClick={() => changerFiltre(true, afficherNotes)}>
                Afficher tous les élèves
              </Button>
            )}
            {!afficherNotes && notesInitiaux.size > 0 && (
              <Button variant="outline" onClick={() => changerFiltre(afficherTous, true)}>
                Afficher les élèves déjà notés ({notesInitiaux.size})
              </Button>
            )}
          </CardContent>
        </Card>
        <Button asChild variant="outline">
          <Link href={base}>Retour</Link>
        </Button>
      </div>
    );
  }

  // Fin de séance (la fiche seule se ferme avant d'y arriver)
  if (eleveFiche && index >= eleves.length) return null;
  if (index >= eleves.length) {
    const restants = eleves.filter((e) => !faites[e.id]);

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        <Card>
          <CardContent className="py-10 text-center space-y-6">
            <div>
              <p className="text-4xl font-bold text-green-600">{nombreNotes}</p>
              <p className="text-gray-600">
                élève{nombreNotes > 1 ? 's' : ''} noté{nombreNotes > 1 ? 's' : ''} sur {eleves.length}
              </p>
            </div>

            {restants.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  Non noté{restants.length > 1 ? 's' : ''} : {restants.map((e) => e.prenom).join(', ')}
                </p>
                <Button
                  variant="outline"
                  onClick={() => aller(eleves.findIndex((e) => !faites[e.id]))}
                >
                  Reprendre les élèves restants
                </Button>
              </div>
            )}

            <Button size="lg" className="w-full" onClick={quitter}>
              Terminer la séance
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const faite = faites[eleve.id];
  const dejaNote = Boolean(faite);
  const courante = saisie.plages[saisie.etape];

  const elevePoeme = poemeSeance?.eleves.find((e) => e.id === eleve.id);
  const blocPoeme = poemeSeance?.poeme && elevePoeme && (
    <BlocPoemeSeance key={eleve.id} poeme={poemeSeance.poeme} eleve={elevePoeme} onMaj={majElevePoeme} noteSur20={seance.noteSur20} />
  );

  return (
    <div
      className="max-w-2xl mx-auto"
      onTouchStart={(e) =>
        setDebutToucher({ x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY })
      }
      onTouchEnd={(e) => {
        if (debutToucher === null || eleveFiche) return;
        const deltaX = e.changedTouches[0].clientX - debutToucher.x;
        const deltaY = e.changedTouches[0].clientY - debutToucher.y;
        // Un défilement vertical qui dévie sur le côté ne doit pas changer d'élève
        if (Math.abs(deltaX) > 80 && Math.abs(deltaX) > 2 * Math.abs(deltaY)) {
          aller(deltaX < 0 ? index + 1 : index - 1);
        }
        setDebutToucher(null);
      }}
    >
      {/* Barre de séance */}
      {!eleveFiche && (
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-background border-b border-border mb-4">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={quitter}>
            <X className="h-4 w-4 mr-1" />
            Quitter
          </Button>
          <span className="text-sm font-medium truncate">
            {revision && 'Révision · '}{seance.classe.nom}
          </span>
          <span className="relative flex items-center gap-0.5 text-sm text-gray-500 flex-shrink-0">
            {index + 1} / {eleves.length}
            <ChevronDown className="h-3 w-3 opacity-60" />
            <select
              aria-label="Choisir un élève"
              className="absolute inset-0 opacity-0 cursor-pointer"
              value={index}
              onChange={(e) => aller(Number(e.target.value))}
            >
              {eleves.map((e, i) => (
                <option key={e.id} value={i}>
                  {faites[e.id] ? '✓ ' : ''}
                  {e.prenom} {e.nom}
                </option>
              ))}
            </select>
          </span>
        </div>
        <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full mt-2 overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all"
            style={{ width: `${(nombreNotes / eleves.length) * 100}%` }}
          />
        </div>
        {poemeSeance && poemeSeance.poemes.length > 0 && (
          <div className="mt-2 flex items-center justify-center gap-2">
            <Label htmlFor="poeme-seance" className="text-sm">
              Poème
            </Label>
            <select
              id="poeme-seance"
              className="h-8 max-w-[14rem] rounded-md border border-input bg-background px-2 text-sm"
              value={poemeSeance.poeme?.id ?? SANS_POEME}
              onChange={(e) => changerPoeme(e.target.value)}
            >
              <option value={SANS_POEME}>Aucun</option>
              {poemeSeance.poemes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titre}
                </option>
              ))}
            </select>
          </div>
        )}
        {notesInitiaux.size > 0 && (
          <div className="mt-2 flex items-center justify-center gap-2">
            <Switch
              id="afficher-notes"
              checked={afficherNotes}
              onCheckedChange={(valeur) => changerFiltre(afficherTous, valeur)}
            />
            <Label htmlFor="afficher-notes" className="text-sm cursor-pointer">
              Afficher les élèves déjà notés ({notesInitiaux.size})
            </Label>
          </div>
        )}
      </div>
      )}

      <Card>
        <CardContent className="p-5 space-y-5">
          {/* Élève */}
          <div className="text-center space-y-1">
            <p className="text-2xl font-bold">
              {eleve.prenom} {eleve.nom}
            </p>
            {eleve.presence_statut === 'retard' && <Badge variant="secondary">En retard</Badge>}
            {eleve.presence_statut === 'absent' && <Badge variant="destructive">Absent</Badge>}
          </div>

          {faite && !reprise ? (
            <div className="text-center space-y-4 py-4">
              <div className="space-y-1">
                <p className="text-sm text-gray-500">Déjà noté aujourd&apos;hui</p>
                {faite.recitations.map((r, i) => (
                  <p key={i}>
                    <span className="text-xl font-semibold">{LIBELLE_NOTE[r.note]}</span>
                    <span className="text-sm text-gray-600"> · {resumePlage(r.plage)}</span>
                  </p>
                ))}
                {faite.noteSur20 && (
                  <p className="text-lg font-semibold">{formaterNoteSur20(faite.noteSur20)}</p>
                )}
                {faite.remarque && (
                  <p className="text-sm text-gray-500 italic">{faite.remarque}</p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  Prochaine séance :{' '}
                  {faite.devoirs.length > 0
                    ? faite.devoirs.map(resumePlage).join(' + ')
                    : 'pas de devoir'}
                </p>
              </div>
              {faite.recitations.every((r) => r.recitationId) && (
                <Button variant="outline" onClick={commencerCorrection}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Corriger
                </Button>
              )}
              {blocPoeme}
            </div>
          ) : (
            <>
              {/* Dernière séance, en lecture seule : évite de quitter le carrousel pour la retrouver */}
              {eleve.derniere_recitation.length > 0 && (
                <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
                  <p className="text-xs text-gray-500">
                    {revision ? 'Dernière révision' : 'Dernière récitation'} · {formatDate(eleve.derniere_recitation[0].date_recitation)}
                  </p>
                  {eleve.derniere_recitation.map((r) => (
                    <p key={r.id}>
                      {resumePlage(plageDepuisLigne(r))}
                      <span className="text-gray-600"> · {LIBELLE_NOTE[r.note]}</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Plages à réciter : une note par plage, + possibilité d'en rajouter */}
              {!reprise && (
                <div className="flex flex-wrap items-center gap-2">
                  {saisie.plages.length > 1 &&
                    saisie.plages.map((p, i) => (
                      <button
                        key={p.cle}
                        type="button"
                        onClick={() => {
                          setSaisie((etat) => ({ ...etat, etape: i }));
                        }}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          i === saisie.etape
                            ? 'border-primary bg-primary/10 font-medium'
                            : 'border-border text-gray-600'
                        }`}
                      >
                        {p.plage && p.plage.sourateDebutNumero ? resumePlage(p.plage) : '?'} :{' '}
                        {p.note ?? p.noteAvant
                          ? LIBELLE_NOTE[(p.note ?? p.noteAvant)!]
                          : p.ignoree
                            ? revision ? 'pas révisée' : 'pas récitée'
                            : 'à noter'}
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={ajouterPlage}
                    className="rounded-full border border-dashed border-border px-3 py-1 text-xs text-gray-500 hover:border-primary hover:text-primary flex items-center gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Ajouter une plage
                  </button>
                </div>
              )}

              {/* Plage récitée */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">
                      {reprise
                        ? revision ? 'Plage révisée' : 'Plage récitée'
                        : courante.devoirId
                          ? 'Devoir attendu'
                          : revision ? 'Plage à réviser' : 'Suite proposée'}
                      {saisie.plages.length > 1 &&
                        ` · plage ${saisie.etape + 1}/${saisie.plages.length}`}
                    </p>
                    <p className="font-semibold truncate">
                      {courante.plage && courante.plage.sourateDebutNumero
                        ? resumePlage(courante.plage)
                        : 'Aucune plage — à renseigner'}
                    </p>
                  </div>
                </div>

                <PlageEditor
                  key={courante.cle}
                  plage={courante.plage}
                  onChange={(plage) =>
                    setSaisie((etat) => ({
                      ...etat,
                      plages: etat.plages.map((p, i) => (i === etat.etape ? { ...p, plage } : p)),
                    }))
                  }
                />
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {NOTES.map((note) => (
                    <Button
                      key={note.value}
                      className={`h-11 text-sm text-white ${note.couleur} ${
                        note.value === 'a_refaire' ? 'col-span-2' : ''
                      } ${
                        reprise && courante.noteAvant === note.value
                          ? 'ring-4 ring-offset-2 ring-gray-400'
                          : ''
                      }`}
                      onClick={() => noter(note.value)}
                    >
                      {note.label}
                    </Button>
                  ))}
                </div>
                {!reprise && saisie.plages.length > 1 && (
                  <Button variant="ghost" className="w-full" onClick={ignorer}>
                    {revision ? 'Pas révisée' : 'Pas récitée'}
                  </Button>
                )}
                {reprise && (
                  <Button variant="ghost" className="w-full" onClick={() => aller(index)}>
                    Annuler la correction
                  </Button>
                )}
              </div>

              {/* Punition : proposée seulement sur "à refaire", jamais imposée */}
              {notePunition && (
                <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/10 dark:border-red-900 p-3 space-y-3">
                  <p className="text-sm font-medium text-red-900 dark:text-red-300">
                    Punition (facultatif)
                  </p>
                  <div className="flex gap-2">
                    {(['petite', 'grosse'] as const).map((type) => (
                      <Button
                        key={type}
                        variant={saisie.punitionType === type ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setSaisie((etat) => ({ ...etat, punitionType: type }))}
                      >
                        {type === 'petite' ? 'Petite' : 'Grosse'}
                      </Button>
                    ))}
                  </div>
                  <Textarea
                    value={saisie.punitionDescription}
                    onChange={(e) =>
                      setSaisie((etat) => ({ ...etat, punitionDescription: e.target.value }))
                    }
                    placeholder="Ce que l'élève doit faire"
                    rows={2}
                  />
                  <Button
                    className="w-full h-11 bg-red-500 hover:bg-red-600 text-white"
                    onClick={() => avancer(saisie.plages)}
                  >
                    {prochaineANoter(saisie.plages, saisie.etape) === -1
                      ? 'Enregistrer et suivant'
                      : 'Plage suivante'}
                  </Button>
                </div>
              )}

              {seance.noteSur20 && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="note-sur-20" className="shrink-0">Note</Label>
                  <Input
                    id="note-sur-20"
                    inputMode="decimal"
                    className="w-24"
                    placeholder="—"
                    value={saisie.noteSur20 ?? ''}
                    onChange={(e) => setSaisie((etat) => ({ ...etat, noteSur20: e.target.value }))}
                  />
                  <span className="text-sm text-gray-500">/ 20</span>
                </div>
              )}

              {/* Remarque */}
              {remarqueOuverte ? (
                <Textarea
                  value={saisie.remarque}
                  onChange={(e) => setSaisie((etat) => ({ ...etat, remarque: e.target.value }))}
                  placeholder={revision ? 'Remarque sur la révision' : 'Remarque sur la récitation'}
                  rows={2}
                />
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-gray-500"
                  onClick={() => setRemarqueOuverte(true)}
                >
                  + Remarque
                </Button>
              )}

              {blocPoeme}

              {/* Devoir de la prochaine séance : replié par défaut, le bouton "Aucun devoir" reste visible */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="flex items-center gap-2 min-w-0 text-left flex-1"
                    onClick={() => setDevoirOuvert((v) => !v)}
                  >
                    {devoirOuvert ? (
                      <ChevronDown className="h-4 w-4 flex-shrink-0 text-gray-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 flex-shrink-0 text-gray-400" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-gray-500">Prochaine séance</p>
                      <p className="text-sm font-medium truncate">
                        {saisie.sansDevoir
                          ? 'Pas de devoir'
                          : devoirsAEnregistrer.length > 0
                            ? devoirsAEnregistrer.map(resumePlage).join(' + ')
                            : 'Aucun devoir proposé'}
                      </p>
                    </div>
                  </button>
                  <Button
                    type="button"
                    variant={saisie.sansDevoir ? 'default' : 'outline'}
                    size="sm"
                    className="flex-shrink-0"
                    onClick={() =>
                      setSaisie((etat) => ({ ...etat, sansDevoir: !etat.sansDevoir }))
                    }
                  >
                    {saisie.sansDevoir ? 'Rétablir devoir' : 'Aucun devoir'}
                  </Button>
                </div>

                {devoirOuvert && !saisie.sansDevoir && (
                  <div className="space-y-3">
                    {devoirPropose.map((devoir, i) => (
                      <div key={devoir.cle} className="space-y-1">
                        {devoirPropose.length > 1 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">Plage {i + 1}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                modifierDevoirs((devoirs) => devoirs.filter((d) => d.cle !== devoir.cle))
                              }
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                        <PlageEditor
                          plage={devoir.plage}
                          onChange={(plage) =>
                            modifierDevoirs((devoirs) =>
                              devoirs.map((d) => (d.cle === devoir.cle ? { ...d, plage } : d))
                            )
                          }
                        />
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        modifierDevoirs((devoirs) => [...devoirs, { cle: nouvelleCle(), plage: null }])
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Ajouter une plage
                    </Button>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-gray-500">Date prévue</Label>
                      <Input
                        type="date"
                        value={saisie.devoirDate}
                        onChange={(e) =>
                          setSaisie((etat) => ({ ...etat, devoirDate: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      {!eleveFiche && (
      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-background border-t border-border mt-4 flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => aller(index - 1)} disabled={index === 0}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Précédent
        </Button>

        {!afficherTous && (
          <Button variant="ghost" size="sm" onClick={() => changerFiltre(true, afficherNotes)}>
            Tous les élèves
          </Button>
        )}

        <Button variant="outline" onClick={dejaNote ? () => aller(index + 1) : demanderPasser}>
          {dejaNote ? (
            <>
              Suivant
              <ArrowRight className="h-4 w-4 ml-1" />
            </>
          ) : (
            <>
              Passer
              <ArrowRight className="h-4 w-4 ml-1" />
            </>
          )}
        </Button>
      </div>
      )}

      <AlertDialog open={confirmerPasser} onOpenChange={setConfirmerPasser}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Passer {eleve.prenom} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Aucune {revision ? 'révision' : 'récitation'} ne sera enregistrée pour cet élève.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={passerConfirme}>Passer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {!eleveFiche && passes.length > 0 && index >= eleves.length - 1 && (
        <p className="text-xs text-gray-500 text-center mt-2 flex items-center justify-center gap-1">
          <Check className="h-3 w-3" />
          {passes.length} élève{passes.length > 1 ? 's' : ''} passé{passes.length > 1 ? 's' : ''}
        </p>
      )}
    </div>
  );
}
