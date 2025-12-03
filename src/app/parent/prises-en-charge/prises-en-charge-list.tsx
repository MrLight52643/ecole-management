'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { CheckCircle, XCircle, Clock, Calendar } from 'lucide-react';
import { repondrePriseEnCharge } from '@/lib/actions/prises-en-charge';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

type PriseEnChargeAvecDetails = {
  id: string;
  eleve_id: string;
  statut: string;
  date_demande: string;
  date_reponse: string | null;
  note_admin: string | null;
  note_parent: string | null;
  eleve: {
    id: string;
    nom: string;
    prenom: string;
    date_naissance: string;
    formule_inscription: string;
    classe_id: string | null;
    classe: { nom: string; niveau: string | null } | null;
  };
};

type Props = {
  prisesEnCharge: PriseEnChargeAvecDetails[];
};

export function PrisesEnChargeList({ prisesEnCharge }: Props) {
  const router = useRouter();
  const [priseEnChargeSelectionnee, setPriseEnChargeSelectionnee] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'accepter' | 'refuser' | null>(null);
  const [noteParent, setNoteParent] = useState('');
  const [loading, setLoading] = useState(false);

  const handleOpenDialog = (priseEnChargeId: string, action: 'accepter' | 'refuser') => {
    setPriseEnChargeSelectionnee(priseEnChargeId);
    setActionType(action);
    setNoteParent('');
  };

  const handleCloseDialog = () => {
    setPriseEnChargeSelectionnee(null);
    setActionType(null);
    setNoteParent('');
  };

  const handleRepondre = async () => {
    if (!priseEnChargeSelectionnee || !actionType) return;

    setLoading(true);
    try {
      const result = await repondrePriseEnCharge(
        priseEnChargeSelectionnee,
        actionType === 'accepter',
        noteParent || undefined
      );

      if (result.success) {
        toast.success(
          actionType === 'accepter'
            ? 'Prise en charge acceptée avec succès'
            : 'Prise en charge refusée'
        );
        handleCloseDialog();
        router.refresh();
      } else {
        toast.error(result.error || 'Erreur lors de la réponse');
      }
    } catch (error) {
      toast.error('Erreur lors de la réponse');
    } finally {
      setLoading(false);
    }
  };

  const getStatutBadge = (statut: string) => {
    switch (statut) {
      case 'en_attente':
        return (
          <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700">
            <Clock className="mr-1 h-3 w-3" />
            En attente
          </Badge>
        );
      case 'accepte':
        return (
          <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700">
            <CheckCircle className="mr-1 h-3 w-3" />
            Acceptée
          </Badge>
        );
      case 'refuse':
        return (
          <Badge variant="outline" className="border-red-300 bg-red-50 text-red-700">
            <XCircle className="mr-1 h-3 w-3" />
            Refusée
          </Badge>
        );
      case 'termine':
        return (
          <Badge variant="outline" className="border-gray-300 bg-gray-50 text-gray-700">
            Terminée
          </Badge>
        );
      default:
        return <Badge variant="outline">{statut}</Badge>;
    }
  };

  const calculateAge = (dateNaissance: string) => {
    const today = new Date();
    const birthDate = new Date(dateNaissance);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  if (prisesEnCharge.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Clock className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">Aucune demande en attente</h3>
          <p className="mt-2 text-sm text-gray-600">
            Vous n&apos;avez aucune demande de prise en charge pour le moment
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {prisesEnCharge.map((pc) => (
          <Card key={pc.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">
                    {pc.eleve.prenom} {pc.eleve.nom}
                  </CardTitle>
                  <CardDescription>
                    {calculateAge(pc.eleve.date_naissance)} ans • {pc.eleve.formule_inscription}
                  </CardDescription>
                </div>
                {getStatutBadge(pc.statut)}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Infos élève */}
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Calendar className="h-4 w-4" />
                  Demandé le {format(new Date(pc.date_demande), 'dd MMMM yyyy', { locale: fr })}
                </div>
                {pc.eleve.classe && (
                  <div className="text-gray-600">
                    <span className="font-medium">Classe:</span> {pc.eleve.classe.nom}
                    {pc.eleve.classe.niveau && ` (${pc.eleve.classe.niveau})`}
                  </div>
                )}
              </div>

              {/* Note admin */}
              {pc.note_admin && (
                <div className="rounded-lg bg-gray-50 p-3">
                  <p className="text-xs font-medium text-gray-700">Note de l&apos;administration:</p>
                  <p className="mt-1 text-sm text-gray-600">{pc.note_admin}</p>
                </div>
              )}

              {/* Note parent (si déjà répondu) */}
              {pc.note_parent && (
                <div className="rounded-lg bg-blue-50 p-3">
                  <p className="text-xs font-medium text-blue-700">Votre réponse:</p>
                  <p className="mt-1 text-sm text-blue-600">{pc.note_parent}</p>
                </div>
              )}

              {/* Actions pour les demandes en attente */}
              {pc.statut === 'en_attente' && (
                <div className="flex gap-2">
                  <Button
                    variant="default"
                    className="flex-1"
                    onClick={() => handleOpenDialog(pc.id, 'accepter')}
                  >
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Accepter
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 border-red-300 text-red-700 hover:bg-red-50"
                    onClick={() => handleOpenDialog(pc.id, 'refuser')}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Refuser
                  </Button>
                </div>
              )}

              {/* Info si acceptée */}
              {pc.statut === 'accepte' && pc.date_reponse && (
                <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  Acceptée le {format(new Date(pc.date_reponse), 'dd MMMM yyyy', { locale: fr })}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Dialog de confirmation */}
      <Dialog open={!!priseEnChargeSelectionnee} onOpenChange={handleCloseDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === 'accepter' ? 'Accepter la prise en charge' : 'Refuser la prise en charge'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'accepter'
                ? 'Vous confirmez que vous êtes prêt(e) à prendre en charge cet élève.'
                : 'Vous refusez de prendre en charge cet élève.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="note">Ajouter un message (optionnel)</Label>
              <Textarea
                id="note"
                value={noteParent}
                onChange={(e) => setNoteParent(e.target.value)}
                placeholder="Ajoutez un message si nécessaire..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCloseDialog}>
              Annuler
            </Button>
            <Button
              type="button"
              variant={actionType === 'accepter' ? 'default' : 'destructive'}
              onClick={handleRepondre}
              disabled={loading}
            >
              {loading
                ? 'Traitement...'
                : actionType === 'accepter'
                  ? 'Confirmer'
                  : 'Refuser'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
