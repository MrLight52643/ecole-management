'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function BoutonImprimer() {
  return (
    <Button onClick={() => window.print()} className="print:hidden">
      <Printer className="h-4 w-4 mr-2" />
      Imprimer
    </Button>
  );
}
