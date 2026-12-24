'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  noterRecitationPoeme,
  supprimerRecitationPoeme,
  type EleveSeancePoeme,
  type Poeme,
  type RecitationPoeme,
  type ResultatPoeme,
  type SeancePoeme,
} from '@/lib/actions/poemes';
import BarreAvancement from '@/components/poemes/barre-avancement';
import LecteurPoeme from '@/components/poemes/lecteur-poeme';
import { formaterNoteSur20, lireNoteSur20 } from '@/lib/utils/note-sur-20';

type Saisie = { versDebut: number; versFin: number; remarque: string; note: string };

function saisieDepuis(position: number, nbVers: number): Saisie {
  const debut = Math.min(position + 1, nbVers);
  return { versDebut: debut, versFin: debut, remarque: '', note: '' };
}

export default function SeancePoemeCarrousel({
  seance,
}: {
  seance: SeancePoeme & { poeme: Poeme };
}) {
  const router = useRouter();
  const { poeme, classe } = seance;
  const nbVers = poeme.nb_vers;

  const [eleves, setEleves] = useState<EleveSeancePoeme[]>(seance.eleves);
  const [afficherAbsents, setAfficherAbsents] = useState(false);
  const visibles = eleves.filter((e) => afficherAbsents || e.presence_statut !== 'absent');
  const nbAbsents = eleves.length - eleves.filter((e) => e.presence_statut !== 'absent').length;

  const [index, setIndex] = useState(0);
  const eleve = visibles[index];
  const [saisie, setSaisie] = useState<Saisie>(() =>
    saisieDepuis(visibles[0]?.position ?? 0, nbVers)
  );
  const [nouveauPassage, setNouveauPassage] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [debutToucher, setDebutToucher] = useState<{ x: number; y: number } | null>(null);

  const aller = (nouvelIndex: number, liste = visibles) => {
    const borne = Math.max(0, Math.min(nouvelIndex, liste.length));
    setIndex(borne);
    setNouveauPassage(false);
    const suivant = liste[borne];
    if (suivant) setSaisie(saisieDepuis(suivant.position, nbVers));
  };

  const changerAbsents = (valeur: boolean) => {
    const liste = eleves.filter((e) => valeur || e.presence_statut !== 'absent');
    setAfficherAbsents(valeur);
    const position = eleve ? liste.findIndex((e) => e.id === eleve.id) : -1;
    aller(position === -1 ? 0 : position, liste);
  };

  const majEleve = (id: string, maj: (e: EleveSeancePoeme) => EleveSeancePoeme) =>
    setEleves((liste) => liste.map((e) => (e.id === id ? maj(e) : e)));

  const noter = async (resultat: ResultatPoeme) => {
    if (!eleve) return;
    if (saisie.versFin < saisie.versDebut) {
      toast.error('Le vers de fin doit suivre le vers de début');
      return;
    }
    const noteSur20 = seance.noteSur20 ? lireNoteSur20(saisie.note) : null;
    if (noteSur20 === 'invalide') {
      toast.error('La note doit être comprise entre 0 et 20');
      return;
    }
    setEnCours(true);
    const res = await noterRecitationPoeme({
      poemeId: poeme.id,
      eleveId: eleve.id,
      versDebut: saisie.versDebut,
      versFin: saisie.versFin,
      resultat,
      noteSur20,
      remarque: saisie.remarque,
    });
    setEnCours(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Erreur lors de l'enregistrement");
      return;
    }

    const recitation = res.data;
    majEleve(eleve.id, (e) => ({
      ...e,
      position: resultat === 'recite' ? recitation.vers_fin : e.position,
      recitations_du_jour: [...e.recitations_du_jour, recitation],
    }));
    aller(index + 1);
  };

  const annuler = async (recitation: RecitationPoeme) => {
    if (!eleve) return;
    setEnCours(true);
    const res = await supprimerRecitationPoeme(recitation.id);
    setEnCours(false);
    if (!res.success) {
      toast.error(res.error || "Erreur lors de l'annulation");
      return;
    }
    const position = res.data?.position ?? eleve.position;
    majEleve(eleve.id, (e) => ({
      ...e,
      position,
      recitations_du_jour: e.recitations_du_jour.filter((r) => r.id !== recitation.id),
    }));
    setSaisie(saisieDepuis(position, nbVers));
    toast.success('Passage annulé');
  };

  const quitter = () => {
    router.push('/prof/poemes');
    router.refresh();
  };

  const nbFaits = visibles.filter((e) => e.recitations_du_jour.length > 0).length;

  if (visibles.length === 0) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <p className="text-gray-600">Aucun élève présent dans {classe.nom}.</p>
            {nbAbsents > 0 && (
              <Button variant="outline" onClick={() => changerAbsents(true)}>
                Afficher les absents ({nbAbsents})
              </Button>
            )}
          </CardContent>
        </Card>
        <Button variant="outline" onClick={quitter}>Retour</Button>
      </div>
    );
  }

  if (!eleve) {
    const restants = visibles.filter((e) => e.recitations_du_jour.length === 0);
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardContent className="py-10 text-center space-y-6">
            <div>
              <p className="text-4xl font-bold text-green-600">{nbFaits}</p>
              <p className="text-gray-600">
                élève{nbFaits > 1 ? 's' : ''} passé{nbFaits > 1 ? 's' : ''} sur {visibles.length}
              </p>
            </div>
            {restants.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-gray-600">
                  Pas encore passé{restants.length > 1 ? 's' : ''} : {restants.map((e) => e.prenom).join(', ')}
                </p>
                <Button
                  variant="outline"
                  onClick={() => aller(visibles.findIndex((e) => e.recitations_du_jour.length === 0))}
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

  const dejaPasse = eleve.recitations_du_jour.length > 0;
  const termine = eleve.position >= nbVers;
  const borner = (v: number) => Math.max(1, Math.min(nbVers, v));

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
        if (Math.abs(deltaX) > 80 && Math.abs(deltaX) > 2 * Math.abs(deltaY)) {
          aller(deltaX < 0 ? index + 1 : index - 1);
        }
        setDebutToucher(null);
      }}
    >
      <div className="sticky top-0 z-30 -mx-4 px-4 py-3 bg-background border-b border-border mb-4">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={quitter}>
            <X className="h-4 w-4 mr-1" />
            Quitter
          </Button>
          <span className="text-sm font-medium truncate">
            {poeme.titre} · {classe.nom}
          </span>
          <span className="relative flex items-center gap-0.5 text-sm text-gray-500 flex-shrink-0">
            {index + 1} / {visibles.length}
            <ChevronDown className="h-3 w-3 opacity-60" />
            <select
              aria-label="Choisir un élève"
              className="absolute inset-0 opacity-0 cursor-pointer"
              value={index}
              onChange={(e) => aller(Number(e.target.value))}
            >
              {visibles.map((e, i) => (
                <option key={e.id} value={i}>
                  {e.recitations_du_jour.length > 0 ? '✓ ' : ''}
                  {e.prenom} {e.nom}
                </option>
              ))}
            </select>
          </span>
        </div>
        <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full mt-2 overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all"
            style={{ width: `${(nbFaits / visibles.length) * 100}%` }}
          />
        </div>
        {nbAbsents > 0 && (
          <div className="mt-2 flex items-center justify-center gap-2">
            <Switch id="afficher-absents" checked={afficherAbsents} onCheckedChange={changerAbsents} />
            <Label htmlFor="afficher-absents" className="text-sm cursor-pointer">
              Afficher les absents ({nbAbsents})
            </Label>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-5 space-y-5">
          <div className="text-center space-y-2">
            <p className="text-2xl font-bold">
              {eleve.prenom} {eleve.nom}
            </p>
            {eleve.presence_statut === 'retard' && <Badge variant="secondary">En retard</Badge>}
            {eleve.presence_statut === 'absent' && <Badge variant="destructive">Absent</Badge>}
            <div className="max-w-xs mx-auto">
              <BarreAvancement position={eleve.position} nbVers={nbVers} />
            </div>
          </div>

          {dejaPasse && (
            <div className="rounded-md border p-3 space-y-2">
              <p className="text-sm text-gray-500">Déjà passé aujourd&apos;hui</p>
              {eleve.recitations_du_jour.map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1">
                    Vers {r.vers_debut}
                    {r.vers_fin !== r.vers_debut && ` à ${r.vers_fin}`} ·{' '}
                    <span className={r.resultat === 'recite' ? 'text-green-700' : 'text-red-700'}>
                      {r.resultat === 'recite' ? 'Récité' : 'À refaire'}
                    </span>
                    {r.note_sur_20 != null && ` · ${formaterNoteSur20(r.note_sur_20)}`}
                    {r.remarque && <span className="block text-gray-500 italic">{r.remarque}</span>}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Annuler ce passage"
                    disabled={enCours}
                    onClick={() => annuler(r)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {dejaPasse && !nouveauPassage ? (
            <Button variant="outline" className="w-full" onClick={() => setNouveauPassage(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Nouveau passage
            </Button>
          ) : (
            <>
              {termine && (
                <p className="text-sm text-center text-green-700 dark:text-green-400">
                  Poème terminé : le passage portera sur une reprise.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                {(['versDebut', 'versFin'] as const).map((champ) => (
                  <div key={champ} className="space-y-1">
                    <Label htmlFor={champ}>{champ === 'versDebut' ? 'Du vers' : 'Au vers'}</Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Moins"
                        onClick={() =>
                          setSaisie((s) => {
                            const v = borner(s[champ] - 1);
                            return champ === 'versDebut'
                              ? { ...s, versDebut: v }
                              : { ...s, versFin: Math.max(v, s.versDebut) };
                          })
                        }
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input
                        id={champ}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={nbVers}
                        className="text-center text-lg"
                        value={saisie[champ]}
                        onChange={(e) => {
                          const v = borner(Number(e.target.value) || 1);
                          setSaisie((s) =>
                            champ === 'versDebut'
                              ? { ...s, versDebut: v, versFin: Math.max(s.versFin, v) }
                              : { ...s, versFin: v }
                          );
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Plus"
                        onClick={() =>
                          setSaisie((s) => {
                            const v = borner(s[champ] + 1);
                            return champ === 'versDebut'
                              ? { ...s, versDebut: v, versFin: Math.max(s.versFin, v) }
                              : { ...s, versFin: v };
                          })
                        }
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 text-center">Le poème compte {nbVers} vers</p>

              {seance.noteSur20 && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="note-sur-20" className="shrink-0">Note</Label>
                  <Input
                    id="note-sur-20"
                    inputMode="decimal"
                    className="w-24 text-center"
                    placeholder="—"
                    value={saisie.note}
                    onChange={(e) => setSaisie((s) => ({ ...s, note: e.target.value }))}
                  />
                  <span className="text-sm text-gray-500">/ 20</span>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="remarque">Remarque (facultatif)</Label>
                <Textarea
                  id="remarque"
                  rows={2}
                  value={saisie.remarque}
                  onChange={(e) => setSaisie((s) => ({ ...s, remarque: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-red-300 text-red-700 hover:bg-red-50 h-14"
                  disabled={enCours}
                  onClick={() => noter('a_refaire')}
                >
                  <RotateCcw className="h-5 w-5 mr-2" />
                  À refaire
                </Button>
                <Button
                  size="lg"
                  className="bg-green-600 hover:bg-green-700 h-14"
                  disabled={enCours}
                  onClick={() => noter('recite')}
                >
                  <Check className="h-5 w-5 mr-2" />
                  Récité
                </Button>
              </div>
            </>
          )}

          <div className="flex justify-between">
            <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => aller(index - 1)}>
              <ArrowLeft className="h-4 w-4 mr-1" />
              Précédent
            </Button>
            <Button variant="ghost" size="sm" onClick={() => aller(index + 1)}>
              {dejaPasse ? 'Suivant' : 'Passer'}
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="p-4">
          <LecteurPoeme poemeId={poeme.id} />
        </CardContent>
      </Card>
    </div>
  );
}
