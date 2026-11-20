'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, CheckCircle, XCircle, Clock, Search, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export type PresenceHistorique = {
  id: string;
  statut: string;
  date: string;
  justifie?: boolean;
  motif_justification?: string;
  duree_retard?: number;
  justif_motif?: string | null;
  justif_statut?: string | null;
  justif_date?: string | null;
  justif_raison_refus?: string | null;
  justif_pieces_jointes?: unknown;
  prevue_motif?: string | null;
  prevue_statut?: string | null;
  prevue_date?: string | null;
};

type Props = {
  presences: PresenceHistorique[];
  periodeLabel: string;
};

const STATUT_DEMANDE: Record<string, { label: string; className: string }> = {
  en_attente: { label: 'En attente', className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  valide: { label: 'Validé', className: 'bg-green-50 text-green-700 border-green-200' },
  refuse: { label: 'Refusé', className: 'bg-red-50 text-red-700 border-red-200' },
};

function parsePiecesJointes(value: unknown): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function DemandeParent({
  titre,
  motif,
  statut,
  date,
  raisonRefus,
  piecesJointes,
}: {
  titre: string;
  motif: string;
  statut?: string | null;
  date?: string | null;
  raisonRefus?: string | null;
  piecesJointes?: string[];
}) {
  const statutInfo = statut ? STATUT_DEMANDE[statut] : undefined;
  return (
    <div className="mt-1 rounded-md border border-blue-100 bg-blue-50/60 p-2 text-xs text-gray-700 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="h-3.5 w-3.5 text-blue-600" />
        <span className="font-medium text-blue-800">{titre}</span>
        {statutInfo && (
          <Badge variant="outline" className={`text-[10px] ${statutInfo.className}`}>
            {statutInfo.label}
          </Badge>
        )}
        {date && (
          <span className="text-gray-500">
            le {format(new Date(date), 'dd/MM/yyyy', { locale: fr })}
          </span>
        )}
      </div>
      <p className="whitespace-pre-wrap break-words">{motif}</p>
      {statut === 'refuse' && raisonRefus && (
        <p className="text-red-700 break-words">Raison du refus : {raisonRefus}</p>
      )}
      {piecesJointes && piecesJointes.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {piecesJointes.map((url, index) => (
            <a
              key={index}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              {url.split('/').pop() || `Pièce jointe ${index + 1}`}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HistoriquePresences({ presences, periodeLabel }: Props) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtrer les présences
  const filteredPresences = presences.filter((presence) => {
    if (!searchQuery) return true;

    const query = searchQuery.toLowerCase();
    const dateStr = format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr }).toLowerCase();
    const statutStr = (
      presence.statut === 'present'
        ? 'présent'
        : presence.statut === 'absent'
        ? 'absent'
        : 'retard'
    ).toLowerCase();
    const motifStr = [presence.motif_justification, presence.justif_motif, presence.prevue_motif]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return dateStr.includes(query) || statutStr.includes(query) || motifStr.includes(query);
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Historique des Présences
            </CardTitle>
            <CardDescription>{periodeLabel}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Barre de recherche */}
        {presences.length > 0 && (
          <div className="mb-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par date, statut ou motif..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex items-center gap-2 justify-between sm:justify-end">
              <div className="text-sm text-muted-foreground whitespace-nowrap">
                {filteredPresences.length} résultat{filteredPresences.length > 1 ? 's' : ''}
              </div>
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchQuery('')}
                >
                  Réinitialiser
                </Button>
              )}
            </div>
          </div>
        )}

        {!presences || presences.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            Aucune présence enregistrée
          </p>
        ) : filteredPresences.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            Aucune présence trouvée
          </p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredPresences.map((presence) => (
              <div
                key={presence.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="flex-shrink-0">
                    {presence.statut === 'present' && (
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    )}
                    {presence.statut === 'absent' && (
                      <XCircle className="h-5 w-5 text-red-600" />
                    )}
                    {presence.statut === 'retard' && (
                      <Clock className="h-5 w-5 text-orange-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm sm:text-base">
                      {format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                    </div>
                    {presence.justifie && presence.motif_justification && (
                      <div className="text-xs text-gray-600 break-words">
                        Justifié: {presence.motif_justification}
                      </div>
                    )}
                    {presence.justif_motif && (
                      <DemandeParent
                        titre="Justificatif du parent"
                        motif={presence.justif_motif}
                        statut={presence.justif_statut}
                        date={presence.justif_date}
                        raisonRefus={presence.justif_raison_refus}
                        piecesJointes={parsePiecesJointes(presence.justif_pieces_jointes)}
                      />
                    )}
                    {presence.prevue_motif && (
                      <DemandeParent
                        titre="Absence prévue par le parent"
                        motif={presence.prevue_motif}
                        statut={presence.prevue_statut}
                        date={presence.prevue_date}
                      />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 ml-8 sm:ml-0">
                  <Badge
                    variant={
                      presence.statut === 'present'
                        ? 'default'
                        : presence.statut === 'absent'
                        ? 'destructive'
                        : 'secondary'
                    }
                  >
                    {presence.statut === 'present'
                      ? 'Présent'
                      : presence.statut === 'absent'
                      ? 'Absent'
                      : 'Retard'}
                  </Badge>
                  {presence.statut === 'retard' && presence.duree_retard && (
                    <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                      {presence.duree_retard} min
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
