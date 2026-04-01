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
    { label: 'Eleves actifs', value: stats.eleves, icon: GraduationCap, color: 'text-blue-400' },
    { label: 'Professeurs actifs', value: stats.profs, icon: Users, color: 'text-green-400' },
    { label: 'Admins', value: stats.admins, icon: ShieldAlert, color: 'text-red-400' },
    { label: 'Classes', value: stats.groupes, icon: FolderOpen, color: 'text-yellow-400' },
    { label: 'Liens Parents-Eleves', value: stats.parents, icon: UserCheck, color: 'text-purple-400' },
    { label: 'Inscriptions en attente', value: stats.inscriptionsEnAttente, icon: Clock, color: 'text-orange-400' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-100">Dashboard Operateur</h1>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-gray-900 border border-gray-800 rounded-lg p-4"
          >
            <div className="flex items-center gap-3">
              <card.icon className={`h-5 w-5 ${card.color}`} />
              <div>
                <p className="text-2xl font-bold text-gray-100">{card.value}</p>
                <p className="text-xs text-gray-500">{card.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">Dernieres inscriptions</h2>
        {recent.recentInscriptions.length === 0 ? (
          <p className="text-gray-500 text-sm">Aucune inscription recente</p>
        ) : (
          <div className="space-y-2">
            {recent.recentInscriptions.map((insc) => (
              <div
                key={insc.id}
                className="flex items-center justify-between py-2 border-b border-gray-800 last:border-0"
              >
                <div>
                  <span className="text-gray-200 text-sm">
                    {insc.prenom} {insc.nom}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2 py-1 rounded ${
                      insc.statut === 'en_attente'
                        ? 'bg-yellow-900/30 text-yellow-400'
                        : insc.statut === 'acceptee'
                        ? 'bg-green-900/30 text-green-400'
                        : 'bg-red-900/30 text-red-400'
                    }`}
                  >
                    {insc.statut}
                  </span>
                  <span className="text-xs text-gray-600">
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
