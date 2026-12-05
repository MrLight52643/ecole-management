'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Table as TableIcon, Users, X } from 'lucide-react';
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
  MATIERES_CONTROLE,
  NOTE_MAX_CONTROLE,
  configMatiere,
  libelleMatiere,
  libelleRecites,
  type ConfigMatieres,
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

  const [notes, setNotes] = useState<Record<string, Notes>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.notes]))
  );
  const [recites, setRecites] = useState<Record<string, Notes>>(() =>
    Object.fromEntries(eleves.map((e) => [e.id, e.recites]))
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
  const modifie = matieres.some(
    (m) =>
      champs[m] !== versChamps(notesEleve, matieres)[m] ||
      champsRecites[m] !== versChamps(recitesEleve, matieres)[m]
  );
  // Ordre de passage avec Entrée : la note, puis le nombre récité si la matière en a un
  const champsOrdonnes = matieres.flatMap((m) =>
    reglage(m).unite ? [`note-${m}`, `recites-${m}`] : [`note-${m}`]
  );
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

    const lues = matieres.map((matiere) => ({
      matiere,
      note: lireNote(champs[matiere], reglage(matiere).bareme),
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
      toast.error(`${libelleMatiere(recitesInvalide.matiere)} : nombre récité invalide`);
      return false;
    }
    const sansNote = lues.find((l) => l.nb_recites !== null && l.note === null);
    if (sansNote) {
      toast.error(`${libelleMatiere(sansNote.matiere)} : saisissez la note`);
      return false;
    }

    const aEnvoyer = lues as { matiere: string; note: number | null; nb_recites: number | null }[];
    setEnCours(true);
    const result = await enregistrerNotesControle(controle.id, eleve.id, aEnvoyer);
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
    setChamps(versChamps(nouvelles, matieres));
    setChampsRecites(versChamps(nouveauxRecites, matieres));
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
    setTableau(false);
  };

  const enregistrerEtSuivant = async () => {
    if (index < eleves.length - 1) {
      await aller(index + 1);
    } else if (await enregistrer()) {
      toast.success('Notes enregistrées');
    }
  };

  const quitter = async () => {
    if (!(await enregistrer())) return;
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
    toast.success(valeur ? 'Notes visibles par les parents' : 'Notes masquées aux parents');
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
            <Label htmlFor="controle-visible" className="text-sm cursor-pointer">
              {visible ? 'Visible par les parents' : 'Masqué aux parents'}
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
                          value={champs[m] ?? ''}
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
                            Nb de {unite} récités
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
