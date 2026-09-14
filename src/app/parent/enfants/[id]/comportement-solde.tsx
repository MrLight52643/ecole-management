'use client';

import { useState, useEffect } from 'react';
import { Shield, TrendingDown, AlertTriangle, Calendar } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { getSoldeEleve, getDeductionsEleve, getPunitionsEleve, type DeductionAvecDetails, type PunitionAvecDetails } from '@/lib/actions/comportement';

type Props = {
  eleveId: string;
};

export default function ComportementSolde({ eleveId }: Props) {
  const [solde, setSolde] = useState<number>(100);
  const [totalDeduit, setTotalDeduit] = useState<number>(0);
  const [deductions, setDeductions] = useState<DeductionAvecDetails[]>([]);
  const [punitions, setPunitions] = useState<PunitionAvecDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function chargerData() {
      setLoading(true);

      const [soldeResult, deductionsResult, punitionsResult] = await Promise.all([
        getSoldeEleve(eleveId),
        getDeductionsEleve(eleveId, { limit: 5 }),
        getPunitionsEleve(eleveId, { limit: 3 }),
      ]);

      setLoading(false);

      if (!soldeResult.success) {
        setError(soldeResult.error || 'Erreur de chargement');
        return;
      }

      if (soldeResult.data) {
        setSolde(soldeResult.data.points_actuels);
        setTotalDeduit(soldeResult.data.total_deduit);
      }

      if (deductionsResult.success && deductionsResult.data) {
        setDeductions(deductionsResult.data);
      }

      if (punitionsResult.success && punitionsResult.data) {
        setPunitions(punitionsResult.data);
      }
    }

    chargerData();
  }, [eleveId]);

  // Helper badge couleur
  const getSoldeBadgeColor = (points: number) => {
    if (points >= 90) return 'bg-green-100 text-green-800 border-green-300';
    if (points >= 80) return 'bg-blue-100 text-blue-800 border-blue-300';
    if (points >= 60) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    if (points >= 40) return 'bg-orange-100 text-orange-800 border-orange-300';
    return 'bg-red-100 text-red-800 border-red-300';
  };

  const getPunitionBadgeColor = (statut: string) => {
    if (statut === 'effectuee') return 'bg-gray-100 text-gray-800 border-gray-300';
    if (statut === 'annulee') return 'bg-green-100 text-green-800 border-green-300';
    return 'bg-orange-100 text-orange-800 border-orange-300';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Points de comportement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500">Chargement...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Points de comportement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-red-600">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Points de comportement
        </CardTitle>
        <CardDescription>
          Chaque élève démarre avec 100 points
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Solde actuel */}
        <div className="bg-gray-50 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-gray-700">Solde actuel</span>
            <Badge className={`text-lg px-4 py-2 ${getSoldeBadgeColor(solde)}`}>
              {solde} / 100 points
            </Badge>
          </div>
          <Progress value={solde} className="h-3" />
          <div className="flex items-center justify-between mt-2 text-xs text-gray-600">
            <span>Total déduit : {totalDeduit} points</span>
            <span>
              {solde >= 90 && 'Excellent comportement'}
              {solde >= 80 && solde < 90 && 'Bon comportement'}
              {solde >= 60 && solde < 80 && 'À surveiller'}
              {solde >= 40 && solde < 60 && 'Alerte comportement'}
              {solde < 40 && 'Situation critique'}
            </span>
          </div>
        </div>

        {/* Alerte si solde bas */}
        {solde < 60 && (
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-orange-900">
                  Attention au comportement
                </p>
                <p className="text-sm text-orange-800 mt-1">
                  {solde < 40 && 'Situation critique : Des mesures disciplinaires importantes sont en cours.'}
                  {solde >= 40 && solde < 60 && 'Le comportement nécessite une amélioration rapide pour éviter des sanctions supplémentaires.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Historique déductions */}
        {deductions.length > 0 && (
          <div>
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-red-500" />
              Dernières déductions
            </h4>
            <div className="space-y-3">
              {deductions.map((deduction, index) => (
                <div key={deduction.id}>
                  {index > 0 && <Separator className="my-2" />}
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 break-words">{deduction.motif}</p>
                      {deduction.remarque && (
                        <p className="text-sm text-gray-600 mt-1 break-words">{deduction.remarque}</p>
                      )}
                      <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(deduction.date_deduction).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </div>
                    </div>
                    {deduction.points_deduits > 0 ? (
                      <Badge className="bg-red-600 text-white hover:bg-red-700 ml-2 flex-shrink-0">
                        -{deduction.points_deduits} pts
                      </Badge>
                    ) : (
                      <Badge className="bg-green-600 text-white hover:bg-green-700 ml-2 flex-shrink-0">
                        +{Math.abs(deduction.points_deduits)} pts
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {deductions.length >= 5 && (
              <p className="text-xs text-gray-500 text-center mt-3">
                Affichage des 5 dernières déductions
              </p>
            )}
          </div>
        )}

        {/* Punitions */}
        {punitions.length > 0 && (
          <div>
            <Separator className="my-4" />
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              Punitions
            </h4>
            <div className="space-y-3">
              {punitions.map((punition) => (
                <div key={punition.id} className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <div className="flex items-start justify-between mb-2">
                    <Badge className={getPunitionBadgeColor(punition.statut)}>
                      {punition.statut === 'en_attente' && 'En attente'}
                      {punition.statut === 'effectuee' && 'Effectuée'}
                      {punition.statut === 'annulee' && 'Annulée'}
                    </Badge>
                    <Badge variant={punition.type_punition === 'grosse' ? 'destructive' : 'outline'}>
                      {punition.type_punition === 'grosse' ? 'Grosse punition' : 'Petite punition'}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-900 font-medium">{punition.description}</p>
                  <p className="text-xs text-gray-600 mt-1">
                    {punition.seuil_atteint > 0
                      ? `Seuil atteint : ${punition.seuil_atteint} points`
                      : punition.motif_deduction
                      ? `Suite à : ${punition.motif_deduction}`
                      : 'Suite à une récitation à refaire'}
                  </p>
                  {punition.date_execution && (
                    <p className="text-xs text-gray-500 mt-1">
                      Effectuée le {new Date(punition.date_execution).toLocaleDateString('fr-FR')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Info si aucune déduction */}
        {deductions.length === 0 && punitions.length === 0 && (
          <div className="text-center py-6">
            <Shield className="h-12 w-12 text-green-400 mx-auto mb-3" />
            <p className="text-green-700 font-medium">Excellent comportement !</p>
            <p className="text-sm text-gray-600 mt-1">
              Aucune déduction de points enregistrée
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
