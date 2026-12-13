'use client';

import { useState, useTransition } from 'react';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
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
} from '@/components/ui/alert-dialog';
import { CheckCircle, XCircle, Search, Eye, Trash2, Loader2, Lock, LockOpen } from 'lucide-react';
import { ValiderJustificationModal } from './valider-justification-modal';
import { RefuserJustificationModal } from './refuser-justification-modal';
import { VoirJustificationModal } from './voir-justification-modal';
import { supprimerJustification, cloturerJustification, rouvrirJustification, type HistoriqueJustification as Historique } from '@/lib/actions/justifications';
import { toast } from 'sonner';

type JustificationAvecDetails = {
  id: string;
  presence_id: string | null;
  parent_account_id: string | null;
  eleve_id: string | null;
  motif: string | null;
  pieces_jointes: any;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  valideur_id: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  historique: Historique;
  cloturee: boolean;
  created_at: string | null;
  updated_at: string | null;
  presence: {
    id: string;
    date: string | null;
    statut: string | null;
    classe_id: string | null;
    classe: { nom: string } | null;
  } | null;
  eleve: { prenom: string; nom: string; classe_id: string | null } | null;
  parent?: { nom: string | null; prenom: string | null; role: string | null } | null;
  valideur?: { nom: string | null; prenom: string | null; role: string | null } | null;
};

interface JustificationsTableProps {
  justifications: JustificationAvecDetails[];
}

export function JustificationsTable({ justifications }: JustificationsTableProps) {
  const router = useRouter();
  const [search, setSearch] = useUrlFilter('q', '');
  const [statutFilter, setStatutFilter] = useUrlFilter('statut', 'tous');
  const [selectedJustification, setSelectedJustification] = useState<JustificationAvecDetails | null>(null);
  const [actionModal, setActionModal] = useState<'voir' | 'valider' | 'refuser' | null>(null);
  const [justificationToDelete, setJustificationToDelete] = useState<JustificationAvecDetails | null>(null);
  const [isPending, startTransition] = useTransition();

  // Filtrage
  const filteredJustifications = justifications.filter(j => {
    const matchSearch = search === '' ||
      j.eleve?.nom.toLowerCase().includes(search.toLowerCase()) ||
      j.eleve?.prenom.toLowerCase().includes(search.toLowerCase()) ||
      j.parent?.nom?.toLowerCase().includes(search.toLowerCase()) ||
      j.parent?.prenom?.toLowerCase().includes(search.toLowerCase());

    const matchStatut = statutFilter === 'tous' || j.statut === statutFilter;

    return matchSearch && matchStatut;
  });

  const getStatutBadge = (statut: string | null) => {
    if (!statut) return <Badge variant="outline">-</Badge>;

    switch (statut) {
      case 'en_attente':
        return <Badge variant="outline" className="bg-orange-50 text-orange-700">En attente</Badge>;
      case 'valide':
        return <Badge variant="outline" className="bg-green-50 text-green-700">Validée</Badge>;
      case 'refuse':
        return <Badge variant="outline" className="bg-red-50 text-red-700">Refusée</Badge>;
      default:
        return <Badge variant="outline">{statut}</Badge>;
    }
  };

  const handleAction = (justification: JustificationAvecDetails, action: 'voir' | 'valider' | 'refuser') => {
    setSelectedJustification(justification);
    setActionModal(action);
  };

  const handleCloseModal = () => {
    setSelectedJustification(null);
    setActionModal(null);
  };

  const handleSupprimer = (justification: JustificationAvecDetails) => {
    if (justification.statut === 'en_attente') {
      toast.error('Impossible de supprimer une justification en attente');
      return;
    }
    setJustificationToDelete(justification);
  };

  const basculerCloture = (justification: JustificationAvecDetails) => {
    startTransition(async () => {
      const result = justification.cloturee
        ? await rouvrirJustification(justification.id)
        : await cloturerJustification(justification.id);
      if (result.success) {
        toast.success(justification.cloturee ? 'Justification rouverte' : 'Justification clôturée');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur');
      }
    });
  };

  const confirmerSuppression = () => {
    if (!justificationToDelete) return;

    startTransition(async () => {
      const result = await supprimerJustification(justificationToDelete.id);
      if (result.success) {
        toast.success('Justification supprimée avec succès');
        setJustificationToDelete(null);
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression');
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher élève ou parent..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statutFilter} onValueChange={setStatutFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filtrer par statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les statuts</SelectItem>
            <SelectItem value="en_attente">En attente</SelectItem>
            <SelectItem value="valide">Validées</SelectItem>
            <SelectItem value="refuse">Refusées</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Compteur */}
      <p className="text-sm text-muted-foreground">
        {filteredJustifications.length} justification{filteredJustifications.length > 1 ? 's' : ''} trouvée{filteredJustifications.length > 1 ? 's' : ''}
      </p>

      {/* Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Soumis par</TableHead>
              <TableHead>Date absence</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Décidé par</TableHead>
              <TableHead>Date demande</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredJustifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  Aucune justification trouvée
                </TableCell>
              </TableRow>
            ) : (
              filteredJustifications.map((justification) => (
                <TableRow key={justification.id}>
                  <TableCell className="font-medium">
                    {justification.eleve?.prenom} {justification.eleve?.nom}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <span>{justification.parent?.prenom} {justification.parent?.nom}</span>
                      {justification.parent?.role === 'professeur' && <Badge variant="outline">Prof</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {justification.presence?.date
                      ? format(new Date(justification.presence.date), 'dd MMMM yyyy', { locale: fr })
                      : '-'}
                  </TableCell>
                  <TableCell>
                    {justification.presence?.classe?.nom || '-'}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {getStatutBadge(justification.statut)}
                      {justification.cloturee && <Badge variant="outline">Clôturée</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {justification.valideur
                      ? `${justification.valideur.prenom || ''} ${justification.valideur.nom || ''}`.trim() ||
                        (justification.valideur.role === 'professeur' ? 'Professeur' : 'Administration')
                      : '-'}
                  </TableCell>
                  <TableCell>
                    {justification.date_demande
                      ? format(new Date(justification.date_demande), 'dd/MM/yyyy HH:mm', { locale: fr })
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAction(justification, 'voir')}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Voir
                      </Button>
                      {justification.statut !== 'valide' && !justification.cloturee && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-green-600 hover:bg-green-50"
                          onClick={() => handleAction(justification, 'valider')}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Valider
                        </Button>
                      )}
                      {justification.statut !== 'refuse' && !justification.cloturee && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => handleAction(justification, 'refuser')}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Refuser
                        </Button>
                      )}
                      {justification.statut !== 'en_attente' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => basculerCloture(justification)}
                          disabled={isPending}
                        >
                          {justification.cloturee ? (
                            <LockOpen className="h-4 w-4 mr-1" />
                          ) : (
                            <Lock className="h-4 w-4 mr-1" />
                          )}
                          {justification.cloturee ? 'Rouvrir' : 'Clore'}
                        </Button>
                      )}
                      {justification.statut !== 'en_attente' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSupprimer(justification)}
                          disabled={isPending}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Modals */}
      {selectedJustification && actionModal === 'voir' && (
        <VoirJustificationModal
          justification={selectedJustification}
          onClose={handleCloseModal}
        />
      )}
      {selectedJustification && actionModal === 'valider' && (
        <ValiderJustificationModal
          justification={selectedJustification}
          onClose={handleCloseModal}
        />
      )}
      {selectedJustification && actionModal === 'refuser' && (
        <RefuserJustificationModal
          justification={selectedJustification}
          onClose={handleCloseModal}
        />
      )}

      {/* Dialog de confirmation de suppression */}
      <AlertDialog open={!!justificationToDelete} onOpenChange={() => setJustificationToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Voulez-vous vraiment supprimer cette justification pour{' '}
              <strong>{justificationToDelete?.eleve?.prenom} {justificationToDelete?.eleve?.nom}</strong> ?
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Suppression...
                </>
              ) : (
                'Supprimer'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
