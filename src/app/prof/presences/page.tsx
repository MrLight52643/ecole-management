'use client';

import { useState, useEffect } from 'react';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { ClipboardCheck, XCircle, CheckCircle2, AlertCircle, Send, Search } from 'lucide-react';
import { getToutesAbsencesProfesseur, soumettreJustification } from '@/lib/actions/justifications';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { generateAbsenceMessage } from '@/lib/utils/whatsapp-messages';
import { logger } from '@/lib/utils/logger';

type AbsenceAvecDetails = {
  id: string;
  eleve_id: string;
  classe_id: string;
  date: string;
  statut: string;
  justifie: boolean;
  justification_statut: string | null;
  classe: { nom: string } | null;
  eleve: {
    prenom: string;
    nom: string;
    nom_tuteur?: string;
    prenom_tuteur?: string;
    telephone_tuteur?: string;
    telephone_maman?: string;
    whatsapp_pere?: boolean;
    whatsapp_maman?: boolean;
  } | null;
};

export default function ProfPresencesPage() {
  const [absences, setAbsences] = useState<AbsenceAvecDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');

  // Dialog state
  const [justifierDialogOpen, setJustifierDialogOpen] = useState(false);
  const [selectedAbsence, setSelectedAbsence] = useState<AbsenceAvecDetails | null>(null);
  const [motifJustification, setMotifJustification] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const chargerDonnees = async () => {
    setLoading(true);
    try {
      const absencesResult = await getToutesAbsencesProfesseur();

      if (absencesResult.success && absencesResult.data) {
        setAbsences(absencesResult.data);
      }
    } catch (error) {
      logger.error('Erreur chargement:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    chargerDonnees();
  }, []);

  const handleJustifier = (absence: AbsenceAvecDetails) => {
    setSelectedAbsence(absence);
    setMotifJustification('');
    setJustifierDialogOpen(true);
  };

  const confirmerJustification = async () => {
    if (!selectedAbsence || !motifJustification.trim()) {
      toast.error('Le motif est obligatoire');
      return;
    }

    setSubmitting(true);
    try {
      const result = await soumettreJustification({
        presence_id: selectedAbsence.id,
        eleve_id: selectedAbsence.eleve_id,
        motif: motifJustification,
      });

      if (result.success) {
        toast.success('Justification soumise avec succès. En attente de validation par l\'admin.');
        chargerDonnees();
        setJustifierDialogOpen(false);
      } else {
        toast.error(result.error || 'Erreur lors de la soumission');
      }
    } catch (error) {
      toast.error('Une erreur est survenue');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtrer les absences selon la recherche
  const filteredAbsences = absences.filter((absence) => {
    const nomComplet = `${absence.eleve?.prenom || ''} ${absence.eleve?.nom || ''}`.toLowerCase();
    const classe = absence.classe?.nom?.toLowerCase() || '';
    return (
      nomComplet.includes(searchQuery.toLowerCase()) ||
      classe.includes(searchQuery.toLowerCase())
    );
  });

  // Statistiques
  const total = absences.length;
  const nonJustifiees = absences.filter((a) => !a.justifie).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
          <ClipboardCheck className="h-8 w-8 text-blue-600" />
          Présences et Absences
        </h1>
        <p className="text-gray-600 mt-1">Gérer les absences de vos élèves et les justifier</p>
      </div>

      {/* Statistiques */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total absences</CardDescription>
            <CardTitle className="text-3xl">{total}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Absences enregistrées dans vos classes</p>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50/50">
          <CardHeader className="pb-3">
            <CardDescription className="text-red-700">Non justifiées</CardDescription>
            <CardTitle className="text-3xl text-red-700">{nonJustifiees}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-red-600">
              {nonJustifiees > 0 && `${Math.round((nonJustifiees / total) * 100)}% non justifiées`}
              {nonJustifiees === 0 && 'Toutes les absences sont justifiées'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tableau des absences */}
      <Card>
        <CardHeader>
          <CardTitle>Liste des Absences</CardTitle>
          <CardDescription>
            Absences enregistrées dans vos classes avec leur statut de justification
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-600 mt-4">Chargement...</p>
            </div>
          ) : absences.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <p className="text-gray-600">Aucune absence enregistrée</p>
              <p className="text-sm text-gray-500 mt-1">Les absences de vos élèves apparaîtront ici</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Barre de recherche */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher un élève ou une classe..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Tableau */}
              <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Élève</TableHead>
                      <TableHead>Classe</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Justifié</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAbsences.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">
                          Aucun résultat trouvé
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredAbsences.map((absence) => (
                        <TableRow key={absence.id}>
                          <TableCell className="font-medium">
                            {absence.eleve?.prenom} {absence.eleve?.nom}
                          </TableCell>
                          <TableCell>{absence.classe?.nom || 'N/A'}</TableCell>
                          <TableCell>
                            {format(new Date(absence.date), 'dd/MM/yyyy', { locale: fr })}
                          </TableCell>
                          <TableCell>
                            {absence.justifie ? (
                              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Justifié
                              </Badge>
                            ) : absence.justification_statut === 'en_attente' ? (
                              <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                                Justification en attente
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                                <XCircle className="h-3 w-3 mr-1" />
                                Non justifié
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              {/* Boutons WhatsApp pour tous les téléphones */}
                              {(() => {
                                const whatsappNumbers = [];
                                if (absence.eleve?.telephone_tuteur) {
                                  whatsappNumbers.push({ label: 'Papa', number: absence.eleve.telephone_tuteur });
                                }
                                if (absence.eleve?.telephone_maman) {
                                  whatsappNumbers.push({ label: 'Maman', number: absence.eleve.telephone_maman });
                                }

                                return whatsappNumbers.map((contact, idx) => (
                                  <div key={idx} className="flex flex-col items-end">
                                    <span className="text-xs text-gray-500 font-medium">{contact.label}</span>
                                    <WhatsAppButton
                                      phoneNumber={contact.number}
                                      message={generateAbsenceMessage(
                                        `${absence.eleve?.prenom} ${absence.eleve?.nom}`,
                                        `${absence.eleve?.prenom_tuteur || ''} ${absence.eleve?.nom_tuteur || ''}`.trim(),
                                        format(new Date(absence.date), 'dd/MM/yyyy')
                                      )}
                                      variant="outline"
                                      size="sm"
                                      showText={false}
                                    />
                                  </div>
                                ));
                              })()}

                              {/* Bouton Justifier : desactive et renomme si une justification est deja en attente */}
                              {!absence.justifie && (
                                absence.justification_statut === 'en_attente' ? (
                                  <Button
                                    disabled
                                    size="sm"
                                    className="bg-orange-100 text-orange-700 hover:bg-orange-100 cursor-not-allowed"
                                  >
                                    <Send className="h-4 w-4 mr-2" />
                                    Justification en attente
                                  </Button>
                                ) : (
                                  <Button
                                    onClick={() => handleJustifier(absence)}
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700"
                                  >
                                    <Send className="h-4 w-4 mr-2" />
                                    Justifier
                                  </Button>
                                )
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Total */}
              <p className="text-sm text-muted-foreground">
                {filteredAbsences.length} résultat{filteredAbsences.length > 1 ? 's' : ''} sur {absences.length} absence{absences.length > 1 ? 's' : ''}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Justifier */}
      <Dialog open={justifierDialogOpen} onOpenChange={setJustifierDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Soumettre une justification</DialogTitle>
            <DialogDescription>
              {selectedAbsence && (
                <>
                  Élève : {selectedAbsence.eleve?.prenom} {selectedAbsence.eleve?.nom} •
                  Date : {format(new Date(selectedAbsence.date), 'dd/MM/yyyy', { locale: fr })}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="motif">Motif de la justification *</Label>
              <Textarea
                id="motif"
                value={motifJustification}
                onChange={(e) => setMotifJustification(e.target.value)}
                placeholder="Expliquez la raison de l'absence..."
                rows={4}
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Cette justification sera soumise à l'administrateur pour validation
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setJustifierDialogOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button
              onClick={confirmerJustification}
              disabled={submitting || !motifJustification.trim()}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {submitting ? 'Envoi...' : 'Soumettre la justification'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
