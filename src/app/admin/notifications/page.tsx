import { NotificationBroadcastForm } from './notification-broadcast-form';

export const metadata = {
  title: 'Notifications | Admin',
};

export default function NotificationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Diffusion de notifications</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Envoyez un message push à tous les parents ciblés, et ouvrez WhatsApp pour chaque contact.
        </p>
      </div>
      <NotificationBroadcastForm />
    </div>
  );
}
