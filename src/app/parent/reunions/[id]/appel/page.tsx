import { getAppelReunion } from '@/lib/actions/reunions';
import { AppelReunion } from '@/components/reunions/appel-reunion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default async function ParentAppelReunionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getAppelReunion(id);

  return (
    <div className="container mx-auto p-4 md:p-6">
      {result.success && result.data ? (
        <AppelReunion reunionId={id} appel={result.data} retour="/parent/reunions" />
      ) : (
        <Card>
          <CardContent className="space-y-4 py-12 text-center">
            <p className="text-gray-600">{result.error}</p>
            <Link href="/parent/reunions">
              <Button variant="outline">Retour aux réunions</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
