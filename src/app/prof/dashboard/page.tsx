import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import {
  getProfesseurActuel,
  getMesClasses,
  getStatistiquesProfesseur,
  getHistoriqueAppels,
} from '@/lib/actions/professeur';
import { Users, BookOpen, CheckCircle, XCircle, Clock } from 'lucide-react';
import { getCoursAujourdhui, fermerSessionsAutomatiquement } from '@/lib/actions/sessions-cours';
import { CoursNotification } from './cours-notification';
import { ElevesRisque } from './eleves-risque';
import { PlanningSemaine } from './planning-semaine';
import { RecapHebdo } from './recap-hebdo';

// Revalidation automatique toutes les 15 secondes (dashboard professeur)
export const revalidate = 15;

export default async function ProfDashboardPage() {
  // Fermer automatiquement les sessions dépassées
  await fermerSessionsAutomatiquement();

  const [professeurResult, classesResult, statsResult, historiqueResult, coursResult] = await Promise.all([
    getProfesseurActuel(),
    getMesClasses(),
    getStatistiquesProfesseur(),
    getHistoriqueAppels(5),
    getCoursAujourdhui(),
  ]);

  const professeur = professeurResult.data;
  const classes = classesResult.data || [];
  const stats = statsResult.data;
  const historique = historiqueResult.data || [];
  const coursAujourdhui = coursResult.data || [];

  return (
    <div className="space-y-6">
      {/* Notification cours proche */}
      <CoursNotification coursAujourdhui={coursAujourdhui} />

      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Bienvenue, {professeur?.prenom} {professeur?.nom}
        </h1>
        <p className="text-gray-600 dark:text-gray-400 dark:text-gray-400 mt-1">
          Voici un aperçu de vos classes et de votre activité
        </p>
      </div>

      {/* Élèves à risque */}
      <ElevesRisque />

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Mes Classes
            </CardTitle>
            <BookOpen className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.nombreClasses || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Total Élèves
            </CardTitle>
            <Users className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.nombreElevesTotal || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Présents Aujourd'hui
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats?.presencesAujourdhui.presents || 0}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              sur {stats?.presencesAujourdhui.total || 0} enregistrés
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Absents + Retards
            </CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {(stats?.presencesAujourdhui.absents || 0) + (stats?.presencesAujourdhui.retards || 0)}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {stats?.presencesAujourdhui.absents || 0} absents,{' '}
              {stats?.presencesAujourdhui.retards || 0} retards
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Mes Classes */}
      <Card>
        <CardHeader>
          <CardTitle>Mes Classes</CardTitle>
        </CardHeader>
        <CardContent>
          {classes.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">
              Aucune classe affectée
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {classes.map((classe) => (
                <Card key={classe.id} className="border-2">
                  <CardHeader>
                    <CardTitle className="text-lg">{classe.nom}</CardTitle>
                    {classe.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-400">{classe.description}</p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Niveau */}
                    {classe.niveau && (
                      <div className="flex items-center text-sm">
                        <span className="text-gray-600 dark:text-gray-400 w-20">Niveau:</span>
                        <Badge variant="secondary">{classe.niveau}</Badge>
                      </div>
                    )}

                    {/* Horaires */}
                    {classe.horaire_debut && classe.horaire_fin && (
                      <div className="flex items-center text-sm">
                        <span className="text-gray-600 dark:text-gray-400 w-20">Horaires:</span>
                        <span className="font-medium">
                          {classe.horaire_debut} - {classe.horaire_fin}
                        </span>
                      </div>
                    )}

                    {/* Jours */}
                    {classe.jours_semaine && classe.jours_semaine.length > 0 && (
                      <div className="flex items-start text-sm">
                        <span className="text-gray-600 dark:text-gray-400 w-20">Jours:</span>
                        <div className="flex flex-wrap gap-1">
                          {classe.jours_semaine.map((jour: string) => (
                            <Badge key={jour} variant="outline" className="text-xs">
                              {jour}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Bouton Appel */}
                    <Link href={`/prof/appel/${classe.id}`} className="block mt-4">
                      <Button className="w-full" size="sm">
                        Faire l'appel
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Planning et Récap côte à côte */}
      <div className="grid gap-4 md:grid-cols-2">
        <PlanningSemaine />
        <RecapHebdo />
      </div>

      {/* Historique Récent */}
      <Card>
        <CardHeader>
          <CardTitle>Historique Récent</CardTitle>
        </CardHeader>
        <CardContent>
          {historique.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">
              Aucun appel enregistré récemment
            </p>
          ) : (
            <div className="space-y-3">
              {historique.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.classe?.nom}</span>
                      <Badge variant="outline" className="text-xs">
                        {new Date(item.date).toLocaleDateString('fr-FR', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-green-600">
                      <CheckCircle className="h-4 w-4" />
                      <span className="font-medium">{item.nombrePresents}</span>
                    </div>
                    <div className="flex items-center gap-1 text-red-600">
                      <XCircle className="h-4 w-4" />
                      <span className="font-medium">{item.nombreAbsents}</span>
                    </div>
                    <div className="flex items-center gap-1 text-orange-600">
                      <Clock className="h-4 w-4" />
                      <span className="font-medium">{item.nombreRetards}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
