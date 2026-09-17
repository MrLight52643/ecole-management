import { getDevoirs } from '@/lib/actions/devoirs';
import DevoirsProfClient from './devoirs-prof-client';

// Revalidation automatique toutes les 10 secondes (comme les autres ecrans du Suivi)
export const revalidate = 10;

export default async function ProfDevoirsPage() {
  const devoirsResult = await getDevoirs();

  return (
    <DevoirsProfClient
      devoirs={devoirsResult.success ? devoirsResult.data || [] : []}
    />
  );
}
