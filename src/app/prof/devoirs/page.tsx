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
import { getDevoirs } from '@/lib/actions/devoirs';
import { Plus, BookOpen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ProfDevoirsPage() {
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

    // Récupérer devoirs (RLS filtre automatiquement pour ne montrer que ceux du prof)
    const devoirsResult = await getDevoirs();
    if (devoirsResult.success) {
      setDevoirs(devoirsResult.data || []);
    }

    // Récupérer élèves et classes pour le formulaire
    const supabase = createClient();

    const { data: elevesData, error: elevesError } = await supabase
      .from('eleves')
      .select('id, nom, prenom, classe_id')
      .eq('actif', true)
      .order('nom');

    if (elevesError) {
      logger.error('Erreur récupération élèves (prof):', elevesError);
    } else {
      logger.log('Élèves récupérés (prof):', elevesData?.length || 0);
    }

    const { data: classesData, error: classesError } = await supabase
      .from('classes')
      .select('id, nom')
      .eq('actif', true)
      .order('nom');

    if (classesError) {
      logger.error('Erreur récupération classes (prof):', classesError);
    } else {
      logger.log('Classes récupérées (prof):', classesData?.length || 0);
    }

    setEleves(elevesData || []);
    setClasses(classesData || []);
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BookOpen className="h-8 w-8" />
            Mes devoirs
          </h1>
          <p className="text-muted-foreground mt-1">
            Gérer vos devoirs et suivre leur lecture
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nouveau devoir
        </Button>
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
