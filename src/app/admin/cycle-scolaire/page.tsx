import {
  getStatsCycleScolaire,
  getElevesAReincrire,
  getAnciensEleves,
  getElevesEnAttenteReinscription,
  getParametresSysteme,
} from '@/lib/actions/cycle-scolaire';
import { isPeriodeReinscription, isFinCycle } from '@/lib/utils/cycle-scolaire-helpers';
import { ElevesReincriptionTable } from './eleves-reinscription-table';
import { AnciensElevesTable } from './anciens-eleves-table';
import { ElevesEnAttenteTable } from './eleves-en-attente-table';
import { ActionsCycleScolaire } from './actions-cycle-scolaire';
import { ControleManuelPanel } from './controle-manuel-panel';
import { Calendar, Users, UserCheck, UserX, AlertCircle, TrendingUp, Clock } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default async function CycleScolairePage() {
  const [statsResult, elevesResult, anciensResult, enAttenteResult, parametresResult] = await Promise.all([
    getStatsCycleScolaire(),
    getElevesAReincrire(),
    getAnciensEleves(),
    getElevesEnAttenteReinscription(),
    getParametresSysteme(),
  ]);

  const stats = statsResult.success ? statsResult.data : null;
  const eleves = elevesResult.success ? elevesResult.data || [] : [];
  const anciens = anciensResult.success ? anciensResult.data || [] : [];
  const enAttente = enAttenteResult.success ? enAttenteResult.data || [] : [];
  const parametres = parametresResult.success ? parametresResult.data || [] : [];

  // Récupérer le statut de la période d'inscription
  const periodeParam = parametres.find((p: any) => p.cle === 'periode_inscription_active');
  const periodeInscriptionActive = periodeParam?.valeur === 'true';

  const periodeReinscription = isPeriodeReinscription();
  const finCycle = isFinCycle();

  return (
    <div className="space-y-6">

      {/* Panneau de contrôle manuel */}
      <ControleManuelPanel periodeInscriptionActive={periodeInscriptionActive} />

      {/* Alertes période */}
      {periodeReinscription && !periodeInscriptionActive && (
        <Alert className="border-blue-200 bg-blue-50">
          <Calendar className="h-4 w-4 text-blue-600" />
          <AlertTitle className="text-blue-900">Période de réinscription active</AlertTitle>
          <AlertDescription className="text-blue-800">
            Nous sommes dans la période de réinscription (mars-août). Cochez les élèves qui se réinscrivent pour l&apos;année prochaine.
          </AlertDescription>
        </Alert>
      )}

      {finCycle && (
        <Alert className="border-orange-200 bg-orange-50">
          <AlertCircle className="h-4 w-4 text-orange-600" />
          <AlertTitle className="text-orange-900">Fin du cycle scolaire</AlertTitle>
          <AlertDescription className="text-orange-800">
            Nous sommes en août. Pensez à archiver les élèves non réinscrits avant début septembre.
          </AlertDescription>
        </Alert>
      )}

      {/* Statistiques */}
      {stats && (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center justify-between">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-blue-900">{stats.total_actifs}</p>
                <p className="text-xs text-blue-700">Élèves actifs</p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-green-200 bg-green-50 p-4">
            <div className="flex items-center justify-between">
              <UserCheck className="h-8 w-8 text-green-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-green-900">{stats.reinscrits}</p>
                <p className="text-xs text-green-700">Réinscrits</p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
            <div className="flex items-center justify-between">
              <UserX className="h-8 w-8 text-orange-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-orange-900">{stats.non_reinscrits}</p>
                <p className="text-xs text-orange-700">Non réinscrits</p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <div className="flex items-center justify-between">
              <Clock className="h-8 w-8 text-red-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-red-900">{stats.en_attente_reinscription}</p>
                <p className="text-xs text-red-700">En attente réinsc.</p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
            <div className="flex items-center justify-between">
              <TrendingUp className="h-8 w-8 text-purple-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-purple-900">{stats.taux_reinscription}%</p>
                <p className="text-xs text-purple-700">Taux réinsc.</p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <div className="flex items-center justify-between">
              <Users className="h-8 w-8 text-gray-600" />
              <div className="text-right">
                <p className="text-2xl font-bold text-gray-900">{stats.anciens_eleves}</p>
                <p className="text-xs text-gray-700">Anciens élèves</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Actions administrateur */}
      <ActionsCycleScolaire
        periodeReinscription={periodeReinscription}
        finCycle={finCycle}
        nbElevesActifs={stats?.total_actifs ?? 0}
      />

      {/* Tabs: Élèves actifs / Anciens élèves */}
      <Tabs defaultValue="actifs" className="space-y-4">
        <TabsList>
          <TabsTrigger value="actifs">
            Élèves actifs ({eleves.length})
          </TabsTrigger>
          <TabsTrigger value="en-attente">
            En attente de réinscription ({enAttente.length})
          </TabsTrigger>
          <TabsTrigger value="anciens">
            Anciens élèves ({anciens.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="actifs" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Élèves actifs - Réinscriptions</h2>
            <p className="text-sm text-gray-600">
              Gérez le statut de réinscription pour l&apos;année scolaire suivante
            </p>
          </div>
          <ElevesReincriptionTable eleves={eleves} periodeReinscription={periodeReinscription} />
        </TabsContent>

        <TabsContent value="en-attente" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">En attente de réinscription</h2>
            <p className="text-sm text-gray-600">
              Élèves archivés par la nouvelle année. Réinscrivez-les pour les remettre dans leur groupe d&apos;origine.
            </p>
          </div>
          <ElevesEnAttenteTable eleves={enAttente} />
        </TabsContent>

        <TabsContent value="anciens" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Anciens élèves</h2>
            <p className="text-sm text-gray-600">
              Liste des élèves qui ne sont plus actifs. Vous pouvez les réactiver si nécessaire.
            </p>
          </div>
          <AnciensElevesTable anciens={anciens} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
