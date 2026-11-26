'use client';

import { ClipboardCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AjoutLigne, LibelleEditable } from '@/components/bilans/grille-editeur';
import { NIVEAUX_COMPETENCE, type NiveauCompetence } from '@/lib/constants/grille-bilan-arabe';
import type { MiniBilan } from '@/lib/actions/messages-admin';
import { cn } from '@/lib/utils';

const COULEURS: Record<NiveauCompetence, string> = {
  acquis: 'bg-green-600 text-white border-green-600',
  en_cours: 'bg-orange-500 text-white border-orange-500',
  non_acquis: 'bg-red-600 text-white border-red-600',
  ne: 'bg-gray-500 text-white border-gray-500',
};

export function MiniBilanEditeur({
  bilan,
  onChange,
}: {
  bilan: MiniBilan;
  onChange: (bilan: MiniBilan) => void;
}) {
  const maj = (modif: (b: MiniBilan) => void) => {
    const copie = structuredClone(bilan);
    modif(copie);
    onChange(copie);
  };

  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="space-y-1">
        <Label htmlFor="mini-bilan-titre">Titre du bilan</Label>
        <Input
          id="mini-bilan-titre"
          value={bilan.titre}
          maxLength={100}
          placeholder="Ex. : Séance du 26 novembre, Lecture – 2e groupe…"
          onChange={(e) => maj((b) => (b.titre = e.target.value))}
        />
      </div>
      {bilan.lignes.map((ligne, i) => (
        <div
          key={i}
          className="flex flex-col gap-2 border-b border-border pb-2 last:border-0 sm:flex-row sm:items-center"
        >
          <LibelleEditable
            className="text-sm"
            valeur={ligne.libelle}
            onRenommer={(v) => maj((b) => (b.lignes[i].libelle = v))}
            onSupprimer={() => maj((b) => b.lignes.splice(i, 1))}
          />
          <div className="flex flex-shrink-0 gap-1">
            {NIVEAUX_COMPETENCE.map((n) => (
              <button
                key={n.value}
                type="button"
                onClick={() =>
                  maj((b) => (b.lignes[i].niveau = b.lignes[i].niveau === n.value ? null : n.value))
                }
                className={cn(
                  'rounded-md border px-2 py-1 text-xs font-medium min-w-[64px] transition-colors',
                  ligne.niveau === n.value ? COULEURS[n.value] : 'border-border bg-background hover:bg-muted'
                )}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <AjoutLigne
        placeholder="Ajouter une ligne (intitulé)"
        onAjouter={(libelle) => maj((b) => b.lignes.push({ libelle, niveau: null }))}
      />
    </div>
  );
}

export function CarteMiniBilan({ bilan }: { bilan: MiniBilan }) {
  return (
    <div className="w-full max-w-md rounded-xl border-2 border-sky-300 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
        <ClipboardCheck className="h-3.5 w-3.5" />
        Bilan
      </p>
      <p className="mt-1 font-semibold text-sm text-gray-900 dark:text-gray-100">{bilan.titre}</p>
      <ul className="mt-2 space-y-1.5">
        {bilan.lignes.map((l, i) => {
          const niveau = NIVEAUX_COMPETENCE.find((n) => n.value === l.niveau);
          return (
            <li key={i} className="flex items-start justify-between gap-2 text-sm text-gray-800 dark:text-gray-200">
              <span>{l.libelle}</span>
              <span
                className={cn(
                  'flex-shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium',
                  l.niveau ? COULEURS[l.niveau] : 'border-border text-muted-foreground'
                )}
              >
                {niveau?.label ?? '—'}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
