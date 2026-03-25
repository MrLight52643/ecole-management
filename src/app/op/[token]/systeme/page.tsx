import { notFound } from 'next/navigation';
import { requireOperateur } from '@/lib/auth/actions';
import { getSystemInfo, getDbInfo, getDockerStatus } from '@/lib/actions/operateur-systeme';
import { HardDrive, Cpu, Database, Container, Clock } from 'lucide-react';
import { SystemRefresh } from './system-refresh';

export default async function OperateurSystemePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (token !== process.env.OPERATOR_ROUTE_SECRET) notFound();

  const user = await requireOperateur();
  if (!user) notFound();

  const [system, db, docker] = await Promise.all([
    getSystemInfo(),
    getDbInfo(),
    getDockerStatus(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-100">Systeme</h1>
        <SystemRefresh />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Serveur */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <Cpu className="h-4 w-4" /> Serveur
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Uptime</span>
              <span className="text-gray-200">{system.uptime}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Node.js</span>
              <span className="text-gray-200">{system.nodeVersion}</span>
            </div>
          </div>
        </div>

        {/* Disque */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <HardDrive className="h-4 w-4" /> Disque
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Total</span>
              <span className="text-gray-200">{system.disk.total}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Utilise</span>
              <span className="text-gray-200">{system.disk.used} ({system.disk.usage})</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Disponible</span>
              <span className="text-gray-200">{system.disk.available}</span>
            </div>
          </div>
        </div>

        {/* Memoire */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <Clock className="h-4 w-4" /> Memoire
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Total</span>
              <span className="text-gray-200">{system.memory.total}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Utilise</span>
              <span className="text-gray-200">{system.memory.used}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Libre</span>
              <span className="text-gray-200">{system.memory.free}</span>
            </div>
          </div>
        </div>

        {/* Base de donnees */}
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <Database className="h-4 w-4" /> PostgreSQL
          </h2>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Version</span>
              <span className="text-gray-200">{db.version}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Taille</span>
              <span className="text-gray-200">{db.size}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Connexions actives</span>
              <span className="text-gray-200">{db.connections}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Docker containers */}
      {docker.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-medium text-gray-400 flex items-center gap-2">
            <Container className="h-4 w-4" /> Conteneurs Docker
          </h2>
          <div className="space-y-2">
            {docker.map((c, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-800 last:border-0">
                <span className="text-sm text-gray-200">{c.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-500">{c.ports}</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    c.status?.includes('Up')
                      ? 'bg-green-900/30 text-green-400'
                      : 'bg-red-900/30 text-red-400'
                  }`}>
                    {c.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
