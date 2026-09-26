'use client';

import { useState, useEffect, useTransition } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { Minus, AlertCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { creerDeduction, getMotifsComportement, getSoldeEleve, type MotifComportement } from '@/lib/actions/comportement';
import { getClassesProfesseur, getElevesClasse, type ClasseProfesseur, type EleveClasse } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';

export default function DeduirePointsButton() {
  // Saisie conservee 5 min dans la session : un rafraichissement rouvre le formulaire rempli
  const [open, setOpen] = usePersistedState('deduire-points:open', false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Form state
  const [classeId, setClasseId] = usePersistedState<string>('deduire-points:classe', '');
  const [eleveId, setEleveId] = usePersistedState<string>('deduire-points:eleve', '');
  const [motifId, setMotifId] = usePersistedState<string>('deduire-points:motif', ''); // ID du motif prédéfini ou "libre" pour cause libre
  const [motifTexte, setMotifTexte] = usePersistedState('deduire-points:motifTexte', ''); // Texte du motif (cause libre OU nom motif sélectionné)
  const [pointsDeduits, setPointsDeduits] = usePersistedState<string>('deduire-points:points', '');
  const [remarque, setRemarque] = usePersistedState('deduire-points:remarque', '');
  const [punition, setPunition] = usePersistedState('deduire-points:punition', ''); // Punition optionnelle
  const [punitionAFaire, setPunitionAFaire] = usePersistedState('deduire-points:punitionAFaire', false); // Punition suivie, a valider une fois faite
  const [error, setError] = useState<string | null>(null);

  // Data
  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [eleves, setEleves] = useState<EleveClasse[]>([]);
  const [motifs, setMotifs] = useState<MotifComportement[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingEleves, setLoadingEleves] = useState(false);
  const [soldeActuel, setSoldeActuel] = useState<number | null>(null);

  // Calculer nouveau solde comme valeur dérivée (évite re-renders multiples)
  const nouveauSolde = soldeActuel !== null && pointsDeduits
    ? Math.max(0, soldeActuel - parseInt(pointsDeduits))
    : null;

  // Charger motifs et classes au montage
  useEffect(() => {
    async function chargerData() {
      const motifsResult = await getMotifsComportement();
      if (motifsResult.success && motifsResult.data) {
        setMotifs(motifsResult.data);
      }

      setLoadingClasses(true);
      const classesResult = await getClassesProfesseur();
      setLoadingClasses(false);

      if (classesResult.success && classesResult.data) {
        setClasses(classesResult.data);
      } else {
        setError(classesResult.error || 'Erreur lors du chargement des classes');
      }
    }
    chargerData();
  }, []);

  // Saisie restauree apres un rafraichissement : recharger eleves et solde sans vider le formulaire
  useEffect(() => {
    if (!classeId || eleves.length > 0 || loadingEleves) return;
    getElevesClasse(classeId).then((result) => {
      if (result.success && result.data) setEleves(result.data);
    });
    if (eleveId) {
      getSoldeEleve(eleveId).then((result) => {
        if (result.success && result.data) setSoldeActuel(result.data.points_actuels);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classeId]);

  // Charger élèves quand classe sélectionnée
  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setEleveId('');
    setMotifId('');
    setMotifTexte('');
    setPointsDeduits('');
    setEleves([]);
    setSoldeActuel(null);
    setError(null);

    if (!value) return;

    setLoadingEleves(true);
    const result = await getElevesClasse(value);
    setLoadingEleves(false);

    if (result.success && result.data) {
      setEleves(result.data);
      if (result.data.length === 0) {
        setError('Aucun élève dans cette classe');
      }
    } else {
      setError(result.error || 'Erreur lors du chargement des élèves');
    }
  };

  // Charger solde quand élève sélectionné
  const handleEleveChange = async (value: string) => {
    setEleveId(value);
    setMotifId('');
    setMotifTexte('');
    setPointsDeduits('');
    setSoldeActuel(null);

    if (!value) return;

    const result = await getSoldeEleve(value);
    if (result.success && result.data) {
      setSoldeActuel(result.data.points_actuels);
    }
  };

  // Gérer sélection motif : "libre" pour cause libre, ou UUID pour motif prédéfini
  const handleMotifChange = (value: string) => {
    setMotifId(value);
    setMotifTexte('');
    setPointsDeduits('');

    if (value === 'libre') {
      // Cause libre : l'utilisateur saisira texte + points
      return;
    }

    // Motif prédéfini sélectionné
    const motifSelectionne = motifs.find(m => m.id === value);
    if (motifSelectionne) {
      setMotifTexte(motifSelectionne.motif);
      setPointsDeduits(motifSelectionne.points_deduits.toString());
    }
  };

  // Calculer nouveau solde quand points changent (cause libre)
  const handlePointsChange = (value: string) => {
    setPointsDeduits(value);
  };

  // Validation et soumission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!classeId || !eleveId || !motifId) {
      setError('Veuillez sélectionner une classe, un élève et un type de déduction');
      return;
    }

    // Validation pour cause libre
    if (motifId === 'libre') {
      if (!motifTexte.trim()) {
        setError('Veuillez saisir la cause de la déduction');
        return;
      }
      if (!pointsDeduits || parseInt(pointsDeduits) < 0 || parseInt(pointsDeduits) > 100) {
        setError('Veuillez saisir un nombre de points entre 0 et 100');
        return;
      }
    }

    // Validation pour motif prédéfini
    if (motifId !== 'libre' && !pointsDeduits) {
      setError('Points non définis');
      return;
    }

    startTransition(async () => {
      const result = await creerDeduction({
        eleveId,
        classeId,
        motifId: motifId === 'libre' ? null : motifId,
        motif: motifTexte.trim(),
        pointsDeduits: parseInt(pointsDeduits),
        remarque: remarque.trim() || undefined,
        punition: punition.trim() || undefined,
        creerPunition: punitionAFaire,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de la déduction');
        return;
      }

      // Succès : reset + close
      setOpen(false);
      resetForm();
      router.refresh();
    });
  };

  const resetForm = () => {
    setClasseId('');
    setEleveId('');
    setMotifId('');
    setMotifTexte('');
    setPointsDeduits('');
    setRemarque('');
    setPunition('');
    setPunitionAFaire(false);
    setError(null);
    setSoldeActuel(null);
  };

  // Fonction helper badge couleur solde
  const getSoldeBadgeColor = (solde: number) => {
    if (solde >= 90) return 'bg-green-100 text-green-800 border-green-300';
    if (solde >= 80) return 'bg-blue-100 text-blue-800 border-blue-300';
    if (solde >= 60) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    if (solde >= 40) return 'bg-orange-100 text-orange-800 border-orange-300';
    return 'bg-red-100 text-red-800 border-red-300';
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      <DialogTrigger asChild>
        <Button size="lg" variant="destructive">
          <Minus className="h-5 w-5 mr-2" />
          Déduire des points
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Minus className="h-6 w-6" />
            Déduire des points de comportement
          </DialogTitle>
          <DialogDescription>
            Appliquez une déduction selon le barème défini
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sélection Classe */}
          <div>
            <Label htmlFor="classe">Classe *</Label>
            {loadingClasses ? (
              <p className="text-sm text-gray-500 py-2">Chargement de vos classes...</p>
            ) : classes.length === 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
                <p className="text-sm text-yellow-800">Aucune classe affectée</p>
              </div>
            ) : (
              <Select value={classeId} onValueChange={handleClasseChange} disabled={isPending}>
                <SelectTrigger id="classe">
                  <SelectValue placeholder="Sélectionnez une classe" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((classe) => (
                    <SelectItem key={classe.id} value={classe.id}>
                      {classe.nom}
                      {classe.niveau && ` - ${classe.niveau}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Sélection Élève */}
          {classeId && (
            <div>
              <Label htmlFor="eleve">Élève *</Label>
              {loadingEleves ? (
                <p className="text-sm text-gray-500">Chargement des élèves...</p>
              ) : (
                <Select value={eleveId} onValueChange={handleEleveChange} disabled={isPending}>
                  <SelectTrigger id="eleve">
                    <SelectValue placeholder="Sélectionnez un élève" />
                  </SelectTrigger>
                  <SelectContent>
                    {eleves.map((eleve) => (
                      <SelectItem key={eleve.id} value={eleve.id}>
                        {eleve.prenom} {eleve.nom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {/* Affichage solde actuel */}
          {soldeActuel !== null && (
            <div className="bg-[#f9fafb] border border-[#e5e7eb] rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Solde actuel :</span>
                <Badge className={getSoldeBadgeColor(soldeActuel)}>
                  {soldeActuel} points
                </Badge>
              </div>
            </div>
          )}

          {/* Type de déduction */}
          {eleveId && soldeActuel !== null && (
            <div>
              <Label htmlFor="type-deduction">Type de déduction *</Label>
              <Select value={motifId} onValueChange={handleMotifChange} disabled={isPending}>
                <SelectTrigger id="type-deduction">
                  <SelectValue placeholder="Choisir..." />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  <SelectItem value="libre">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">✍️ Cause libre (écrire manuellement)</span>
                    </div>
                  </SelectItem>
                  {motifs.length > 0 && (
                    <>
                      <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
                        Motifs prédéfinis
                      </div>
                      {motifs.map((motif) => (
                        <SelectItem key={motif.id} value={motif.id}>
                          <div className="flex items-center justify-between w-full gap-2">
                            <span>{motif.motif}</span>
                            <Badge className="bg-red-600 text-white hover:bg-red-700 ml-2">
                              -{motif.points_deduits} pts
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Champs pour cause libre */}
          {motifId === 'libre' && (
            <>
              <div>
                <Label htmlFor="motif-libre">Cause de la déduction *</Label>
                <Input
                  id="motif-libre"
                  placeholder="Ex: Bavardage répété pendant le cours"
                  value={motifTexte}
                  onChange={(e) => setMotifTexte(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>
              <div>
                <Label htmlFor="points-libre">Nombre de points à déduire *</Label>
                <Input
                  id="points-libre"
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Ex: 0, 5, 10..."
                  value={pointsDeduits}
                  onChange={(e) => handlePointsChange(e.target.value)}
                  disabled={isPending}
                  required
                  className="text-lg font-semibold"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Entre 0 et 100 points
                </p>
              </div>
            </>
          )}

          {/* Affichage motif prédéfini sélectionné */}
          {motifId && motifId !== 'libre' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm font-medium text-blue-900">Motif sélectionné :</p>
              <p className="text-sm text-blue-800 mt-1">{motifTexte}</p>
              <div className="mt-2">
                <Badge className="bg-red-600 text-white hover:bg-red-700">
                  -{pointsDeduits} points
                </Badge>
              </div>
              {motifs.find(m => m.id === motifId)?.description && (
                <p className="text-xs text-blue-700 mt-2">
                  {motifs.find(m => m.id === motifId)?.description}
                </p>
              )}
            </div>
          )}

          {/* Affichage nouveau solde + alertes */}
          {nouveauSolde !== null && (
            <div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-red-900">Nouveau solde :</span>
                  <Badge className={getSoldeBadgeColor(nouveauSolde)}>
                    {nouveauSolde} points
                  </Badge>
                </div>

                {/* Alertes seuils punitions */}
                {nouveauSolde <= 90 && (
                  <div className="bg-orange-100 border border-orange-300 rounded-md p-3 mt-2">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-orange-900">
                          {nouveauSolde <= 40 && 'ALERTE CRITIQUE : Grosse punition automatique !'}
                          {nouveauSolde > 40 && nouveauSolde <= 60 && 'ALERTE : Grosse punition automatique !'}
                          {nouveauSolde > 60 && nouveauSolde <= 80 && 'Attention : Petite punition automatique'}
                          {nouveauSolde > 80 && 'Avertissement : Petite punition automatique'}
                        </p>
                        <p className="text-xs text-orange-800 mt-1">
                          {nouveauSolde <= 40 && 'Exclusion 1 jour + entretien avec les parents'}
                          {nouveauSolde > 40 && nouveauSolde <= 60 && 'Recopier 200× "Je m\'engage à respecter les règles"'}
                          {nouveauSolde > 60 && nouveauSolde <= 80 && 'Recopier 100× "Je dois me concentrer en cours"'}
                          {nouveauSolde > 80 && 'Recopier 50× "Je respecte le silence en classe"'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Remarque */}
          <div>
            <Label htmlFor="remarque">Remarque (optionnel)</Label>
            <Textarea
              id="remarque"
              placeholder="Ex: Bavardage répété malgré 2 avertissements..."
              value={remarque}
              onChange={(e) => setRemarque(e.target.value)}
              rows={3}
              disabled={isPending}
            />
          </div>

          {/* Punition */}
          <div>
            <Label htmlFor="punition">Punition (optionnel)</Label>
            <Textarea
              id="punition"
              placeholder="Ex: Copier 10 fois la règle du silence en classe..."
              value={punition}
              onChange={(e) => {
                // Un texte dans "Punition" est une punition a faire : on coche pour le prof
                if (e.target.value.trim() && !punition.trim()) {
                  setPunitionAFaire(true);
                }
                setPunition(e.target.value);
              }}
              rows={2}
              disabled={isPending}
            />
            <p className="text-xs text-gray-500 mt-1">
              Si vous définissez une punition, elle sera affichée aux parents
            </p>
          </div>

          {/* Punition a suivre */}
          {(punition.trim() || remarque.trim()) && (
            <div className="flex items-start gap-2 rounded-md border border-orange-200 bg-orange-50 p-3">
              <Checkbox
                id="punition-a-faire"
                checked={punitionAFaire}
                onCheckedChange={(checked) => setPunitionAFaire(checked === true)}
                disabled={isPending}
              />
              <div>
                <Label htmlFor="punition-a-faire" className="cursor-pointer">
                  Punition à faire (à valider une fois effectuée)
                </Label>
                <p className="text-xs text-gray-600 mt-1">
                  Suivra : « {(punition.trim() || remarque.trim()).slice(0, 80)}
                  {(punition.trim() || remarque.trim()).length > 80 ? '…' : ''} »
                </p>
              </div>
            </div>
          )}

          {/* Erreur */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start">
              <AlertCircle className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isPending || !classeId || !eleveId || !motifId || !pointsDeduits}
            >
              {isPending ? 'Déduction en cours...' : 'Appliquer la déduction'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
