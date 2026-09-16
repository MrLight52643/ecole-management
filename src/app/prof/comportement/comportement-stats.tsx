import { getCurrentAccount } from '@/lib/auth/actions';
import { query, queryOne } from '@/lib/db';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dateLocale } from '@/lib/utils/dates';

export default async function ComportementStats() {
  const account = await getCurrentAccount();
  if (!account?.professeur_id) {
    return null;
  }

  // Il y a 7 jours
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = dateLocale(weekAgo);

  // Récupérer les classes du professeur
  const classes = await query<{ classe_id: string }>(
    `SELECT classe_id FROM affectations_profs_classes
     WHERE professeur_id = $1 AND actif = true`,
    [account.professeur_id]
  );

  if (!classes || classes.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Élèves en alerte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">0</div>
            <p className="text-xs text-gray-500">Points &lt; 60</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Punitions en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">0</div>
            <p className="text-xs text-gray-500">À exécuter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Déductions cette semaine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">7 derniers jours</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classeIds = classes.map(c => c.classe_id);
  const classePlaceholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');

  // Récupérer les élèves des classes
  const eleves = await query<{ id: string }>(
    `SELECT id FROM eleves WHERE classe_id IN (${classePlaceholders}) AND actif = true`,
    classeIds
  );

  if (!eleves || eleves.length === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Élèves en alerte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">0</div>
            <p className="text-xs text-gray-500">Points &lt; 60</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Punitions en attente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">0</div>
            <p className="text-xs text-gray-500">À exécuter</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Déductions cette semaine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">7 derniers jours</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const eleveIds = eleves.map(e => e.id);
  const elevePlaceholders = eleveIds.map((_, i) => `$${i + 1}`).join(', ');

  // Élèves en alerte (points < 60)
  const countAlerteResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM solde_points_eleves
     WHERE eleve_id IN (${elevePlaceholders}) AND points_actuels < 60`,
    eleveIds
  );
  const countAlerte = Number(countAlerteResult?.count) || 0;

  // Punitions en attente
  const countPunitionsResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM punitions
     WHERE eleve_id IN (${elevePlaceholders}) AND statut = 'en_attente'`,
    eleveIds
  );
  const countPunitions = Number(countPunitionsResult?.count) || 0;

  // Déductions de la semaine
  const countDeductionsResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM deductions_points
     WHERE classe_id IN (${classePlaceholders}) AND date_deduction >= $${classeIds.length + 1}`,
    [...classeIds, weekAgoStr]
  );
  const countDeductions = Number(countDeductionsResult?.count) || 0;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Élèves en alerte
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-orange-600">{countAlerte}</div>
          <p className="text-xs text-gray-500">Points &lt; 60</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Punitions en attente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-red-600">{countPunitions}</div>
          <p className="text-xs text-gray-500">À exécuter</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Déductions cette semaine
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countDeductions}</div>
          <p className="text-xs text-gray-500">7 derniers jours</p>
        </CardContent>
      </Card>
    </div>
  );
}
