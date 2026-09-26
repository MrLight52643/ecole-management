'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MoreVertical, Phone, Calendar, CheckCircle, XCircle, Loader2, Trash2 } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import {
  updateInscriptionStatut,
  validerInscription,
  refuserInscription,
  supprimerInscription,
} from '@/lib/actions/inscriptions';
import { sendRendezVousEmail } from '@/lib/actions/emails';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type Inscription = Tables<'inscriptions'>;

interface InscriptionActionsProps {
  inscription: Inscription;
}

export function InscriptionActions({ inscription }: InscriptionActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [showRdvDialog, setShowRdvDialog] = useState(false);
  const [showValidDialog, setShowValidDialog] = useState(false);
  const [showRefuseDialog, setShowRefuseDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [dateRdv, setDateRdv] = useState('');
  const [notes, setNotes] = useState('');
  const [raisonRefus, setRaisonRefus] = useState('');

  const handleMarquerContacte = () => {
    startTransition(async () => {
      const result = await updateInscriptionStatut(inscription.id, 'contacte', notes);
      if (result.success) {
        setShowContactDialog(false);
        setNotes('');
        toast.success('Inscription marquée comme contactée');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour du statut');
      }
    });
  };

  const handleFixerRdv = () => {
    if (!dateRdv) {
      toast.error('Veuillez sélectionner une date et heure');
      return;
    }

    startTransition(async () => {
      // 1. Mettre à jour le statut de l'inscription
      const result = await updateInscriptionStatut(
        inscription.id,
        'rdv_fixe',
        notes,
        dateRdv
      );

      if (result.success) {
        // 2. Envoyer l'email de notification
        const emailResult = await sendRendezVousEmail({
          inscription,
          dateRendezVous: dateRdv,
          notes: notes || undefined,
        });

        setShowRdvDialog(false);
        setDateRdv('');
        setNotes('');
        router.refresh();

        // Afficher le résultat de l'envoi d'email
        if (emailResult.success) {
          toast.success('Rendez-vous fixé et email envoyé avec succès !');
        } else {
          toast.warning(`Rendez-vous fixé mais erreur email : ${emailResult.error}`);
        }
      } else {
        toast.error(result.error || 'Erreur lors de la fixation du rendez-vous');
      }
    });
  };

  const handleValider = () => {
    startTransition(async () => {
      const result = await validerInscription(inscription.id);
      if (result.success) {
        setShowValidDialog(false);
        toast.success('Inscription validée ! L\'élève a été créé avec succès.');
        router.refresh();
      } else {
        setShowValidDialog(false);
        // Afficher l'erreur dans un toast multi-ligne pour les champs manquants
        const errorMessage = result.error || 'Erreur lors de la validation de l\'inscription';
        toast.error(errorMessage, {
          duration: 10000, // 10 secondes pour lire la liste
          style: {
            whiteSpace: 'pre-line', // Permet les retours à la ligne
            maxWidth: '500px',
          },
        });
      }
    });
  };

  const handleRefuser = () => {
    if (!raisonRefus.trim()) {
      toast.error('Veuillez indiquer la raison du refus');
      return;
    }

    startTransition(async () => {
      const result = await refuserInscription(inscription.id, raisonRefus);
      if (result.success) {
        setShowRefuseDialog(false);
        setRaisonRefus('');
        toast.success('Inscription refusée avec succès');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors du refus de l\'inscription');
      }
    });
  };

  const handleSupprimer = () => {
    startTransition(async () => {
      const result = await supprimerInscription(inscription.id);
      if (result.success) {
        setShowDeleteDialog(false);
        toast.success('Inscription supprimée avec succès');
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression de l\'inscription');
      }
    });
  };

  // Les inscriptions en cours peuvent être modifiées, suppression toujours possible
  const canModify = inscription.statut !== 'valide' && inscription.statut !== 'refuse';
  const canDelete = true;

  // Ne rien afficher si l'inscription ne peut ni être modifiée ni supprimée
  if (!canModify && !canDelete) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canModify && inscription.statut === 'en_attente' && (
            <DropdownMenuItem onClick={() => setShowContactDialog(true)}>
              <Phone className="mr-2 h-4 w-4" />
              Marquer "Contactée"
            </DropdownMenuItem>
          )}

          {canModify && (inscription.statut === 'en_attente' || inscription.statut === 'contacte') && (
            <DropdownMenuItem onClick={() => setShowRdvDialog(true)}>
              <Calendar className="mr-2 h-4 w-4" />
              Fixer un RDV
            </DropdownMenuItem>
          )}

          {canModify && (inscription.statut === 'en_attente' || inscription.statut === 'rdv_fixe' || inscription.statut === 'contacte' ) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setShowValidDialog(true)}>
                <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                Valider l&apos;inscription
              </DropdownMenuItem>
            </>
          )}

          {canModify && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setShowRefuseDialog(true)}
                className="text-red-600"
              >
                <XCircle className="mr-2 h-4 w-4" />
                Refuser l&apos;inscription
              </DropdownMenuItem>
            </>
          )}

          {canDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setShowDeleteDialog(true)}
                className="text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Supprimer
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Dialog Marquer Contactée */}
      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marquer comme contactée</DialogTitle>
            <DialogDescription>
              Confirmez que vous avez contacté le tuteur de {inscription.prenom}{' '}
              {inscription.nom}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="notes-contact">Notes (optionnel)</Label>
              <Input
                id="notes-contact"
                placeholder="Ex: Appel effectué, accord sur le principe..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowContactDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleMarquerContacte} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enregistrement...
                </>
              ) : (
                'Confirmer'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Fixer RDV */}
      <Dialog open={showRdvDialog} onOpenChange={setShowRdvDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fixer un rendez-vous</DialogTitle>
            <DialogDescription>
              Planifiez un rendez-vous avec le tuteur de {inscription.prenom}{' '}
              {inscription.nom}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="date-rdv">Date et heure du RDV *</Label>
              <Input
                id="date-rdv"
                type="datetime-local"
                value={dateRdv}
                onChange={(e) => setDateRdv(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes-rdv">Notes (optionnel)</Label>
              <Input
                id="notes-rdv"
                placeholder="Ex: RDV à l'école, salle 3..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRdvDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleFixerRdv} disabled={isPending || !dateRdv}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enregistrement...
                </>
              ) : (
                'Fixer le RDV'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Valider */}
      <Dialog open={showValidDialog} onOpenChange={setShowValidDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Valider l&apos;inscription</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir valider l&apos;inscription de{' '}
              <strong>
                {inscription.prenom} {inscription.nom}
              </strong>{' '}
              ?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-green-50 p-4 border border-green-200">
              <p className="text-sm text-green-900">
                Cette action va créer un nouvel élève actif dans le système avec toutes
                les informations fournies lors de l&apos;inscription.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowValidDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleValider} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Validation...
                </>
              ) : (
                'Valider l\'inscription'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Refuser */}
      <Dialog open={showRefuseDialog} onOpenChange={setShowRefuseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refuser l&apos;inscription</DialogTitle>
            <DialogDescription>
              Indiquez la raison du refus de l&apos;inscription de{' '}
              <strong>
                {inscription.prenom} {inscription.nom}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="raison-refus">Raison du refus *</Label>
              <Input
                id="raison-refus"
                placeholder="Ex: Classe complète, critères non remplis..."
                value={raisonRefus}
                onChange={(e) => setRaisonRefus(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRefuseDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={handleRefuser}
              disabled={isPending || !raisonRefus.trim()}
              variant="destructive"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Refus...
                </>
              ) : (
                'Refuser l\'inscription'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Supprimer */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer l&apos;inscription</DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer définitivement l&apos;inscription de{' '}
              <strong>
                {inscription.prenom} {inscription.nom}
              </strong>{' '}
              ?
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-red-50 p-4 border border-red-200">
              <p className="text-sm text-red-900 font-semibold">
                ⚠️ Attention : Cette action est irréversible !
              </p>
              <p className="text-sm text-red-800 mt-2">
                Toutes les données de cette inscription seront définitivement supprimées.
              </p>
              {inscription.eleve_id && (
                <p className="text-sm text-red-900 font-semibold mt-2">
                  L&apos;élève lié sera aussi supprimé définitivement de la liste des élèves,
                  avec ses présences, récitations et justifications.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Annuler
            </Button>
            <Button onClick={handleSupprimer} disabled={isPending} variant="destructive">
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Suppression...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Supprimer définitivement
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
