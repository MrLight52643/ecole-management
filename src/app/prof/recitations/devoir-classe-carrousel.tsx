'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Check, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  creerDevoirRecitation,
  type EleveSeance,
  type PlageSourate,
  type SeanceRecitation,
} from '@/lib/actions/recitations';
import { calculerPlageSuivante, dansSeptJours, resumePlage } from '@/lib/helpers/recitation-suivante';
import { dateLocale, formatDate } from '@/lib/utils/dates';
import { effacerPersistance, ecrirePersistance, lirePersistance } from '@/hooks/use-persisted-state';
import PlageEditor from './seance/[classeId]/plage-editor';

// Clé stable par plage : supprimer une plage ne doit pas décaler l'état des éditeurs
type PlageDevoir = { cle: string; plage: PlageSourate | null };
type Saisie = { plages: PlageDevoir[]; consignes: string };

let compteurCles = 0;
const nouvelleCle = () => `devoir-${++compteurCles}`;

// Devoirs de la classe conservés 5 min dans la session : un rafraîchissement reprend sur le même élève
type DevoirsPersistes = {
  eleveId: string | null;
  saisies: Record<string, Saisie>;
  date: string;
  donnes: Record<string, PlageSourate[]>;
};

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

// Devoirs encore à faire : ceux attendus et ceux déjà donnés aujourd'hui
function devoirsEnAttente(eleve: EleveSeance) {
  return [...eleve.devoirs_attendus, ...eleve.devoirs_donnes];
}

// La suite du devoir en attente, sinon de la dernière récitation, sinon de la progression
function plageProposee(eleve: EleveSeance): PlageSourate | null {
  const enAttente = devoirsEnAttente(eleve);
  if (enAttente.length > 0) return calculerPlageSuivante(plageDepuisLigne(enAttente[enAttente.length - 1]), undefined, eleve.sens_palier1);
  const derniere = eleve.derniere_recitation[eleve.derniere_recitation.length - 1];
  if (derniere) return calculerPlageSuivante(plageDepuisLigne(derniere), undefined, eleve.sens_palier1);
  if (eleve.progression) {
    return calculerPlageSuivante(
      {
        sourateDebutNumero: eleve.progression.sourate_debut_numero,
        sourateFinNumero: eleve.progression.sourate_fin_numero,
        versetDebut: eleve.progression.dernier_verset_fin,
        versetFin: eleve.progression.dernier_verset_fin,
      },
      10,
      eleve.sens_palier1
    );
  }
  return null;
}

const normaliser = (valeur: string) =>
  valeur.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Révision : rien n'est proposé, le prof choisit ce qui est à réviser
const saisieInitiale = (eleve: EleveSeance, revision: boolean): Saisie => ({
  plages: [{ cle: nouvelleCle(), plage: revision ? null : plageProposee(eleve) }],
  consignes: '',
});

export default function DevoirClasseCarrousel({
  seance,
  onFermer,
}: {
  seance: SeanceRecitation;
  onFermer: () => void;
}) {
  const eleves = seance.eleves;
  const revision = seance.type === 'revision';
  const [index, setIndex] = useState(0);
  const [saisies, setSaisies] = useState<Record<string, Saisie>>({});
  const [date, setDate] = useState(dansSeptJours());
  const [donnes, setDonnes] = useState<Record<string, PlageSourate[]>>({});
  const [enCours, setEnCours] = useState(false);
  const [recherche, setRecherche] = useState('');

  const eleve = eleves[index];
  const saisie = eleve ? saisies[eleve.id] : undefined;
  const majSaisie = (modif: Partial<Saisie>) => {
    if (!eleve || !saisie) return;
    setSaisies((precedent) => ({ ...precedent, [eleve.id]: { ...saisie, ...modif } }));
  };

  const clePersistance = `devoir-classe:${revision ? 'revision:' : ''}${seance.classe.id}:${dateLocale()}`;
  const restaureRef = useRef(false);

  useLayoutEffect(() => {
    const stockee = lirePersistance<DevoirsPersistes>(clePersistance);
    restaureRef.current = true;
    if (!stockee) return;
    const position = stockee.eleveId ? eleves.findIndex((e) => e.id === stockee.eleveId) : eleves.length;
    setIndex(position === -1 ? 0 : position);
    setDate(stockee.date);
    setDonnes(stockee.donnes);
    // Nouvelles clés : le compteur repart de zéro au rechargement et créerait des doublons
    setSaisies(
      Object.fromEntries(
        Object.entries(stockee.saisies).map(([id, s]) => [
          id,
          { ...s, plages: s.plages.map((p) => ({ ...p, cle: nouvelleCle() })) },
        ])
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaureRef.current) return;
    ecrirePersistance(clePersistance, {
      eleveId: eleves[index]?.id ?? null,
      saisies,
      date,
      donnes,
    } satisfies DevoirsPersistes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, saisies, date, donnes]);

  // Devoir proposé calculé une fois par élève, au premier passage
  useEffect(() => {
    if (!restaureRef.current || !eleve || saisies[eleve.id]) return;
    setSaisies((precedent) =>
      precedent[eleve.id] ? precedent : { ...precedent, [eleve.id]: saisieInitiale(eleve, revision) }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, saisies]);

  const aller = (cible: number) => setIndex(Math.min(Math.max(cible, 0), eleves.length));

  const terminer = () => {
    effacerPersistance(clePersistance);
    onFermer();
  };

  const valider = async () => {
    if (!eleve || !saisie) return;
    const plages = saisie.plages
      .map((p) => p.plage)
      .filter((plage): plage is PlageSourate => Boolean(plage && plage.sourateDebutNumero));

    if (plages.length === 0) {
      toast.error('Indiquez la plage du devoir');
      return;
    }
    if (plages.some((p) => p.sourateFinNumero < p.sourateDebutNumero ||
      (p.sourateDebutNumero === p.sourateFinNumero && p.versetFin < p.versetDebut))) {
      toast.error('Plage invalide : la fin doit suivre le début');
      return;
    }
    if (!date) {
      toast.error('Indiquez la date du devoir');
      return;
    }

    setEnCours(true);
    const result = await creerDevoirRecitation({
      eleveId: eleve.id,
      classeId: seance.classe.id,
      plages,
      datePrevue: date,
      consignes: saisie.consignes.trim() || undefined,
      type: seance.type,
    });
    setEnCours(false);

    if (!result.success) {
      toast.error(`${eleve.prenom} : ${result.error || 'devoir non enregistré'}`);
      return;
    }

    setDonnes((precedent) => ({ ...precedent, [eleve.id]: plages }));
    aller(index + 1);
  };

  const nombreDonnes = eleves.filter((e) => donnes[e.id]).length;

  if (eleves.length === 0) {
    return <p className="text-center text-gray-600 py-6">Aucun élève dans {seance.classe.nom}.</p>;
  }

  // Fin : récapitulatif
  if (index >= eleves.length) {
    const restants = eleves.filter((e) => !donnes[e.id]);

    return (
      <Card>
        <CardContent className="py-8 text-center space-y-6">
          <div>
            <p className="text-4xl font-bold text-green-600">{nombreDonnes}</p>
            <p className="text-gray-600">
              devoir{nombreDonnes > 1 ? 's' : ''} donné{nombreDonnes > 1 ? 's' : ''} sur {eleves.length} élève
              {eleves.length > 1 ? 's' : ''}
            </p>
          </div>

          {restants.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-gray-600">
                Sans devoir : {restants.map((e) => e.prenom).join(', ')}
              </p>
              <Button variant="outline" onClick={() => aller(eleves.findIndex((e) => !donnes[e.id]))}>
                Reprendre les élèves restants
              </Button>
            </div>
          )}

          <Button size="lg" className="w-full" onClick={terminer}>
            Terminer
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!saisie) return null;

  const enAttente = devoirsEnAttente(eleve);
  const donne = donnes[eleve.id];

  const terme = normaliser(recherche.trim());
  const resultats = terme
    ? eleves
        .map((e, i) => ({ e, i }))
        .filter(({ e }) =>
          normaliser(`${e.prenom} ${e.nom}`).includes(terme) || normaliser(`${e.nom} ${e.prenom}`).includes(terme)
        )
    : [];

  return (
    <div className="space-y-4">
      {/* Accès direct à un élève */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un élève..."
            className="pl-9"
          />
        </div>
        {terme && (
          <div className="rounded-lg border divide-y max-h-48 overflow-y-auto">
            {resultats.length === 0 ? (
              <p className="px-3 py-2 text-sm text-gray-500">Aucun élève trouvé</p>
            ) : (
              resultats.map(({ e, i }) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    aller(i);
                    setRecherche('');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-left hover:bg-muted"
                >
                  <span>
                    {e.prenom} {e.nom}
                  </span>
                  {donnes[e.id] && <Check className="h-4 w-4 text-green-600" />}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Progression */}
      <div>
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium truncate">{seance.classe.nom}</span>
          <span className="text-gray-500 flex-shrink-0">
            {index + 1} / {eleves.length}
          </span>
        </div>
        <div className="h-1 bg-gray-200 dark:bg-gray-800 rounded-full mt-2 overflow-hidden">
          <div
            className="h-full bg-green-500 transition-all"
            style={{ width: `${(nombreDonnes / eleves.length) * 100}%` }}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <p className="text-2xl font-bold">
              {eleve.prenom} {eleve.nom}
            </p>
            {eleve.presence_statut === 'absent' && <Badge variant="destructive">Absent</Badge>}
          </div>

          {eleve.derniere_recitation.length > 0 && (
            <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
              <p className="text-xs text-gray-500">
                {revision ? 'Dernière révision' : 'Dernière récitation'} · {formatDate(eleve.derniere_recitation[0].date_recitation)}
              </p>
              {eleve.derniere_recitation.map((r) => (
                <p key={r.id}>{resumePlage(plageDepuisLigne(r))}</p>
              ))}
            </div>
          )}

          {enAttente.length > 0 && (
            <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-800">
              Devoir déjà à faire : {enAttente.map((d) => resumePlage(plageDepuisLigne(d))).join(' + ')}
            </div>
          )}

          {donne && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 flex items-center gap-2">
              <Check className="h-4 w-4 flex-shrink-0" />
              Devoir donné : {donne.map(resumePlage).join(' + ')}
            </div>
          )}

          {/* Devoir proposé, modifiable */}
          <div className="space-y-3">
            <p className="text-xs text-gray-500">Devoir proposé</p>
            {saisie.plages.map((p, i) => (
              <div key={p.cle} className="space-y-1">
                {saisie.plages.length > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Plage {i + 1}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => majSaisie({ plages: saisie.plages.filter((d) => d.cle !== p.cle) })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                <PlageEditor
                  plage={p.plage}
                  onChange={(plage) =>
                    majSaisie({ plages: saisie.plages.map((d) => (d.cle === p.cle ? { ...d, plage } : d)) })
                  }
                />
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => majSaisie({ plages: [...saisie.plages, { cle: nouvelleCle(), plage: null }] })}
            >
              <Plus className="h-4 w-4 mr-1" />
              Ajouter une plage
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-500">Date prévue</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-gray-500">Consignes (optionnel)</Label>
            <Textarea
              rows={2}
              value={saisie.consignes}
              onChange={(e) => majSaisie({ consignes: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => aller(index - 1)} disabled={index === 0 || enCours}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          Précédent
        </Button>
        <Button variant="ghost" onClick={() => aller(index + 1)} disabled={enCours}>
          Passer
        </Button>
        <Button onClick={valider} disabled={enCours}>
          {enCours ? 'Envoi...' : 'Valider'}
          <ArrowRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}
