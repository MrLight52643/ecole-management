'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getDevoirStatutsVus } from '@/lib/actions/devoirs';
import { Check, X } from 'lucide-react';

interface DevoirStatutsVusProps {
  devoirId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function DevoirStatutsVus({
  devoirId,
  isOpen,
  onClose,
}: DevoirStatutsVusProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (devoirId && isOpen) {
      fetchStatuts();
    }
  }, [devoirId, isOpen]);

  const fetchStatuts = async () => {
    if (!devoirId) return;

    setLoading(true);
    const result = await getDevoirStatutsVus(devoirId);

    if (result.success) {
      setData(result.data);
    }

    setLoading(false);
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Statuts de lecture du devoir</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-muted-foreground">
            Chargement...
          </div>
        ) : !data ? (
          <div className="py-8 text-center text-muted-foreground">
            Erreur lors du chargement
          </div>
        ) : (
          <div className="space-y-4">
            {/* Info devoir */}
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold text-lg mb-2">
                  {data.devoir.titre}
                </h3>
                {data.devoir.classe && (
                  <p className="text-sm text-muted-foreground">
                    Classe: {data.devoir.classe.nom}
                  </p>
                )}
                {data.devoir.eleve && (
                  <p className="text-sm text-muted-foreground">
                    Élève: {data.devoir.eleve.prenom} {data.devoir.eleve.nom}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Statuts des élèves */}
            <div>
              <h4 className="font-medium mb-3">
                Statuts de lecture ({data.eleves.length} élève
                {data.eleves.length > 1 ? 's' : ''})
              </h4>

              <div className="space-y-2">
                {data.eleves.map((eleve: any) => {
                  const vu = data.devoir.devoirs_vus?.find(
                    (v: any) => v.eleve_id === eleve.id
                  );

                  return (
                    <Card key={eleve.id}>
                      <CardContent className="py-3 px-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">
                              {eleve.prenom} {eleve.nom}
                            </p>
                            {vu && (
                              <p className="text-sm text-muted-foreground">
                                Vu le{' '}
                                {format(new Date(vu.vu_at), 'dd MMM yyyy à HH:mm', {
                                  locale: fr,
                                })}
                              </p>
                            )}
                          </div>

                          {vu ? (
                            <Badge className="bg-green-100 text-green-700 border-green-300">
                              <Check className="h-3 w-3 mr-1" />
                              Vu
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-gray-600">
                              <X className="h-3 w-3 mr-1" />
                              Non vu
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Résumé */}
            <Card className="bg-muted/30">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Résumé:</span>
                  <span>
                    {data.devoir.devoirs_vus?.length || 0} vu(s) sur{' '}
                    {data.eleves.length} élève
                    {data.eleves.length > 1 ? 's' : ''}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
