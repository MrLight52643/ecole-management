'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Table as TableIcon, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  changerVisibiliteControle,
  enregistrerNotesControle,
  type ControleSaisie as DonneesSaisie,
} from '@/lib/actions/controles';
import {
  BAREME_MAX_CONTROLE,
  MATIERE_CORAN,
  MATIERES_CONTROLE,
  NOTE_MAX_CONTROLE,
  QUESTIONS_CORAN_MAX,
  configMatiere,
  libelleMatiere,
  libelleRecites,
  type ConfigMatieres,
  type QuestionCoran,
  type TajwidCoran,
} from '@/lib/constants/matieres-controle';
import { formatDate } from '@/lib/utils/dates';

type Notes = Record<string, number>;

function versChamps(notes: Notes, matieres: string[]): Record<string, string> {
  return Object.fromEntries(
    matieres.map((m) => [m, notes[m] === undefined ? '' : String(notes[m]).replace('.', ',')])
  );
}

function lireNote(valeur: string, bareme: number): number | null | 'invalide' {
  const texte = valeur.trim().replace(',', '.');
  if (texte === '') return null;
  const note = Number(texte);
  if (!Number.isFinite(note) || note < 0 || note > bareme) return 'invalide';
  return note;
}

function lireRecites(valeur: string): number | null | 'invalide' {
  const texte = valeur.trim();
  if (texte === '') return null;
  const nombre = Number(texte);
  if (!Number.isInteger(nombre) || nombre < 0 || nombre > 10000) return 'invalide';
  return nombre;
}

type ChampQuestion = { points_max: string; note: string };

const enTexte = (n: number) => String(n).replace('.', ',');

function versChampsQuestions(questions: QuestionCoran[]): ChampQuestion[] {
  return questions.map((q) => ({
    points_max: enTexte(q.points_max),
    note: enTexte(q.note),
  }));
}

// Barème réparti à parts égales, au centième près (20 / 3 -> 6,67 + 6,67 + 6,66)
function repartition(bareme: number, nombre: number): string[] {
  const total = bareme * 100;
  const base = Math.floor(total / nombre);
  const reste = total - base * nombre;
  return Array.from({ length: nombre }, (_, i) => enTexte((base + (i < reste ? 1 : 0)) / 100));
}

function lireQuestions(
  champs: ChampQuestion[],
  bareme: number
): { questions: QuestionCoran[] } | { erreur: string } {
  const questions: QuestionCoran[] = [];
  for (const [i, c] of champs.entries()) {
    const libelle = `Question ${i + 1}`;
    const pointsMax = Number(c.points_max.trim().replace(',', '.'));
    if (!c.points_max.trim() || !Number.isFinite(pointsMax) || pointsMax <= 0) {
      return { erreur: `${libelle} : points invalides` };
    }
    const note = lireNote(c.note, pointsMax);
    if (note === null) return { erreur: `${libelle} : saisissez la note` };
    if (note === 'invalide') return { erreur: `${libelle} : la note doit être entre 0 et ${enTexte(pointsMax)}` };
    questions.push({ points_max: pointsMax, note });
  }
  const total = questions.reduce((t, q) => t + Math.round(q.points_max * 100), 0);
  if (questions.length > 0 && total !== bareme * 100) {
    return { erreur: `Le total des points des questions (${enTexte(total / 100)}) doit faire ${bareme}` };
  }
  return { questions };
}

type ChampTajwid = { actif: boolean; bareme: string; note: string };

// Sans réglage propre à l'élève : tajwid activée sur le barème par défaut du contrôle
function versChampTajwid(tajwid: TajwidCoran | null, baremeDefaut: number): ChampTajwid {
  if (!tajwid) return { actif: true, bareme: String(baremeDefaut), note: '' };
  return {
    actif: tajwid.actif,
    bareme: String(tajwid.actif ? tajwid.bareme : baremeDefaut),
    note: tajwid.note === null ? '' : enTexte(tajwid.note),
  };
}

function lireTajwid(champ: ChampTajwid, baremeDefaut: number): { tajwid: TajwidCoran } | { erreur: string } {
  if (!champ.actif) return { tajwid: { actif: false, bareme: baremeDefaut, note: null } };
  const bareme = Number(champ.bareme.trim());
  if (!Number.isInteger(bareme) || bareme < 1 || bareme > BAREME_MAX_CONTROLE) {
    return { erreur: `barème entier entre 1 et ${BAREME_MAX_CONTROLE}` };
  }
  const note = lireNote(champ.note, bareme);
  if (note === 'invalide') return { erreur: `la note doit être entre 0 et ${bareme}` };
  return { tajwid: { actif: true, bareme, note } };
}

const sommeNotes = (questions: QuestionCoran[]) =>
  questions.reduce((t, q) => t + Math.round(q.note * 100), 0) / 100;

// Moyenne ramenée sur 20, les barèmes pouvant différer d'une matière à l'autre
function moyenne(notes: Notes, matieres: string[], config: ConfigMatieres): number | null {
  const valeurs = matieres
    .filter((m) => notes[m] !== undefined)
    .map((m) => (notes[m] / configMatiere(config, m).bareme) * NOTE_MAX_CONTROLE);
  if (valeurs.length === 0) return null;
  return Math.round((valeurs.reduce((a, b) => a + b, 0) / valeurs.length) * 100) / 100;
}

const ARABE = Object.fromEntries(MATIERES_CONTROLE.map((m) => [m.value, m.arabe]));

export default function ControleSaisie({
  saisie,
  basePath,
}: {
  saisie: DonneesSaisie;
  basePath: string;
}) {
  const router = useRouter();
  const { controle, eleves } = saisie;
  const matieres = controle.matieres;
  const config = controle.config_matieres;
  const reglage = (m: string) => configMatiere(config, m);
  const avecCoran = matieres.includes(MATIERE_CORAN);
  const baremeTajwidDefaut = reglage(MATIERE_CORAN).bareme_tajwid!;

  const [notes, setNotes] = useState<Record<string, Notes>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.notes]))
  );
  const [recites, setRecites] = useState<Record<string, Notes>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.recites]))
  );
  const [questions, setQuestions] = useState<Record<string, QuestionCoran[]>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.questions_coran]))
  );
  const [tajwids, setTajwids] = useState<Record<string, TajwidCoran | null>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.tajwid]))
  );
  const [index, setIndex] = useState(() => {
    const premierANoter = eleves.findIndex((e) => Object.keys(e.notes).length < matieres.length);
    return premierANoter === -1 ? 0 : premierANoter;
  });
  const [champs, setChamps] = useState(() =>
    versChamps(eleves[index]?.notes ?? {}, matieres)
  );
  const [champsRecites, setChampsRecites] = useState(() =>
    versChamps(eleves[index]?.recites ?? {}, matieres)
  );
  const [champsQuestions, setChampsQuestions] = useState(() =>
    versChampsQuestions(eleves[index]?.questions_coran ?? [])
  );
  const [champNbQuestions, setChampNbQuestions] = useState(() =>
    String(eleves[index]?.questions_coran.length ?? 0)
  );
  const [champTajwid, setChampTajwid] = useState(() =>
    versChampTajwid(eleves[index]?.tajwid ?? null, baremeTajwidDefaut)
  );
  const [visible, setVisible] = useState(controle.visible);
  const [tableau, setTableau] = useState(false);
  const [enCours, setEnCours] = useState(false);

  if (eleves.length === 0) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Aucun élève dans cette classe
          </CardContent>
        </Card>
        <Button asChild variant="outline">
          <Link href={basePath}>Retour</Link>
        </Button>
      </div>
    );
  }

  const eleve = eleves[index];
  const notesEleve = notes[eleve.id] ?? {};
  const recitesEleve = recites[eleve.id] ?? {};
  const questionsEleve = questions[eleve.id] ?? [];
  const avecQuestions = matieres.includes(MATIERE_CORAN) && champsQuestions.length > 0;
  const modifie =
    matieres.some(
      (m) =>
        champs[m] !== versChamps(notesEleve, matieres)[m] ||
        champsRecites[m] !== versChamps(recitesEleve, matieres)[m]
    ) ||
    JSON.stringify(champsQuestions) !== JSON.stringify(versChampsQuestions(questionsEleve)) ||
    (avecCoran &&
      JSON.stringify(champTajwid) !==
        JSON.stringify(versChampTajwid(tajwids[eleve.id] ?? null, baremeTajwidDefaut)));

  // Total provisoire affiché à la place de la note Coran pendant la saisie des questions
  const totalQuestions = champsQuestions.reduce((t, c) => {
    const n = Number(c.note.trim().replace(',', '.'));
    return c.note.trim() && Number.isFinite(n) ? t + Math.round(n * 100) : t;
  }, 0) / 100;

  // Le prof fixe le nombre de questions : le barème est réparti à parts égales entre elles
  const changerNombreQuestions = (valeur: string) => {
    setChampNbQuestions(valeur);
    const nombre = Number(valeur.trim());
    if (valeur.trim() === '' || !Number.isInteger(nombre) || nombre < 0 || nombre > QUESTIONS_CORAN_MAX) return;
    const points = repartition(reglage(MATIERE_CORAN).bareme, nombre);
    setChampsQuestions((actuelles) =>
      points.map((p, i) => ({ note: actuelles[i]?.note ?? '', points_max: p }))
    );
  };
  const majQuestion = (i: number, champ: Partial<ChampQuestion>) =>
    setChampsQuestions((actuelles) => actuelles.map((c, j) => (j === i ? { ...c, ...champ } : c)));

  // Ordre de passage avec Entrée : la note, puis le nombre récité si la matière en a un ;
  // pour le Coran, le nombre de hesb, le nombre de questions puis la note de chaque question
  const champsOrdonnes = matieres.flatMap((m) => {
    if (m === MATIERE_CORAN) {
      return [
        ...(avecQuestions ? [] : [`note-${m}`]),
        `recites-${m}`,
        'nb-questions',
        ...champsQuestions.map((_, i) => `note-q${i}`),
        ...(champTajwid.actif ? ['note-tajwid'] : []),
      ];
    }
    return reglage(m).unite ? [`note-${m}`, `recites-${m}`] : [`note-${m}`];
  });
  const passerAuSuivant = (id: string) => {
    const suivant = champsOrdonnes[champsOrdonnes.indexOf(id) + 1];
    if (suivant) document.getElementById(suivant)?.focus();
    else enregistrerEtSuivant();
  };
  const nombreVus = eleves.filter((e) => e.vu_parent).length;
  const nombreComplets = eleves.filter(
    (e) => Object.keys(notes[e.id] ?? {}).length === matieres.length
  ).length;

  // Renvoie false si la saisie est invalide ou n'a pas pu être enregistrée
  const enregistrer = async (): Promise<boolean> => {
    if (!modifie) return true;

    let questionsLues: QuestionCoran[] = [];
    if (avecQuestions) {
      const lecture = lireQuestions(champsQuestions, reglage(MATIERE_CORAN).bareme);
      if ('erreur' in lecture) {
        toast.error(`${libelleMatiere(MATIERE_CORAN)} · ${lecture.erreur}`);
        return false;
      }
      questionsLues = lecture.questions;
    }

    let tajwidLu: TajwidCoran | null = null;
    if (avecCoran) {
      const lecture = lireTajwid(champTajwid, baremeTajwidDefaut);
      if ('erreur' in lecture) {
        toast.error(`Tajwid : ${lecture.erreur}`);
        return false;
      }
      tajwidLu = lecture.tajwid;
    }

    const lues = matieres.map((matiere) => ({
      matiere,
      note:
        matiere === MATIERE_CORAN && avecQuestions
          ? sommeNotes(questionsLues)
          : lireNote(champs[matiere], reglage(matiere).bareme),
      nb_recites: reglage(matiere).unite ? lireRecites(champsRecites[matiere] ?? '') : null,
    }));
    const invalide = lues.find((l) => l.note === 'invalide');
    if (invalide) {
      toast.error(
        `${libelleMatiere(invalide.matiere)} : la note doit être entre 0 et ${reglage(invalide.matiere).bareme}`
      );
      return false;
    }
    const recitesInvalide = lues.find((l) => l.nb_recites === 'invalide');
    if (recitesInvalide) {
      toast.error(
        recitesInvalide.matiere === MATIERE_CORAN
          ? `${libelleMatiere(MATIERE_CORAN)} : nombre de hesb invalide`
          : `${libelleMatiere(recitesInvalide.matiere)} : nombre récité invalide`
      );
      return false;
    }
    const sansNote = lues.find((l) => l.nb_recites !== null && l.note === null);
    if (sansNote) {
      toast.error(`${libelleMatiere(sansNote.matiere)} : saisissez la note`);
      return false;
    }

    const aEnvoyer = lues as { matiere: string; note: number | null; nb_recites: number | null }[];
    setEnCours(true);
    const result = await enregistrerNotesControle(
      controle.id,
      eleve.id,
      aEnvoyer,
      questionsLues,
      tajwidLu
    );
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || "Erreur lors de l'enregistrement");
      return false;
    }

    const nouvelles: Notes = {};
    const nouveauxRecites: Notes = {};
    for (const { matiere, note, nb_recites } of aEnvoyer) {
      if (note !== null) nouvelles[matiere] = note;
      if (note !== null && nb_recites !== null) nouveauxRecites[matiere] = nb_recites;
    }
    setNotes((actuelles) => ({ ...actuelles, [eleve.id]: nouvelles }));
    setRecites((actuels) => ({ ...actuels, [eleve.id]: nouveauxRecites }));
    setQuestions((actuelles) => ({ ...actuelles, [eleve.id]: questionsLues }));
    setChamps(versChamps(nouvelles, matieres));
    setChampsRecites(versChamps(nouveauxRecites, matieres));
    setChampsQuestions(versChampsQuestions(questionsLues));
    setChampNbQuestions(String(questionsLues.length));
    if (avecCoran) {
      setTajwids((actuels) => ({ ...actuels, [eleve.id]: tajwidLu }));
      setChampTajwid(versChampTajwid(tajwidLu, baremeTajwidDefaut));
    }
    return true;
  };

  // La saisie en cours est enregistrée avant de changer d'élève
  const aller = async (cible: number) => {
    if (cible < 0 || cible >= eleves.length || enCours) return;
    if (cible === index) {
      setTableau(false);
      return;
    }
    if (!(await enregistrer())) return;
    setIndex(cible);
    setChamps(versChamps(notes[eleves[cible].id] ?? {}, matieres));
    setChampsRecites(versChamps(recites[eleves[cible].id] ?? {}, matieres));
    const questionsCible = questions[eleves[cible].id] ?? [];
    setChampsQuestions(versChampsQuestions(questionsCible));
    setChampNbQuestions(String(questionsCible.length));
    setChampTajwid(versChampTajwid(tajwids[eleves[cible].id] ?? null, baremeTajwidDefaut));
    setTableau(false);
  };

  const enregistrerEtSuivant = async () => {
    if (index < eleves.length - 1) {
      await aller(index + 1);
    } else if (await enregistrer()) {
      toast.success('Notes enregistrées');
    }
  };

  // Une saisie incomplète ou invalide n'empêche pas de quitter : elle est abandonnée après confirmation
  const quitter = async () => {
    if (
      !(await enregistrer()) &&
      !confirm(`La saisie de ${eleve.prenom} n'est pas complète et ne sera pas enregistrée. Quitter quand même ?`)
    ) {
      return;
    }
    router.push(basePath);
    router.refresh();
  };

  const changerVisibilite = async (valeur: boolean) => {
    const result = await changerVisibiliteControle(controle.id, valeur);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    setVisible(valeur);
    toast.success(valeur ? 'Les parents voient maintenant les notes' : 'Les notes sont cachées aux parents');
  };

  const etatEleve = (id: string) => {
    const nb = Object.keys(notes[id] ?? {}).length;
    if (nb === matieres.length) return 'complet';
    return nb > 0 ? 'partiel' : 'vide';
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Barre du contrôle */}
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-background border-b border-border mb-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={quitter} disabled={enCours}>
            <X className="h-4 w-4 mr-1" />
            Quitter
          </Button>
          <div className="min-w-0 text-center">
            <p className="text-sm font-medium truncate">
              {controle.titre || 'Contrôle'} · {controle.classe_nom}
            </p>
            <p className="text-xs text-muted-foreground">{formatDate(controle.date_controle)}</p>
          </div>
          <span className="text-sm text-gray-500 flex-shrink-0">
            {nombreComplets} / {eleves.length}
          </span>
        </div>
        <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all"
            style={{ width: `${(nombreComplets / eleves.length) * 100}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Switch id="controle-visible" checked={visible} onCheckedChange={changerVisibilite} />
            <Label htmlFor="controle-visible" className="text-sm cursor-pointer flex items-center gap-1">
              {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {visible ? 'Notes montrées aux parents' : 'Notes cachées aux parents'}
            </Label>
          </div>
          <Button variant="outline" size="sm" onClick={() => setTableau((t) => !t)}>
            {tableau ? <Users className="h-4 w-4 mr-1" /> : <TableIcon className="h-4 w-4 mr-1" />}
            {tableau ? 'Saisie' : 'Résultats'}
          </Button>
        </div>
      </div>

      {tableau ? (
        <Card>
          <p className="px-4 pt-3 text-xs text-muted-foreground">
            Vus par les parents : {nombreVus} / {eleves.length}
          </p>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Élève</TableHead>
                  {matieres.map((m) => (
                    <TableHead key={m} className="text-center whitespace-nowrap">
                      {libelleMatiere(m)} /{reglage(m).bareme}
                    </TableHead>
                  ))}
                  {matieres.length > 1 && (
                    <TableHead className="text-center whitespace-nowrap">Moyenne /{NOTE_MAX_CONTROLE}</TableHead>
                  )}
                  <TableHead className="text-center whitespace-nowrap">Vu parent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eleves.map((e, i) => {
                  const n = notes[e.id] ?? {};
                  const r = recites[e.id] ?? {};
                  const q = questions[e.id] ?? [];
                  const t = tajwids[e.id];
                  const moy = moyenne(n, matieres, config);
                  return (
                    <TableRow key={e.id} className="cursor-pointer" onClick={() => aller(i)}>
                      <TableCell className="whitespace-nowrap">
                        {e.prenom} {e.nom}
                      </TableCell>
                      {matieres.map((m) => (
                        <TableCell key={m} className="text-center whitespace-nowrap">
                          {n[m] === undefined ? '–' : n[m].toLocaleString('fr-FR')}
                          {r[m] !== undefined && reglage(m).unite && (
                            <span className="block text-xs text-muted-foreground">
                              {libelleRecites(r[m], reglage(m).unite!)}
                            </span>
                          )}
                          {m === MATIERE_CORAN && q.length > 0 && (
                            <span className="block text-xs text-muted-foreground">
                              {q.length} question{q.length > 1 ? 's' : ''}
                            </span>
                          )}
                          {m === MATIERE_CORAN && t?.actif && t.note !== null && (
                            <span className="block text-xs text-muted-foreground">
                              Tajwid {t.note.toLocaleString('fr-FR')} / {t.bareme}
                            </span>
                          )}
                        </TableCell>
                      ))}
                      {matieres.length > 1 && (
                        <TableCell className="text-center font-semibold">
                          {moy === null ? '–' : moy.toLocaleString('fr-FR')}
                        </TableCell>
                      )}
                      <TableCell className="text-center">
                        {e.vu_parent ? (
                          <Check className="h-4 w-4 mx-auto text-green-600" aria-label="Vu" />
                        ) : (
                          '–'
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Accès direct à n'importe quel élève, sans ordre imposé */}
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
            {eleves.map((e, i) => {
              const etat = etatEleve(e.id);
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => aller(i)}
                  className={`rounded-full border px-3 py-1 text-xs flex items-center gap-1 ${
                    i === index
                      ? 'border-primary bg-primary/10 font-medium'
                      : etat === 'complet'
                        ? 'border-green-300 bg-green-50 text-green-800 dark:bg-green-900/20 dark:text-green-300 dark:border-green-900'
                        : etat === 'partiel'
                          ? 'border-orange-300 bg-orange-50 text-orange-800 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-900'
                          : 'border-border text-gray-600 dark:text-gray-400'
                  }`}
                >
                  {etat === 'complet' && <Check className="h-3 w-3" />}
                  {e.prenom} {e.nom.charAt(0)}.
                </button>
              );
            })}
          </div>

          <Card>
            <CardContent className="p-5 space-y-5">
              <p className="text-2xl font-bold text-center">
                {eleve.prenom} {eleve.nom}
              </p>

              <div className="space-y-3">
                {matieres.map((m, i) => {
                  const { bareme, unite } = reglage(m);
                  return (
                    <div key={m} className="space-y-2">
                      <div className="flex items-center gap-3">
                        <Label htmlFor={`note-${m}`} className="flex-1 min-w-0">
                          <span className="block">{libelleMatiere(m)}</span>
                          {ARABE[m] && (
                            <span className="block text-xs text-muted-foreground" dir="rtl">
                              {ARABE[m]}
                            </span>
                          )}
                        </Label>
                        <Input
                          id={`note-${m}`}
                          inputMode="decimal"
                          autoFocus={i === 0}
                          className="w-20 text-center text-lg"
                          readOnly={m === MATIERE_CORAN && avecQuestions}
                          value={m === MATIERE_CORAN && avecQuestions ? enTexte(totalQuestions) : (champs[m] ?? '')}
                          onChange={(e) => setChamps((c) => ({ ...c, [m]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            passerAuSuivant(`note-${m}`);
                          }}
                        />
                        <span className="text-sm text-muted-foreground w-10">/ {bareme}</span>
                      </div>
                      {unite && (
                        <div className="flex items-center gap-3">
                          <Label
                            htmlFor={`recites-${m}`}
                            className="flex-1 text-right text-sm text-muted-foreground"
                          >
                            {m === MATIERE_CORAN ? 'Nombre de hesb' : `Nb de ${unite} récités`}
                          </Label>
                          <Input
                            id={`recites-${m}`}
                            inputMode="numeric"
                            className="w-20 text-center"
                            value={champsRecites[m] ?? ''}
                            onChange={(e) =>
                              setChampsRecites((c) => ({ ...c, [m]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key !== 'Enter') return;
                              e.preventDefault();
                              passerAuSuivant(`recites-${m}`);
                            }}
                          />
                          <span className="w-10" />
                        </div>
                      )}
                      {m === MATIERE_CORAN && (
                        <div className="space-y-2 rounded-lg border border-border p-3">
                          <div className="flex items-center gap-3">
                            <Label htmlFor="nb-questions" className="flex-1 text-sm">
                              Nombre de questions
                            </Label>
                            <Input
                              id="nb-questions"
                              inputMode="numeric"
                              className="w-20 text-center"
                              value={champNbQuestions}
                              onChange={(e) => changerNombreQuestions(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key !== 'Enter') return;
                                e.preventDefault();
                                passerAuSuivant('nb-questions');
                              }}
                            />
                            <span className="w-10" />
                          </div>
                          {champsQuestions.map((c, qi) => (
                            <div key={qi} className="flex items-center gap-3 border-t border-border pt-2">
                              <Label htmlFor={`note-q${qi}`} className="flex-1 text-sm">
                                Question {qi + 1}
                              </Label>
                              <Input
                                id={`note-q${qi}`}
                                inputMode="decimal"
                                className="w-20 text-center"
                                value={c.note}
                                onChange={(e) => majQuestion(qi, { note: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key !== 'Enter') return;
                                  e.preventDefault();
                                  passerAuSuivant(`note-q${qi}`);
                                }}
                              />
                              <span className="text-sm text-muted-foreground w-10">/ {c.points_max}</span>
                            </div>
                          ))}
                          <div className="flex items-center gap-3 border-t border-border pt-2">
                            <Switch
                              id="tajwid-actif"
                              checked={champTajwid.actif}
                              onCheckedChange={(actif) => setChampTajwid((c) => ({ ...c, actif }))}
                              aria-label="Noter la tajwid de cet élève"
                            />
                            <Label htmlFor={champTajwid.actif ? 'note-tajwid' : 'tajwid-actif'} className="flex-1 text-sm">
                              Tajwid
                            </Label>
                            {champTajwid.actif ? (
                              <>
                                <Input
                                  id="note-tajwid"
                                  inputMode="decimal"
                                  className="w-20 text-center"
                                  value={champTajwid.note}
                                  onChange={(e) => setChampTajwid((c) => ({ ...c, note: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key !== 'Enter') return;
                                    e.preventDefault();
                                    passerAuSuivant('note-tajwid');
                                  }}
                                />
                                <span className="text-sm text-muted-foreground">/</span>
                                <Input
                                  aria-label="Barème de la tajwid pour cet élève"
                                  inputMode="numeric"
                                  className="w-12 text-center px-1"
                                  value={champTajwid.bareme}
                                  onChange={(e) => setChampTajwid((c) => ({ ...c, bareme: e.target.value }))}
                                />
                              </>
                            ) : (
                              <span className="text-sm text-muted-foreground">Pas de tajwid</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  onClick={() => aller(index - 1)}
                  disabled={index === 0 || enCours}
                  aria-label="Élève précédent"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <Button className="flex-1" onClick={enregistrerEtSuivant} disabled={enCours}>
                  {index < eleves.length - 1 ? 'Enregistrer et suivant' : 'Enregistrer'}
                  {index < eleves.length - 1 && <ArrowRight className="h-4 w-4 ml-2" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
