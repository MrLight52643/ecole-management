export const NIVEAUX_COMPETENCE = [
  { value: 'acquis', label: 'Acquis', court: 'A' },
  { value: 'en_cours', label: 'En cours', court: 'EC' },
  { value: 'non_acquis', label: 'Non acquis', court: 'NA' },
  { value: 'ne', label: 'N.E.', court: 'NE' },
] as const;

export type NiveauCompetence = (typeof NIVEAUX_COMPETENCE)[number]['value'];

export const APPRECIATIONS = [
  { value: 'tres_bonne', label: 'Très bonne progression' },
  { value: 'satisfaisante', label: 'Progression satisfaisante' },
  { value: 'a_renforcer', label: 'À renforcer' },
] as const;

export type Appreciation = (typeof APPRECIATIONS)[number]['value'];

export type CompetenceBilan = {
  libelle: string;
  niveau: NiveauCompetence | null;
  personnalise?: boolean;
};

export type DomaineBilan = {
  titre: string;
  competences: CompetenceBilan[];
  personnalise?: boolean;
  note?: number | null;
};

export const BAREMES = [10, 20] as const;

export type Bareme = (typeof BAREMES)[number];

export type ContenuBilan = {
  domaines: DomaineBilan[];
  bareme?: Bareme;
  enseignant: string;
  date_bilan: string;
  points_forts: string;
  a_retravailler: string;
  objectifs: string;
  // Comportement et attentes vis-à-vis de l'élève (absent des bilans antérieurs)
  comportement?: string;
  appreciation: Appreciation | null;
};

export const TITRE_FICHE = 'Fiche d’évaluation individuelle';
export const SOUS_TITRE_FICHE = 'Niveau 1 – Madrassa | Année scolaire : septembre à juin';

export const CONSIGNE_FICHE =
  'Cocher une seule case par compétence. Évaluer ce que l’élève sait faire seul, sans confondre réussite ponctuelle et maîtrise régulière.';

export const LEGENDE_FICHE = [
  { label: 'Acquis', description: 'L’élève réalise la compétence correctement et de façon autonome.' },
  { label: 'En cours', description: 'L’élève progresse, mais a encore besoin d’aide ou de répétitions.' },
  { label: 'Non acquis', description: 'La compétence n’est pas encore maîtrisée.' },
  { label: 'N.E.', description: 'Non évalué.' },
];

export type GrilleBilan = { titre: string; competences: string[] }[];

export const GRILLE_BILAN_ARABE: GrilleBilan = [
  {
    titre: 'Lecture arabe',
    competences: [
      'Reconnaît les lettres de l’alphabet arabe dans le désordre.',
      'Prononce correctement les lettres étudiées.',
      'Reconnaît les lettres sous leurs formes isolée, initiale, médiane et finale.',
      'Maîtrise les signes étudiés : fatha, kasra et damma.',
      'Lit les lettres et syllabes avec le soukoun.',
      'Reconnaît et lit les voyelles longues (madd) étudiées.',
      'Déchiffre des syllabes simples sans deviner.',
      'Lit des mots courts, notamment des mots de trois lettres.',
      'Lit les mots avec les signes étudiés : voyelles, madd et soukoun.',
      'Commence à lire avec chadda et tanwin lorsque ces notions ont été travaillées.',
      'Lit les mots étudiés avec de moins en moins d’aide.',
    ],
  },
  {
    titre: 'Écriture arabe',
    competences: [
      'Reconnaît et écrit les lettres de mémoire.',
      'Écrit les lettres sous leurs formes isolée, initiale, médiane et finale.',
      'Respecte le sens de l’écriture arabe (de droite à gauche).',
      'Place correctement les points des lettres.',
      'Écrit les lettres avec les signes étudiés.',
      'Copie correctement des syllabes et des mots simples.',
      'Écrit des mots courts sous dictée.',
      'Écrit des mots avec les voyelles courtes et longues étudiées.',
      'Écrit des mots avec soukoun, chadda et tanwin lorsque ces signes ont été étudiés.',
    ],
  },
  {
    titre: 'Arabe oral',
    competences: [
      'Se présente en donnant son nom.',
      'Indique son âge.',
      'Dit son origine et son adresse selon les attentes du cours.',
      'Utilise des formules de politesse.',
      'Compte jusqu’à 10.',
      'Connaît et utilise quelques expressions sur la météo.',
      'Nomme quelques animaux étudiés.',
      'Utilise les mots : dessous, dessus, devant et derrière.',
    ],
  },
  {
    titre: 'Vocabulaire',
    competences: [
      'Reconnaît et nomme les outils scolaires étudiés.',
      'Reconnaît et nomme les vêtements étudiés.',
      'Reconnaît et nomme les aliments étudiés.',
      'Nomme les membres du corps étudiés.',
      'Connaît les jours de la semaine.',
    ],
  },
  {
    titre: 'Coran et mémorisation',
    competences: [
      'Récite les sourates apprises dans le programme (An-Nâs à Al-Fîl selon ses acquis).',
      'Récite les passages mémorisés avec une prononciation travaillée en classe.',
      'Mémorise progressivement de nouveaux passages adaptés à ses capacités.',
      'Révise les sourates déjà apprises.',
    ],
  },
  {
    titre: 'Éducation religieuse',
    competences: [
      'Répond simplement à la question : Qui est Allah ?',
      'Identifie le Prophète Muhammad (paix et bénédictions sur lui).',
      'Explique simplement ce qu’est le Coran.',
      'Décrit les étapes des ablutions étudiées.',
      'Connaît le nom des prières et leur moment d’accomplissement.',
      'Énumère les cinq piliers de l’islam en arabe.',
      'Connaît les histoires étudiées : Adam, Nouh, Mohammed, Ayoub, Daoud et Youssouf.',
    ],
  },
  {
    titre: 'Comportement et dou’as',
    competences: [
      'Connaît la manière de passer le salam et son importance.',
      'Comprend le respect des parents et des adultes.',
      'Adopte un comportement fraternel avec les autres.',
      'Comprend l’importance de la sincérité et de dire la vérité.',
      'Applique les règles de propreté travaillées en classe.',
      'Connaît les invocations étudiées : sommeil, réveil, repas, maison, mosquée et adhan.',
    ],
  },
];

export function contenuBilanVide(
  enseignant: string,
  dateBilan: string,
  grille: GrilleBilan = GRILLE_BILAN_ARABE
): ContenuBilan {
  return {
    domaines: grille.map((d) => ({
      titre: d.titre,
      competences: d.competences.map((libelle) => ({ libelle, niveau: null })),
    })),
    bareme: 20,
    enseignant,
    date_bilan: dateBilan,
    points_forts: '',
    a_retravailler: '',
    objectifs: '',
    comportement: '',
    appreciation: null,
  };
}

export function moyenneBilan(contenu: ContenuBilan): number | null {
  const notes = contenu.domaines
    .map((d) => d.note)
    .filter((n): n is number => typeof n === 'number');
  if (notes.length === 0) return null;
  return Math.round((notes.reduce((a, b) => a + b, 0) / notes.length) * 100) / 100;
}

export function formatNote(note: number): string {
  return note.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

export function bilanComplet(contenu: ContenuBilan): boolean {
  return contenu.domaines.every((d) => d.competences.every((c) => c.niveau !== null));
}
