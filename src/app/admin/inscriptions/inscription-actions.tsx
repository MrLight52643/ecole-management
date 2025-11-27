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
import { MoreVertical, Phone, Calendar, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import {
  updateInscriptionStatut,
  validerInscription,
  refuserInscription,
} from '@/lib/actions/inscriptions';
import { useRouter } from 'next/navigation';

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
  const [dateRdv, setDateRdv] = useState('');
  const [notes, setNotes] = useState('');
  const [raisonRefus, setRaisonRefus] = useState('');

  const handleMarquerContacte = () => {
    startTransition(async () => {
      const result = await updateInscriptionStatut(inscription.id, 'contacte', notes);
      if (result.success) {
        setShowContactDialog(false);
        setNotes('');
        router.refresh();
      } else {
        alert(result.error);
      }
    });
  };

  const handleFixerRdv = () => {
    if (!dateRdv) {
      alert('Veuillez sélectionner une date et heure');
      return;
    }

    startTransition(async () => {
      const result = await updateInscriptionStatut(
        inscription.id,
        'rdv_fixe',
        notes,
        dateRdv
      );
      if (result.success) {
        setShowRdvDialog(false);
        setDateRdv('');
        setNotes('');
        router.refresh();
      } else {
        alert(result.error);
      }
    });
  };

  const handleValider = () => {
    startTransition(async () => {
      const result = await validerInscription(inscription.id);
      if (result.success) {
        setShowValidDialog(false);
        alert('Inscription validée ! L\'élève a été créé avec succès.');
        router.push('/admin/eleves');
      } else {
        alert(result.error);
      }
    });
  };

  const handleRefuser = () => {
    if (!raisonRefus.trim()) {
      alert('Veuillez indiquer la raison du refus');
      return;
    }

    startTransition(async () => {
      const result = await refuserInscription(inscription.id, raisonRefus);
      if (result.success) {
        setShowRefuseDialog(false);
        setRaisonRefus('');
        router.refresh();
      } else {
        alert(result.error);
      }
    });
  };

  // Ne pas afficher le menu pour les inscriptions déjà validées ou refusées
  if (inscription.statut === 'valide' || inscription.statut === 'refuse') {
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
          {inscription.statut === 'en_attente' && (
            <DropdownMenuItem onClick={() => setShowContactDialog(true)}>
              <Phone className="mr-2 h-4 w-4" />
              Marquer "Contactée"
            </DropdownMenuItem>
          )}

          {(inscription.statut === 'en_attente' || inscription.statut === 'contacte') && (
            <DropdownMenuItem onClick={() => setShowRdvDialog(true)}>
              <Calendar className="mr-2 h-4 w-4" />
              Fixer un RDV
            </DropdownMenuItem>
          )}

          {(inscription.statut === 'rdv_fixe' || inscription.statut === 'contacte') && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setShowValidDialog(true)}>
                <CheckCircle className="mr-2 h-4 w-4 text-green-600" />
                Valider l&apos;inscription
              </DropdownMenuItem>
            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => setShowRefuseDialog(true)}
            className="text-red-600"
          >
            <XCircle className="mr-2 h-4 w-4" />
            Refuser l&apos;inscription
          </DropdownMenuItem>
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
    </>
  );
}
