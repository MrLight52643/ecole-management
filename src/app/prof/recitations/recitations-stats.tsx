import { getCurrentAccount } from '@/lib/auth/actions';
import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default async function RecitationsStats() {
  const account = await getCurrentAccount();
  if (!account?.professeur_id) {
    return null;
  }

  const supabase = await createClient();

  // Date d'aujourd'hui
  const today = new Date().toISOString().split('T')[0];

  // Il y a 7 jours
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = weekAgo.toISOString().split('T')[0];

  // Il y a 30 jours
  const monthAgo = new Date();
  monthAgo.setDate(monthAgo.getDate() - 30);
  const monthAgoStr = monthAgo.toISOString().split('T')[0];

  // Récupérer les classes du professeur
  const { data: classesData } = await supabase
    .from('affectations_profs_classes')
    .select('classe_id')
    .eq('professeur_id', account.professeur_id)
    .eq('actif', true);

  const classes = classesData as Array<{ classe_id: string }> | null;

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

  // Récitations du jour
  const { count: countToday } = await supabase
    .from('recitations_coran')
    .select('*', { count: 'exact', head: true })
    .in('classe_id', classeIds)
    .eq('date_recitation', today);

  // Récitations de la semaine
  const { count: countWeek } = await supabase
    .from('recitations_coran')
    .select('*', { count: 'exact', head: true })
    .in('classe_id', classeIds)
    .gte('date_recitation', weekAgoStr);

  // Récitations du mois
  const { count: countMonth } = await supabase
    .from('recitations_coran')
    .select('*', { count: 'exact', head: true })
    .in('classe_id', classeIds)
    .gte('date_recitation', monthAgoStr);

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-gray-600">
            Récitations du jour
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{countToday || 0}</div>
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
          <div className="text-2xl font-bold">{countWeek || 0}</div>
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
          <div className="text-2xl font-bold">{countMonth || 0}</div>
          <p className="text-xs text-gray-500">30 derniers jours</p>
        </CardContent>
      </Card>
    </div>
  );
}
