'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar, FileText, User } from 'lucide-react';
import ModifierJustificationModal from './modifier-justification-modal';
import { HistoriqueJustification } from '@/components/justifications/historique-justification';
import type { HistoriqueJustification as Historique } from '@/lib/actions/justifications';
import SupprimerJustificationButton from './supprimer-justification-button';

type Justification = {
  id: string;
  motif: string;
  statut: string | null;
  date_demande: string | null;
  date_traitement: string | null;
  raison_refus: string | null;
  note_valideur: string | null;
  pieces_jointes: any;
  historique: Historique;
  cloturee: boolean;
  presence: {
    date: string;
    statut: string;
    classe: { nom: string } | null;
  } | null;
  eleve: { prenom: string; nom: string } | null;
};

type Enfant = {
  id: string;
  prenom: string;
  nom: string;
};

export default function JustificationsList({
  justifications,
  enfants,
}: {
  justifications: Justification[];
  enfants: Enfant[];
}) {
  const [filtreStatut, setFiltreStatut] = useState<string>('tous');
  const [filtreEnfant, setFiltreEnfant] = useState<string>('tous');
  const [justificationModif, setJustificationModif] = useState<Justification | null>(null);
  const [justificationRejustif, setJustificationRejustif] = useState<Justification | null>(null);

  // Filtrer les justifications
  const justificationsFiltrees = justifications.filter((j) => {
    if (filtreStatut !== 'tous' && j.statut !== filtreStatut) return false;
    if (filtreEnfant !== 'tous' && j.eleve && `${j.eleve.prenom} ${j.eleve.nom}` !== filtreEnfant)
      return false;
    return true;
  });

  const getStatutBadge = (statut: string | null) => {
    if (statut === 'valide') {
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
          Validé
        </Badge>
      );
    }
    if (statut === 'refuse') {
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
          Refusé
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
        En attente
      </Badge>
    );
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Toutes les justifications</CardTitle>

            {/* Filtres */}
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={filtreEnfant} onValueChange={setFiltreEnfant}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder="Tous les enfants" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Tous les enfants</SelectItem>
                  {enfants.map((enfant) => (
                    <SelectItem key={enfant.id} value={`${enfant.prenom} ${enfant.nom}`}>
                      {enfant.prenom} {enfant.nom}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filtreStatut} onValueChange={setFiltreStatut}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Tous les statuts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Tous les statuts</SelectItem>
                  <SelectItem value="en_attente">En attente</SelectItem>
                  <SelectItem value="valide">Validé</SelectItem>
                  <SelectItem value="refuse">Refusé</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {justificationsFiltrees.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-lg font-medium">Aucune justification trouvée</p>
              <p className="text-sm mt-2">
                {justifications.length === 0
                  ? "Vous n'avez pas encore créé de justification"
                  : 'Aucune justification ne correspond aux filtres sélectionnés'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {justificationsFiltrees.map((justif) => (
                <Card key={justif.id} className="border-l-4 border-l-orange-500">
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center space-x-2">
                            <User className="h-4 w-4 text-gray-500" />
                            <span className="font-semibold">
                              {justif.eleve?.prenom} {justif.eleve?.nom}
                            </span>
                          </div>
                          {justif.presence && (
                            <div className="flex items-center space-x-2 text-sm text-gray-600">
                              <Calendar className="h-4 w-4" />
                              <span>
                                Absence du{' '}
                                {format(new Date(justif.presence.date), 'dd MMMM yyyy', { locale: fr })}
                              </span>
                              {justif.presence.classe && (
                                <span className="text-gray-400">• {justif.presence.classe.nom}</span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          {getStatutBadge(justif.statut)}
                          {justif.cloturee && <Badge variant="outline">Clôturée</Badge>}
                        </div>
                      </div>

                      <HistoriqueJustification historique={justif.historique} />

                      {/* Motif */}
                      <div className="bg-gray-50 p-3 rounded-md">
                        <p className="text-sm font-medium text-gray-700 mb-1">Motif :</p>
                        <p className="text-sm text-gray-900 break-words">{justif.motif}</p>
                      </div>

                      {/* Informations complémentaires */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-gray-600">Date de demande :</span>
                          <span className="ml-2 font-medium">
                            {justif.date_demande
                              ? format(new Date(justif.date_demande), 'dd/MM/yyyy', { locale: fr })
                              : '-'}
                          </span>
                        </div>
                        {justif.date_traitement && (
                          <div>
                            <span className="text-gray-600">Date de traitement :</span>
                            <span className="ml-2 font-medium">
                              {format(new Date(justif.date_traitement), 'dd/MM/yyyy', { locale: fr })}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Note valideur */}
                      {justif.note_valideur && (
                        <div className="bg-blue-50 border border-blue-200 p-3 rounded-md">
                          <p className="text-sm font-medium text-blue-900 mb-1">Note de la Direction:</p>
                          <p className="text-sm text-blue-800 break-words">{justif.note_valideur}</p>
                        </div>
                      )}

                      {/* Raison refus */}
                      {justif.statut === 'refuse' && justif.raison_refus && (
                        <div className="bg-red-50 border border-red-200 p-3 rounded-md">
                          <p className="text-sm font-medium text-red-900 mb-1">Raison du refus :</p>
                          <p className="text-sm text-red-800 break-words">{justif.raison_refus}</p>
                        </div>
                      )}

                      {/* Actions */}
                      {justif.statut === 'en_attente' && (
                        <div className="flex items-center gap-2 pt-2 border-t">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setJustificationModif(justif)}
                          >
                            Modifier
                          </Button>
                          <SupprimerJustificationButton justificationId={justif.id} />
                        </div>
                      )}
                      {justif.statut === 'refuse' && !justif.cloturee && (
                        <div className="flex items-center gap-2 pt-2 border-t">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setJustificationRejustif(justif)}
                          >
                            Rejustifier
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal modification */}
      {justificationModif && (
        <ModifierJustificationModal
          justification={justificationModif}
          onClose={() => setJustificationModif(null)}
        />
      )}
      {justificationRejustif && (
        <ModifierJustificationModal
          justification={justificationRejustif}
          mode="rejustifier"
          onClose={() => setJustificationRejustif(null)}
        />
      )}
    </>
  );
}
