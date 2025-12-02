'use client';

import { useState, useEffect, useTransition } from 'react';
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
import { creerDeduction, getBaremeComportement, getSoldeEleve, type BaremeComportement } from '@/lib/actions/comportement';
import { getClassesProfesseur, getElevesClasse, type ClasseProfesseur, type EleveClasse } from '@/lib/actions/professeur-classes';
import { useRouter } from 'next/navigation';

export default function DeduirePointsButton() {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Form state
  const [classeId, setClasseId] = useState<string>('');
  const [eleveId, setEleveId] = useState<string>('');
  const [baremeId, setBaremeId] = useState<string>('');
  const [remarque, setRemarque] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pointsPersonnalises, setPointsPersonnalises] = useState<string>(''); // Pour motif "Autre"

  // Data
  const [classes, setClasses] = useState<ClasseProfesseur[]>([]);
  const [eleves, setEleves] = useState<EleveClasse[]>([]);
  const [bareme, setBareme] = useState<BaremeComportement[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingEleves, setLoadingEleves] = useState(false);
  const [soldeActuel, setSoldeActuel] = useState<number | null>(null);
  const [nouveauSolde, setNouveauSolde] = useState<number | null>(null);

  // Charger barème et classes au montage
  useEffect(() => {
    async function chargerData() {
      const baremeResult = await getBaremeComportement();
      if (baremeResult.success && baremeResult.data) {
        setBareme(baremeResult.data);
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

  // Charger élèves quand classe sélectionnée
  const handleClasseChange = async (value: string) => {
    setClasseId(value);
    setEleveId('');
    setBaremeId('');
    setEleves([]);
    setSoldeActuel(null);
    setNouveauSolde(null);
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
    setBaremeId('');
    setSoldeActuel(null);
    setNouveauSolde(null);

    if (!value) return;

    const result = await getSoldeEleve(value);
    if (result.success && result.data) {
      setSoldeActuel(result.data.points_actuels);
    }
  };

  // Calculer nouveau solde quand barème sélectionné
  const handleBaremeChange = (value: string) => {
    setBaremeId(value);
    setPointsPersonnalises(''); // Reset points personnalisés

    if (!soldeActuel) return;

    const motifSelectionne = bareme.find(b => b.id === value);
    if (motifSelectionne) {
      // Si motif "Autre", ne pas calculer automatiquement (attendre saisie utilisateur)
      if (motifSelectionne.motif.toLowerCase() === 'autre') {
        setNouveauSolde(null);
      } else {
        const nouveau = Math.max(0, soldeActuel - motifSelectionne.points_deduits);
        setNouveauSolde(nouveau);
      }
    }
  };

  // Calculer nouveau solde quand points personnalisés changent (motif "Autre")
  const handlePointsPersonnalisesChange = (value: string) => {
    setPointsPersonnalises(value);

    if (!soldeActuel) return;

    const points = parseInt(value);
    if (!isNaN(points) && points > 0 && points <= 100) {
      const nouveau = Math.max(0, soldeActuel - points);
      setNouveauSolde(nouveau);
    } else {
      setNouveauSolde(null);
    }
  };

  // Validation et soumission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!classeId || !eleveId || !baremeId) {
      setError('Tous les champs sont obligatoires');
      return;
    }

    const motifSelectionne = bareme.find(b => b.id === baremeId);
    if (!motifSelectionne) {
      setError('Motif invalide');
      return;
    }

    // Déterminer les points à déduire
    let pointsADeduire = motifSelectionne.points_deduits;

    // Si motif "Autre", utiliser les points personnalisés
    if (motifSelectionne.motif.toLowerCase() === 'autre') {
      const pointsPersonnalisesInt = parseInt(pointsPersonnalises);
      if (!pointsPersonnalises || isNaN(pointsPersonnalisesInt) || pointsPersonnalisesInt < 1 || pointsPersonnalisesInt > 100) {
        setError('Veuillez saisir un nombre de points entre 1 et 100');
        return;
      }
      pointsADeduire = pointsPersonnalisesInt;
    }

    startTransition(async () => {
      const result = await creerDeduction({
        eleveId,
        classeId,
        baremeId,
        motif: motifSelectionne.motif,
        pointsDeduits: pointsADeduire,
        remarque: remarque.trim() || undefined,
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
    setBaremeId('');
    setRemarque('');
    setError(null);
    setSoldeActuel(null);
    setNouveauSolde(null);
    setPointsPersonnalises('');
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
            <div className="bg-gray-50 border rounded-lg p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Solde actuel :</span>
                <Badge className={getSoldeBadgeColor(soldeActuel)}>
                  {soldeActuel} points
                </Badge>
              </div>
            </div>
          )}

          {/* Sélection Motif (barème) */}
          {eleveId && soldeActuel !== null && (
            <div>
              <Label htmlFor="bareme">Motif de la déduction *</Label>
              <Select value={baremeId} onValueChange={handleBaremeChange} disabled={isPending}>
                <SelectTrigger id="bareme">
                  <SelectValue placeholder="Sélectionnez un motif" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {bareme.map((motif) => (
                    <SelectItem key={motif.id} value={motif.id}>
                      <div className="flex items-center justify-between w-full">
                        <span>{motif.motif}</span>
                        {motif.motif.toLowerCase() !== 'autre' && (
                          <Badge variant="destructive" className="ml-2">
                            -{motif.points_deduits} pts
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {baremeId && bareme.find(b => b.id === baremeId)?.motif.toLowerCase() !== 'autre' && (
                <p className="text-xs text-gray-500 mt-1">
                  {bareme.find(b => b.id === baremeId)?.description}
                </p>
              )}
            </div>
          )}

          {/* Champ points personnalisés (si motif "Autre" sélectionné) */}
          {baremeId && bareme.find(b => b.id === baremeId)?.motif.toLowerCase() === 'autre' && (
            <div>
              <Label htmlFor="points-personnalises">Nombre de points à déduire *</Label>
              <Input
                id="points-personnalises"
                type="number"
                min="1"
                max="100"
                placeholder="Ex: 8"
                value={pointsPersonnalises}
                onChange={(e) => handlePointsPersonnalisesChange(e.target.value)}
                disabled={isPending}
                required
                className="text-lg font-semibold"
              />
              <p className="text-xs text-gray-500 mt-1">
                Saisissez entre 1 et 100 points. Utilisez le champ remarque ci-dessous pour justifier.
              </p>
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
              disabled={isPending || !classeId || !eleveId || !baremeId}
            >
              {isPending ? 'Déduction en cours...' : 'Appliquer la déduction'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
