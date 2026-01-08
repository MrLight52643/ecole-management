'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, Loader2 } from 'lucide-react';
import { validerJustification } from '@/lib/actions/justifications';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { generateJustificationValideeMessage } from '@/lib/utils/whatsapp-messages';

type JustificationAvecDetails = {
  id: string;
  motif: string | null;
  presence: {
    date: string | null;
  } | null;
  eleve: {
    prenom: string;
    nom: string;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
    telephone_maman?: string;
  } | null;
};

interface ValiderJustificationModalProps {
  justification: JustificationAvecDetails;
  onClose: () => void;
}

export function ValiderJustificationModal({ justification, onClose }: ValiderJustificationModalProps) {
  const router = useRouter();
  const [noteValideur, setNoteValideur] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await validerJustification(
        justification.id,
        noteValideur.trim() || undefined
      );

      if (!result.success) {
        setError(result.error || 'Erreur lors de la validation');
        return;
      }

      // Succès - montrer le bouton WhatsApp
      setSuccess(true);
    } catch (err) {
      setError('Erreur lors de la validation');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    router.refresh();
    onClose();
  };

  // Données pour le message WhatsApp
  const eleveNom = `${justification.eleve?.prenom} ${justification.eleve?.nom}`;
  const parentNom = `${justification.eleve?.prenom_tuteur || ''} ${justification.eleve?.nom_tuteur || ''}`.trim() || 'Madame, Monsieur';
  const dateAbsence = justification.presence?.date
    ? format(new Date(justification.presence.date), 'dd/MM/yyyy')
    : '';
  const phonePapa = justification.eleve?.telephone_tuteur;
  const phoneMaman = justification.eleve?.telephone_maman;

  return (
    <Dialog open={true} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <DialogTitle>
              {success ? '✅ Justification Validée' : 'Valider la Justification'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {success ? (
              <>
                La justification d'absence de{' '}
                <span className="font-medium">{eleveNom}</span> a été validée avec succès.
              </>
            ) : (
              <>
                Vous êtes sur le point de valider la justification d'absence de{' '}
                <span className="font-medium">{eleveNom}</span>
                {' '}du{' '}
                {justification.presence?.date
                  ? format(new Date(justification.presence.date), 'dd MMMM yyyy', { locale: fr })
                  : '-'}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {success ? (
          /* Vue après validation avec option WhatsApp */
          <div className="space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-sm text-green-800 font-medium mb-2">
                ✓ Justification validée avec succès
              </p>
              <p className="text-sm text-green-700">
                L'absence a été marquée comme justifiée dans le système.
              </p>
            </div>

            {(phonePapa || phoneMaman) && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 font-medium mb-3">
                  💬 Informer le parent par WhatsApp
                </p>
                <div className="flex flex-col gap-2">
                  {phonePapa && (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-blue-600 text-xs">Papa:</span>
                      <WhatsAppButton
                        phoneNumber={phonePapa}
                        message={generateJustificationValideeMessage(
                          eleveNom,
                          parentNom,
                          dateAbsence,
                          noteValideur.trim() || undefined
                        )}
                        variant="default"
                        className="flex-1 bg-green-600 hover:bg-green-700"
                      />
                    </div>
                  )}
                  {phoneMaman && (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-pink-600 text-xs">Maman:</span>
                      <WhatsAppButton
                        phoneNumber={phoneMaman}
                        message={generateJustificationValideeMessage(
                          eleveNom,
                          parentNom,
                          dateAbsence,
                          noteValideur.trim() || undefined
                        )}
                        variant="default"
                        className="flex-1 bg-green-600 hover:bg-green-700"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button onClick={handleClose} className="w-full">
                Fermer
              </Button>
            </DialogFooter>
          </div>
        ) : (
          /* Formulaire de validation */
          <form onSubmit={handleSubmit} className="space-y-4">
          {/* Motif de l'absence */}
          <div className="space-y-2 bg-muted p-3 rounded-lg">
            <Label className="text-sm font-medium">Motif de l'absence</Label>
            <p className="text-sm whitespace-pre-wrap">
              {justification.motif}
            </p>
          </div>

          {/* Note du valideur (optionnel) */}
          <div className="space-y-2">
            <Label htmlFor="note">
              Note (optionnel)
            </Label>
            <Textarea
              id="note"
              placeholder="Ajoutez une note si nécessaire..."
              value={noteValideur}
              onChange={(e) => setNoteValideur(e.target.value)}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">
              Cette note sera visible par le parent
            </p>
          </div>

          {/* Message info */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm text-green-800">
              ✓ Cette action marquera l'absence comme <strong>justifiée</strong>
            </p>
          </div>

          {/* Erreur */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-green-600 hover:bg-green-700"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Validation...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Valider la justification
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
