import { notFound } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { getMesClasses, getElevesClasse, getToutesClassesOrganisation } from '@/lib/actions/professeur';
import { createClient } from '@/lib/supabase/server';
import { ArrowLeft, Calendar, CheckCircle, XCircle, Clock } from 'lucide-react';
import ChangerClasse from './changer-classe';

export default async function ProfEleveDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: eleveId } = await params;

  // Récupérer toutes les classes du professeur
  const classesResult = await getMesClasses();
  const mesClasses = classesResult.data || [];

  // Chercher l'élève dans les classes du professeur
  let eleve = null;
  let classeEleve = null;

  for (const classe of mesClasses) {
    const elevesResult = await getElevesClasse(classe.id);
    const eleves = elevesResult.data || [];
    const found = eleves.find((e) => e.id === eleveId);

    if (found) {
      eleve = found;
      classeEleve = classe;
      break;
    }
  }

  // Si l'élève n'est pas trouvé ou n'appartient pas aux classes du prof
  if (!eleve || !classeEleve) {
    notFound();
  }

  // Récupérer l'historique des présences (30 derniers jours)
  const supabase = await createClient();
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: presencesData } = await supabase
    .from('presences')
    .select('*')
    .eq('eleve_id', eleveId)
    .gte('date', thirtyDaysAgo.toISOString().split('T')[0])
    .order('date', { ascending: false });

  const presences = presencesData as Array<{ statut: string; [key: string]: any }> | null;

  // Récupérer toutes les classes de l'organisation pour le sélecteur
  const toutesClassesResult = await getToutesClassesOrganisation();
  const toutesClasses = toutesClassesResult.data || [];

  // Calculer statistiques
  const presents_uniquement = presences?.filter((p) => p.statut === 'present').length || 0;
  const absents_count = presences?.filter((p) => p.statut === 'absent').length || 0;
  const retards_count = presences?.filter((p) => p.statut === 'retard').length || 0;

  const stats = {
    // Le total = present + retard + absent (TOUS les statuts)
    total: presents_uniquement + retards_count + absents_count,
    // Un retard = présent, donc presents = present + retard
    presents: presents_uniquement + retards_count,
    absents: absents_count,
    retards: retards_count,
  };

  const tauxPresence =
    stats.total > 0 ? Math.round((stats.presents / stats.total) * 100) : 0;

  // Calculer l'âge
  const getAge = (dateNaissance: string) => {
    const today = new Date();
    const birth = new Date(dateNaissance);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  // Badge formule
  const getFormuleBadge = (formule: string) => {
    const colors: Record<string, string> = {
      'Coran Homme': 'bg-blue-100 text-blue-800',
      'Coran Femme': 'bg-pink-100 text-pink-800',
      'Coran Enfant': 'bg-green-100 text-green-800',
      'Arabe': 'bg-orange-100 text-orange-800',
    };

    return colors[formule] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/prof/eleves">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              {eleve.prenom} {eleve.nom}
            </h1>
            <p className="text-gray-600 mt-1">
              {getAge(eleve.date_naissance)} ans • {eleve.sexe === 'M' ? 'Garçon' : 'Fille'}
            </p>
          </div>
        </div>
      </div>

      {/* Cartes d'informations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Identité */}
        <Card>
          <CardHeader>
            <CardTitle>Identité</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-gray-600">Date de naissance:</span>
              <p className="font-medium">{formatDate(eleve.date_naissance)}</p>
            </div>
            {eleve.lieu_naissance && (
              <div>
                <span className="text-sm text-gray-600">Lieu de naissance:</span>
                <p className="font-medium">{eleve.lieu_naissance}</p>
              </div>
            )}
            <div>
              <span className="text-sm text-gray-600">Sexe:</span>
              <p className="font-medium">{eleve.sexe === 'M' ? 'Masculin' : 'Féminin'}</p>
            </div>
          </CardContent>
        </Card>

        {/* 2. Classe et Formule */}
        <Card>
          <CardHeader>
            <CardTitle>Classe et Formule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-gray-600">Formule:</span>
              <div className="mt-1">
                <Badge className={getFormuleBadge(eleve.formule_inscription)}>
                  {eleve.formule_inscription}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-sm text-gray-600">Classe:</span>
              <p className="font-medium">{classeEleve.nom}</p>
            </div>
            {eleve.date_inscription && (
              <div>
                <span className="text-sm text-gray-600">Date d'inscription:</span>
                <p className="font-medium">{formatDate(eleve.date_inscription)}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Statistiques Présences */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Statistiques de Présence</span>
              <Badge variant="secondary">30 derniers jours</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                <div className="text-sm text-gray-600">Total</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{stats.presents}</div>
                <div className="text-sm text-gray-600">Présents</div>
              </div>
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-600">{stats.absents}</div>
                <div className="text-sm text-gray-600">Absents</div>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-600">{stats.retards}</div>
                <div className="text-sm text-gray-600">Retards</div>
              </div>
            </div>

            {/* Taux de présence */}
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">
                  Taux de présence
                </span>
                <span className="text-2xl font-bold text-blue-600">
                  {tauxPresence}%
                </span>
              </div>
              <div className="mt-2 bg-blue-200 rounded-full h-2">
                <div
                  className="bg-blue-600 rounded-full h-2 transition-all"
                  style={{ width: `${tauxPresence}%` }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 4. Changer de Classe */}
        <Card className="md:col-span-2">
          <CardContent className="pt-6">
            <ChangerClasse
              eleveId={eleve.id}
              classeActuelleId={eleve.classe_id}
              classeActuelleNom={classeEleve.nom}
              toutesClasses={toutesClasses}
            />
          </CardContent>
        </Card>

        {/* 5. Historique Récent */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Historique des Présences
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!presences || presences.length === 0 ? (
              <p className="text-gray-500 text-center py-8">
                Aucune présence enregistrée
              </p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {presences.map((presence) => (
                  <div
                    key={presence.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-3">
                      {presence.statut === 'present' && (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      )}
                      {presence.statut === 'absent' && (
                        <XCircle className="h-5 w-5 text-red-600" />
                      )}
                      {presence.statut === 'retard' && (
                        <Clock className="h-5 w-5 text-orange-600" />
                      )}
                      <div>
                        <div className="font-medium">
                          {new Date(presence.date).toLocaleDateString('fr-FR', {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                          })}
                        </div>
                        {presence.justifie && presence.motif_justification && (
                          <div className="text-xs text-gray-600">
                            Justifié: {presence.motif_justification}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
      </div>

      {/* Note */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="py-4">
          <p className="text-sm text-blue-900">
            ℹ️ <strong>Note:</strong> En tant que professeur, vous avez accès uniquement aux informations
            nécessaires pour le suivi pédagogique. Les informations personnelles du tuteur ne sont pas affichées.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
