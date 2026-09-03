'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface ClasseCollapsibleProps {
  nom: string;
  nombreEleves: number;
  defaultOpen: boolean;
  children: React.ReactNode;
}

export function ClasseCollapsible({ nom, nombreEleves, defaultOpen, children }: ClasseCollapsibleProps) {
  const [isExpanded, setIsExpanded] = useState(defaultOpen);

  return (
    <Card>
      <CardHeader
        className="cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={(e) => {
                e.stopPropagation();
                setIsExpanded(!isExpanded);
              }}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
            <span>{nom}</span>
          </div>
          <Badge variant="secondary">
            {nombreEleves} élève{nombreEleves > 1 ? 's' : ''}
          </Badge>
        </CardTitle>
      </CardHeader>
      {isExpanded && <CardContent>{children}</CardContent>}
    </Card>
  );
}
