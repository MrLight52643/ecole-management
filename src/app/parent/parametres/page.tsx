import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { Settings } from 'lucide-react';

export default function ParentParametresPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Paramètres</h1>
          <p className="mt-2 text-sm text-gray-600">
            Gérez vos paramètres personnels
          </p>
        </div>
      </div>

      {/* Section Changement de mot de passe */}
      <ChangePasswordForm />
    </div>
  );
}
