import { SOURATES } from '@/lib/data/sourates';

export type Palier = {
  numero: number;
  nom: string;
  couleur: string;
  // Sourates dans l'ordre où l'élève les apprend
  sourates: number[];
};

function suite(depart: number, arrivee: number): number[] {
  const pas = depart <= arrivee ? 1 : -1;
  return Array.from({ length: Math.abs(arrivee - depart) + 1 }, (_, i) => depart + i * pas);
}

export const PALIERS: Palier[] = [
  { numero: 1, nom: 'An-Nas → An-Naba', couleur: 'bg-red-500', sourates: suite(114, 78) },
  { numero: 2, nom: "Al-Jumua → Al-Mursalat", couleur: 'bg-orange-500', sourates: suite(62, 77) },
  { numero: 3, nom: 'Al-Ahqaf → As-Saff', couleur: 'bg-yellow-500', sourates: suite(46, 61) },
  { numero: 4, nom: 'Ya-Sin → Al-Jathiya', couleur: 'bg-green-500', sourates: suite(36, 45) },
  { numero: 5, nom: 'Al-Ankabut → Fatir', couleur: 'bg-blue-500', sourates: suite(29, 35) },
  { numero: 6, nom: 'Maryam → Al-Qasas', couleur: 'bg-violet-500', sourates: suite(19, 28) },
];

const SOURATE_HORS_PARCOURS_MAX = 18;
const NIVEAU_PARCOURS_FINI = PALIERS.length + 1;

function palierDeSourate(numero: number): Palier | undefined {
  return PALIERS.find((p) => p.sourates.includes(numero));
}

// descendant : An-Nas vers An-Naba ; ascendant : An-Naba vers An-Nas. Seul le palier 1 a un sens.
export type SensPalier1 = 'descendant' | 'ascendant';

function ordreDuPalier(palier: Palier, sensPalier1: SensPalier1): number[] {
  return palier.numero === 1 && sensPalier1 === 'ascendant'
    ? [...palier.sourates].reverse()
    : palier.sourates;
}

/**
 * Sourate à proposer une fois la plage terminée, dans l'ordre du parcours.
 * Hors parcours (sourates 1 à 18), on continue simplement au numéro suivant.
 * Retourne null à la fin du dernier palier.
 */
export function sourateSuivanteParcours(
  sourateDebut: number,
  sourateFin: number,
  sensPalier1: SensPalier1 = 'descendant'
): number | null {
  const palier = palierDeSourate(sourateFin);
  if (!palier) return sourateFin + 1;

  const ordre = ordreDuPalier(palier, sensPalier1);
  const dernierIndex = Math.max(
    ...ordre.map((s, i) => (s >= sourateDebut && s <= sourateFin ? i : -1))
  );

  return ordre[dernierIndex + 1] ?? PALIERS[palier.numero]?.sourates[0] ?? null;
}

export type RecitationProgression = {
  sourate_debut_numero: number;
  sourate_fin_numero: number;
  verset_debut: number;
  verset_fin: number;
  note: string;
  created_at: string | Date;
};

export type CorrectionSourate = {
  sourate_numero: number;
  maitrisee: boolean;
  updated_at: string | Date;
};

export type SourateProgression = {
  numero: number;
  nomArabe: string;
  nomFrancais: string;
  nombreVersets: number;
  versetsRecites: number;
  maitrisee: boolean;
};

export type PalierProgression = {
  numero: number;
  nom: string;
  couleur: string;
  pourcentage: number;
  sourates: SourateProgression[];
};

function versetsDeLaPlage(r: RecitationProgression, numero: number, nombreVersets: number): number[] {
  const debut = numero === r.sourate_debut_numero ? Math.max(r.verset_debut, 1) : 1;
  const fin = numero === r.sourate_fin_numero ? Math.min(r.verset_fin, nombreVersets) : nombreVersets;
  return suiteCroissante(debut, fin);
}

function suiteCroissante(debut: number, fin: number): number[] {
  return fin < debut ? [] : suite(debut, fin);
}

/**
 * Sourates du palier 1 situées avant la position la plus avancée de l'élève, selon son sens.
 * Vide si l'élève a atteint un palier suivant : le calcul rend déjà le palier 1 complet.
 */
export function souratesPrecedentesPalier1(
  recitations: RecitationProgression[],
  sensPalier1: SensPalier1
): number[] {
  const numeros = recitations
    .filter((r) => r.note !== 'a_refaire')
    .flatMap((r) => suiteCroissante(r.sourate_debut_numero, r.sourate_fin_numero));

  const palier1 = PALIERS[0];
  if (numeros.some((n) => n > 1 && !palier1.sourates.includes(n))) return [];

  const ordre = ordreDuPalier(palier1, sensPalier1);
  const position = Math.max(...numeros.map((n) => ordre.indexOf(n)), 0);

  return ordre.slice(0, position);
}

/**
 * Progression par palier :
 * - le palier le plus avancé atteint rend les précédents complets ;
 * - une récitation dans les sourates 2 à 18 rend tout le parcours complet ;
 * - une correction prime sur le calcul, pour sa sourate seulement.
 */
export function calculerProgressionPaliers(
  recitations: RecitationProgression[],
  corrections: CorrectionSourate[]
): PalierProgression[] {
  const comptees = recitations.filter((r) => r.note !== 'a_refaire');
  const correctionsParSourate = new Map(corrections.map((c) => [c.sourate_numero, c]));

  const versetsParSourate = new Map<number, Set<number>>();
  let niveau = 0;

  for (const r of comptees) {
    for (let numero = r.sourate_debut_numero; numero <= r.sourate_fin_numero; numero++) {
      const nombreVersets = SOURATES.find((s) => s.numero === numero)?.nombre_versets ?? 0;
      const versets = versetsDeLaPlage(r, numero, nombreVersets);
      if (versets.length === 0) continue;

      if (numero > 1 && numero <= SOURATE_HORS_PARCOURS_MAX) niveau = NIVEAU_PARCOURS_FINI;
      niveau = Math.max(niveau, palierDeSourate(numero)?.numero ?? 0);

      const correction = correctionsParSourate.get(numero);
      const anterieure =
        correction && new Date(r.created_at).getTime() <= new Date(correction.updated_at).getTime();
      if (anterieure) continue;

      const dejaRecites = versetsParSourate.get(numero) ?? new Set<number>();
      versets.forEach((v) => dejaRecites.add(v));
      versetsParSourate.set(numero, dejaRecites);
    }
  }

  for (const c of corrections) {
    if (c.maitrisee) niveau = Math.max(niveau, palierDeSourate(c.sourate_numero)?.numero ?? 0);
  }

  return PALIERS.map((palier) => {
    const sourates = palier.sourates.map((numero) => {
      const sourate = SOURATES.find((s) => s.numero === numero)!;
      const correction = correctionsParSourate.get(numero);
      const complete = correction ? correction.maitrisee : palier.numero < niveau;
      const versetsRecites = complete
        ? sourate.nombre_versets
        : (versetsParSourate.get(numero)?.size ?? 0);

      return {
        numero,
        nomArabe: sourate.nom_arabe,
        nomFrancais: sourate.nom_francais,
        nombreVersets: sourate.nombre_versets,
        versetsRecites,
        maitrisee: versetsRecites === sourate.nombre_versets,
      };
    });

    const total = sourates.reduce((somme, s) => somme + s.nombreVersets, 0);
    const recites = sourates.reduce((somme, s) => somme + s.versetsRecites, 0);

    return {
      numero: palier.numero,
      nom: palier.nom,
      couleur: palier.couleur,
      pourcentage: Math.floor((recites / total) * 100),
      sourates,
    };
  });
}

// Échelle des notes de récitation, de la plus faible à la meilleure
export const NOTES_MAITRISE = [
  { value: 'a_refaire', label: 'À refaire', couleur: 'bg-red-500' },
  { value: 'assez_bien', label: 'Assez bien', couleur: 'bg-orange-500' },
  { value: 'bien', label: 'Bien', couleur: 'bg-yellow-500' },
  { value: 'tres_bien', label: 'Très bien', couleur: 'bg-blue-500' },
  { value: 'excellent', label: 'Excellent', couleur: 'bg-green-500' },
] as const;

export type CaseSourate = SourateProgression & {
  // Moyenne des notes des récitations de la sourate, ramenée à la note la plus proche
  note: (typeof NOTES_MAITRISE)[number] | null;
};

export type GroupeSourates = {
  palier: PalierProgression | null;
  sourates: CaseSourate[];
};

/**
 * Tableau des sourates par palier, puis les sourates 18 à 1 hors parcours.
 * Une sourate faite ou commencée prend la couleur de la moyenne de ses notes.
 */
export function calculerTableauSourates(
  recitations: RecitationProgression[],
  corrections: CorrectionSourate[]
): GroupeSourates[] {
  const rangs = new Map<string, number>(NOTES_MAITRISE.map((n, i) => [n.value, i]));
  const notesParSourate = new Map<number, number[]>();
  const versetsHorsParcours = new Map<number, Set<number>>();
  const correctionsParSourate = new Map(corrections.map((c) => [c.sourate_numero, c]));

  for (const r of recitations) {
    for (let numero = r.sourate_debut_numero; numero <= r.sourate_fin_numero; numero++) {
      const nombreVersets = SOURATES.find((s) => s.numero === numero)?.nombre_versets ?? 0;
      const versets = versetsDeLaPlage(r, numero, nombreVersets);
      if (versets.length === 0) continue;

      const rang = rangs.get(r.note);
      if (rang !== undefined) notesParSourate.set(numero, [...(notesParSourate.get(numero) ?? []), rang]);

      if (numero > SOURATE_HORS_PARCOURS_MAX || r.note === 'a_refaire') continue;
      const correction = correctionsParSourate.get(numero);
      if (correction && new Date(r.created_at).getTime() <= new Date(correction.updated_at).getTime()) continue;
      const deja = versetsHorsParcours.get(numero) ?? new Set<number>();
      versets.forEach((v) => deja.add(v));
      versetsHorsParcours.set(numero, deja);
    }
  }

  const avecNote = (s: SourateProgression): CaseSourate => {
    const notes = notesParSourate.get(s.numero);
    const moyenne = notes ? Math.round(notes.reduce((a, b) => a + b, 0) / notes.length) : null;
    return { ...s, note: moyenne === null ? null : NOTES_MAITRISE[moyenne] };
  };

  const horsParcours = suite(SOURATE_HORS_PARCOURS_MAX, 1).map((numero) => {
    const sourate = SOURATES.find((s) => s.numero === numero)!;
    const correction = correctionsParSourate.get(numero);
    const versetsRecites =
      correction?.maitrisee
        ? sourate.nombre_versets
        : (versetsHorsParcours.get(numero)?.size ?? 0);
    return avecNote({
      numero,
      nomArabe: sourate.nom_arabe,
      nomFrancais: sourate.nom_francais,
      nombreVersets: sourate.nombre_versets,
      versetsRecites,
      maitrisee: versetsRecites === sourate.nombre_versets,
    });
  });

  return [
    ...calculerProgressionPaliers(recitations, corrections).map((palier) => ({
      palier,
      sourates: palier.sourates.map(avecNote),
    })),
    { palier: null, sourates: horsParcours },
  ];
}
