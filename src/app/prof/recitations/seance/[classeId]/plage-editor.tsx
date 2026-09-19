'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import { SOURATES } from '@/lib/data/sourates';
import type { PlageSourate } from '@/lib/actions/recitations';

const OPTIONS_SOURATES = SOURATES.map((sourate) => ({
  value: sourate.numero.toString(),
  label: `${sourate.numero}. ${sourate.nom_francais}`,
}));

const PLAGE_VIDE: PlageSourate = {
  sourateDebutNumero: 0,
  sourateDebutNom: '',
  sourateFinNumero: 0,
  sourateFinNom: '',
  versetDebut: 1,
  versetFin: 1,
};

function nombreVersets(numero: number): number {
  return SOURATES.find((s) => s.numero === numero)?.nombre_versets ?? 1;
}

function Stepper({
  valeur,
  min,
  max,
  onChange,
}: {
  valeur: number;
  min: number;
  max: number;
  onChange: (valeur: number) => void;
}) {
  const borne = (v: number) => Math.min(Math.max(v, min), max);

  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10 flex-shrink-0"
        onClick={() => onChange(borne(valeur - 1))}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <input
        type="number"
        inputMode="numeric"
        value={valeur}
        min={min}
        max={max}
        onChange={(e) => onChange(borne(parseInt(e.target.value) || min))}
        className="h-10 w-16 rounded-md border border-input bg-background text-center text-base"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 w-10 flex-shrink-0"
        onClick={() => onChange(borne(valeur + 1))}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function PlageEditor({
  plage,
  onChange,
}: {
  plage: PlageSourate | null;
  onChange: (plage: PlageSourate) => void;
}) {
  const courante = plage ?? PLAGE_VIDE;
  const [multiSourates, setMultiSourates] = useState(
    Boolean(plage && plage.sourateDebutNumero !== plage.sourateFinNumero)
  );

  const maj = (modif: Partial<PlageSourate>) => {
    const fusion = { ...courante, ...modif };
    const debut = SOURATES.find((s) => s.numero === fusion.sourateDebutNumero);
    const fin = SOURATES.find((s) => s.numero === fusion.sourateFinNumero);

    onChange({
      ...fusion,
      sourateDebutNom: debut?.nom_francais ?? '',
      sourateFinNom: fin?.nom_francais ?? '',
    });
  };

  const majSourateDebut = (valeur: string) => {
    const numero = parseInt(valeur);
    maj(
      multiSourates
        ? { sourateDebutNumero: numero }
        : { sourateDebutNumero: numero, sourateFinNumero: numero }
    );
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-xs text-gray-500">
          {multiSourates ? 'Sourate de début' : 'Sourate'}
        </Label>
        <Combobox
          options={OPTIONS_SOURATES}
          value={courante.sourateDebutNumero ? courante.sourateDebutNumero.toString() : undefined}
          onValueChange={majSourateDebut}
          placeholder="Choisir une sourate"
          searchPlaceholder="Rechercher une sourate..."
        />
      </div>

      {multiSourates && (
        <div className="space-y-1.5">
          <Label className="text-xs text-gray-500">Sourate de fin</Label>
          <Combobox
            options={OPTIONS_SOURATES}
            value={courante.sourateFinNumero ? courante.sourateFinNumero.toString() : undefined}
            onValueChange={(valeur) => maj({ sourateFinNumero: parseInt(valeur) })}
            placeholder="Choisir une sourate"
            searchPlaceholder="Rechercher une sourate..."
          />
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs text-gray-500">Du verset</Label>
          <Stepper
            valeur={courante.versetDebut}
            min={0}
            max={nombreVersets(courante.sourateDebutNumero)}
            onChange={(valeur) => maj({ versetDebut: valeur })}
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-gray-500">Au verset</Label>
          <Stepper
            valeur={courante.versetFin}
            min={0}
            max={nombreVersets(courante.sourateFinNumero)}
            onChange={(valeur) => maj({ versetFin: valeur })}
          />
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-10"
          onClick={() => maj({ versetFin: nombreVersets(courante.sourateFinNumero) })}
        >
          Jusqu&apos;à la fin
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-xs text-gray-500"
        onClick={() => {
          const prochain = !multiSourates;
          setMultiSourates(prochain);
          if (!prochain) maj({ sourateFinNumero: courante.sourateDebutNumero });
        }}
      >
        {multiSourates ? 'Une seule sourate' : 'Sur plusieurs sourates'}
      </Button>
    </div>
  );
}
