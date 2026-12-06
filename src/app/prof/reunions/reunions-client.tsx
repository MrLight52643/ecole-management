'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { Badge } from '@/components/ui/badge';
import { RondDirect, useReunionsEnDirect } from '@/components/reunions/point-direct';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  creerReunion,
  getMesReunions,
  modifierReunion,
  basculerReunion,
  supprimerReunion,
  type CibleReunion,
  type ModeReunion,
  type ReunionProf,
} from '@/lib/actions/reunions';
import { getClassesProfesseur, getElevesClasse, type ClasseProfesseur, type EleveClasse } from '@/lib/actions/professeur-classes';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { ExternalLink, Pencil, Plus, Trash2, Video } from 'lucide-react';

export default function ReunionsClient() {
  const { toast } = useToast();
  const enDirect = useReunionsEnDirect();
  const [isPending, startTransition] = useTransition();
  const [reunions, setReunions] = useState<ReunionProf[]>([]);
  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulaire
  // Formulaire conserve 5 min dans la session : un rafraichissement le rouvre rempli
  const [formOpen, setFormOpen] = usePersistedState('reunion-form:open', false);
  const [reunionEnCours, setReunionEnCours] = usePersistedState<ReunionProf | null>('reunion-form:reunion', null);
  const [titre, setTitre] = usePersistedState('reunion-form:titre', '');
  const [url, setUrl] = usePersistedState('reunion-form:url', '');
  const [mode, setMode] = usePersistedState<ModeReunion>('reunion-form:mode', 'integre');
  const [classeId, setClasseId] = usePersistedState('reunion-form:classe', '');
  const [cible, setCible] = usePersistedState<CibleReunion>('reunion-form:cible', 'classe');
  const [eleves, setEleves] = useState<EleveClasse[]>([]);
  const [eleveIds, setEleveIds] = usePersistedState<string[]>('reunion-form:eleves', []);
  const [error, setError] = useState<string | null>(null);

  const [supprimerOpen, setSupprimerOpen] = useState(false);
  const [reunionASupprimer, setReunionASupprimer] = useState<ReunionProf | null>(null);

  const charger = async () => {
    setLoading(true);
    const [reunionsResult, classesResult] = await Promise.all([
      getMesReunions(),
      getClassesProfesseur(),
    ]);

    if (reunionsResult.success) {
      setReunions(reunionsResult.data || []);
    } else {
      toast({ title: 'Erreur', description: reunionsResult.error, variant: 'destructive' });
    }

    if (classesResult.success) {
      setClasses(classesResult.data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Charger les élèves quand une classe est choisie (pour le ciblage par parent)
  useEffect(() => {
    if (!classeId) {
      setEleves([]);
      return;
    }

    getElevesClasse(classeId).then((result) => {
      setEleves(result.success ? result.data || [] : []);
    });
  }, [classeId]);

  const ouvrirCreation = (modeChoisi: ModeReunion) => {
    setReunionEnCours(null);
    setTitre('');
    setUrl('');
    setMode(modeChoisi);
    setClasseId(classes[0]?.id || '');
    setCible('classe');
    setEleveIds([]);
    setError(null);
    setFormOpen(true);
  };

  const ouvrirModification = (reunion: ReunionProf) => {
    setReunionEnCours(reunion);
    setTitre(reunion.titre);
    setUrl(reunion.url || '');
    setMode(reunion.mode);
    setClasseId(reunion.classe_id);
    setCible(reunion.cible);
    setEleveIds(reunion.destinataires.map((d) => d.eleve_id));
    setError(null);
    setFormOpen(true);
  };

  const enregistrer = () => {
    setError(null);

    startTransition(async () => {
      const result = reunionEnCours
        ? await modifierReunion(reunionEnCours.id, { titre, url, mode, cible, eleveIds })
        : await creerReunion({ titre, url, mode, classeId, cible, eleveIds });

      if (result.success) {
        toast({ title: reunionEnCours ? 'Réunion modifiée' : 'Réunion créée' });
        setFormOpen(false);
        charger();
      } else {
        setError(result.error || 'Erreur lors de l\'enregistrement');
      }
    });
  };

  const basculer = (reunion: ReunionProf, actif: boolean) => {
    startTransition(async () => {
      const result = await basculerReunion(reunion.id, actif);

      if (result.success) {
        toast({
          title: actif ? 'Réunion activée' : 'Réunion désactivée',
          description: actif
            ? 'Les parents concernés voient la réunion et reçoivent une notification.'
            : 'La réunion n\'apparaît plus chez les parents.',
        });
        charger();
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
    });
  };

  const confirmerSuppression = () => {
    if (!reunionASupprimer) return;

    startTransition(async () => {
      const result = await supprimerReunion(reunionASupprimer.id);

      if (result.success) {
        toast({ title: 'Réunion supprimée' });
        setSupprimerOpen(false);
        charger();
      } else {
        toast({ title: 'Erreur', description: result.error, variant: 'destructive' });
      }
      setReunionASupprimer(null);
    });
  };

  const basculerEleve = (eleveId: string, coche: boolean) => {
    setEleveIds((prev) => (coche ? [...prev, eleveId] : prev.filter((id) => id !== eleveId)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Video className="h-6 w-6 md:h-8 md:w-8" />
            Réunions
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
            Lancez un appel vidéo ou partagez un lien Zoom/Meet : les parents le voient une fois la réunion activée
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => ouvrirCreation('integre')} disabled={classes.length === 0}>
            <Video className="h-4 w-4 mr-2" />
            Nouvel appel vidéo
          </Button>
          <Button variant="outline" onClick={() => ouvrirCreation('lien')} disabled={classes.length === 0}>
            <Plus className="h-4 w-4 mr-2" />
            Lien Zoom / Meet
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mes réunions</CardTitle>
          <CardDescription>
            Activez une réunion pour la rendre visible aux parents concernés
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500 py-8 text-center">Chargement...</p>
          ) : reunions.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">
              Aucune réunion. Créez-en une pour la partager aux parents.
            </p>
          ) : (
            <div className="space-y-3">
              {reunions.map((reunion) => (
                <div
                  key={reunion.id}
                  className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{reunion.titre}</p>
                      {reunion.classe?.nom && <Badge variant="secondary">{reunion.classe.nom}</Badge>}
                      {reunion.actif ? (
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                          Actif
                        </Badge>
                      ) : (
                        <Badge variant="outline">Inactif</Badge>
                      )}
                      {enDirect.includes(reunion.id) && (
                        <Badge variant="outline" className="gap-1.5 border-red-200 bg-red-50 text-red-700">
                          <RondDirect />
                          En direct
                        </Badge>
                      )}
                    </div>
                    {reunion.mode === 'integre' ? (
                      <p className="text-sm text-gray-600 dark:text-gray-400 inline-flex items-center gap-1">
                        <Video className="h-3 w-3 shrink-0" />
                        Appel vidéo dans l&apos;application
                      </p>
                    ) : (
                      <a
                        href={reunion.url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 hover:underline inline-flex items-center gap-1 break-all"
                      >
                        {reunion.url}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}
                    <p className="text-xs text-gray-500">
                      {reunion.cible === 'classe'
                        ? 'Visible par tous les parents de la classe'
                        : `Visible par les parents de : ${reunion.destinataires
                            .map((d) => `${d.prenom} ${d.nom}`)
                            .join(', ')}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {reunion.mode === 'integre' && reunion.actif && (
                      <Link href={`/prof/reunions/${reunion.id}/appel`} target="_blank">
                        <Button size="sm">
                          <Video className="h-4 w-4 mr-2" />
                          Démarrer l&apos;appel
                        </Button>
                      </Link>
                    )}
                    <div className="flex items-center gap-2">
                      <Switch
                        id={`actif-${reunion.id}`}
                        checked={reunion.actif}
                        onCheckedChange={(checked) => basculer(reunion, checked)}
                        disabled={isPending}
                      />
                      <Label htmlFor={`actif-${reunion.id}`} className="text-sm cursor-pointer">
                        Activé
                      </Label>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => ouvrirModification(reunion)}
                      disabled={isPending}
                    >
                      <Pencil className="h-4 w-4 mr-2" />
                      Modifier
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        setReunionASupprimer(reunion);
                        setSupprimerOpen(true);
                      }}
                      disabled={isPending}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Supprimer
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Formulaire création / modification */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {mode === 'integre'
                ? reunionEnCours ? 'Modifier l\'appel vidéo' : 'Nouvel appel vidéo'
                : reunionEnCours ? 'Modifier le lien' : 'Nouveau lien Zoom / Meet'}
            </DialogTitle>
            <DialogDescription>
              {mode === 'integre'
                ? 'Les parents pourront rejoindre l\'appel une fois la réunion activée.'
                : 'Le lien reste invisible des parents tant qu\'il n\'est pas activé.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="titre">Titre *</Label>
              <Input
                id="titre"
                placeholder="Ex: Réunion de rentrée"
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                disabled={isPending}
              />
            </div>

            {mode === 'lien' && (
              <div>
                <Label htmlFor="url">Lien de la réunion *</Label>
                <Input
                  id="url"
                  placeholder="https://meet.google.com/abc-defg-hij"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={isPending}
                />
                <p className="text-xs text-gray-500 mt-1">Adresse https (Zoom, Google Meet, Teams...)</p>
              </div>
            )}

            {!reunionEnCours && (
              <div>
                <Label htmlFor="classe">Classe *</Label>
                <Select value={classeId} onValueChange={setClasseId} disabled={isPending}>
                  <SelectTrigger id="classe">
                    <SelectValue placeholder="Choisir une classe" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((classe) => (
                      <SelectItem key={classe.id} value={classe.id}>
                        {classe.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="cible">Qui peut voir la réunion ?</Label>
              <Select
                value={cible}
                onValueChange={(value) => setCible(value as CibleReunion)}
                disabled={isPending}
              >
                <SelectTrigger id="cible">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="classe">Tous les parents de la classe</SelectItem>
                  <SelectItem value="parents">Parents choisis</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {cible === 'parents' && (
              <div className="border rounded-md p-3 space-y-2 max-h-60 overflow-y-auto">
                <p className="text-xs text-gray-500">
                  Cochez les élèves : leurs parents verront la réunion
                </p>
                {eleves.length === 0 ? (
                  <p className="text-sm text-gray-500">Aucun élève dans cette classe</p>
                ) : (
                  eleves.map((eleve) => (
                    <div key={eleve.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`eleve-${eleve.id}`}
                        checked={eleveIds.includes(eleve.id)}
                        onCheckedChange={(checked) => basculerEleve(eleve.id, checked === true)}
                        disabled={isPending}
                      />
                      <Label htmlFor={`eleve-${eleve.id}`} className="cursor-pointer font-normal">
                        {eleve.prenom} {eleve.nom}
                      </Label>
                    </div>
                  ))
                )}
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={isPending}>
              Annuler
            </Button>
            <Button onClick={enregistrer} disabled={isPending}>
              {isPending ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation suppression */}
      <AlertDialog open={supprimerOpen} onOpenChange={setSupprimerOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">Supprimer cette réunion ?</AlertDialogTitle>
            <div className="text-sm text-muted-foreground">
              « {reunionASupprimer?.titre} » sera supprimé et disparaîtra immédiatement chez les parents.
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              Oui, supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
