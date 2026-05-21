import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { BackButton } from '@/components/ui/back-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getProfesseurById, getClassesProfesseur } from '@/lib/actions/professeurs-admin';
import { Mail, Phone, Calendar, Users } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { ProfesseurClassesManager } from './professeur-classes-manager';
import { ProfKpis } from './prof-kpis';
import { CalendrierActivite } from './calendrier-activite';
import { HistoriqueSessions } from './historique-sessions';

export default async function ProfesseurDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getProfesseurById(id);

  if (!result.success || !result.data) {
    notFound();
  }

  const professeur = result.data;

  // Récupérer les affectations de classes du professeur
  const classesResult = await getClassesProfesseur(id);
  const affectations = classesResult.success && classesResult.data ? classesResult.data : [];

  // Filtrer les affectations actives
  const affectationsActives = affectations.filter(a => a.actif && !a.date_fin);

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), 'dd MMMM yyyy', { locale: fr });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-4">
            <BackButton fallbackHref="/admin/professeurs" variant="ghost" size="sm">
              ← Retour
            </BackButton>
            <h2 className="text-3xl font-bold tracking-tight">
              {professeur.prenom} {professeur.nom}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={professeur.actif ? 'default' : 'secondary'}>
              {professeur.actif ? 'Actif' : 'Inactif'}
            </Badge>
            {affectationsActives.length > 0 && (
              <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                {affectationsActives.length} classe{affectationsActives.length > 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* KPIs Statistiques */}
      <ProfKpis professeurId={id} />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Informations de contact */}
        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium text-muted-foreground">Email</div>
                <div className="text-base">{professeur.email}</div>
              </div>
            </div>

            {professeur.telephone && (
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Téléphone</div>
                  <div className="text-base">{professeur.telephone}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Statistiques */}
        <Card>
          <CardHeader>
            <CardTitle>Statistiques</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="text-sm font-medium text-muted-foreground">Classes actives</div>
                <div className="text-2xl font-bold">{affectationsActives.length}</div>
              </div>
            </div>

            {professeur.created_at && (
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Membre depuis</div>
                  <div className="text-base">{formatDate(professeur.created_at)}</div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Gestion des classes */}
      <ProfesseurClassesManager
        professeurId={id}
        affectations={affectations}
      />

      {/* Calendrier et Historique côte à côte */}
      <div className="grid gap-6 md:grid-cols-2">
        <CalendrierActivite professeurId={id} />
        <HistoriqueSessions professeurId={id} />
      </div>

      {/* Historique des affectations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Historique des Affectations
          </CardTitle>
          <CardDescription>Toutes les affectations passées et présentes</CardDescription>
        </CardHeader>
        <CardContent>
          {affectations.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              Aucune affectation enregistrée
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {affectations.map((affectation) => (
                <div
                  key={affectation.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex-1">
                    <div className="font-medium">{affectation.classe.nom}</div>
                    <div className="text-sm text-gray-600">
                      Début: {formatDate(affectation.date_debut)}
                      {affectation.date_fin && ` • Fin: ${formatDate(affectation.date_fin)}`}
                    </div>
                  </div>
                  <Badge
                    variant={affectation.actif && !affectation.date_fin ? 'default' : 'secondary'}
                  >
                    {affectation.actif && !affectation.date_fin ? 'En cours' : 'Terminée'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
