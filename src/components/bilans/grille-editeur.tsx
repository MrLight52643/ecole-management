'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { enregistrerGrillePeriode } from '@/lib/actions/bilans';
import type { GrilleBilan } from '@/lib/constants/grille-bilan-arabe';

export function AjoutLigne({
  placeholder,
  onAjouter,
}: {
  placeholder: string;
  onAjouter: (valeur: string) => void;
}) {
  const [valeur, setValeur] = useState('');
  const ajouter = () => {
    if (!valeur.trim()) return;
    onAjouter(valeur.trim());
    setValeur('');
  };
  return (
    <div className="flex gap-2">
      <Input
        value={valeur}
        onChange={(e) => setValeur(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            ajouter();
          }
        }}
        placeholder={placeholder}
      />
      <Button type="button" variant="outline" onClick={ajouter}>
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}

// Libellé avec renommage inline et suppression
export function LibelleEditable({
  valeur,
  onRenommer,
  onSupprimer,
  lectureSeule,
  className,
}: {
  valeur: string;
  onRenommer: (valeur: string) => void;
  onSupprimer: () => void;
  lectureSeule?: boolean;
  className?: string;
}) {
  const [edition, setEdition] = useState<string | null>(null);

  if (edition !== null) {
    const valider = () => {
      if (edition.trim() && edition.trim() !== valeur) onRenommer(edition.trim());
      setEdition(null);
    };
    return (
      <div className="flex flex-1 gap-2">
        <Input
          autoFocus
          value={edition}
          onChange={(e) => setEdition(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              valider();
            }
            if (e.key === 'Escape') setEdition(null);
          }}
        />
        <Button type="button" size="sm" variant="outline" onClick={valider}>
          <Check className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <span className={`flex flex-1 items-start gap-1 ${className ?? ''}`}>
      <span className="flex-1">{valeur}</span>
      {!lectureSeule && (
        <>
          <button
            type="button"
            title="Renommer"
            className="p-1 text-muted-foreground hover:text-foreground"
            onClick={() => setEdition(valeur)}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Supprimer"
            className="p-1 text-muted-foreground hover:text-red-600"
            onClick={onSupprimer}
          >
            <X className="h-4 w-4" />
          </button>
        </>
      )}
    </span>
  );
}

export function GrilleEditeur({
  grille,
  onChange,
}: {
  grille: GrilleBilan;
  onChange: (grille: GrilleBilan) => void;
}) {
  const maj = (modif: (g: GrilleBilan) => void) => {
    const copie = structuredClone(grille);
    modif(copie);
    onChange(copie);
  };

  return (
    <div className="space-y-3">
      {grille.map((domaine, d) => (
        <Card key={d}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-start gap-1 text-base">
              <span>{d + 1}.</span>
              <LibelleEditable
                valeur={domaine.titre}
                onRenommer={(v) =>
                  maj((g) => {
                    g[d].titre = v;
                  })
                }
                onSupprimer={() => maj((g) => g.splice(d, 1))}
              />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {domaine.competences.map((libelle, i) => (
              <div key={i} className="border-b border-border pb-2 text-sm last:border-0">
                <LibelleEditable
                  valeur={libelle}
                  onRenommer={(v) =>
                    maj((g) => {
                      g[d].competences[i] = v;
                    })
                  }
                  onSupprimer={() => maj((g) => g[d].competences.splice(i, 1))}
                />
              </div>
            ))}
            <AjoutLigne
              placeholder="Ajouter une compétence"
              onAjouter={(libelle) => maj((g) => g[d].competences.push(libelle))}
            />
          </CardContent>
        </Card>
      ))}
      <div className="space-y-2">
        <Label>Ajouter une matière</Label>
        <AjoutLigne
          placeholder="Ex. : Grammaire, Hadiths…"
          onAjouter={(titre) => {
            if (grille.some((x) => x.titre.toLowerCase() === titre.toLowerCase())) {
              toast.error('Cette matière existe déjà');
              return;
            }
            maj((g) => g.push({ titre, competences: [] }));
          }}
        />
      </div>
    </div>
  );
}

export function ModifierFicheBilan({
  periodeId,
  grilleInitiale,
  nbFichesEnregistrees,
}: {
  periodeId: string;
  grilleInitiale: GrilleBilan;
  nbFichesEnregistrees: number;
}) {
  const router = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const [grille, setGrille] = useState<GrilleBilan>(grilleInitiale);
  const [enCours, setEnCours] = useState(false);

  const enregistrer = async () => {
    setEnCours(true);
    const result = await enregistrerGrillePeriode(periodeId, grille);
    setEnCours(false);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Fiche bilan de la classe enregistrée');
    setOuvert(false);
    router.refresh();
  };

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        setOuvert(o);
        if (o) setGrille(grilleInitiale);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil className="h-4 w-4 mr-2" />
          Modifier la fiche bilan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fiche bilan de la classe</DialogTitle>
          <DialogDescription>
            Ajoutez, renommez ou supprimez des matières et des compétences pour toute la classe.
            {nbFichesEnregistrees > 0 &&
              ` S'applique aux fiches pas encore commencées : les ${nbFichesEnregistrees} fiche${
                nbFichesEnregistrees > 1 ? 's' : ''
              } déjà enregistrée${nbFichesEnregistrees > 1 ? 's' : ''} gardent leur contenu.`}
          </DialogDescription>
        </DialogHeader>
        <GrilleEditeur grille={grille} onChange={setGrille} />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOuvert(false)} disabled={enCours}>
            Annuler
          </Button>
          <Button onClick={enregistrer} disabled={enCours}>
            Enregistrer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
