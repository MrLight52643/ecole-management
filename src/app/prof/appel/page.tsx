import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { getMesClasses } from '@/lib/actions/professeur';
import { Calendar, Clock, Users } from 'lucide-react';

// Revalidation automatique toutes les 10 secondes (appel en temps réel)
export const revalidate = 10;

export default async function AppelPage() {
  const classesResult = await getMesClasses();
  const classes = classesResult.data || [];

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Faire l'appel</h1>
        <p className="text-gray-600 mt-1">
          Sélectionnez une classe pour commencer l'appel
        </p>
      </div>

      {/* Date du jour */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="flex items-center gap-2 py-4">
          <Calendar className="h-5 w-5 text-blue-600" />
          <span className="text-blue-900 font-medium">
            {new Date().toLocaleDateString('fr-FR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </span>
        </CardContent>
      </Card>

      {/* Liste des classes */}
      {classes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">
              Aucune classe affectée
            </p>
            <p className="text-gray-400 text-sm mt-2">
              Contactez l'administrateur pour obtenir des affectations
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {classes.map((classe) => (
            <Card key={classe.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <CardTitle className="text-xl">{classe.nom}</CardTitle>
                {classe.description && (
                  <p className="text-sm text-gray-600">{classe.description}</p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Informations classe */}
                <div className="space-y-2">
                  {/* Niveau */}
                  {classe.niveau && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600">Niveau:</span>
                      <Badge variant="secondary">{classe.niveau}</Badge>
                    </div>
                  )}

                  {/* Horaires */}
                  {classe.horaire_debut && classe.horaire_fin && (
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-900 font-medium">
                        {classe.horaire_debut} - {classe.horaire_fin}
                      </span>
                    </div>
                  )}

                  {/* Jours */}
                  {classe.jours_semaine && classe.jours_semaine.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-gray-400" />
                      <div className="flex flex-wrap gap-1">
                        {classe.jours_semaine.map((jour: string) => (
                          <Badge key={jour} variant="outline" className="text-xs">
                            {jour}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Capacité */}
                  {classe.capacite_max && (
                    <div className="flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-600">
                        Capacité: {classe.capacite_max} élèves
                      </span>
                    </div>
                  )}
                </div>

                {/* Bouton Commencer l'appel */}
                <Link href={`/prof/appel/${classe.id}`}>
                  <Button className="w-full" size="lg">
                    Commencer l'appel
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
