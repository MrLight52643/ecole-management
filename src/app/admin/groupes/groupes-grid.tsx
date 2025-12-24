'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Users, UserCheck, Calendar, Clock, Eye } from 'lucide-react';
import Link from 'next/link';
import type { GroupeAvecDetails } from '@/lib/actions/groupes';
import { ModifierGroupeModal } from './modifier-groupe-modal';
import { SupprimerGroupeButton } from './supprimer-groupe-button';

interface GroupesGridProps {
  groupes: GroupeAvecDetails[];
  isArchive?: boolean;
}

export function GroupesGrid({ groupes, isArchive = false }: GroupesGridProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {groupes.map((groupe) => (
        <Card key={groupe.id} className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <CardTitle className="text-xl">{groupe.nom}</CardTitle>
                {groupe.niveau && (
                  <Badge variant="secondary">{groupe.niveau}</Badge>
                )}
              </div>
              <Badge
                variant={groupe.actif ? 'default' : 'destructive'}
                className="ml-2"
              >
                {groupe.actif ? 'Actif' : 'Inactif'}
              </Badge>
            </div>
            {groupe.description && (
              <CardDescription className="line-clamp-2">
                {groupe.description}
              </CardDescription>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Professeurs */}
            {groupe.professeurs && groupe.professeurs.length > 0 ? (
              <div className="space-y-1">
                {groupe.professeurs.map((prof) => (
                  <div key={prof.id} className="flex items-center gap-2 text-sm">
                    <UserCheck className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">
                      {prof.prenom} {prof.nom}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <UserCheck className="h-4 w-4" />
                <span className="italic">Aucun professeur affecté</span>
              </div>
            )}

            {/* Nombre d'élèves */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span>
                  {groupe.eleves_actifs} / {groupe.total_eleves} élèves
                </span>
              </div>
              {groupe.capacite_max && (
                <Badge variant="outline" className="text-xs">
                  Max: {groupe.capacite_max}
                </Badge>
              )}
            </div>

            {/* Horaires */}
            {(groupe.horaire_debut || groupe.horaire_fin) && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>
                  {groupe.horaire_debut || '?'} - {groupe.horaire_fin || '?'}
                </span>
              </div>
            )}

            {/* Jours */}
            {groupe.jours_semaine && groupe.jours_semaine.length > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div className="flex flex-wrap gap-1">
                  {groupe.jours_semaine.map((jour) => (
                    <Badge key={jour} variant="outline" className="text-xs">
                      {jour}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-2">
              <Link href={`/admin/groupes/${groupe.id}`} className="block">
                <Button variant="outline" className="w-full">
                  <Eye className="h-4 w-4 mr-2" />
                  Voir détails
                </Button>
              </Link>

              <div className="flex gap-2">
                <ModifierGroupeModal groupe={groupe} />
                <SupprimerGroupeButton
                  groupeId={groupe.id}
                  groupeNom={groupe.nom}
                  elevesActifs={groupe.eleves_actifs}
                  isArchive={isArchive}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
