'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ClipboardCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  changerVisibiliteControle,
  creerControle,
  modifierControle,
  supprimerControle,
  type Controle,
} from '@/lib/actions/controles';
import {
  MATIERES_CONTROLE,
  estMatiereStandard,
  libelleMatiere,
} from '@/lib/constants/matieres-controle';
import { dateLocale, formatDate } from '@/lib/utils/dates';

type ClasseOption = { id: string; nom: string };

const TOUTES = 'toutes';

function ControleDialog({
  ouvert,
  onOpenChange,
  classes,
  controle,
  basePath,
}: {
  ouvert: boolean;
  onOpenChange: (ouvert: boolean) => void;
  classes: ClasseOption[];
  controle: Controle | null;
  basePath: string;
}) {
  const router = useRouter();
  const [classeId, setClasseId] = useState(controle?.classe_id ?? (classes.length === 1 ? classes[0].id : ''));
  const [titre, setTitre] = useState(controle?.titre ?? '');
  const [date, setDate] = useState(controle?.date_controle ?? dateLocale());
  const [matieres, setMatieres] = useState<string[]>(controle?.matieres ?? []);
  const [nouvelleMatiere, setNouvelleMatiere] = useState('');
  const [enCours, setEnCours] = useState(false);

  const matieresRetirees = controle
    ? controle.matieres.filter((m) => !matieres.includes(m))
    : [];
  const personnalisees = matieres.filter((m) => !estMatiereStandard(m));

  // Les matières standard gardent l'ordre de la liste, les personnalisées suivent
  const basculer = (matiere: string, coche: boolean) =>
    setMatieres((actuelles) =>
      coche
        ? [
            ...MATIERES_CONTROLE.map((m) => m.value).filter(
              (m) => m === matiere || actuelles.includes(m)
            ),
            ...actuelles.filter((m) => !estMatiereStandard(m)),
          ]
        : actuelles.filter((m) => m !== matiere)
    );

  const ajouterMatiere = () => {
    const nom = nouvelleMatiere.trim();
    if (!nom) return;
    const existe = [...matieres, ...MATIERES_CONTROLE.map((m) => m.label)].some(
      (m) => libelleMatiere(m).toLowerCase() === nom.toLowerCase()
    );
    if (existe) {
      toast.error('Cette matière existe déjà');
      return;
    }
    setMatieres((actuelles) => [...actuelles, nom]);
    setNouvelleMatiere('');
  };

  const valider = async () => {
    if (!controle && !classeId) {
      toast.error('Choisissez une classe');
      return;
    }
    if (matieres.length === 0) {
      toast.error('Cochez au moins une matière');
      return;
    }

    setEnCours(true);
    const donnees = { titre, date_controle: date, matieres };
    const result = controle
      ? await modifierControle(controle.id, donnees)
      : await creerControle({ ...donnees, classe_id: classeId });
    setEnCours(false);

    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }

    onOpenChange(false);
    if (controle) {
      toast.success('Contrôle modifié');
      router.refresh();
    } else {
      router.push(`${basePath}/${(result.data as { id: string }).id}`);
    }
  };

  return (
    <Dialog open={ouvert} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{controle ? 'Modifier le contrôle' : 'Nouveau contrôle'}</DialogTitle>
          <DialogDescription>
            Les notes restent masquées aux parents tant que le contrôle n&apos;est pas rendu visible.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!controle && (
            <div className="space-y-2">
              <Label>Classe</Label>
              <Select value={classeId} onValueChange={setClasseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choisir une classe" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="controle-titre">Titre (facultatif)</Label>
              <Input
                id="controle-titre"
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Contrôle du 1er trimestre"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="controle-date">Date</Label>
              <Input
                id="controle-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Matières contrôlées</Label>
            <div className="space-y-2">
              {MATIERES_CONTROLE.map((m) => (
                <label
                  key={m.value}
                  className="flex items-center gap-3 rounded-md border border-border px-3 py-2 cursor-pointer"
                >
                  <Checkbox
                    checked={matieres.includes(m.value)}
                    onCheckedChange={(coche) => basculer(m.value, coche === true)}
                  />
                  <span className="flex-1 text-sm">{m.label}</span>
                  <span className="text-sm text-muted-foreground" dir="rtl">
                    {m.arabe}
                  </span>
                </label>
              ))}
              {personnalisees.map((m) => (
                <div
                  key={m}
                  className="flex items-center gap-3 rounded-md border border-primary/40 bg-primary/5 px-3 py-2"
                >
                  <span className="flex-1 text-sm">{m}</span>
                  <span className="text-xs text-muted-foreground">Personnalisée</span>
                  <button
                    type="button"
                    aria-label={`Retirer ${m}`}
                    onClick={() => basculer(m, false)}
                    className="text-muted-foreground hover:text-red-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  value={nouvelleMatiere}
                  maxLength={60}
                  onChange={(e) => setNouvelleMatiere(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      ajouterMatiere();
                    }
                  }}
                  placeholder="Autre matière (ex. Sourate Al-Mulk)"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={ajouterMatiere}
                  disabled={!nouvelleMatiere.trim()}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Ajouter
                </Button>
              </div>
            </div>
            {matieresRetirees.length > 0 && (
              <p className="text-xs text-red-600">
                Les notes déjà saisies en {matieresRetirees.map(libelleMatiere).join(', ')} seront supprimées.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={valider} disabled={enCours}>
            {controle ? 'Enregistrer' : 'Créer et saisir les notes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ControlesListe({
  controles,
  classes,
  basePath,
}: {
  controles: Controle[];
  classes: ClasseOption[];
  basePath: string;
}) {
  const router = useRouter();
  const [filtre, setFiltre] = useState(TOUTES);
  const [dialogue, setDialogue] = useState<{ controle: Controle | null } | null>(null);
  const [aSupprimer, setASupprimer] = useState<Controle | null>(null);

  const affiches = filtre === TOUTES ? controles : controles.filter((c) => c.classe_id === filtre);

  const changerVisibilite = async (controle: Controle, visible: boolean) => {
    const result = await changerVisibiliteControle(controle.id, visible);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success(visible ? 'Notes visibles par les parents' : 'Notes masquées aux parents');
    router.refresh();
  };

  const supprimer = async () => {
    if (!aSupprimer) return;
    const result = await supprimerControle(aSupprimer.id);
    setASupprimer(null);
    if (!result.success) {
      toast.error(result.error || 'Erreur');
      return;
    }
    toast.success('Contrôle supprimé');
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6" />
            Contrôles
          </h1>
          <p className="text-sm text-muted-foreground">Notes sur 20, par matière</p>
        </div>
        <div className="flex gap-2">
          {classes.length > 1 && (
            <Select value={filtre} onValueChange={setFiltre}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUTES}>Toutes les classes</SelectItem>
                {classes.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nom}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setDialogue({ controle: null })} disabled={classes.length === 0}>
            <Plus className="h-4 w-4 mr-2" />
            Nouveau contrôle
          </Button>
        </div>
      </div>

      {affiches.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Aucun contrôle pour le moment
          </CardContent>
        </Card>
      )}

      {affiches.map((controle) => (
        <Card key={controle.id}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{controle.titre || 'Contrôle'}</p>
                <p className="text-sm text-muted-foreground">
                  {controle.classe_nom} · {formatDate(controle.date_controle)}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Switch
                  id={`visible-${controle.id}`}
                  checked={controle.visible}
                  onCheckedChange={(visible) => changerVisibilite(controle, visible)}
                />
                <Label htmlFor={`visible-${controle.id}`} className="text-sm cursor-pointer">
                  {controle.visible ? 'Visible' : 'Masqué'}
                </Label>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {controle.matieres.map((m) => (
                <Badge key={m} variant="secondary">
                  {libelleMatiere(m)}
                </Badge>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-muted-foreground">
                {controle.nb_eleves_notes} / {controle.nb_eleves} élèves notés
              </span>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Modifier"
                  onClick={() => setDialogue({ controle })}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Supprimer"
                  onClick={() => setASupprimer(controle)}
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
                <Button asChild size="sm">
                  <Link href={`${basePath}/${controle.id}`}>Saisir les notes</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}

      {dialogue && (
        <ControleDialog
          key={dialogue.controle?.id ?? 'nouveau'}
          ouvert
          onOpenChange={(ouvert) => !ouvert && setDialogue(null)}
          classes={classes}
          controle={dialogue.controle}
          basePath={basePath}
        />
      )}

      <AlertDialog open={aSupprimer !== null} onOpenChange={(ouvert) => !ouvert && setASupprimer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce contrôle ?</AlertDialogTitle>
            <AlertDialogDescription>
              Toutes les notes saisies pour ce contrôle seront définitivement supprimées.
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
