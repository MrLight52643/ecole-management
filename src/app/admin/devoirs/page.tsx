'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { SupprimerTousDevoirsButton } from '@/components/devoirs/supprimer-tous-devoirs-button';
import { getDevoirs } from '@/lib/actions/devoirs';
import { getElevesForDevoirs } from '@/lib/actions/eleves';
import { getClassesActives } from '@/lib/actions/groupes';
import { Plus, BookOpen } from 'lucide-react';

export default function AdminDevoirsPage() {
  const [devoirs, setDevoirs] = useState<any[]>([]);
  const [eleves, setEleves] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingDevoir, setEditingDevoir] = useState<any>(null);
  const [viewingStatutsDevoir, setViewingStatutsDevoir] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);

    // Récupérer devoirs
    const devoirsResult = await getDevoirs();
    if (devoirsResult.success) {
      setDevoirs(devoirsResult.data || []);
    }

    // Récupérer élèves via server action
    const elevesResult = await getElevesForDevoirs();
    if (elevesResult.success) {
      setEleves(elevesResult.data || []);
    } else {
      logger.error('Erreur récupération élèves:', elevesResult.error);
    }

    // Récupérer classes via server action
    const classesResult = await getClassesActives();
    if (classesResult.success) {
      setClasses(classesResult.data || []);
    } else {
      logger.error('Erreur récupération classes:', classesResult.error);
    }

    setLoading(false);
  };

  const handleCreateSuccess = () => {
    setShowCreateDialog(false);
    fetchData();
  };

  const handleEditSuccess = () => {
    setEditingDevoir(null);
    fetchData();
  };

  return (
    <div className="container mx-auto py-8 px-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BookOpen className="h-8 w-8" />
            Devoirs
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérer les devoirs et suivre leur lecture
          </p>
        </div>
        <div className="flex gap-2">
          <SupprimerTousDevoirsButton totalDevoirs={devoirs.length} onSuccess={fetchData} />
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nouveau devoir
          </Button>
        </div>
      </div>

      {/* Liste des devoirs */}
      {loading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Chargement...
          </CardContent>
        </Card>
      ) : (
        <DevoirsList
          devoirs={devoirs}
          onEdit={setEditingDevoir}
          onViewStatuts={(devoir) => setViewingStatutsDevoir(devoir.id)}
          onRefresh={fetchData}
        />
      )}

      {/* Dialog création */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Créer un nouveau devoir</DialogTitle>
          </DialogHeader>
          <DevoirForm
            eleves={eleves}
            classes={classes}
            onSuccess={handleCreateSuccess}
            onCancel={() => setShowCreateDialog(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog édition */}
      <Dialog open={!!editingDevoir} onOpenChange={() => setEditingDevoir(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Modifier le devoir</DialogTitle>
          </DialogHeader>
          <DevoirForm
            devoir={editingDevoir}
            eleves={eleves}
            classes={classes}
            onSuccess={handleEditSuccess}
            onCancel={() => setEditingDevoir(null)}
          />
        </DialogContent>
      </Dialog>

      {/* Dialog statuts vus */}
      <DevoirStatutsVus
        devoirId={viewingStatutsDevoir}
        isOpen={!!viewingStatutsDevoir}
        onClose={() => setViewingStatutsDevoir(null)}
      />
    </div>
  );
}
