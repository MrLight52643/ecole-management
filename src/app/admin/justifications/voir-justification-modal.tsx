'use client';

import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { logger } from '@/lib/utils/logger';
import { HistoriqueJustification } from '@/components/justifications/historique-justification';
import type { HistoriqueJustification as Historique } from '@/lib/actions/justifications';
import { Calendar, User, FileText, CheckCircle, XCircle, Clock, Download } from 'lucide-react';

type JustificationAvecDetails = {
  id: string;
  motif: string | null;
  pieces_jointes: any;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  note_valideur: string | null;
  raison_refus: string | null;
  historique?: Historique;
  presence: {
    date: string | null;
    statut: string | null;
    classe: { nom: string } | null;
  } | null;
  eleve: { prenom: string; nom: string } | null;
  parent?: { nom: string | null; prenom: string | null; role: string | null } | null;
};

interface VoirJustificationModalProps {
  justification: JustificationAvecDetails;
  onClose: () => void;
}

export function VoirJustificationModal({ justification, onClose }: VoirJustificationModalProps) {
  const getStatutInfo = (statut: string | null) => {
    if (!statut) {
      return {
        badge: <Badge variant="outline">Inconnu</Badge>,
        icon: <FileText className="h-5 w-5" />,
      };
    }
    switch (statut) {
      case 'en_attente':
        return {
          badge: <Badge variant="outline" className="bg-orange-50 text-orange-700">En attente</Badge>,
          icon: <Clock className="h-5 w-5 text-orange-600" />,
        };
      case 'valide':
        return {
          badge: <Badge variant="outline" className="bg-green-50 text-green-700">Validée</Badge>,
          icon: <CheckCircle className="h-5 w-5 text-green-600" />,
        };
      case 'refuse':
        return {
          badge: <Badge variant="outline" className="bg-red-50 text-red-700">Refusée</Badge>,
          icon: <XCircle className="h-5 w-5 text-red-600" />,
        };
      default:
        return {
          badge: <Badge variant="outline">{statut}</Badge>,
          icon: <FileText className="h-5 w-5" />,
        };
    }
  };

  const statutInfo = getStatutInfo(justification.statut);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {statutInfo.icon}
            <DialogTitle>Détails de la Justification</DialogTitle>
          </div>
          <DialogDescription>
            Justification d'absence du{' '}
            {justification.presence?.date
              ? format(new Date(justification.presence.date), 'dd MMMM yyyy', { locale: fr })
              : '-'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Statut */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Statut :</span>
            {statutInfo.badge}
          </div>

          {/* Informations élève */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <User className="h-4 w-4" />
              <span>Élève</span>
            </div>
            <div className="pl-6 space-y-1">
              <p className="font-medium">
                {justification.eleve?.prenom} {justification.eleve?.nom}
              </p>
              <p className="text-sm text-muted-foreground">
                Classe : {justification.presence?.classe?.nom || 'Non affecté'}
              </p>
            </div>
          </div>

          {/* Informations parent */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <User className="h-4 w-4" />
              <span>{justification.parent?.role === 'professeur' ? 'Soumis par le professeur' : 'Parent demandeur'}</span>
            </div>
            <div className="pl-6">
              <p className="font-medium">
                {justification.parent?.prenom} {justification.parent?.nom}
              </p>
            </div>
          </div>

          {/* Date absence */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Calendar className="h-4 w-4" />
              <span>Date de l'absence</span>
            </div>
            <div className="pl-6">
              <p>
                {justification.presence?.date
                  ? format(new Date(justification.presence.date), 'EEEE dd MMMM yyyy', { locale: fr })
                  : '-'}
              </p>
            </div>
          </div>

          <HistoriqueJustification historique={justification.historique} />

          {/* Motif */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="h-4 w-4" />
              <span>Motif de l'absence</span>
            </div>
            <div className="pl-6">
              <p className="whitespace-pre-wrap text-sm bg-muted p-3 rounded-lg">
                {justification.motif}
              </p>
            </div>
          </div>

          {/* Pièces jointes */}
          {(() => {
            // Parser pieces_jointes si c'est une string JSON
            let piecesJointes: string[] = [];
            if (justification.pieces_jointes) {
              if (Array.isArray(justification.pieces_jointes)) {
                piecesJointes = justification.pieces_jointes;
              } else if (typeof justification.pieces_jointes === 'string') {
                try {
                  piecesJointes = JSON.parse(justification.pieces_jointes);
                } catch (e) {
                  logger.error('Erreur parsing pieces_jointes:', e);
                }
              }
            }

            return piecesJointes.length > 0 ? (
            <div className="space-y-2">
              <div className="text-sm font-medium">Pièces jointes ({piecesJointes.length})</div>
              <div className="pl-6 space-y-2">
                {piecesJointes.map((url: string, index: number) => {
                  const fileName = url.split('/').pop() || `fichier-${index + 1}`;
                  const isImage = /\.(jpg|jpeg|png|webp|gif)$/i.test(url);

                  return (
                    <div key={index} className="border rounded-lg p-3 bg-muted/50">
                      {isImage ? (
                        <div className="space-y-2">
                          <img
                            src={url}
                            alt={`Pièce jointe ${index + 1}`}
                            className="max-w-full rounded-lg border"
                            style={{ maxHeight: '300px', objectFit: 'contain' }}
                          />
                          <div className="flex gap-2">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                            >
                              📎 Ouvrir en plein écran
                            </a>
                            <a
                              href={url}
                              download={fileName}
                              className="text-sm text-green-600 hover:underline flex items-center gap-1"
                            >
                              <Download className="h-3 w-3" />
                              Télécharger
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:underline flex items-center gap-1"
                          >
                            📄 {fileName}
                          </a>
                          <a
                            href={url}
                            download={fileName}
                            className="text-sm text-green-600 hover:underline flex items-center gap-1 ml-4"
                          >
                            <Download className="h-3 w-3" />
                            Télécharger
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            ) : null;
          })()}

          {/* Dates */}
          <div className="space-y-2 border-t pt-4">
            {justification.date_demande && (
              <p className="text-sm text-muted-foreground">
                Demande créée le{' '}
                {format(new Date(justification.date_demande), 'dd/MM/yyyy à HH:mm', { locale: fr })}
              </p>
            )}
            {justification.date_traitement && (
              <p className="text-sm text-muted-foreground">
                Traitée le{' '}
                {format(new Date(justification.date_traitement), 'dd/MM/yyyy à HH:mm', { locale: fr })}
              </p>
            )}
          </div>

          {/* Note valideur si validée */}
          {justification.statut === 'valide' && justification.note_valideur && (
            <div className="space-y-2 bg-green-50 p-4 rounded-lg border border-green-200">
              <div className="flex items-center gap-2 text-sm font-medium text-green-900">
                <CheckCircle className="h-4 w-4" />
                <span>Note du valideur</span>
              </div>
              <p className="text-sm text-green-800 pl-6">
                {justification.note_valideur}
              </p>
            </div>
          )}

          {/* Raison refus si refusée */}
          {justification.statut === 'refuse' && justification.raison_refus && (
            <div className="space-y-2 bg-red-50 p-4 rounded-lg border border-red-200">
              <div className="flex items-center gap-2 text-sm font-medium text-red-900">
                <XCircle className="h-4 w-4" />
                <span>Raison du refus</span>
              </div>
              <p className="text-sm text-red-800 pl-6">
                {justification.raison_refus}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
