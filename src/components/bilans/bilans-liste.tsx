'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { FileCheck2, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  changerOuvertureBilan,
  ouvrirBilan,
  supprimerBilanPeriode,
  type BilanPeriode,
} from '@/lib/actions/bilans';

type ClasseOption = { id: string; nom: string };

function OuvrirBilanDialog({
  ouvert,
  onOpenChange,
  classes,
}: {
  ouvert: boolean;
  onOpenChange: (ouvert: boolean) => void;
  classes: ClasseOption[];
}) {
  const router = useRouter();
  const [titre, setTitre] = useState('');
  const [classeIds, setClasseIds] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);

  const valider = async () => {
    setEnCours(true);
    const result = await ouvrirBilan({ titre, classe_ids: classeIds });
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }

    toast.success('Bilan ouvert aux professeurs');
    setTitre('');
    setClasseIds([]);
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Dialog open={ouvert} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Ouvrir un bilan</DialogTitle>
          <DialogDescription>
            Les professeurs des classes choisies pourront remplir le bilan de chaque élève. Les
            parents ne le verront qu&apos;après votre validation.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bilan-titre">Titre</Label>
            <Input
              id="bilan-titre"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Bilan du 1er trimestre"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Classes</Label>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() =>
                  setClasseIds(classeIds.length === classes.length ? [] : classes.map((c) => c.id))
                }
              >
                {classeIds.length === classes.length ? 'Tout décocher' : 'Tout cocher'}
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {classes.map((c) => (
                <label
                  key={c.id}
                  className="flex items-center gap-3 rounded-md border border-border px-3 py-2 cursor-pointer"
                >
                  <Checkbox
                    checked={classeIds.includes(c.id)}
                    onCheckedChange={(coche) =>
                      setClasseIds((ids) =>
                        coche === true ? [...ids, c.id] : ids.filter((id) => id !== c.id)
                      )
                    }
                  />
                  <span className="text-sm">{c.nom}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={valider} disabled={enCours}>
            {enCours ? 'Ouverture…' : 'Ouvrir'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function BilansListe({
  periodes,
  classes,
  basePath,
  estAdmin,
}: {
  periodes: BilanPeriode[];
  classes: ClasseOption[];
  basePath: string;
  estAdmin: boolean;
}) {
  const router = useRouter();
  const [dialogOuvert, setDialogOuvert] = useState(false);
  const [aSupprimer, setASupprimer] = useState<BilanPeriode | null>(null);

  const basculer = async (periode: BilanPeriode, ouvert: boolean) => {
    const result = await changerOuvertureBilan(periode.id, ouvert);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    router.refresh();
  };

  const supprimer = async () => {
    if (!aSupprimer) return;
    const result = await supprimerBilanPeriode(aSupprimer.id);
    setASupprimer(null);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Bilan supprimé');
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Bilans de compétences</h1>
          <p className="text-sm text-muted-foreground">
            {estAdmin
              ? 'Ouvrez un bilan par classe, puis validez les fiches remplies par les professeurs.'
              : 'Remplissez la fiche de chaque élève. L’administration la valide avant envoi aux parents.'}
          </p>
        </div>
        {estAdmin && (
          <Button onClick={() => setDialogOuvert(true)} disabled={classes.length === 0}>
            <Plus className="h-4 w-4 mr-2" />
            Ouvrir un bilan
          </Button>
        )}
      </div>

      {periodes.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            <FileCheck2 className="h-10 w-10 mx-auto mb-2 opacity-50" />
            {estAdmin ? 'Aucun bilan ouvert.' : 'Aucun bilan ouvert pour vos classes.'}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {periodes.map((p) => (
            <Card key={p.id}>
              <CardContent className="pt-6 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`${basePath}/${p.id}`} className="hover:underline">
                    <p className="font-semibold">{p.titre}</p>
                    <p className="text-sm text-muted-foreground">{p.classe_nom}</p>
                  </Link>
                  <Badge variant={p.ouvert ? 'default' : 'outline'} className="flex-shrink-0">
                    {p.ouvert ? 'Ouvert' : 'Fermé'}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge variant="outline">
                    {p.nb_remplis} / {p.nb_eleves} remplis
                  </Badge>
                  {p.nb_a_valider > 0 && (
                    <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">
                      {p.nb_a_valider} à valider
                    </Badge>
                  )}
                  {p.nb_valides > 0 && (
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                      {p.nb_valides} validés
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`${basePath}/${p.id}`}>Voir les élèves</Link>
                  </Button>
                  {estAdmin && (
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-sm">
                        <Switch checked={p.ouvert} onCheckedChange={(v) => basculer(p, v)} />
                        Saisie ouverte
                      </label>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setASupprimer(p)}
                        aria-label="Supprimer"
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {estAdmin && (
        <OuvrirBilanDialog ouvert={dialogOuvert} onOpenChange={setDialogOuvert} classes={classes} />
      )}

      <AlertDialog open={!!aSupprimer} onOpenChange={(o) => !o && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce bilan ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {aSupprimer?.titre} » ({aSupprimer?.classe_nom}) : toutes les fiches, y compris
              celles déjà visibles par les parents, seront supprimées définitivement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={supprimer} className="bg-red-600 hover:bg-red-700">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
