import { dateLocale } from '@/lib/utils/dates';

export type PresenceSaisie = {
  eleveId: string;
  statut: 'present' | 'absent' | 'retard';
  dureeRetard?: number;
  justifie?: boolean;
};

export type BrouillonAppel = {
  date: string;
  presences: Array<[string, 'present' | 'absent' | 'retard']>;
  dureesRetard: Array<[string, number]>;
  justifies: string[];
};

export type AppelEnAttente = {
  classeId: string;
  classeNom: string;
  date: string;
  presences: PresenceSaisie[];
  creeA: number;
};

const PREFIXE_BROUILLON = 'appel-brouillon:';
const CLE_FILE_ATTENTE = 'appel-file-attente';

// Meme calcul que marquerPresences cote serveur : la cle doit designer la meme journee
// (heure locale, sinon la saisie d'apres minuit serait rattachee a la veille)
export function dateAppel(): string {
  return dateLocale();
}

function lireStorage<T>(cle: string): T | null {
  try {
    const brut = window.localStorage.getItem(cle);
    return brut ? (JSON.parse(brut) as T) : null;
  } catch {
    return null;
  }
}

function ecrireStorage(cle: string, valeur: unknown) {
  try {
    window.localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // Navigation privee ou quota plein : la saisie continue sans filet
  }
}

function supprimerStorage(cle: string) {
  try {
    window.localStorage.removeItem(cle);
  } catch {
    // Idem
  }
}

export function lireBrouillon(classeId: string): BrouillonAppel | null {
  const brouillon = lireStorage<BrouillonAppel>(`${PREFIXE_BROUILLON}${classeId}`);
  if (!brouillon || brouillon.date !== dateAppel()) return null;
  return brouillon;
}

export function ecrireBrouillon(classeId: string, brouillon: Omit<BrouillonAppel, 'date'>) {
  ecrireStorage(`${PREFIXE_BROUILLON}${classeId}`, { ...brouillon, date: dateAppel() });
}

export function effacerBrouillon(classeId: string) {
  supprimerStorage(`${PREFIXE_BROUILLON}${classeId}`);
}

export function lireFileAttente(): AppelEnAttente[] {
  return lireStorage<AppelEnAttente[]>(CLE_FILE_ATTENTE) ?? [];
}

export function ajouterEnFileAttente(appel: AppelEnAttente) {
  const file = lireFileAttente().filter(
    (a) => !(a.classeId === appel.classeId && a.date === appel.date)
  );
  file.push(appel);
  ecrireStorage(CLE_FILE_ATTENTE, file);
}

export function retirerDeFileAttente(classeId: string, date: string) {
  const file = lireFileAttente().filter((a) => !(a.classeId === classeId && a.date === date));
  if (file.length > 0) {
    ecrireStorage(CLE_FILE_ATTENTE, file);
  } else {
    supprimerStorage(CLE_FILE_ATTENTE);
  }
}

// La date de l'appel est fixee par le serveur au moment de l'envoi : un appel garde
// en attente jusqu'au lendemain serait enregistre sur le mauvais jour.
export function estPerime(appel: AppelEnAttente): boolean {
  return appel.date !== dateAppel();
}
