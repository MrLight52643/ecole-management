'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Trash2, Calendar, User, History } from 'lucide-react';
import { getHistoriqueComplet, supprimerDeduction, supprimerDeductionsMultiples, type DeductionHistorique } from '@/lib/actions/comportement';
import { VuChecks } from '@/components/shared/vu-checks';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export default function HistoriqueSection() {
  const router = useRouter();
  const [historique, setHistorique] = useState<DeductionHistorique[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);

  // État pour le dialog de remarque
  const [remarqueDialogOpen, setRemarqueDialogOpen] = useState(false);
  const [remarqueDialogContent, setRemarqueDialogContent] = useState<{
    eleve: string;
    date: string;
    motif: string;
    remarque: string;
  } | null>(null);

  useEffect(() => {
    chargerHistorique();
  }, []);

  async function chargerHistorique() {
    setLoading(true);
    const result = await getHistoriqueComplet({ limit: 100 });
    setLoading(false);

    if (result.success && result.data) {
      setHistorique(result.data);
    } else {
      toast.error(result.error || 'Erreur de chargement');
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(historique.map(d => d.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter(sid => sid !== id));
    }
  };

  const handleSupprimer = async (id: string) => {
    setDeleting(true);
    const result = await supprimerDeduction(id);
    setDeleting(false);

    if (result.success) {
      toast.success('Déduction supprimée');
      chargerHistorique();
    } else {
      toast.error(result.error || 'Erreur');
    }
  };

  const handleSupprimerSelection = async () => {
    if (selectedIds.length === 0) return;

    setDeleting(true);
    const result = await supprimerDeductionsMultiples(selectedIds);
    setDeleting(false);

    if (result.success) {
      toast.success(`${result.data?.count || 0} déduction(s) supprimée(s)`);
      setSelectedIds([]);
      chargerHistorique();
    } else {
      toast.error(result.error || 'Erreur');
    }
  };

  // Ouvrir le dialog de remarque
  const openRemarqueDialog = (eleve: string, date: string, motif: string, remarque: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRemarqueDialogContent({ eleve, date, motif, remarque });
    setRemarqueDialogOpen(true);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-gray-500">Chargement de l'historique...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Historique des déductions</CardTitle>
            <CardDescription>
              Tous les ajustements de points ({historique.length} enregistrements)
            </CardDescription>
          </div>
          {selectedIds.length > 0 && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={deleting}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Supprimer ({selectedIds.length})
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                  <AlertDialogDescription>
                    Voulez-vous vraiment supprimer {selectedIds.length} déduction(s) ? Cette action est irréversible.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSupprimerSelection} className="bg-red-600 hover:bg-red-700">
                    Supprimer
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {historique.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <History className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p>Aucune déduction enregistrée</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <Checkbox
                      checked={selectedIds.length === historique.length}
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Élève</TableHead>
                  <TableHead>Classe</TableHead>
                  <TableHead>Motif</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Professeur</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historique.map((deduction) => (
                  <TableRow key={deduction.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.includes(deduction.id)}
                        onCheckedChange={(checked) => handleSelectOne(deduction.id, checked as boolean)}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-sm">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        {format(new Date(deduction.date_deduction), 'dd/MM/yyyy', { locale: fr })}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium flex items-center gap-2">
                        {deduction.eleve ? (
                          `${deduction.eleve.prenom} ${deduction.eleve.nom}`
                        ) : (
                          <span className="text-gray-400 italic">Élève supprimé</span>
                        )}
                        <VuChecks vu={deduction.vu_parent} />
                      </div>
                    </TableCell>
                    <TableCell>
                      {deduction.classe ? (
                        <Badge variant="outline">{deduction.classe.nom}</Badge>
                      ) : (
                        <span className="text-gray-400 text-sm italic">N/A</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="max-w-[200px]">
                        {deduction.remarque ? (
                          <button
                            onClick={(e) => openRemarqueDialog(
                              deduction.eleve ? `${deduction.eleve.prenom} ${deduction.eleve.nom}` : 'Élève supprimé',
                              format(new Date(deduction.date_deduction), 'dd MMMM yyyy', { locale: fr }),
                              deduction.motif,
                              deduction.remarque ?? '',
                              e
                            )}
                            className="text-left w-full cursor-pointer hover:text-blue-600"
                            title="Cliquez pour voir le détail complet"
                          >
                            <p className="text-sm font-medium truncate">{deduction.motif}</p>
                            <p className="text-xs text-gray-500 truncate hover:underline">{deduction.remarque}</p>
                          </button>
                        ) : (
                          <p className="text-sm font-medium truncate">{deduction.motif}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {deduction.points_deduits > 0 ? (
                        <Badge className="bg-red-600 text-white hover:bg-red-700">-{deduction.points_deduits}</Badge>
                      ) : (
                        <Badge className="bg-green-600 text-white hover:bg-green-700">+{Math.abs(deduction.points_deduits)}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <User className="h-4 w-4" />
                        <span className="truncate max-w-[120px]">
                          {deduction.professeur ? (
                            `${deduction.professeur.prenom} ${deduction.professeur.nom}`
                          ) : (
                            <span className="text-gray-400 italic">Admin/Système</span>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="sm" disabled={deleting}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                            <AlertDialogDescription>
                              Supprimer cette déduction de {deduction.points_deduits} points pour{' '}
                              {deduction.eleve ? `${deduction.eleve.prenom} ${deduction.eleve.nom}` : 'cet élève'} ?
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Annuler</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleSupprimer(deduction.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Supprimer
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {/* Dialog pour afficher la remarque complète */}
      <Dialog open={remarqueDialogOpen} onOpenChange={setRemarqueDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Détail de la déduction</DialogTitle>
          </DialogHeader>
          {remarqueDialogContent && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <span className="font-medium">{remarqueDialogContent.eleve}</span>
                </div>
                <span className="hidden sm:inline">•</span>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>{remarqueDialogContent.date}</span>
                </div>
              </div>
              <div className="border-t pt-4 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Motif</p>
                  <p className="text-sm text-gray-900 font-medium">{remarqueDialogContent.motif}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Remarque</p>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                    {remarqueDialogContent.remarque}
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
