'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fixAllOrphanProfs } from '@/lib/actions/fix-orphan-profs';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

export default function FixProfsPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; created?: number; fixed?: number; error?: string } | null>(null);

  const handleFix = async () => {
    setLoading(true);
    setResult(null);

    try {
      const res = await fixAllOrphanProfs();
      setResult(res);
    } catch (error) {
      setResult({
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>🔧 Réparation Professeurs Orphelins</CardTitle>
          <CardDescription>
            Cette action va créer les comptes manquants pour les professeurs sans accès
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <h3 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
              📋 Actions à effectuer :
            </h3>
            <ul className="list-disc list-inside text-sm text-yellow-800 dark:text-yellow-200 space-y-1">
              <li>Ajouter rôle "professeur" à Ali Mehedbhi (admin existant)</li>
              <li>Créer 8 comptes professeurs orphelins</li>
              <li>Générer mots de passe temporaires</li>
              <li>Envoyer emails avec identifiants</li>
            </ul>
          </div>

          <Button
            onClick={handleFix}
            disabled={loading}
            className="w-full"
            size="lg"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Réparation en cours...
              </>
            ) : (
              'Lancer la réparation'
            )}
          </Button>

          {result && (
            <Card className={result.success ? 'border-green-200 bg-green-50 dark:bg-green-900/20' : 'border-red-200 bg-red-50 dark:bg-red-900/20'}>
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  {result.success ? (
                    <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-6 w-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <h3 className={`font-semibold mb-2 ${result.success ? 'text-green-900 dark:text-green-100' : 'text-red-900 dark:text-red-100'}`}>
                      {result.success ? 'Réparation réussie !' : 'Erreur lors de la réparation'}
                    </h3>
                    {result.success && (
                      <div className="text-sm text-green-800 dark:text-green-200 space-y-1">
                        <p>✅ Comptes créés : {result.created || 0}</p>
                        <p>✅ Total réparés : {result.fixed || 0}</p>
                        <p className="mt-2 font-medium">📧 Les emails avec les identifiants ont été envoyés.</p>
                      </div>
                    )}
                    {result.error && (
                      <p className="text-sm text-red-800 dark:text-red-200">{result.error}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800 text-sm">
            <p className="text-blue-900 dark:text-blue-100">
              <strong>Note :</strong> Cette action peut être exécutée plusieurs fois sans problème.
              Les comptes déjà créés seront ignorés.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
