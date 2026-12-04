import { getCurrentAccount } from '@/lib/auth/actions';
import { query, queryOne } from '@/lib/db';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dateLocale } from '@/lib/utils/dates';

export default async function RecitationsStats() {
  const account = await getCurrentAccount();
  if (!account?.professeur_id) {
    return null;
  }

  // Date d'aujourd'hui
  const today = dateLocale();

  // Il y a 7 jours
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = dateLocale(weekAgo);

  // Il y a 30 jours
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const monthAgoStr = dateLocale(monthAgo);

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
              Récitations du jour
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">Aujourd&apos;hui</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Cette semaine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">7 derniers jours</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">
              Ce mois
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-gray-500">30 derniers jours</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classeIds = classes.map(c => c.classe_id);
  const placeholders = classeIds.map((_, i) => `$${i + 1}`).join(', ');

  // Récitations du jour
  const countTodayResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM recitations_coran
     WHERE classe_id IN (${placeholders}) AND type_seance = 'recitation' AND date_recitation = $${classeIds.length + 1}`,
    [...classeIds, today]
  );
  const countToday = Number(countTodayResult?.count) || 0;

  // Récitations de la semaine
  const countWeekResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM recitations_coran
     WHERE classe_id IN (${placeholders}) AND type_seance = 'recitation' AND date_recitation >= $${classeIds.length + 1}`,
    [...classeIds, weekAgoStr]
  );
  const countWeek = Number(countWeekResult?.count) || 0;

  // Récitations du mois
  const countMonthResult = await queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM recitations_coran
     WHERE classe_id IN (${placeholders}) AND type_seance = 'recitation' AND date_recitation >= $${classeIds.length + 1}`,
    [...classeIds, monthAgoStr]
  );
  const countMonth = Number(countMonthResult?.count) || 0;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Récitations du jour
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countToday}</div>
          <p className="text-xs text-gray-500">Aujourd&apos;hui</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Cette semaine
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countWeek}</div>
          <p className="text-xs text-gray-500">7 derniers jours</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Ce mois
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countMonth}</div>
          <p className="text-xs text-gray-500">30 derniers jours</p>
        </CardContent>
      </Card>
    </div>
  );
}
