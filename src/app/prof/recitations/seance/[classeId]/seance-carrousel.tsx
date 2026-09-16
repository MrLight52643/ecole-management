'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  creerRecitation,
  creerDevoirRecitation,
  modifierRecitation,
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

type Saisie = {
  plage: PlageSourate | null;
  remarque: string;
  punitionType: 'petite' | 'grosse';
  punitionDescription: string;
  devoir: PlageSourate | null;
  devoirTouche: boolean;
  devoirDate: string;
  sansDevoir: boolean;
};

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
    devoir: null,
    devoirTouche: false,
    devoirDate: dansSeptJours(),
    sansDevoir: false,
  };
}

export default function SeanceCarrousel({ seance }: { seance: SeanceRecitation }) {
  const router = useRouter();

  const [afficherTous, setAfficherTous] = useState(false);
  const eleves = afficherTous
    ? seance.eleves
    : seance.eleves.filter((eleve) => eleve.presence_statut !== 'absent');

  const [index, setIndex] = useState(0);
  const eleve = eleves[index];

  const [saisie, setSaisie] = useState<Saisie>(() =>
    eleves[0] ? saisieInitiale(eleves[0]) : saisieInitiale({} as EleveSeance)
  );
  const [notes, setNotes] = useState<Record<string, NoteRecitation>>(() =>
    Object.fromEntries(
      seance.eleves
        .filter((e) => e.recitation_du_jour)
        .map((e) => [e.id, e.recitation_du_jour!.note])
    )
  );
  const [recitationIds, setRecitationIds] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      seance.eleves
        .filter((e) => e.recitation_du_jour)
        .map((e) => [e.id, e.recitation_du_jour!.id])
    )
  );
  const [passes, setPasses] = useState<string[]>([]);
  const [editionPlage, setEditionPlage] = useState(false);
  const [editionDevoir, setEditionDevoir] = useState(false);
  const [remarqueOuverte, setRemarqueOuverte] = useState(false);
  const [notePunition, setNotePunition] = useState(false);
  const [reprise, setReprise] = useState(false);
  const [debutToucher, setDebutToucher] = useState<number | null>(null);

  // La liste s'allonge : on reste sur le même élève plutôt que sur le même rang
  const basculerTousLesEleves = () => {
    const courant = eleves[index];
    const nouvelIndex = courant
      ? seance.eleves.findIndex((e) => e.id === courant.id)
      : seance.eleves.length;

    setAfficherTous(true);
    setIndex(nouvelIndex === -1 ? 0 : nouvelIndex);
    if (courant) setSaisie(saisieInitiale(courant));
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
  const devoirPropose = saisie.devoirTouche
    ? saisie.devoir
    : saisie.plage
      ? calculerPlageSuivante(saisie.plage)
      : null;

  const enregistrer = (note: NoteRecitation) => {
    const plage = saisie.plage;
    if (!plage || !plage.sourateDebutNumero) {
      setEditionPlage(true);
      toast.error('Indiquez la plage récitée');
      return;
    }

    const eleveId = eleve.id;
    const devoir = saisie.sansDevoir ? null : devoirPropose;
    const punition =
      note === 'a_refaire' && saisie.punitionDescription.trim()
        ? { type: saisie.punitionType, description: saisie.punitionDescription.trim() }
        : undefined;

    // Passage immédiat à l'élève suivant : l'écriture se termine en arrière-plan
    setNotes((precedent) => ({ ...precedent, [eleveId]: note }));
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
        remarque: saisie.remarque.trim() || undefined,
        devoirId: eleve.devoir?.id,
        punition,
      });

      if (!result.success) {
        setNotes((precedent) => {
          const copie = { ...precedent };
          delete copie[eleveId];
          return copie;
        });
        toast.error(`${eleve.prenom} : ${result.error || 'enregistrement impossible'}`);
        return;
      }

      if (result.data) {
        setRecitationIds((precedent) => ({ ...precedent, [eleveId]: result.data!.id }));
      }

      if (devoir) {
        const devoirResult = await creerDevoirRecitation({
          eleveId,
          classeId: seance.classe.id,
          plages: [devoir],
          datePrevue: saisie.devoirDate,
        });
        if (!devoirResult.success) {
          toast.error(`${eleve.prenom} : devoir non enregistré`);
        }
      }
    })();
  };

  const corrigerNote = async (note: NoteRecitation) => {
    const recitationId = recitationIds[eleve.id];
    if (!recitationId) return;

    setNotes((precedent) => ({ ...precedent, [eleve.id]: note }));
    setReprise(false);

    const result = await modifierRecitation(recitationId, { note });
    if (!result.success) {
      toast.error(result.error || 'Correction impossible');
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

  const nombreNotes = eleves.filter((e) => notes[e.id]).length;

  if (eleves.length === 0) {
    return (
      <div className="space-y-4">
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-gray-600">
              Aucun élève à noter dans {seance.classe.nom} aujourd&apos;hui.
            </p>
            {!afficherTous && (
              <Button variant="outline" onClick={basculerTousLesEleves}>
                Afficher tous les élèves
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
    const restants = eleves.filter((e) => !notes[e.id]);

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
                  onClick={() => aller(eleves.findIndex((e) => !notes[e.id]))}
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

  const dejaNote = notes[eleve.id];

  return (
    <div
      className="max-w-2xl mx-auto"
      onTouchStart={(e) => setDebutToucher(e.changedTouches[0].clientX)}
      onTouchEnd={(e) => {
        if (debutToucher === null) return;
        const delta = e.changedTouches[0].clientX - debutToucher;
        if (Math.abs(delta) > 80) aller(delta < 0 ? index + 1 : index - 1);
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

          {dejaNote && !reprise ? (
            <div className="text-center space-y-4 py-4">
              <div>
                <p className="text-sm text-gray-500">Déjà noté aujourd&apos;hui</p>
                <p className="text-xl font-semibold">{LIBELLE_NOTE[dejaNote]}</p>
              </div>
              {recitationIds[eleve.id] && (
                <Button variant="outline" onClick={() => setReprise(true)}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Corriger la note
                </Button>
              )}
            </div>
          ) : dejaNote && reprise ? (
            <div className="space-y-2">
              <p className="text-sm text-gray-500 text-center">Nouvelle note</p>
              {NOTES.map((note) => (
                <Button
                  key={note.value}
                  className={`w-full h-12 text-base text-white ${note.couleur}`}
                  onClick={() => corrigerNote(note.value)}
                >
                  {note.label}
                </Button>
              ))}
              <Button variant="ghost" className="w-full" onClick={() => setReprise(false)}>
                Annuler
              </Button>
            </div>
          ) : (
            <>
              {/* Plage récitée */}
              <div className="rounded-lg border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500">
                      {eleve.devoir ? 'Devoir attendu' : 'Suite proposée'}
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
                    className={`w-full h-12 text-base text-white ${note.couleur}`}
                    onClick={() =>
                      note.value === 'a_refaire' ? setNotePunition(true) : enregistrer(note.value)
                    }
                  >
                    {note.label}
                  </Button>
                ))}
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
                        : devoirPropose
                          ? resumePlage(devoirPropose)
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
                            devoir: devoirPropose,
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
                    <PlageEditor
                      key={`devoir-${eleve.id}`}
                      plage={saisie.devoir}
                      onChange={(devoir) =>
                        setSaisie((etat) => ({ ...etat, devoir, devoirTouche: true }))
                      }
                    />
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
          <Button variant="ghost" size="sm" onClick={basculerTousLesEleves}>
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
