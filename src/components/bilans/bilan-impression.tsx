import {
  APPRECIATIONS,
  CONSIGNE_FICHE,
  LEGENDE_FICHE,
  NIVEAUX_COMPETENCE,
  SOUS_TITRE_FICHE,
  TITRE_FICHE,
  formatNote,
  moyenneBilan,
  type Appreciation,
  type NiveauCompetence,
} from '@/lib/constants/grille-bilan-arabe';
import type { BilanImprimable } from '@/lib/actions/bilans';
import { formatDate } from '@/lib/utils/dates';
import BoutonImprimer from './bouton-imprimer';
import { cn } from '@/lib/utils';

// Mêmes couleurs que la saisie prof/admin
const COULEURS_NIVEAU: Record<NiveauCompetence, { case: string; entete: string }> = {
  acquis: { case: 'bg-green-600 text-white', entete: 'bg-green-100 text-green-800' },
  en_cours: { case: 'bg-orange-500 text-white', entete: 'bg-orange-100 text-orange-800' },
  non_acquis: { case: 'bg-red-600 text-white', entete: 'bg-red-100 text-red-800' },
  ne: { case: 'bg-gray-500 text-white', entete: 'bg-gray-100 text-gray-700' },
};

const COULEURS_APPRECIATION: Record<Appreciation, string> = {
  tres_bonne: 'bg-green-600 text-white border-green-600',
  satisfaisante: 'bg-orange-500 text-white border-orange-500',
  a_renforcer: 'bg-red-600 text-white border-red-600',
};

function Case({ cochee }: { cochee: boolean }) {
  return <span className="inline-block w-5 text-center">{cochee ? '☒' : '☐'}</span>;
}

function Bloc({ titre, texte }: { titre: string; texte: string }) {
  return (
    <div className="break-inside-avoid">
      <p className="font-semibold">{titre}</p>
      <p className="whitespace-pre-wrap min-h-[3rem] border-b border-dotted border-gray-400 pb-1">
        {texte}
      </p>
    </div>
  );
}

export default function BilanImpression({ bilan }: { bilan: BilanImprimable }) {
  const { contenu } = bilan;
  const bareme = contenu.bareme ?? 20;
  const moyenne = moyenneBilan(contenu);

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white py-6 print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-4 print:hidden">
        <p className="text-sm text-gray-600">{bilan.mention}</p>
        <BoutonImprimer />
      </div>

      <article className="mx-auto max-w-[210mm] bg-white text-black [print-color-adjust:exact] p-8 print:p-0 shadow print:shadow-none text-[13px] leading-snug space-y-4">
        <header className="text-center space-y-1">
          <h1 className="text-xl font-bold uppercase">{TITRE_FICHE}</h1>
          <p className="font-medium">{SOUS_TITRE_FICHE}</p>
          <p className="text-xs text-gray-600">
            {bilan.titre_periode} · {bilan.mention}
          </p>
        </header>

        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
          <p>
            <span className="font-semibold">Nom et prénom : </span>
            {bilan.eleve_nom}
          </p>
          <p>
            <span className="font-semibold">Classe : </span>
            {bilan.classe_nom}
          </p>
          <p>
            <span className="font-semibold">Enseignant(e) : </span>
            {contenu.enseignant}
          </p>
          <p>
            <span className="font-semibold">Date : </span>
            {formatDate(contenu.date_bilan)}
          </p>
        </div>

        <div className="space-y-1">
          <p>
            <span className="font-semibold">Consigne : </span>
            {CONSIGNE_FICHE}
          </p>
          <ul className="text-xs text-gray-700 space-y-0.5">
            {LEGENDE_FICHE.map((l) => {
              const niveau = NIVEAUX_COMPETENCE.find((n) => n.label === l.label);
              return (
                <li key={l.label} className="flex items-center gap-1.5">
                  {niveau && <span className={cn('inline-block h-3 w-3 rounded-sm', COULEURS_NIVEAU[niveau.value].case)} />}
                  <span><span className="font-semibold">{l.label}</span> : {l.description}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {contenu.domaines.map((domaine, i) => (
          <table key={i} className="w-full border-collapse break-inside-avoid">
            <thead>
              <tr>
                <th className="border border-gray-500 bg-gray-100 px-2 py-1 text-left uppercase">
                  {i + 1}. {domaine.titre}
                  {typeof domaine.note === 'number' && (
                    <span className="normal-case"> — {formatNote(domaine.note)}/{bareme}</span>
                  )}
                </th>
                {NIVEAUX_COMPETENCE.map((n) => (
                  <th
                    key={n.value}
                    className={cn('border border-gray-500 px-1 py-1 w-[70px] text-center font-semibold', COULEURS_NIVEAU[n.value].entete)}
                  >
                    {n.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {domaine.competences.map((c, j) => (
                <tr key={j}>
                  <td className="border border-gray-500 px-2 py-1">{c.libelle}</td>
                  {NIVEAUX_COMPETENCE.map((n) => (
                    <td
                      key={n.value}
                      className={cn(
                        'border border-gray-500 text-center font-bold',
                        c.niveau === n.value && COULEURS_NIVEAU[n.value].case
                      )}
                    >
                      {c.niveau === n.value ? '✕' : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ))}

        <section className="space-y-3 break-inside-avoid">
          <h2 className="font-bold uppercase">Bilan de l’enseignant(e)</h2>
          {moyenne !== null && (
            <p className="text-base">
              <span className="font-semibold">Moyenne générale : </span>
              {formatNote(moyenne)}/{bareme}
            </p>
          )}
          <Bloc titre="Points forts :" texte={contenu.points_forts} />
          <Bloc titre="Compétences à retravailler en priorité :" texte={contenu.a_retravailler} />
          <Bloc titre="Objectifs pour la prochaine période :" texte={contenu.objectifs} />
          {contenu.comportement && <Bloc titre="Comportement et attentes :" texte={contenu.comportement} />}
          <div>
            <p className="font-semibold">Appréciation générale</p>
            <ul className="flex flex-wrap gap-2 pt-1">
              {APPRECIATIONS.map((a) => (
                <li
                  key={a.value}
                  className={cn(
                    'rounded-md border px-2 py-1',
                    contenu.appreciation === a.value
                      ? COULEURS_APPRECIATION[a.value]
                      : 'border-gray-300 text-gray-500'
                  )}
                >
                  <Case cochee={contenu.appreciation === a.value} /> {a.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-6 pt-4">
            <p>
              <span className="font-semibold">Signature de l’enseignant(e) : </span>
              <span className="inline-block w-40 border-b border-dotted border-gray-400" />
            </p>
            <p>
              <span className="font-semibold">Date : </span>
              {formatDate(contenu.date_bilan)}
            </p>
          </div>
        </section>

        <footer className="text-center text-xs text-gray-500 pt-2">Madrassa – Évaluation Niveau 1</footer>
      </article>
    </div>
  );
}
