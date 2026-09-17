import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bell, History } from 'lucide-react';
import { NotificationBroadcastForm } from './notification-broadcast-form';
import { CampagnesHistorique } from './campagnes-historique';

export const metadata = {
  title: 'Notifications | Admin',
};

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Diffusion de notifications</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Envoyez un message push aux parents ciblés, et suivez qui l&apos;a reçu.
        </p>
      </div>

      <Tabs defaultValue="envoyer" className="space-y-4">
        <TabsList>
          <TabsTrigger value="envoyer" className="flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Envoyer
          </TabsTrigger>
          <TabsTrigger value="historique" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Historique
          </TabsTrigger>
        </TabsList>

        <TabsContent value="envoyer">
          <NotificationBroadcastForm />
        </TabsContent>

        <TabsContent value="historique">
          <CampagnesHistorique />
        </TabsContent>
      </Tabs>
    </div>
  );
}
