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
import { XCircle, Loader2 } from 'lucide-react';
import { refuserJustification } from '@/lib/actions/justifications';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { generateJustificationRefuseeMessage } from '@/lib/utils/whatsapp-messages';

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

interface RefuserJustificationModalProps {
  justification: JustificationAvecDetails;
  onClose: () => void;
}

export function RefuserJustificationModal({ justification, onClose }: RefuserJustificationModalProps) {
  const router = useRouter();
  const [raisonRefus, setRaisonRefus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!raisonRefus.trim()) {
      setError('La raison du refus est obligatoire');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await refuserJustification(justification.id, raisonRefus.trim());

      if (!result.success) {
        setError(result.error || 'Erreur lors du refus');
        return;
      }

      // Succès - montrer le bouton WhatsApp
      setSuccess(true);
    } catch (err) {
      setError('Erreur lors du refus');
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
            <XCircle className="h-5 w-5 text-red-600" />
            <DialogTitle>
              {success ? '❌ Justification Refusée' : 'Refuser la Justification'}
            </DialogTitle>
          </div>
          <DialogDescription>
            {success ? (
              <>
                La justification d'absence de{' '}
                <span className="font-medium">{eleveNom}</span> a été refusée.
              </>
            ) : (
              <>
                Vous êtes sur le point de refuser la justification d'absence de{' '}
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
          /* Vue après refus avec option WhatsApp */
          <div className="space-y-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm text-red-800 font-medium mb-2">
                ✗ Justification refusée
              </p>
              <p className="text-sm text-red-700">
                L'absence reste non justifiée dans le système.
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
                        message={generateJustificationRefuseeMessage(
                          eleveNom,
                          parentNom,
                          dateAbsence,
                          raisonRefus.trim()
                        )}
                        variant="default"
                        className="flex-1 bg-red-600 hover:bg-red-700"
                      />
                    </div>
                  )}
                  {phoneMaman && (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-pink-600 text-xs">Maman:</span>
                      <WhatsAppButton
                        phoneNumber={phoneMaman}
                        message={generateJustificationRefuseeMessage(
                          eleveNom,
                          parentNom,
                          dateAbsence,
                          raisonRefus.trim()
                        )}
                        variant="default"
                        className="flex-1 bg-red-600 hover:bg-red-700"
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
          /* Formulaire de refus */
          <form onSubmit={handleSubmit} className="space-y-4">
          {/* Motif de l'absence */}
          <div className="space-y-2 bg-muted p-3 rounded-lg">
            <Label className="text-sm font-medium">Motif fourni par le parent</Label>
            <p className="text-sm whitespace-pre-wrap">
              {justification.motif}
            </p>
          </div>

          {/* Raison du refus (OBLIGATOIRE) */}
          <div className="space-y-2">
            <Label htmlFor="raison" className="text-red-700">
              Raison du refus *
            </Label>
            <Textarea
              id="raison"
              placeholder="Expliquez pourquoi vous refusez cette justification..."
              value={raisonRefus}
              onChange={(e) => {
                setRaisonRefus(e.target.value);
                setError('');
              }}
              rows={4}
              className={error ? 'border-red-500' : ''}
              required
            />
            <p className="text-xs text-muted-foreground">
              Cette raison sera visible par le parent. Soyez clair et précis.
            </p>
          </div>

          {/* Message alerte */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-800">
              ⚠️ L'absence restera <strong>non justifiée</strong> après ce refus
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
              disabled={loading || !raisonRefus.trim()}
              variant="destructive"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Refus en cours...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 mr-2" />
                  Refuser définitivement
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
