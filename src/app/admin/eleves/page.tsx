import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getEleves } from '@/lib/actions/eleves';
import { ElevesTable } from './eleves-table';
import { CreateEleveButton } from './create-eleve-button';
import { DesactiverTousElevesButton } from './desactiver-tous-eleves-button'; // Import ajouté

// ISR: Revalidate toutes les 30 secondes
export const revalidate = 30;

export default async function ElevesPage() {
  const result = await getEleves();

  if (!result.success || !result.data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Élèves</h2>
            <p className="text-muted-foreground">
              Gestion des élèves inscrits
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="pt-6">
            <p className="text-red-600">Erreur: {result.error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const eleves = result.data;
  const totalElevesActifs = eleves.filter(eleve => eleve.actif).length; // Calcul du nombre d'élèves actifs

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Élèves</h2>
          <p className="text-muted-foreground">
            {eleves.length} élève{eleves.length > 1 ? 's' : ''} inscrit{eleves.length > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex gap-2"> {/* Nouveau conteneur flex pour les boutons */}
          <DesactiverTousElevesButton totalElevesActifs={totalElevesActifs} /> {/* Bouton ajouté */}
          <CreateEleveButton />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Liste des Élèves</CardTitle>
          <CardDescription>
            Consultez et gérez les élèves inscrits dans la Mosquée
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ElevesTable eleves={eleves} />
        </CardContent>
      </Card>
    </div>
  );
}
