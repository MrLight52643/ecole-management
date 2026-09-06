'use client';

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, CheckCircle, XCircle, Clock } from 'lucide-react';
import type { Presence } from '@/lib/actions/presences';
import { JustifierAbsenceButton } from './justifier-absence-button';
import { format } from 'date-fns';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { generateAbsenceMessage, generateRetardMessage } from '@/lib/utils/whatsapp-messages';

interface PresencesTableProps {
  presences: Presence[];
}

// Mémorise le dernier statut choisi pour qu'il reste appliqué
// tant que l'admin ne le change pas lui-même (changement de date, retour sur la page...)
const STATUT_STORAGE_KEY = 'admin-presences-statut-filter';

export function PresencesTable({ presences }: PresencesTableProps) {
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');
  const [statutFilter, setStatutFilter] = useUrlFilter('statut', 'tous');
  const restaurationFaite = useRef(false);

  // Au premier chargement, si l'URL ne précise pas de statut, reprendre le dernier choix mémorisé
  useEffect(() => {
    if (restaurationFaite.current) return;
    restaurationFaite.current = true;

    if (!searchParams.has('statut')) {
      const statutMemorise = window.localStorage.getItem(STATUT_STORAGE_KEY);
      if (statutMemorise && statutMemorise !== 'tous') {
        setStatutFilter(statutMemorise);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStatutChange = (value: string) => {
    setStatutFilter(value);
    window.localStorage.setItem(STATUT_STORAGE_KEY, value);
  };

  // Filtrer les présences selon la recherche et le statut
  const filteredPresences = presences.filter((presence) => {
    const nomComplet = `${presence.eleve?.prenom || ''} ${presence.eleve?.nom || ''}`.toLowerCase();
    const classe = presence.eleve?.classe?.nom?.toLowerCase() || '';
    const matchRecherche =
      nomComplet.includes(searchQuery.toLowerCase()) ||
      classe.includes(searchQuery.toLowerCase());
    const matchStatut = statutFilter === 'tous' || presence.statut === statutFilter;

    return matchRecherche && matchStatut;
  });

  const getStatutBadge = (statut: string) => {
    switch (statut) {
      case 'present':
        return (
          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
            <CheckCircle className="h-3 w-3 mr-1" />
            Présent
          </Badge>
        );
      case 'absent':
        return (
          <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
            <XCircle className="h-3 w-3 mr-1" />
            Absent
          </Badge>
        );
      case 'retard':
        return (
          <Badge className="bg-orange-100 text-orange-800 hover:bg-orange-100">
            <Clock className="h-3 w-3 mr-1" />
            Retard
          </Badge>
        );
      default:
        return <Badge>{statut}</Badge>;
    }
  };

  if (presences.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Aucune présence enregistrée pour aujourd'hui</p>
        <p className="text-sm text-muted-foreground mt-2">
          Les présences seront affichées ici une fois qu'elles auront été enregistrées
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtre par statut */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher un élève ou une classe..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statutFilter} onValueChange={handleStatutChange}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filtrer par statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="tous">Tous les statuts</SelectItem>
            <SelectItem value="present">Présents</SelectItem>
            <SelectItem value="absent">Absents</SelectItem>
            <SelectItem value="retard">Retards</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tableau */}
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Classe</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Justifié</TableHead>
              <TableHead>Motif</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPresences.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Aucun résultat trouvé
                </TableCell>
              </TableRow>
            ) : (
              filteredPresences.map((presence) => (
                <TableRow key={presence.id}>
                  <TableCell className="font-medium">
                    {presence.eleve?.prenom} {presence.eleve?.nom}
                  </TableCell>
                  <TableCell>{presence.eleve?.classe?.nom || 'Non affecté'}</TableCell>
                  <TableCell>{getStatutBadge(presence.statut)}</TableCell>
                  <TableCell>
                    {presence.statut === 'absent' && (
                      presence.justifie ? (
                        <Badge variant="outline" className="bg-green-50">
                          ✓ Justifié
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-red-50">
                          ✗ Non justifié
                        </Badge>
                      )
                    )}
                    {presence.statut !== 'absent' && <span className="text-muted-foreground">-</span>}
                  </TableCell>
                  <TableCell>
                    {presence.motif_justification || (
                      <span className="text-muted-foreground text-sm">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {/* Boutons WhatsApp pour absence - Papa et Maman */}
                      {presence.statut === 'absent' && (
                        <>
                          {presence.eleve?.telephone_tuteur && (
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-gray-500 font-medium">Papa</span>
                              <WhatsAppButton
                                phoneNumber={presence.eleve.telephone_tuteur}
                                message={generateAbsenceMessage(
                                  `${presence.eleve?.prenom} ${presence.eleve?.nom}`,
                                  `${presence.eleve?.prenom_tuteur || ''} ${presence.eleve?.nom_tuteur || ''}`.trim(),
                                  format(new Date(presence.date), 'dd/MM/yyyy')
                                )}
                                variant="outline"
                                size="sm"
                                showText={false}
                              />
                            </div>
                          )}
                          {presence.eleve?.telephone_maman && (
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-gray-500 font-medium">Maman</span>
                              <WhatsAppButton
                                phoneNumber={presence.eleve.telephone_maman}
                                message={generateAbsenceMessage(
                                  `${presence.eleve?.prenom} ${presence.eleve?.nom}`,
                                  `${presence.eleve?.prenom_tuteur || ''} ${presence.eleve?.nom_tuteur || ''}`.trim(),
                                  format(new Date(presence.date), 'dd/MM/yyyy')
                                )}
                                variant="outline"
                                size="sm"
                                showText={false}
                              />
                            </div>
                          )}
                        </>
                      )}

                      {/* Boutons WhatsApp pour retard - Papa et Maman */}
                      {presence.statut === 'retard' && (
                        <>
                          {presence.eleve?.telephone_tuteur && (
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-gray-500 font-medium">Papa</span>
                              <WhatsAppButton
                                phoneNumber={presence.eleve.telephone_tuteur}
                                message={generateRetardMessage(
                                  `${presence.eleve?.prenom} ${presence.eleve?.nom}`,
                                  `${presence.eleve?.prenom_tuteur || ''} ${presence.eleve?.nom_tuteur || ''}`.trim(),
                                  format(new Date(presence.date), 'dd/MM/yyyy')
                                )}
                                variant="outline"
                                size="sm"
                                showText={false}
                                className="border-orange-300 hover:bg-orange-50"
                              />
                            </div>
                          )}
                          {presence.eleve?.telephone_maman && (
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-gray-500 font-medium">Maman</span>
                              <WhatsAppButton
                                phoneNumber={presence.eleve.telephone_maman}
                                message={generateRetardMessage(
                                  `${presence.eleve?.prenom} ${presence.eleve?.nom}`,
                                  `${presence.eleve?.prenom_tuteur || ''} ${presence.eleve?.nom_tuteur || ''}`.trim(),
                                  format(new Date(presence.date), 'dd/MM/yyyy')
                                )}
                                variant="outline"
                                size="sm"
                                showText={false}
                                className="border-orange-300 hover:bg-orange-50"
                              />
                            </div>
                          )}
                        </>
                      )}

                      {/* Bouton Justifier (seulement pour absences non justifiées) */}
                      {presence.statut === 'absent' && !presence.justifie && (
                        <JustifierAbsenceButton presenceId={presence.id} eleveNom={`${presence.eleve?.prenom} ${presence.eleve?.nom}`} />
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
        {filteredPresences.length} résultat{filteredPresences.length > 1 ? 's' : ''} sur {presences.length} présence{presences.length > 1 ? 's' : ''}
      </p>
    </div>
  );
}
