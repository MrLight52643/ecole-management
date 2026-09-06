'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getDevoirStatutsVus, validerDevoirEleve, supprimerValidationDevoir } from '@/lib/actions/devoirs';
import { DEVOIR_STATUTS, type DevoirStatut } from '@/lib/validations/devoir';
import { useToast } from '@/hooks/use-toast';
import { Check, X } from 'lucide-react';

interface DevoirStatutsVusProps {
  devoirId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onValidationChange?: () => void;
}

const STATUT_BADGE_CLASSES: Record<DevoirStatut, string> = {
  fait: 'bg-green-100 text-green-700 border-green-300',
  partiel: 'bg-orange-100 text-orange-700 border-orange-300',
  non_fait: 'bg-red-100 text-red-700 border-red-300',
};

export function DevoirStatutsVus({
  devoirId,
  isOpen,
  onClose,
  onValidationChange,
}: DevoirStatutsVusProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [edits, setEdits] = useState<Record<string, { statut: string; commentaire: string }>>({});
  const [savingEleve, setSavingEleve] = useState<string | null>(null);

  useEffect(() => {
    if (devoirId && isOpen) {
      fetchStatuts();
    }
  }, [devoirId, isOpen]);

  const fetchStatuts = async () => {
    if (!devoirId) return;

    setLoading(true);
    const result = await getDevoirStatutsVus(devoirId);

    if (result.success) {
      setData(result.data);
      setEdits({});
    }

    setLoading(false);
  };

  const getValidation = (eleveId: string) =>
    data?.devoir?.devoirs_validations?.find((v: any) => v.eleve_id === eleveId);

  // Valeurs affichées : édition en cours, sinon validation enregistrée
  const getValeurs = (eleveId: string) => {
    if (edits[eleveId]) return edits[eleveId];
    const validation = getValidation(eleveId);
    return {
      statut: validation?.statut || '',
      commentaire: validation?.commentaire || '',
    };
  };

  const setValeur = (eleveId: string, champ: 'statut' | 'commentaire', valeur: string) => {
    const actuel = getValeurs(eleveId);
    setEdits((prev) => ({ ...prev, [eleveId]: { ...actuel, [champ]: valeur } }));
  };

  const handleEnregistrer = async (eleveId: string) => {
    if (!devoirId) return;

    const { statut, commentaire } = getValeurs(eleveId);
    if (!statut) return;

    setSavingEleve(eleveId);
    const result = await validerDevoirEleve({
      devoir_id: devoirId,
      eleve_id: eleveId,
      statut: statut as DevoirStatut,
      commentaire: commentaire || null,
    });

    if (result.success) {
      toast({ title: 'Validation enregistrée' });
      await fetchStatuts();
      onValidationChange?.();
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible d\'enregistrer la validation',
        variant: 'destructive',
      });
    }

    setSavingEleve(null);
  };

  const handleAnnuler = async (eleveId: string) => {
    if (!devoirId) return;

    setSavingEleve(eleveId);
    const result = await supprimerValidationDevoir(devoirId, eleveId);

    if (result.success) {
      toast({ title: 'Validation supprimée' });
      await fetchStatuts();
      onValidationChange?.();
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de supprimer la validation',
        variant: 'destructive',
      });
    }

    setSavingEleve(null);
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Suivi du devoir</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-muted-foreground">
            Chargement...
          </div>
        ) : !data ? (
          <div className="py-8 text-center text-muted-foreground">
            Erreur lors du chargement
          </div>
        ) : (
          <div className="space-y-4">
            {/* Info devoir */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-2">
                  {data.devoir.titre}
                </h3>
                {data.devoir.classe && (
                  <p className="text-sm text-muted-foreground">
                    Classe: {data.devoir.classe.nom}
                  </p>
                )}
                {data.devoir.eleve && (
                  <p className="text-sm text-muted-foreground">
                    Élève: {data.devoir.eleve.prenom} {data.devoir.eleve.nom}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Statuts des élèves */}
            <div>
              <h4 className="font-medium mb-3">
                Élèves ({data.eleves.length})
              </h4>

              <div className="space-y-2">
                {data.eleves.map((eleve: any) => {
                  const vu = data.devoir.devoirs_vus?.find(
                    (v: any) => v.eleve_id === eleve.id
                  );
                  const validation = getValidation(eleve.id);
                  const valeurs = getValeurs(eleve.id);
                  const modifie =
                    !!edits[eleve.id] &&
                    (valeurs.statut !== (validation?.statut || '') ||
                      valeurs.commentaire !== (validation?.commentaire || ''));
                  const enCours = savingEleve === eleve.id;

                  return (
                    <Card key={eleve.id}>
                      <CardContent className="py-3 px-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-medium">
                              {eleve.prenom} {eleve.nom}
                            </p>
                            {vu && (
                              <p className="text-sm text-muted-foreground">
                                Vu le{' '}
                                {format(new Date(vu.vu_at), 'dd MMM yyyy à HH:mm', {
                                  locale: fr,
                                })}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {validation && (
                              <Badge
                                className={STATUT_BADGE_CLASSES[validation.statut as DevoirStatut]}
                              >
                                {DEVOIR_STATUTS[validation.statut as DevoirStatut]}
                              </Badge>
                            )}
                            {vu ? (
                              <Badge className="bg-green-100 text-green-700 border-green-300">
                                <Check className="h-3 w-3 mr-1" />
                                Vu
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-600">
                                <X className="h-3 w-3 mr-1" />
                                Non vu
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Validation du devoir par le prof */}
                        <div className="flex flex-wrap items-center gap-2">
                          <Select
                            value={valeurs.statut}
                            onValueChange={(v) => setValeur(eleve.id, 'statut', v)}
                            disabled={enCours}
                          >
                            <SelectTrigger className="w-[180px]">
                              <SelectValue placeholder="Non validé" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(DEVOIR_STATUTS).map(([valeur, libelle]) => (
                                <SelectItem key={valeur} value={valeur}>
                                  {libelle}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Input
                            className="flex-1 min-w-[160px]"
                            placeholder="Commentaire (optionnel)"
                            value={valeurs.commentaire}
                            maxLength={500}
                            disabled={enCours}
                            onChange={(e) =>
                              setValeur(eleve.id, 'commentaire', e.target.value)
                            }
                          />

                          {modifie && (
                            <Button
                              size="sm"
                              onClick={() => handleEnregistrer(eleve.id)}
                              disabled={enCours || !valeurs.statut}
                            >
                              {enCours ? 'Enregistrement...' : 'Enregistrer'}
                            </Button>
                          )}

                          {validation && !modifie && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAnnuler(eleve.id)}
                              disabled={enCours}
                            >
                              Annuler
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Résumé */}
            <Card className="bg-muted/30">
              <CardContent className="pt-6 space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Lecture:</span>
                  <span>
                    {data.devoir.devoirs_vus?.length || 0} vu(s) sur{' '}
                    {data.eleves.length} élève
                    {data.eleves.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Validation:</span>
                  <span>
                    {data.devoir.devoirs_validations?.length || 0} validé(s) sur{' '}
                    {data.eleves.length} élève
                    {data.eleves.length > 1 ? 's' : ''}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
