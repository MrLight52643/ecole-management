'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Pencil, Trash2, Settings, Minus } from 'lucide-react';
import { getTousLesMotifs, creerMotif, modifierMotif, supprimerMotif, type MotifComportement } from '@/lib/actions/comportement';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import DeduirePointsButton from '@/app/prof/comportement/deduire-points-button';

export default function MotifsSection() {
  const router = useRouter();
  const [motifs, setMotifs] = useState<MotifComportement[]>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [selectedMotif, setSelectedMotif] = useState<MotifComportement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    motif: '',
    pointsDeduits: '',
    categorie: '',
    description: '',
  });

  useEffect(() => {
    chargerMotifs();
  }, []);

  async function chargerMotifs() {
    setLoading(true);
    const result = await getTousLesMotifs();
    setLoading(false);

    if (result.success && result.data) {
      setMotifs(result.data);
    } else {
      toast.error(result.error || 'Erreur de chargement');
    }
  }

  const resetForm = () => {
    setFormData({
      motif: '',
      pointsDeduits: '',
      categorie: '',
      description: '',
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.motif.trim() || !formData.pointsDeduits) {
      toast.error('Veuillez remplir les champs obligatoires');
      return;
    }

    setSubmitting(true);
    const result = await creerMotif({
      motif: formData.motif.trim(),
      pointsDeduits: parseInt(formData.pointsDeduits),
      categorie: formData.categorie.trim() || undefined,
      description: formData.description.trim() || undefined,
    });
    setSubmitting(false);

    if (result.success) {
      toast.success('Motif créé avec succès');
      setOpenCreate(false);
      resetForm();
      chargerMotifs();
    } else {
      toast.error(result.error || 'Erreur lors de la création');
    }
  };

  const handleOpenEdit = (motif: MotifComportement) => {
    setSelectedMotif(motif);
    setFormData({
      motif: motif.motif,
      pointsDeduits: motif.points_deduits.toString(),
      categorie: motif.categorie || '',
      description: motif.description || '',
    });
    setOpenEdit(true);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedMotif) return;

    setSubmitting(true);
    const result = await modifierMotif(selectedMotif.id, {
      motif: formData.motif.trim(),
      pointsDeduits: parseInt(formData.pointsDeduits),
      categorie: formData.categorie.trim() || null,
      description: formData.description.trim() || null,
    });
    setSubmitting(false);

    if (result.success) {
      toast.success('Motif modifié avec succès');
      setOpenEdit(false);
      resetForm();
      setSelectedMotif(null);
      chargerMotifs();
    } else {
      toast.error(result.error || 'Erreur lors de la modification');
    }
  };

  const handleDelete = async (motifId: string) => {
    setSubmitting(true);
    const result = await supprimerMotif(motifId);
    setSubmitting(false);

    if (result.success) {
      toast.success('Motif supprimé');
      chargerMotifs();
    } else {
      toast.error(result.error || 'Erreur');
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-sm text-gray-500">Chargement des motifs...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Motifs prédéfinis</CardTitle>
            <CardDescription>
              Créez des motifs que les professeurs pourront sélectionner ({motifs.length} motifs)
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <DeduirePointsButton />
            <Dialog open={openCreate} onOpenChange={(open) => {
              setOpenCreate(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Créer un motif
                </Button>
              </DialogTrigger>
              <DialogContent>
              <DialogHeader>
                <DialogTitle>Créer un nouveau motif</DialogTitle>
                <DialogDescription>
                  Ce motif sera disponible pour tous les professeurs
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <Label htmlFor="motif-create">Motif *</Label>
                  <Input
                    id="motif-create"
                    placeholder="Ex: Bavardage en classe"
                    value={formData.motif}
                    onChange={(e) => setFormData({ ...formData, motif: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="points-create">Points à déduire *</Label>
                  <Input
                    id="points-create"
                    type="number"
                    min="1"
                    max="100"
                    placeholder="Ex: 5"
                    value={formData.pointsDeduits}
                    onChange={(e) => setFormData({ ...formData, pointsDeduits: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="categorie-create">Catégorie (optionnel)</Label>
                  <Input
                    id="categorie-create"
                    placeholder="Ex: Discipline, Travail, Respect"
                    value={formData.categorie}
                    onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="description-create">Description (optionnel)</Label>
                  <Textarea
                    id="description-create"
                    placeholder="Précisions sur ce motif..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                    Annuler
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Création...' : 'Créer'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        </div>
      </CardHeader>
      <CardContent>
        {motifs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Settings className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p>Aucun motif créé</p>
            <p className="text-sm mt-2">Créez des motifs pour faciliter le travail des professeurs</p>
          </div>
        ) : (
          <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Motif</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="w-[150px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {motifs.map((motif) => (
                  <TableRow key={motif.id}>
                    <TableCell className="font-medium">{motif.motif}</TableCell>
                    <TableCell>
                      <Badge className="bg-red-600 text-white hover:bg-red-700">-{motif.points_deduits}</Badge>
                    </TableCell>
                    <TableCell>
                      {motif.categorie ? (
                        <Badge variant="outline">{motif.categorie}</Badge>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm text-gray-600 max-w-[200px] truncate">
                        {motif.description || '-'}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={motif.actif ? 'default' : 'secondary'}>
                        {motif.actif ? 'Actif' : 'Inactif'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(motif)}
                          disabled={submitting}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" disabled={submitting}>
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Supprimer ce motif ?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Le motif "{motif.motif}" sera supprimé. Les déductions existantes conserveront le texte du motif.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuler</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(motif.id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Supprimer
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Dialog Modifier */}
        <Dialog open={openEdit} onOpenChange={(open) => {
          setOpenEdit(open);
          if (!open) {
            resetForm();
            setSelectedMotif(null);
          }
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Modifier le motif</DialogTitle>
              <DialogDescription>
                Modifiez les informations du motif
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <div>
                <Label htmlFor="motif-edit">Motif *</Label>
                <Input
                  id="motif-edit"
                  value={formData.motif}
                  onChange={(e) => setFormData({ ...formData, motif: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="points-edit">Points à déduire *</Label>
                <Input
                  id="points-edit"
                  type="number"
                  min="1"
                  max="100"
                  value={formData.pointsDeduits}
                  onChange={(e) => setFormData({ ...formData, pointsDeduits: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="categorie-edit">Catégorie</Label>
                <Input
                  id="categorie-edit"
                  value={formData.categorie}
                  onChange={(e) => setFormData({ ...formData, categorie: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="description-edit">Description</Label>
                <Textarea
                  id="description-edit"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpenEdit(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Modification...' : 'Modifier'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
