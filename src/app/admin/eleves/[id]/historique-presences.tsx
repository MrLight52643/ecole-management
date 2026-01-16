'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, CheckCircle, XCircle, Clock, Search } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

type Presence = {
  id: string;
  statut: string;
  date: string;
  justifie?: boolean;
  motif_justification?: string;
  duree_retard?: number;
  [key: string]: any;
};

type Props = {
  presences: Presence[];
};

export default function HistoriquePresences({ presences }: Props) {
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
    const motifStr = (presence.motif_justification || '').toLowerCase();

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
            <CardDescription>30 derniers jours</CardDescription>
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
                <div className="flex items-center gap-3 min-w-0">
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
                  <div className="min-w-0">
                    <div className="font-medium text-sm sm:text-base">
                      {format(new Date(presence.date), 'EEEE dd MMMM yyyy', { locale: fr })}
                    </div>
                    {presence.justifie && presence.motif_justification && (
                      <div className="text-xs text-gray-600 break-words">
                        Justifié: {presence.motif_justification}
                      </div>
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
