import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getOperateurDashboardStats, getRecentActions } from '@/lib/actions/operateur';
import { Users, GraduationCap, ShieldAlert, FolderOpen, UserCheck, Clock } from 'lucide-react';

export default async function OperateurDashboardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const [stats, recent] = await Promise.all([
    getOperateurDashboardStats(),
    getRecentActions(),
  ]);

  const cards = [
    { label: 'Eleves actifs', value: stats.eleves, icon: GraduationCap, color: 'text-blue-600' },
    { label: 'Professeurs actifs', value: stats.profs, icon: Users, color: 'text-emerald-600' },
    { label: 'Admins', value: stats.admins, icon: ShieldAlert, color: 'text-red-600' },
    { label: 'Classes', value: stats.groupes, icon: FolderOpen, color: 'text-yellow-600' },
    { label: 'Liens Parents-Eleves', value: stats.parents, icon: UserCheck, color: 'text-purple-600' },
    { label: 'Inscriptions en attente', value: stats.inscriptionsEnAttente, icon: Clock, color: 'text-orange-600' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard Operateur</h1>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <card.icon className={`h-5 w-5 ${card.color}`} />
              <div>
                <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                <p className="text-xs text-gray-500">{card.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Dernieres inscriptions</h2>
        {recent.recentInscriptions.length === 0 ? (
          <p className="text-gray-500 text-sm">Aucune inscription recente</p>
        ) : (
          <div className="space-y-2">
            {recent.recentInscriptions.map((insc) => (
              <div
                key={insc.id}
                className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
              >
                <div>
                  <span className="text-gray-900 text-sm">
                    {insc.prenom} {insc.nom}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      insc.statut === 'en_attente'
                        ? 'bg-yellow-50 text-yellow-700'
                        : insc.statut === 'acceptee'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {insc.statut}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(insc.created_at).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
