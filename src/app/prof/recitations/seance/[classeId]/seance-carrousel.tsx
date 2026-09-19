'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  calculerPlageSuivante,
  dansSeptJours,
  resumePlage,
} from '@/lib/helpers/recitation-suivante';
import PlageEditor from './plage-editor';

const NOTES: { value: NoteRecitation; label: string; couleur: string }[] = [
  { value: 'a_refaire', label: 'À refaire', couleur: 'bg-red-500 hover:bg-red-600' },
  { value: 'assez_bien', label: 'Assez bien', couleur: 'bg-orange-500 hover:bg-orange-600' },
  { value: 'bien', label: 'Bien', couleur: 'bg-yellow-500 hover:bg-yellow-600' },
  { value: 'tres_bien', label: 'Très bien', couleur: 'bg-blue-500 hover:bg-blue-600' },
  { value: 'excellent', label: 'Excellent', couleur: 'bg-green-500 hover:bg-green-600' },
];

const LIBELLE_NOTE = Object.fromEntries(NOTES.map((n) => [n.value, n.label]));

// Clé stable par plage du devoir : supprimer une plage ne doit pas décaler l'état des éditeurs
type PlageDevoir = { cle: string; plage: PlageSourate | null };

let compteurCles = 0;
const nouvelleCle = () => `plage-${++compteurCles}`;

type Saisie = {
  plage: PlageSourate | null;
  remarque: string;
  punitionType: 'petite' | 'grosse';
  punitionDescription: string;
  devoirs: PlageDevoir[];
  devoirTouche: boolean;
  devoirDate: string;
  sansDevoir: boolean;
};

// Récitation enregistrée pendant la séance (ou avant le chargement), gardée pour la corriger
type Faite = {
  note: NoteRecitation;
  recitationId?: string;
  plage: PlageSourate;
  remarque: string;
  devoirIds: string[];
  devoirs: PlageSourate[];
  devoirDate: string;
};

function plagesValides(devoirs: PlageDevoir[]): PlageSourate[] {
  return devoirs
    .map((d) => d.plage)
    .filter((plage): plage is PlageSourate => Boolean(plage && plage.sourateDebutNumero));
}

function plageDepuisEleve(eleve: EleveSeance): PlageSourate | null {
  if (eleve.devoir) {
    return {
      sourateDebutNumero: eleve.devoir.sourate_debut_numero,
      sourateDebutNom: eleve.devoir.sourate_debut_nom,
      sourateFinNumero: eleve.devoir.sourate_fin_numero,
      sourateFinNom: eleve.devoir.sourate_fin_nom,
      versetDebut: eleve.devoir.verset_debut,
      versetFin: eleve.devoir.verset_fin,
    };
  }

  if (eleve.progression) {
    return calculerPlageSuivante(
      {
        sourateDebutNumero: eleve.progression.sourate_fin_numero,
        sourateFinNumero: eleve.progression.sourate_fin_numero,
        versetDebut: eleve.progression.dernier_verset_fin,
        versetFin: eleve.progression.dernier_verset_fin,
      },
      10
    );
  }

  return null;
}

function saisieInitiale(eleve: EleveSeance): Saisie {
  return {
    plage: plageDepuisEleve(eleve),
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
    plage: faite.plage,
    remarque: faite.remarque,
    punitionType: 'petite',
    punitionDescription: '',
    devoirs: faite.devoirs.map((plage) => ({ cle: nouvelleCle(), plage })),
    devoirTouche: faite.devoirs.length > 0,
    devoirDate: faite.devoirDate,
    sansDevoir: faite.devoirs.length === 0,
  };
}

function faiteDepuisEleve(eleve: EleveSeance): Faite | null {
  const r = eleve.recitation_du_jour;
  if (!r) return null;
  return {
    note: r.note,
    recitationId: r.id,
    plage: {
      sourateDebutNumero: r.sourate_debut_numero,
      sourateDebutNom: r.sourate_debut_nom,
      sourateFinNumero: r.sourate_fin_numero,
      sourateFinNom: r.sourate_fin_nom,
      versetDebut: r.verset_debut,
      versetFin: r.verset_fin,
    },
    remarque: r.remarque ?? '',
    devoirIds: eleve.devoirs_donnes.map((d) => d.id),
    devoirs: eleve.devoirs_donnes.map((d) => ({
      sourateDebutNumero: d.sourate_debut_numero,
      sourateDebutNom: d.sourate_debut_nom,
      sourateFinNumero: d.sourate_fin_numero,
      sourateFinNom: d.sourate_fin_nom,
      versetDebut: d.verset_debut,
      versetFin: d.verset_fin,
    })),
    devoirDate: eleve.devoirs_donnes[0]?.date_prevue.slice(0, 10) ?? dansSeptJours(),
  };
}

export default function SeanceCarrousel({ seance }: { seance: SeanceRecitation }) {
  const router = useRouter();

  // Comme à l'appel : les élèves déjà notés au chargement sont masqués ; ceux notés pendant
  // la séance restent dans la liste pour ne pas décaler la navigation
  const [notesInitiaux] = useState(
    () => new Set(seance.eleves.filter((e) => e.recitation_du_jour).map((e) => e.id))
  );
  const [afficherTous, setAfficherTous] = useState(false);
  const [afficherNotes, setAfficherNotes] = useState(false);
  const filtrer = (tous: boolean, notesVisibles: boolean) =>
    seance.eleves.filter(
      (e) =>
        (tous || e.presence_statut !== 'absent') && (notesVisibles || !notesInitiaux.has(e.id))
    );
  const eleves = filtrer(afficherTous, afficherNotes);

  const [index, setIndex] = useState(0);
  const eleve = eleves[index];

  const [saisie, setSaisie] = useState<Saisie>(() =>
    eleves[0] ? saisieInitiale(eleves[0]) : saisieInitiale({} as EleveSeance)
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
  const [editionPlage, setEditionPlage] = useState(false);
  const [editionDevoir, setEditionDevoir] = useState(false);
  const [remarqueOuverte, setRemarqueOuverte] = useState(false);
  const [notePunition, setNotePunition] = useState(false);
  const [reprise, setReprise] = useState(false);
  const [debutToucher, setDebutToucher] = useState<{ x: number; y: number } | null>(null);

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
    if (cible) setSaisie(saisieInitiale(cible));
    setEditionPlage(false);
    setEditionDevoir(false);
    setRemarqueOuverte(false);
    setNotePunition(false);
    setReprise(false);
  };

  const aller = (cible: number) => {
    const borne = Math.min(Math.max(cible, 0), eleves.length);
    setIndex(borne);
    if (eleves[borne]) setSaisie(saisieInitiale(eleves[borne]));
    setEditionPlage(false);
    setEditionDevoir(false);
    setRemarqueOuverte(false);
    setNotePunition(false);
    setReprise(false);
  };

  // Le devoir de la prochaine séance suit la plage récitée tant que le prof n'y touche pas
  const plageSuivante = saisie.plage ? calculerPlageSuivante(saisie.plage) : null;
  const devoirPropose: PlageDevoir[] = saisie.devoirTouche
    ? saisie.devoirs
    : plageSuivante
      ? [{ cle: 'propose', plage: plageSuivante }]
      : [];
  const devoirsAEnregistrer = saisie.sansDevoir ? [] : plagesValides(devoirPropose);

  const enregistrer = (note: NoteRecitation) => {
    const plage = saisie.plage;
    if (!plage || !plage.sourateDebutNumero) {
      setEditionPlage(true);
      toast.error('Indiquez la plage récitée');
      return;
    }

    const eleveId = eleve.id;
    const devoirs = devoirsAEnregistrer;
    const remarque = saisie.remarque.trim();
    const punition =
      note === 'a_refaire' && saisie.punitionDescription.trim()
        ? { type: saisie.punitionType, description: saisie.punitionDescription.trim() }
        : undefined;

    // Passage immédiat à l'élève suivant : l'écriture se termine en arrière-plan
    setFaites((precedent) => ({
      ...precedent,
      [eleveId]: {
        note,
        plage,
        remarque,
        devoirIds: [],
        devoirs,
        devoirDate: saisie.devoirDate,
      },
    }));
    aller(index + 1);

    (async () => {
      const result = await creerRecitation({
        eleveId,
        classeId: seance.classe.id,
        sourateDebutNumero: plage.sourateDebutNumero,
        sourateDebutNom: plage.sourateDebutNom,
        sourateFinNumero: plage.sourateFinNumero,
        sourateFinNom: plage.sourateFinNom,
        versetDebut: plage.versetDebut,
        versetFin: plage.versetFin,
        note,
        remarque: remarque || undefined,
        devoirId: eleve.devoir?.id,
        punition,
      });

      if (!result.success) {
        setFaites((precedent) => {
          const copie = { ...precedent };
          delete copie[eleveId];
          return copie;
        });
        toast.error(`${eleve.prenom} : ${result.error || 'enregistrement impossible'}`);
        return;
      }

      if (result.data) {
        majFaite(eleveId, { recitationId: result.data.id });
      }

      if (devoirs.length > 0) {
        const devoirResult = await creerDevoirRecitation({
          eleveId,
          classeId: seance.classe.id,
          plages: devoirs,
          datePrevue: saisie.devoirDate,
        });
        if (!devoirResult.success) {
          majFaite(eleveId, { devoirs: [] });
          toast.error(`${eleve.prenom} : devoir non enregistré`);
        } else if (devoirResult.data) {
          majFaite(eleveId, { devoirIds: devoirResult.data.map((d) => d.id) });
        }
      }
    })();
  };

  const commencerCorrection = () => {
    const faite = faites[eleve.id];
    if (!faite) return;
    setSaisie(saisieDepuisFaite(faite));
    setEditionPlage(false);
    setEditionDevoir(false);
    setRemarqueOuverte(Boolean(faite.remarque));
    setNotePunition(false);
    setReprise(true);
  };

  const corriger = async (note: NoteRecitation) => {
    const eleveId = eleve.id;
    const avant = faites[eleveId];
    if (!avant?.recitationId) {
      toast.error('Enregistrement encore en cours, réessayez dans un instant');
      return;
    }

    const plage = saisie.plage;
    if (!plage || !plage.sourateDebutNumero) {
      setEditionPlage(true);
      toast.error('Indiquez la plage récitée');
      return;
    }

    const remarque = saisie.remarque.trim();
    const devoirs = devoirsAEnregistrer;
    const devoirChange =
      devoirs.map(resumePlage).join('|') !== avant.devoirs.map(resumePlage).join('|') ||
      (devoirs.length > 0 && saisie.devoirDate !== avant.devoirDate);

    majFaite(eleveId, { note, plage, remarque, devoirs, devoirDate: saisie.devoirDate });
    setReprise(false);

    const result = await modifierRecitation(avant.recitationId, {
      sourateDebutNumero: plage.sourateDebutNumero,
      sourateDebutNom: plage.sourateDebutNom,
      sourateFinNumero: plage.sourateFinNumero,
      sourateFinNom: plage.sourateFinNom,
      versetDebut: plage.versetDebut,
      versetFin: plage.versetFin,
      note,
      remarque,
    });
    if (!result.success) {
      toast.error(result.error || 'Correction impossible');
      return;
    }

    if (!devoirChange) return;

    for (const devoirId of avant.devoirIds) {
      const suppression = await supprimerDevoirRecitation(devoirId);
      if (!suppression.success) {
        toast.error(`${eleve.prenom} : ancien devoir non supprimé`);
        return;
      }
    }
    majFaite(eleveId, { devoirIds: [] });

    if (devoirs.length > 0) {
      const devoirResult = await creerDevoirRecitation({
        eleveId,
        classeId: seance.classe.id,
        plages: devoirs,
        datePrevue: saisie.devoirDate,
      });
      if (!devoirResult.success) {
        majFaite(eleveId, { devoirs: [] });
        toast.error(`${eleve.prenom} : devoir non enregistré`);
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

  const quitter = () => {
    router.push('/prof/recitations');
    router.refresh();
  };

  const nombreNotes = eleves.filter((e) => faites[e.id]).length;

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
          <Link href="/prof/recitations">Retour</Link>
        </Button>
      </div>
    );
  }

  // Fin de séance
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
  const dejaNote = faite?.note;

  return (
    <div
      className="max-w-2xl mx-auto"
      onTouchStart={(e) =>
        setDebutToucher({ x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY })
      }
      onTouchEnd={(e) => {
        if (debutToucher === null) return;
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
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-background border-b border-border mb-4">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={quitter}>
            <X className="h-4 w-4 mr-1" />
            Quitter
          </Button>
          <span className="text-sm font-medium truncate">{seance.classe.nom}</span>
          <span className="text-sm text-gray-500 flex-shrink-0">
            {index + 1} / {eleves.length}
          </span>
        </div>
        <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full mt-2 overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all"
            style={{ width: `${(nombreNotes / eleves.length) * 100}%` }}
          />
        </div>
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
              <div>
                <p className="text-sm text-gray-500">Déjà noté aujourd&apos;hui</p>
                <p className="text-xl font-semibold">{LIBELLE_NOTE[faite.note]}</p>
                <p className="text-sm text-gray-600">{resumePlage(faite.plage)}</p>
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
              {faite.recitationId && (
                <Button variant="outline" onClick={commencerCorrection}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Corriger
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Plage récitée */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">
                      {reprise ? 'Plage récitée' : eleve.devoir ? 'Devoir attendu' : 'Suite proposée'}
                    </p>
                    <p className="font-semibold truncate">
                      {saisie.plage && saisie.plage.sourateDebutNumero
                        ? resumePlage(saisie.plage)
                        : 'Aucune plage — à renseigner'}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-shrink-0"
                    onClick={() => setEditionPlage((ouvert) => !ouvert)}
                  >
                    {editionPlage ? 'Fermer' : 'Modifier'}
                  </Button>
                </div>

                {(editionPlage || !saisie.plage) && (
                  <PlageEditor
                    key={eleve.id}
                    plage={saisie.plage}
                    onChange={(plage) => setSaisie((etat) => ({ ...etat, plage }))}
                  />
                )}
              </div>

              {/* Notes */}
              <div className="space-y-2">
                {NOTES.map((note) => (
                  <Button
                    key={note.value}
                    className={`w-full h-12 text-base text-white ${note.couleur} ${
                      reprise && dejaNote === note.value ? 'ring-4 ring-offset-2 ring-gray-400' : ''
                    }`}
                    onClick={() =>
                      reprise
                        ? corriger(note.value)
                        : note.value === 'a_refaire'
                          ? setNotePunition(true)
                          : enregistrer(note.value)
                    }
                  >
                    {note.label}
                  </Button>
                ))}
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
                    onClick={() => enregistrer('a_refaire')}
                  >
                    Enregistrer et suivant
                  </Button>
                </div>
              )}

              {/* Remarque */}
              {remarqueOuverte ? (
                <Textarea
                  value={saisie.remarque}
                  onChange={(e) => setSaisie((etat) => ({ ...etat, remarque: e.target.value }))}
                  placeholder="Remarque sur la récitation"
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

              {/* Devoir de la prochaine séance */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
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
                  <div className="flex gap-1 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setSaisie((etat) => ({ ...etat, sansDevoir: !etat.sansDevoir }))
                      }
                    >
                      {saisie.sansDevoir ? 'Rétablir' : 'Aucun'}
                    </Button>
                    {!saisie.sansDevoir && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSaisie((etat) => ({
                            ...etat,
                            devoirs: devoirPropose.map((d) => ({ ...d, cle: nouvelleCle() })),
                            devoirTouche: true,
                          }));
                          setEditionDevoir((ouvert) => !ouvert);
                        }}
                      >
                        {editionDevoir ? 'Fermer' : 'Modifier'}
                      </Button>
                    )}
                  </div>
                </div>

                {editionDevoir && !saisie.sansDevoir && (
                  <div className="space-y-3">
                    {saisie.devoirs.map((devoir, i) => (
                      <div key={devoir.cle} className="space-y-1">
                        {saisie.devoirs.length > 1 && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">Plage {i + 1}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setSaisie((etat) => ({
                                  ...etat,
                                  devoirs: etat.devoirs.filter((d) => d.cle !== devoir.cle),
                                }))
                              }
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                        <PlageEditor
                          plage={devoir.plage}
                          onChange={(plage) =>
                            setSaisie((etat) => ({
                              ...etat,
                              devoirs: etat.devoirs.map((d) =>
                                d.cle === devoir.cle ? { ...d, plage } : d
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        setSaisie((etat) => ({
                          ...etat,
                          devoirs: [...etat.devoirs, { cle: nouvelleCle(), plage: null }],
                        }))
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

        <Button variant="outline" onClick={dejaNote ? () => aller(index + 1) : passer}>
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

      {passes.length > 0 && index >= eleves.length - 1 && (
        <p className="text-xs text-gray-500 text-center mt-2 flex items-center justify-center gap-1">
          <Check className="h-3 w-3" />
          {passes.length} élève{passes.length > 1 ? 's' : ''} passé{passes.length > 1 ? 's' : ''}
        </p>
      )}
    </div>
  );
}
