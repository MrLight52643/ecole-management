'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { RefreshCw } from 'lucide-react';

export function SystemRefresh() {
  const router = useRouter();

  return (
    <Button
      onClick={() => router.refresh()}
      variant="outline"
      size="sm"
      className="border-gray-700 text-gray-400"
    >
      <RefreshCw className="h-4 w-4 mr-2" />
      Rafraichir
    </Button>
  );
}
