import { notFound } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';
import { getJustificationsProf } from '@/lib/actions/justifications';
import { getCurrentUserOrganisationType } from '@/lib/helpers/organisation';
import { JustificationsProfClient } from './justifications-prof-client';

export default async function JustificationsProfPage() {
  const organisationType = await getCurrentUserOrganisationType();

  if (organisationType !== 'coran') {
    notFound();
  }

  const result = await getJustificationsProf();

  if (!result.success) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500" />
              <p className="text-lg font-medium">Erreur</p>
              <p className="text-sm text-gray-600">{result.error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-gray-600">
        Justifications d&apos;absence envoyées par les parents de vos classes. Votre décision est définitive.
      </p>

      <JustificationsProfClient justifications={result.data || []} />
    </div>
  );
}
