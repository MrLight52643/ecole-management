'use client';

import * as React from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';

export type ComboboxOption = {
  value: string;
  label: string;
};

interface ComboboxProps {
  options: ComboboxOption[];
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
}

// Saisie directe : le champ sert à la fois d'affichage et de filtre, pas de bouton à ouvrir avant de taper
export function Combobox({
  options,
  value,
  onValueChange,
  placeholder = 'Sélectionner...',
  emptyText = 'Aucun résultat.',
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [saisie, setSaisie] = React.useState('');

  const selectedOption = options.find((option) => option.value === value);
  const texteAffiche = open ? saisie : selectedOption?.label ?? '';

  const filteredOptions = React.useMemo(() => {
    if (!saisie) return options;
    const terme = saisie.toLowerCase();
    return options.filter((option) => option.label.toLowerCase().includes(terme));
  }, [options, saisie]);

  return (
    <Popover
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) setSaisie('');
      }}
    >
      <PopoverAnchor asChild>
        <div className="relative">
          <Input
            value={texteAffiche}
            placeholder={placeholder}
            className={cn('w-full pr-8', className)}
            onFocus={() => {
              setSaisie('');
              setOpen(true);
            }}
            onChange={(e) => {
              setSaisie(e.target.value);
              setOpen(true);
            }}
          />
          <ChevronsUpDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 opacity-50 pointer-events-none" />
        </div>
      </PopoverAnchor>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0 z-[9999]"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="max-h-[300px] overflow-y-auto overscroll-contain" onWheel={(e) => e.stopPropagation()}>
          {filteredOptions.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{emptyText}</div>
          ) : (
            <div className="p-1">
              {filteredOptions.map((option) => (
                <div
                  key={option.value}
                  className={cn(
                    'relative flex cursor-pointer select-none items-center rounded-sm px-3 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground',
                    value === option.value && 'bg-accent'
                  )}
                  onClick={() => {
                    onValueChange(option.value);
                    setSaisie('');
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn('mr-2 h-4 w-4', value === option.value ? 'opacity-100' : 'opacity-0')}
                  />
                  <span>{option.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
