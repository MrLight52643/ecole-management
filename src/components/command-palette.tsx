'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MagnifyingGlass, Student, ChalkboardTeacher, UsersThree, ArrowRight } from '@phosphor-icons/react';
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import { DialogTitle } from '@/components/ui/dialog';
import { getAdminNavLinks, getAdminTabGroups } from '@/app/admin/admin-nav-items';
import { rechercheGlobale, type RechercheGlobale } from '@/lib/actions/recherche';

export const EVENEMENT_PALETTE = 'ouvrir-palette';

const VIDE: RechercheGlobale = { eleves: [], professeurs: [], parents: [] };

const normaliser = (valeur: string) =>
  valeur.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CommandPalette({ organisationType }: { organisationType: 'coran' | 'arabe' | null }) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [terme, setTerme] = useState('');
  const [resultats, setResultats] = useState<RechercheGlobale>(VIDE);
  const requeteEnCours = useRef(0);

  const domaines = getAdminNavLinks(organisationType);
  const pages =
    organisationType === 'arabe'
      ? domaines.map(({ href, label }) => ({ href, label, domaine: '' }))
      : [
          { href: '/admin/dashboard', label: "Aujourd'hui", domaine: '' },
          ...getAdminTabGroups(organisationType).flatMap((groupe, index) =>
            groupe.map((tab) => ({ ...tab, domaine: domaines[index + 1]?.label ?? '' }))
          ),
        ];
  const pagesVisibles = pages.filter((page) => {
    if (!terme) return true;
    const recherche = normaliser(terme);
    return normaliser(`${page.domaine} ${page.label}`).includes(recherche);
  });

  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOuvert((precedent) => !precedent);
      }
    };
    const surEvenement = () => setOuvert(true);

    document.addEventListener('keydown', surTouche);
    window.addEventListener(EVENEMENT_PALETTE, surEvenement);
    return () => {
      document.removeEventListener('keydown', surTouche);
      window.removeEventListener(EVENEMENT_PALETTE, surEvenement);
    };
  }, []);

  useEffect(() => {
    if (terme.trim().length < 2) {
      setResultats(VIDE);
      return;
    }
    const identifiant = ++requeteEnCours.current;
    const minuteur = setTimeout(async () => {
      const donnees = await rechercheGlobale(terme);
      // Une frappe plus recente a pu partir entre-temps
      if (identifiant === requeteEnCours.current) setResultats(donnees);
    }, 200);

    return () => clearTimeout(minuteur);
  }, [terme]);

  const ouvrir = useCallback(
    (href: string) => {
      setOuvert(false);
      setTerme('');
      router.push(href);
    },
    [router]
  );

  const aucunResultat =
    pagesVisibles.length === 0 &&
    resultats.eleves.length === 0 &&
    resultats.professeurs.length === 0 &&
    resultats.parents.length === 0;

  return (
    <CommandDialog open={ouvert} onOpenChange={setOuvert} shouldFilter={false}>
      <DialogTitle className="sr-only">Recherche</DialogTitle>
      <CommandInput
        placeholder="Rechercher une page, un élève, un professeur, un parent..."
        value={terme}
        onValueChange={setTerme}
      />
      <CommandList>
        {aucunResultat && (
          <div className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            Aucun résultat.
          </div>
        )}

        {pagesVisibles.length > 0 && (
          <CommandGroup heading="Pages">
            {pagesVisibles.map((page) => (
              <CommandItem key={page.href} value={page.href} onSelect={() => ouvrir(page.href)}>
                <ArrowRight className="mr-2 h-4 w-4 text-gray-400" />
                <span>{page.label}</span>
                {page.domaine && (
                  <span className="ml-2 text-xs text-gray-400">{page.domaine}</span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {resultats.eleves.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Élèves">
              {resultats.eleves.map((eleve) => (
                <CommandItem
                  key={eleve.id}
                  value={`eleve-${eleve.id}`}
                  onSelect={() => ouvrir(`/admin/eleves/${eleve.id}`)}
                >
                  <Student className="mr-2 h-4 w-4 text-gray-400" />
                  <span>{eleve.prenom} {eleve.nom}</span>
                  {eleve.detail && <span className="ml-2 text-xs text-gray-400">{eleve.detail}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {resultats.professeurs.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Professeurs">
              {resultats.professeurs.map((prof) => (
                <CommandItem
                  key={prof.id}
                  value={`prof-${prof.id}`}
                  onSelect={() => ouvrir(`/admin/professeurs/${prof.id}`)}
                >
                  <ChalkboardTeacher className="mr-2 h-4 w-4 text-gray-400" />
                  <span>{prof.prenom} {prof.nom}</span>
                  {prof.detail && <span className="ml-2 text-xs text-gray-400">{prof.detail}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {resultats.parents.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Parents">
              {resultats.parents.map((parent) => (
                <CommandItem
                  key={parent.id}
                  value={`parent-${parent.id}`}
                  onSelect={() => ouvrir(`/admin/parents/${parent.id}`)}
                >
                  <UsersThree className="mr-2 h-4 w-4 text-gray-400" />
                  <span>{parent.prenom} {parent.nom}</span>
                  {parent.detail && <span className="ml-2 text-xs text-gray-400">{parent.detail}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

export function BoutonPalette({ avecLibelle = false }: { avecLibelle?: boolean }) {
  const ouvrir = () => window.dispatchEvent(new Event(EVENEMENT_PALETTE));

  if (!avecLibelle) {
    return (
      <button
        type="button"
        onClick={ouvrir}
        aria-label="Rechercher"
        className="p-2 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
      >
        <MagnifyingGlass className="h-[18px] w-[18px]" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={ouvrir}
      className="flex items-center gap-2 h-[34px] pl-3 pr-2 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-400 dark:text-gray-500 hover:border-gray-300 dark:hover:border-gray-600 transition-colors"
    >
      <MagnifyingGlass className="h-4 w-4" />
      <span className="hidden lg:inline">Rechercher</span>
      <kbd className="ml-1 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 text-[10px] font-medium text-gray-400">
        ⌘K
      </kbd>
    </button>
  );
}
