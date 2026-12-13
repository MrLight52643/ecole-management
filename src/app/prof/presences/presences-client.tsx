'use client';

import { useState } from 'react';
import { usePersistedState } from '@/hooks/use-persisted-state';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { XCircle, CheckCircle2, Send, Search, Pencil, Trash2, Clock, CalendarDays } from 'lucide-react';
import { getToutesAbsencesProfesseur, soumettreJustification } from '@/lib/actions/justifications';
import { modifierStatutPresence, supprimerPresence } from '@/lib/actions/presences';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { BlocDepliable } from '@/components/presences/bloc-depliable';
import { AbsencesParJourSemaine } from '@/components/presences/absences-par-jour-semaine';
import { NavigateurEleves } from '@/components/shared/navigateur-eleves';
import { logger } from '@/lib/utils/logger';
import { messageAbsence } from '@/lib/utils/whatsapp';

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

export default function PresencesClient({
  absencesInitiales,
  peutValider,
  messageAbsenceWhatsApp,
}: {
  absencesInitiales: AbsenceAvecDetails[];
  peutValider: boolean;
  messageAbsenceWhatsApp: boolean;
}) {
  // Les absences arrivent avec le HTML : pas d'ecran d'attente au premier rendu
  const [absences, setAbsences] = useState<AbsenceAvecDetails[]>(absencesInitiales);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '', 300, true);
  const [jour, setJour] = useUrlFilter('jour', 'tous', 300, true);

  // Dialogs conserves 5 min dans la session : un rafraichissement les rouvre remplis
  const [justifierDialogOpen, setJustifierDialogOpen] = usePersistedState('presences-prof:justifierOpen', false);
  const [selectedAbsence, setSelectedAbsence] = usePersistedState<AbsenceAvecDetails | null>('presences-prof:absence', null);
  const [motifJustification, setMotifJustification] = usePersistedState('presences-prof:motif', '');
  const [submitting, setSubmitting] = useState(false);

  // Correction / annulation d'une absence
  const [retardDialogOpen, setRetardDialogOpen] = usePersistedState('presences-prof:retardOpen', false);
  const [absenceACorriger, setAbsenceACorriger] = usePersistedState<AbsenceAvecDetails | null>('presences-prof:absenceRetard', null);
  const [dureeRetard, setDureeRetard] = usePersistedState('presences-prof:dureeRetard', '');
  const [supprimerDialogOpen, setSupprimerDialogOpen] = useState(false);
  const [absenceASupprimer, setAbsenceASupprimer] = useState<AbsenceAvecDetails | null>(null);
  const [actionEnCours, setActionEnCours] = useState(false);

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

  const nomEleve = (absence: AbsenceAvecDetails) =>
    `${absence.eleve?.prenom || ''} ${absence.eleve?.nom || ''}`.trim();

  const handleMarquerPresent = async (absence: AbsenceAvecDetails) => {
    setActionEnCours(true);
    const result = await modifierStatutPresence(absence.id, 'present');

    if (result.success) {
      toast.success(`${nomEleve(absence)} est maintenant marqué présent`);
      chargerDonnees();
    } else {
      toast.error(result.error || 'Impossible de modifier la présence');
    }
    setActionEnCours(false);
  };

  const handleOuvrirRetard = (absence: AbsenceAvecDetails) => {
    setAbsenceACorriger(absence);
    setDureeRetard('');
    setRetardDialogOpen(true);
  };

  const confirmerRetard = async () => {
    if (!absenceACorriger) return;

    setActionEnCours(true);
    const duree = parseInt(dureeRetard);
    const result = await modifierStatutPresence(
      absenceACorriger.id,
      'retard',
      duree > 0 ? duree : undefined
    );

    if (result.success) {
      toast.success(`${nomEleve(absenceACorriger)} est maintenant marqué en retard`);
      chargerDonnees();
      setRetardDialogOpen(false);
    } else {
      toast.error(result.error || 'Impossible de modifier la présence');
    }
    setActionEnCours(false);
  };

  const handleOuvrirSuppression = (absence: AbsenceAvecDetails) => {
    setAbsenceASupprimer(absence);
    setSupprimerDialogOpen(true);
  };

  const confirmerSuppression = async () => {
    if (!absenceASupprimer) return;

    setActionEnCours(true);
    const result = await supprimerPresence(absenceASupprimer.id);

    if (result.success) {
      toast.success(`L'absence de ${nomEleve(absenceASupprimer)} a été annulée`);
      chargerDonnees();
      setSupprimerDialogOpen(false);
    } else {
      toast.error(result.error || 'Impossible d\'annuler l\'absence');
    }
    setActionEnCours(false);
    setAbsenceASupprimer(null);
  };

  const handleJustifier = (absence: AbsenceAvecDetails) => {
    setSelectedAbsence(absence);
    setMotifJustification('');
    setJustifierDialogOpen(true);
  };

  const confirmerJustification = async (validerDirectement: boolean) => {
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
        validerDirectement,
      });

      if (result.success) {
        toast.success(
          validerDirectement
            ? 'Absence justifiée et validée définitivement.'
            : 'Justification soumise avec succès. En attente de validation par l\'admin.'
        );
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

  // Jours de cours ayant au moins une absence, du plus recent au plus ancien
  const jours = Object.entries(
    absences.reduce((acc, absence) => {
      acc[absence.date] = (acc[absence.date] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).sort(([a], [b]) => b.localeCompare(a));

  // Un jour choisi qui n'a plus d'absence (toutes corrigees) retombe sur tous les jours
  const jourActif = jours.some(([date]) => date === jour) ? jour : 'tous';
  const absencesDuJour = jourActif === 'tous' ? absences : absences.filter((a) => a.date === jourActif);

  // Filtrer les absences selon la recherche
  const filteredAbsences = absencesDuJour.filter((absence) => {
    const nomComplet = `${absence.eleve?.prenom || ''} ${absence.eleve?.nom || ''}`.toLowerCase();
    const classe = absence.classe?.nom?.toLowerCase() || '';
    return (
      nomComplet.includes(searchQuery.toLowerCase()) ||
      classe.includes(searchQuery.toLowerCase())
    );
  });

  // Regrouper les absences par eleve (tri par prenom)
  const absencesParEleve = Object.values(
    filteredAbsences.reduce((acc, absence) => {
      if (!acc[absence.eleve_id]) {
        acc[absence.eleve_id] = {
          eleveId: absence.eleve_id,
          eleve: absence.eleve,
          classe: absence.classe,
          absences: [],
        };
      }
      acc[absence.eleve_id].absences.push(absence);
      return acc;
    }, {} as Record<string, { eleveId: string; eleve: AbsenceAvecDetails['eleve']; classe: AbsenceAvecDetails['classe']; absences: AbsenceAvecDetails[] }>)
  ).sort((a, b) =>
    `${a.eleve?.prenom || ''} ${a.eleve?.nom || ''}`.localeCompare(
      `${b.eleve?.prenom || ''} ${b.eleve?.nom || ''}`,
      'fr'
    )
  );

  // Statistiques (du jour choisi)
  const total = absencesDuJour.length;
  const nonJustifiees = absencesDuJour.filter((a) => !a.justifie).length;

  return (
    <div className="space-y-6">
      <p className="text-gray-600">Gérer les absences de vos élèves et les justifier</p>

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
              {/* Choix du jour : n'afficher que les absences d'une seance */}
              <Select value={jourActif} onValueChange={setJour}>
                <SelectTrigger className="w-full sm:w-80">
                  <CalendarDays className="h-4 w-4 mr-2 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tous">Tous les jours ({absences.length})</SelectItem>
                  {jours.map(([date, nombre]) => {
                    const libelle = format(new Date(`${date}T00:00:00`), 'EEEE d MMMM yyyy', { locale: fr });
                    return (
                      <SelectItem key={date} value={date}>
                        {libelle.charAt(0).toUpperCase() + libelle.slice(1)} ({nombre})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>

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

              {/* Sauter a un eleve sans parcourir toute la liste */}
              <NavigateurEleves
                entrees={absencesParEleve.map((groupe) => ({
                  id: groupe.eleveId,
                  label: `${groupe.eleve?.prenom || ''} ${groupe.eleve?.nom || ''}`.trim(),
                }))}
              />

              {/* Blocs par eleve */}
              <div className="space-y-3">
                {absencesParEleve.length === 0 ? (
                  <p className="text-center text-muted-foreground py-6">Aucun résultat trouvé</p>
                ) : (
                  absencesParEleve.map((groupe) => {
                    const nonJustifieesEleve = groupe.absences.filter((a) => !a.justifie).length;
                    const whatsappNumbers = [];
                    if (groupe.eleve?.telephone_tuteur) {
                      whatsappNumbers.push({ label: 'Papa', number: groupe.eleve.telephone_tuteur });
                    }
                    if (groupe.eleve?.telephone_maman) {
                      whatsappNumbers.push({ label: 'Maman', number: groupe.eleve.telephone_maman });
                    }
                    // Côté arabe : message d'absence daté de la dernière absence de l'élève
                    const derniereAbsence = groupe.absences.reduce((a, b) => (b.date > a.date ? b : a));
                    const messageWhatsApp = messageAbsenceWhatsApp && groupe.eleve
                      ? messageAbsence(groupe.eleve.nom, groupe.eleve.prenom, derniereAbsence.date)
                      : undefined;

                    return (
                      <div key={groupe.eleveId} data-eleve-id={groupe.eleveId}>
                        <BlocDepliable
                          titre={`${groupe.eleve?.prenom || ''} ${groupe.eleve?.nom || ''}`.trim()}
                          sousTitre={groupe.classe?.nom || 'Classe inconnue'}
                          badges={
                            <>
                              <Badge variant="outline">
                                {groupe.absences.length} absence{groupe.absences.length > 1 ? 's' : ''}
                              </Badge>
                              {nonJustifieesEleve > 0 && (
                                <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                                  {nonJustifieesEleve} non justifiée{nonJustifieesEleve > 1 ? 's' : ''}
                                </Badge>
                              )}
                            </>
                          }
                          actions={whatsappNumbers.map((contact, idx) => (
                            <div key={idx} className="flex flex-col items-center">
                              <span className="text-xs text-gray-500 font-medium">{contact.label}</span>
                              <WhatsAppButton
                                phoneNumber={contact.number}
                                variant="outline"
                                size="sm"
                                showText={false}
                                message={messageWhatsApp}
                              />
                            </div>
                          ))}
                        >
                          <AbsencesParJourSemaine absences={absences.filter((a) => a.eleve_id === groupe.eleveId)} />
                          {groupe.absences.map((absence) => (
                            <div
                              key={absence.id}
                              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-sm font-medium">
                                  {format(new Date(absence.date), 'dd/MM/yyyy', { locale: fr })}
                                </span>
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
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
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
                                  ) : peutValider && (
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

                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" disabled={actionEnCours}>
                                      <Pencil className="h-4 w-4 mr-2" />
                                      Corriger
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleMarquerPresent(absence)}>
                                      <CheckCircle2 className="h-4 w-4 mr-2 text-green-600" />
                                      Marquer présent
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleOuvrirRetard(absence)}>
                                      <Clock className="h-4 w-4 mr-2 text-orange-600" />
                                      Marquer en retard
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>

                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => handleOuvrirSuppression(absence)}
                                  disabled={actionEnCours}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Annuler
                                </Button>
                              </div>
                            </div>
                          ))}
                        </BlocDepliable>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Total */}
              <p className="text-sm text-muted-foreground">
                {absencesParEleve.length} élève{absencesParEleve.length > 1 ? 's' : ''} · {filteredAbsences.length} absence{filteredAbsences.length > 1 ? 's' : ''} sur {absences.length}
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
                {peutValider
                  ? 'Validez directement (décision définitive) ou soumettez à l\'administrateur'
                  : 'Cette justification sera soumise à l\'administrateur pour validation'}
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setJustifierDialogOpen(false)} disabled={submitting}>
              Annuler
            </Button>
            <Button
              onClick={() => confirmerJustification(false)}
              disabled={submitting || !motifJustification.trim()}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {submitting ? 'Envoi...' : 'Soumettre la justification'}
            </Button>
            {peutValider && (
              <Button
                onClick={() => confirmerJustification(true)}
                disabled={submitting || !motifJustification.trim()}
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Justifier et valider
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog durée du retard */}
      <Dialog open={retardDialogOpen} onOpenChange={setRetardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Marquer en retard</DialogTitle>
            <DialogDescription>
              {absenceACorriger && nomEleve(absenceACorriger)} — indiquez la durée du retard (facultatif).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="duree-retard">Durée du retard (minutes)</Label>
            <Input
              id="duree-retard"
              type="number"
              min="1"
              max="120"
              placeholder="Ex: 10"
              value={dureeRetard}
              onChange={(e) => setDureeRetard(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setRetardDialogOpen(false)} disabled={actionEnCours}>
              Annuler
            </Button>
            <Button
              onClick={confirmerRetard}
              disabled={actionEnCours}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {actionEnCours ? 'Enregistrement...' : 'Confirmer le retard'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation d'annulation de l'absence */}
      <AlertDialog open={supprimerDialogOpen} onOpenChange={setSupprimerDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-600">Annuler cette absence ?</AlertDialogTitle>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="font-semibold text-gray-900">
                L&apos;absence de {absenceASupprimer && nomEleve(absenceASupprimer)} du{' '}
                {absenceASupprimer && format(new Date(absenceASupprimer.date), 'dd/MM/yyyy', { locale: fr })} sera
                définitivement supprimée.
              </p>
              <p>
                Plus aucune trace de cette absence ne restera, y compris pour l&apos;administration. La justification
                éventuellement liée sera également supprimée.
              </p>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionEnCours}>Retour</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerSuppression}
              disabled={actionEnCours}
              className="bg-red-600 hover:bg-red-700"
            >
              {actionEnCours ? 'Suppression...' : 'Oui, annuler l\'absence'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
