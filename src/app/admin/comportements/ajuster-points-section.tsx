'use client';

import { useState, useEffect, useTransition } from 'react';
import { Plus, Minus, AlertCircle, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
import { ajusterPointsAdmin, getMotifsComportement, getSoldeEleve, type MotifComportement } from '@/lib/actions/comportement';
import { getEleves, type EleveSimple } from '@/lib/actions/eleves';
import { getTousLesGroupes, type GroupeSimple } from '@/lib/actions/groupes';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type EleveAvecClasse = EleveSimple & {
  classe?: { id: string; nom: string } | null;
};

export default function AjusterPointsSection() {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // État de sélection élève
  const [eleves, setEleves] = useState<EleveAvecClasse[]>([]);
  const [classes, setClasses] = useState<GroupeSimple[]>([]);
  const [searchEleve, setSearchEleve] = useState('');
  const [classeFilter, setClasseFilter] = useState<string>('all');
  const [eleveId, setEleveId] = useState<string>('');
  const [soldeActuel, setSoldeActuel] = useState<number | null>(null);
  const [loadingEleves, setLoadingEleves] = useState(true);

  // État du formulaire
  const [type, setType] = useState<'ajout' | 'retrait'>('retrait');
  const [motifId, setMotifId] = useState<string>('');
  const [points, setPoints] = useState<string>('');
  const [motif, setMotif] = useState('');
  const [remarque, setRemarque] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Data
  const [motifs, setMotifs] = useState<MotifComportement[]>([]);

  // Charger élèves, classes et motifs au montage
  useEffect(() => {
    async function chargerData() {
      setLoadingEleves(true);
      const [elevesResult, classesResult, motifsResult] = await Promise.all([
        getEleves(), // Utiliser getEleves() au lieu de getElevesActifs() pour avoir les classes
        getTousLesGroupes({ actif: true }),
        getMotifsComportement(),
      ]);
      setLoadingEleves(false);

      if (elevesResult.success && elevesResult.data) {
        setEleves(elevesResult.data as EleveAvecClasse[]);
      }

      if (classesResult.success && classesResult.data) {
        setClasses(classesResult.data);
      }

      if (motifsResult.success && motifsResult.data) {
        setMotifs(motifsResult.data);
      }
    }
    chargerData();
  }, []);

  // Filtrer les élèves
  const filteredEleves = eleves.filter((eleve) => {
    // Filtre par classe
    if (classeFilter && classeFilter !== 'all' && eleve.classe?.id !== classeFilter) {
      return false;
    }

    // Filtre par recherche texte
    if (searchEleve) {
      const query = searchEleve.toLowerCase();
      const matchNom = eleve.prenom.toLowerCase().includes(query) || eleve.nom.toLowerCase().includes(query);
      const matchClasse = eleve.classe?.nom?.toLowerCase().includes(query);
      return matchNom || matchClasse;
    }

    return true;
  });

  // Charger solde quand élève sélectionné
  const handleEleveChange = async (value: string) => {
    setEleveId(value);
    setMotifId('');
    setPoints('');
    setMotif('');
    setRemarque('');
    setSoldeActuel(null);
    setError(null);

    if (!value) return;

    const result = await getSoldeEleve(value);
    if (result.success && result.data) {
      setSoldeActuel(result.data.points_actuels);
    }
  };

  // Gérer changement de type (ajout/retrait)
  const handleTypeChange = (newType: 'ajout' | 'retrait') => {
    setType(newType);
    setMotifId('');
    setPoints('');
    setMotif('');
    setError(null);
  };

  // Gérer sélection motif
  const handleMotifChange = (value: string) => {
    setMotifId(value);

    if (value === 'libre') {
      setMotif('');
      setPoints('');
      return;
    }

    const motifSelectionne = motifs.find(m => m.id === value);
    if (motifSelectionne && type === 'retrait') {
      setMotif(motifSelectionne.motif);
      setPoints(motifSelectionne.points_deduits.toString());
    }
  };

  const nouveauSolde = points && soldeActuel !== null
    ? type === 'ajout'
      ? Math.min(100, soldeActuel + parseInt(points))
      : Math.max(0, soldeActuel - parseInt(points))
    : soldeActuel;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!eleveId) {
      setError('Veuillez sélectionner un élève');
      return;
    }

    if (points === '' || parseInt(points) < 0) {
      setError('Le nombre de points ne peut pas être négatif');
      return;
    }

    if (!motif.trim()) {
      setError('Le motif est obligatoire');
      return;
    }

    startTransition(async () => {
      const result = await ajusterPointsAdmin({
        eleveId,
        type,
        points: parseInt(points),
        motif: motif.trim(),
        remarque: remarque.trim() || undefined,
      });

      if (!result.success) {
        setError(result.error || 'Erreur lors de l\'ajustement');
        return;
      }

      // Succès
      toast.success(`Points ${type === 'ajout' ? 'ajoutés' : 'retirés'} avec succès`);
      resetForm();
      router.refresh();
    });
  };

  const resetForm = () => {
    setEleveId('');
    setType('retrait');
    setMotifId('');
    setPoints('');
    setMotif('');
    setRemarque('');
    setSoldeActuel(null);
    setError(null);
  };

  const getSoldeBadgeColor = (solde: number) => {
    if (solde >= 90) return 'bg-green-100 text-green-800 border-green-300';
    if (solde >= 80) return 'bg-blue-100 text-blue-800 border-blue-300';
    if (solde >= 60) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    if (solde >= 40) return 'bg-orange-100 text-orange-800 border-orange-300';
    return 'bg-red-100 text-red-800 border-red-300';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ajuster les Points d'un Élève</CardTitle>
        <CardDescription>
          Ajouter ou retirer manuellement des points (récompense, correction administrative, etc.)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Recherche et filtres */}
          {!eleveId && (
            <div className="space-y-4">
              <Label>Rechercher un élève</Label>

              {loadingEleves ? (
                <p className="text-sm text-gray-500 py-2">Chargement des élèves...</p>
              ) : (
                <>
                  {/* Barre de recherche et filtre classe */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Rechercher par nom, prénom ou classe..."
                        value={searchEleve}
                        onChange={(e) => setSearchEleve(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Select value={classeFilter} onValueChange={setClasseFilter}>
                      <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Toutes les classes" />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] overflow-y-auto">
                        <SelectItem value="all">Toutes les classes</SelectItem>
                        {classes.map((classe) => (
                          <SelectItem key={classe.id} value={classe.id}>
                            {classe.nom}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Grille d'élèves */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[400px] overflow-y-auto p-1">
                    {filteredEleves.length === 0 ? (
                      <div className="col-span-full text-center py-8 text-gray-500">
                        Aucun élève trouvé
                      </div>
                    ) : (
                      filteredEleves.map((eleve) => (
                        <button
                          key={eleve.id}
                          type="button"
                          onClick={() => handleEleveChange(eleve.id)}
                          className="p-3 border-2 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all text-left"
                        >
                          <p className="font-medium text-sm">
                            {eleve.prenom} {eleve.nom}
                          </p>
                          {eleve.classe && (
                            <p className="text-xs text-gray-500 mt-1">
                              {eleve.classe.nom}
                            </p>
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  <p className="text-xs text-gray-500 text-center">
                    {filteredEleves.length} élève{filteredEleves.length > 1 ? 's' : ''} affiché{filteredEleves.length > 1 ? 's' : ''}
                  </p>
                </>
              )}
            </div>
          )}

          {/* Affichage élève sélectionné et solde */}
          {eleveId && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Élève sélectionné</Label>
                  <p className="text-sm text-gray-600 mt-1">
                    {filteredEleves.find(e => e.id === eleveId)?.prenom} {filteredEleves.find(e => e.id === eleveId)?.nom}
                    {filteredEleves.find(e => e.id === eleveId)?.classe && (
                      <span className="text-gray-400"> • {filteredEleves.find(e => e.id === eleveId)?.classe?.nom}</span>
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEleveId('');
                    setSoldeActuel(null);
                    setType('retrait');
                    setMotifId('');
                    setPoints('');
                    setMotif('');
                    setRemarque('');
                    setError(null);
                  }}
                >
                  Changer d'élève
                </Button>
              </div>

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
            </div>
          )}

          {/* Type d'ajustement */}
          {eleveId && soldeActuel !== null && (
            <>
              <div>
                <Label>Type d'ajustement</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  <Button
                    type="button"
                    variant={type === 'ajout' ? 'default' : 'outline'}
                    className={type === 'ajout' ? 'bg-green-600 hover:bg-green-700' : ''}
                    onClick={() => handleTypeChange('ajout')}
                    disabled={isPending}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Ajouter des points
                  </Button>
                  <Button
                    type="button"
                    variant={type === 'retrait' ? 'default' : 'outline'}
                    className={type === 'retrait' ? 'bg-red-600 hover:bg-red-700' : ''}
                    onClick={() => handleTypeChange('retrait')}
                    disabled={isPending}
                  >
                    <Minus className="h-4 w-4 mr-2" />
                    Retirer des points
                  </Button>
                </div>
              </div>

              {/* Sélection motif (UNIQUEMENT pour retrait) */}
              {type === 'retrait' && motifs.length > 0 && (
                <div>
                  <Label htmlFor="type-motif">Type de motif *</Label>
                  <Select value={motifId} onValueChange={handleMotifChange} disabled={isPending}>
                    <SelectTrigger id="type-motif">
                      <SelectValue placeholder="Choisir un motif..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      <SelectItem value="libre">
                        <span className="font-semibold">✍️ Motif libre (saisie manuelle)</span>
                      </SelectItem>
                      <div className="px-2 py-1.5 text-xs font-semibold text-gray-500 bg-gray-50">
                        Motifs prédéfinis
                      </div>
                      {motifs.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          <div className="flex items-center justify-between w-full gap-2">
                            <span>{m.motif}</span>
                            <Badge className="bg-red-600 text-white hover:bg-red-700 ml-2">
                              -{m.points_deduits} pts
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Affichage motif prédéfini sélectionné */}
              {type === 'retrait' && motifId && motifId !== 'libre' && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm font-medium text-blue-900">Motif sélectionné :</p>
                  <p className="text-sm text-blue-800 mt-1">{motif}</p>
                  <div className="mt-2">
                    <Badge className="bg-red-600 text-white hover:bg-red-700">
                      -{points} points
                    </Badge>
                  </div>
                  {motifs.find(m => m.id === motifId)?.description && (
                    <p className="text-xs text-blue-700 mt-2">
                      {motifs.find(m => m.id === motifId)?.description}
                    </p>
                  )}
                </div>
              )}

              {/* Champs pour motif libre OU ajout */}
              {(type === 'ajout' || motifId === 'libre') && (
                <>
                  <div>
                    <Label htmlFor="points">
                      Nombre de points {type === 'ajout' ? 'à ajouter' : 'à retirer'} *
                    </Label>
                    <Input
                      id="points"
                      type="number"
                      min="0"
                      max="100"
                      value={points}
                      onChange={(e) => setPoints(e.target.value)}
                      disabled={isPending}
                      required
                      placeholder="Ex: 0, 5, 10, 20..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="motif">Motif * (sera préfixé par [ADMIN {type.toUpperCase()}])</Label>
                    <Input
                      id="motif"
                      value={motif}
                      onChange={(e) => setMotif(e.target.value)}
                      disabled={isPending}
                      required
                      placeholder={
                        type === 'ajout'
                          ? 'Ex: Excellent comportement ce mois-ci'
                          : 'Ex: Déduction administrative'
                      }
                      maxLength={200}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Aperçu : [ADMIN {type.toUpperCase()}] {motif || '...'}
                    </p>
                  </div>
                </>
              )}

              {/* Aperçu solde */}
              {points && nouveauSolde !== null && (
                <div className={`p-3 rounded-lg ${
                  type === 'ajout' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
                }`}>
                  <p className="text-sm">
                    <span className="font-medium">Solde actuel :</span> {soldeActuel} points
                  </p>
                  <p className="text-sm mt-1">
                    <span className="font-medium">Nouveau solde :</span>{' '}
                    <span className={`font-bold ${
                      type === 'ajout' ? 'text-green-700' : 'text-red-700'
                    }`}>
                      {nouveauSolde} points
                    </span>
                    {' '}
                    ({type === 'ajout' ? '+' : '-'}{points})
                  </p>
                </div>
              )}

              {/* Remarque optionnelle */}
              <div>
                <Label htmlFor="remarque">Remarque (optionnel)</Label>
                <Textarea
                  id="remarque"
                  value={remarque}
                  onChange={(e) => setRemarque(e.target.value)}
                  disabled={isPending}
                  placeholder="Détails supplémentaires..."
                  rows={2}
                  maxLength={500}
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
                  onClick={resetForm}
                  disabled={isPending}
                >
                  Réinitialiser
                </Button>
                <Button
                  type="submit"
                  disabled={isPending || !eleveId || !points || !motif.trim()}
                  className={type === 'ajout' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
                >
                  {isPending
                    ? 'Enregistrement...'
                    : type === 'ajout'
                    ? `Ajouter ${points || '...'} points`
                    : `Retirer ${points || '...'} points`}
                </Button>
              </div>
            </>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
