import { getAppelReunion } from '@/lib/actions/reunions';
import { getCurrentUserRole } from '@/lib/auth/actions';
import { AppelReunion } from '@/components/reunions/appel-reunion';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default async function VisioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, role] = await Promise.all([getAppelReunion(id), getCurrentUserRole()]);
  const retour = role === 'parent' ? '/parent/reunions' : '/prof/reunions';

  if (!result.success || !result.data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-gray-300">{result.error}</p>
        <Link href={retour}>
          <Button variant="secondary">Retour aux réunions</Button>
        </Link>
      </div>
    );
  }

  return <AppelReunion reunionId={id} appel={result.data} retour={retour} />;
}
