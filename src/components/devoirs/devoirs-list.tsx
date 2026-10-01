'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { deleteDevoir } from '@/lib/actions/devoirs';
import { useToast } from '@/hooks/use-toast';
import { VuChecks } from '@/components/shared/vu-checks';
import { Pencil, Trash2, Eye, Calendar, Users, User, Search } from 'lucide-react';

const TOUTES = 'toutes';

const normaliser = (valeur: string) =>
  valeur.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Un devoir individuel est rattache a la classe de son eleve
const classeDuDevoir = (devoir: any): { id: string; nom: string } | null =>
  devoir.classe ?? devoir.eleve?.classe ?? null;

interface DevoirsListProps {
  devoirs: any[];
  onEdit?: (devoir: any) => void;
  onViewStatuts?: (devoir: any) => void;
  onRefresh?: () => void;
}

export function DevoirsList({
  devoirs,
  onEdit,
  onViewStatuts,
  onRefresh,
}: DevoirsListProps) {
  const { toast } = useToast();
  const [devoirToDelete, setDevoirToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [classeFiltre, setClasseFiltre] = useState(TOUTES);
  const [nomFiltre, setNomFiltre] = useState('');

  const classes = [
    ...new Map(
      devoirs
        .map(classeDuDevoir)
        .filter((classe): classe is { id: string; nom: string } => !!classe)
        .map((classe) => [classe.id, classe])
    ).values(),
  ].sort((a, b) => a.nom.localeCompare(b.nom));

  const recherche = normaliser(nomFiltre.trim());
  const devoirsVisibles = devoirs.filter((devoir) => {
    if (classeFiltre !== TOUTES && classeDuDevoir(devoir)?.id !== classeFiltre) return false;
    if (!recherche) return true;
    if (!devoir.eleve) return false;
    return normaliser(`${devoir.eleve.prenom} ${devoir.eleve.nom}`).includes(recherche) ||
      normaliser(`${devoir.eleve.nom} ${devoir.eleve.prenom}`).includes(recherche);
  });

  const handleDelete = async () => {
    if (!devoirToDelete) return;

    setIsDeleting(true);
    const result = await deleteDevoir(devoirToDelete);

    if (result.success) {
      toast({
        title: 'Succès',
        description: 'Le devoir a été supprimé',
      });
      setDevoirToDelete(null);
      onRefresh?.();
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de supprimer le devoir',
        variant: 'destructive',
      });
    }

    setIsDeleting(false);
  };

  if (devoirs.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Aucun devoir pour le moment
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <Select value={classeFiltre} onValueChange={setClasseFiltre}>
          <SelectTrigger className="sm:w-[220px]">
            <SelectValue placeholder="Classe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TOUTES}>Toutes les classes</SelectItem>
            {classes.map((classe) => (
              <SelectItem key={classe.id} value={classe.id}>
                {classe.nom}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={nomFiltre}
            onChange={(e) => setNomFiltre(e.target.value)}
            placeholder="Rechercher un élève..."
            className="pl-9"
          />
        </div>
      </div>

      {devoirsVisibles.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Aucun devoir ne correspond aux filtres
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {devoirsVisibles.map((devoir) => (
          <Card key={devoir.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-xl">{devoir.titre}</CardTitle>
                  <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                    {/* Type d'assignation */}
                    {devoir.classe ? (
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        <span>Classe: {devoir.classe.nom}</span>
                      </div>
                    ) : devoir.eleve ? (
                      <div className="flex items-center gap-1">
                        <User className="h-4 w-4" />
                        <span>
                          Élève: {devoir.eleve.prenom} {devoir.eleve.nom}
                        </span>
                      </div>
                    ) : null}

                    {/* Deadline */}
                    {devoir.deadline && (
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Deadline:{' '}
                          {format(new Date(devoir.deadline), 'dd MMM yyyy', {
                            locale: fr,
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {Number(devoir.nb_eleves_notifies) > 0 && (
                    <VuChecks
                      vu={Number(devoir.nb_eleves_vus) === Number(devoir.nb_eleves_notifies)}
                      detail={devoir.classe_id ? `${Number(devoir.nb_eleves_vus)}/${Number(devoir.nb_eleves_notifies)}` : undefined}
                    />
                  )}
                  {Number(devoir.nb_valides) > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-green-100 text-green-700 border-green-300"
                    >
                      {Number(devoir.nb_valides)} validé
                      {Number(devoir.nb_valides) > 1 ? 's' : ''}
                    </Badge>
                  )}
                  {onViewStatuts && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onViewStatuts(devoir)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      Statuts
                    </Button>
                  )}
                  {onEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onEdit(devoir)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setDevoirToDelete(devoir.id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            {(devoir.description || devoir.note) && (
              <CardContent className="space-y-3">
                {devoir.description && (
                  <div>
                    <p className="text-sm font-medium">Description:</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {devoir.description}
                    </p>
                  </div>
                )}

                {devoir.note && (
                  <div>
                    <p className="text-sm font-medium">Note:</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {devoir.note}
                    </p>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      {/* Dialog de confirmation de suppression */}
      <AlertDialog
        open={!!devoirToDelete}
        onOpenChange={() => setDevoirToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer ce devoir ? Cette action est
              irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isDeleting ? 'Suppression...' : 'Supprimer'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
