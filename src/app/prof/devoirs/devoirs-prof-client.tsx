'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { logger } from '@/lib/utils/logger';
import { DevoirForm } from '@/components/devoirs/devoir-form';
import { DevoirsList } from '@/components/devoirs/devoirs-list';
import { DevoirStatutsVus } from '@/components/devoirs/devoir-statuts-vus';
import { getElevesForDevoirs } from '@/lib/actions/eleves';
import { getClassesActives } from '@/lib/actions/groupes';
import { Plus } from 'lucide-react';

export default function DevoirsProfClient({ devoirs }: { devoirs: any[] }) {
  const router = useRouter();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingDevoir, setEditingDevoir] = useState<any>(null);
  const [viewingStatutsDevoir, setViewingStatutsDevoir] = useState<string | null>(null);

  // Cibles possibles d'un devoir : utiles au seul formulaire, donc chargees
  // a sa premiere ouverture plutot qu'au chargement de la page
  const [cibles, setCibles] = useState<{ eleves: any[]; classes: any[] } | null>(null);

  const chargerCibles = async () => {
    if (cibles) return;

    const [elevesResult, classesResult] = await Promise.all([
      getElevesForDevoirs(),
      getClassesActives(),
    ]);

    if (!elevesResult.success) {
      logger.error('Erreur récupération élèves (prof):', elevesResult.error);
    }
    if (!classesResult.success) {
      logger.error('Erreur récupération classes (prof):', classesResult.error);
    }

    setCibles({
      eleves: elevesResult.data || [],
      classes: classesResult.data || [],
    });
  };

  const ouvrirCreation = () => {
    chargerCibles();
    setShowCreateDialog(true);
  };

  const ouvrirEdition = (devoir: any) => {
    chargerCibles();
    setEditingDevoir(devoir);
  };

  return (
    <div className="container mx-auto py-8 px-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <p className="text-muted-foreground">
          Gérer vos devoirs et suivre leur lecture
        </p>
        <Button onClick={ouvrirCreation}>
          <Plus className="h-4 w-4 mr-2" />
          Nouveau devoir
        </Button>
      </div>

      {/* Liste des devoirs : deja rendue par le serveur, sans attente */}
      <DevoirsList
        devoirs={devoirs}
        onEdit={ouvrirEdition}
        onViewStatuts={(devoir) => setViewingStatutsDevoir(devoir.id)}
        onRefresh={() => router.refresh()}
      />

      {/* Dialog création */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Créer un nouveau devoir</DialogTitle>
          </DialogHeader>
          {cibles ? (
            <DevoirForm
              eleves={cibles.eleves}
              classes={cibles.classes}
              onSuccess={() => {
                setShowCreateDialog(false);
                router.refresh();
              }}
              onCancel={() => setShowCreateDialog(false)}
            />
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Chargement...
              </CardContent>
            </Card>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog édition */}
      <Dialog open={!!editingDevoir} onOpenChange={() => setEditingDevoir(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier le devoir</DialogTitle>
          </DialogHeader>
          {cibles ? (
            <DevoirForm
              devoir={editingDevoir}
              eleves={cibles.eleves}
              classes={cibles.classes}
              onSuccess={() => {
                setEditingDevoir(null);
                router.refresh();
              }}
              onCancel={() => setEditingDevoir(null)}
            />
          ) : (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Chargement...
              </CardContent>
            </Card>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog statuts vus */}
      <DevoirStatutsVus
        devoirId={viewingStatutsDevoir}
        isOpen={!!viewingStatutsDevoir}
        onClose={() => setViewingStatutsDevoir(null)}
        onValidationChange={() => router.refresh()}
      />
    </div>
  );
}
