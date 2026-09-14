'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { marquerPresences } from '@/lib/actions/professeur';
import { CheckCircle, XCircle, Clock, Save, ArrowLeft, Timer } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import Link from 'next/link';
import Image from 'next/image';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';

type Classe = Tables<'classes'>;
type Eleve = Tables<'eleves'>;
type StatutPresence = 'present' | 'absent' | 'retard' | null;

interface AppelInterfaceProps {
  classe: Classe;
  eleves: Eleve[];
  presencesInitiales: Map<string, 'present' | 'absent' | 'retard'>;
  justificationsInitiales: Set<string>;
  elevesMasquesInitiaux: Set<string>;
}

export default function AppelInterface({
  classe,
  eleves,
  presencesInitiales,
  justificationsInitiales,
  elevesMasquesInitiaux,
}: AppelInterfaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [presences, setPresences] = useState<Map<string, StatutPresence>>(
    new Map(presencesInitiales)
  );
  const [dureesRetard, setDureesRetard] = useState<Map<string, number>>(new Map());
  const [justifies, setJustifies] = useState<Set<string>>(new Set(justificationsInitiales));
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [afficherTous, setAfficherTous] = useState(false);

  // Élèves déjà traités (présents enregistrés, absences prévues validées) masqués par défaut
  const elevesAffiches = afficherTous
    ? eleves
    : eleves.filter((eleve) => !elevesMasquesInitiaux.has(eleve.id));

  // Calculer les statistiques
  const stats = {
    total: eleves.length,
    presents: Array.from(presences.values()).filter((s) => s === 'present').length,
    absents: Array.from(presences.values()).filter((s) => s === 'absent').length,
    retards: Array.from(presences.values()).filter((s) => s === 'retard').length,
    nonMarques: eleves.length - presences.size,
  };

  const handleStatutChange = (eleveId: string, statut: StatutPresence) => {
    setPresences((prev) => {
      const newMap = new Map(prev);
      if (statut === null) {
        newMap.delete(eleveId);
      } else {
        newMap.set(eleveId, statut);
      }
      return newMap;
    });

    if (statut !== 'absent') {
      setJustifies((prev) => {
        const newSet = new Set(prev);
        newSet.delete(eleveId);
        return newSet;
      });
    }
  };

  const handleJustifieChange = (eleveId: string, checked: boolean) => {
    setJustifies((prev) => {
      const newSet = new Set(prev);
      if (checked) {
        newSet.add(eleveId);
      } else {
        newSet.delete(eleveId);
      }
      return newSet;
    });
  };

  const handleSave = () => {
    // Vérifier que tous les élèves ont un statut
    if (presences.size < eleves.length) {
      setError('Veuillez marquer tous les élèves avant de valider');
      return;
    }

    setError(null);

    startTransition(async () => {
      const presencesArray = Array.from(presences.entries())
        .filter(([_, statut]) => statut !== null)
        .map(([eleveId, statut]) => ({
          eleveId,
          statut: statut as 'present' | 'absent' | 'retard',
          dureeRetard: statut === 'retard' ? dureesRetard.get(eleveId) : undefined,
          justifie: statut === 'absent' ? justifies.has(eleveId) : undefined,
        }));

      const result = await marquerPresences(classe.id, presencesArray);

      if (result.success) {
        setSuccess(true);
        setTimeout(() => {
          router.push('/prof/dashboard');
        }, 1500);
      } else {
        setError(result.error || 'Erreur lors de la sauvegarde');
      }
    });
  };

  // Calculer l'âge
  const getAge = (dateNaissance: string) => {
    const today = new Date();
    const birth = new Date(dateNaissance);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  return (
    <div className="space-y-4">
      {/* Header sticky */}
      <div className="sticky top-0 z-40 bg-background border-b border-border shadow-sm -mx-4 px-4 py-4">
        <div className="container mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Link href="/prof/appel">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Retour
                </Button>
              </Link>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{classe.nom}</h1>
                <p className="text-sm text-gray-600">
                  {new Date().toLocaleDateString('fr-FR', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Statistiques */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <div className="text-lg font-bold text-green-600">{stats.presents}</div>
              <div className="text-xs text-gray-600">Présents</div>
            </div>
            <div>
              <div className="text-lg font-bold text-red-600">{stats.absents}</div>
              <div className="text-xs text-gray-600">Absents</div>
            </div>
            <div>
              <div className="text-lg font-bold text-orange-600">{stats.retards}</div>
              <div className="text-xs text-gray-600">Retards</div>
            </div>
            <div>
              <div className="text-lg font-bold text-gray-600">{stats.nonMarques}</div>
              <div className="text-xs text-gray-600">Restants</div>
            </div>
          </div>

          {/* Afficher les élèves déjà traités */}
          {elevesMasquesInitiaux.size > 0 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <Switch
                id="afficher-tous"
                checked={afficherTous}
                onCheckedChange={setAfficherTous}
              />
              <Label htmlFor="afficher-tous" className="text-sm cursor-pointer">
                Afficher tous les élèves ({elevesMasquesInitiaux.size} masqué
                {elevesMasquesInitiaux.size > 1 ? 's' : ''})
              </Label>
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-3">
            <p className="text-red-800 text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {success && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="py-3">
            <p className="text-green-800 text-sm font-medium">
              ✓ Présences enregistrées avec succès !
            </p>
          </CardContent>
        </Card>
      )}

      {/* Liste des élèves */}
      <div className="space-y-3">
        {eleves.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-500">Aucun élève dans cette classe</p>
            </CardContent>
          </Card>
        ) : elevesAffiches.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-gray-500">Tous les élèves ont déjà été traités</p>
              <p className="text-sm text-gray-400 mt-1">
                Activez « Afficher tous les élèves » pour modifier l'appel
              </p>
            </CardContent>
          </Card>
        ) : (
          elevesAffiches.map((eleve) => {
            const statut = presences.get(eleve.id);

            return (
              <Card
                key={eleve.id}
                className={`border-2 transition-all ${
                  statut === 'present'
                    ? 'border-green-300 bg-green-50'
                    : statut === 'absent'
                    ? 'border-red-300 bg-red-50'
                    : statut === 'retard'
                    ? 'border-orange-300 bg-orange-50'
                    : 'border-gray-200'
                }`}
              >
                <CardContent className="p-4">
                  {/* Infos élève */}
                  <div className="mb-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-gray-200 bg-gray-100">
                          {eleve.photo_url ? (
                            <Image
                              src={getProxiedImageUrl(eleve.photo_url)}
                              alt={`${eleve.prenom} ${eleve.nom}`}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm font-medium text-gray-500">
                              {eleve.prenom?.[0]}{eleve.nom?.[0]}
                            </div>
                          )}
                        </div>
                        <h3 className="font-semibold text-lg truncate">
                          {eleve.prenom} {eleve.nom}
                        </h3>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {getAge(eleve.date_naissance)} ans
                      </Badge>
                    </div>
                  </div>

                  {/* Téléphones parents */}
                  {(eleve.telephone_tuteur || eleve.telephone_maman) && (
                    <div className="mb-3 flex flex-col gap-2 rounded-md border bg-gray-50 p-2">
                      {eleve.formule_inscription.toLowerCase().includes('enfant') ? (
                        <>
                          {eleve.telephone_tuteur && (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-blue-600 text-xs">Papa:</span>
                              <span className="text-sm font-mono">{eleve.telephone_tuteur}</span>
                              <WhatsAppButton
                                phoneNumber={eleve.telephone_tuteur}
                                variant="ghost"
                                size="sm"
                                showText={false}
                                className="h-8 w-8 p-0"
                              />
                            </div>
                          )}
                          {eleve.telephone_maman && (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-pink-600 text-xs">Maman:</span>
                              <span className="text-sm font-mono">{eleve.telephone_maman}</span>
                              <WhatsAppButton
                                phoneNumber={eleve.telephone_maman}
                                variant="ghost"
                                size="sm"
                                showText={false}
                                className="h-8 w-8 p-0"
                              />
                            </div>
                          )}
                        </>
                      ) : (
                        eleve.telephone_tuteur && (
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-gray-600 text-xs">Tél:</span>
                            <span className="text-sm font-mono">{eleve.telephone_tuteur}</span>
                            <WhatsAppButton
                              phoneNumber={eleve.telephone_tuteur}
                              variant="ghost"
                              size="sm"
                              showText={false}
                              className="h-8 w-8 p-0"
                            />
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {/* Boutons statut - Mobile-first: gros boutons tactiles */}
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      variant={statut === 'present' ? 'default' : 'outline'}
                      size="lg"
                      className={`h-16 ${
                        statut === 'present'
                          ? 'bg-green-600 hover:bg-green-700'
                          : 'hover:bg-green-50'
                      }`}
                      onClick={() =>
                        handleStatutChange(
                          eleve.id,
                          statut === 'present' ? null : 'present'
                        )
                      }
                      disabled={isPending}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <CheckCircle className="h-5 w-5" />
                        <span className="text-xs font-medium">Présent</span>
                      </div>
                    </Button>

                    <Button
                      variant={statut === 'absent' ? 'default' : 'outline'}
                      size="lg"
                      className={`h-16 ${
                        statut === 'absent'
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'hover:bg-red-50'
                      }`}
                      onClick={() =>
                        handleStatutChange(
                          eleve.id,
                          statut === 'absent' ? null : 'absent'
                        )
                      }
                      disabled={isPending}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <XCircle className="h-5 w-5" />
                        <span className="text-xs font-medium">Absent</span>
                      </div>
                    </Button>

                    <Button
                      variant={statut === 'retard' ? 'default' : 'outline'}
                      size="lg"
                      className={`h-16 ${
                        statut === 'retard'
                          ? 'bg-orange-600 hover:bg-orange-700'
                          : 'hover:bg-orange-50'
                      }`}
                      onClick={() =>
                        handleStatutChange(
                          eleve.id,
                          statut === 'retard' ? null : 'retard'
                        )
                      }
                      disabled={isPending}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <Clock className="h-5 w-5" />
                        <span className="text-xs font-medium">Retard</span>
                      </div>
                    </Button>
                  </div>

                  {/* Case justification rapide */}
                  {statut === 'absent' && (
                    <div className="mt-3 pt-3 border-t flex items-center gap-2">
                      <Checkbox
                        id={`justifie-${eleve.id}`}
                        checked={justifies.has(eleve.id)}
                        onCheckedChange={(checked) =>
                          handleJustifieChange(eleve.id, checked === true)
                        }
                        disabled={isPending}
                      />
                      <Label
                        htmlFor={`justifie-${eleve.id}`}
                        className="text-sm font-medium cursor-pointer"
                      >
                        Justifier cette absence
                      </Label>
                    </div>
                  )}

                  {/* Input durée retard */}
                  {statut === 'retard' && (
                    <div className="mt-3 pt-3 border-t">
                      <Label htmlFor={`duree-${eleve.id}`} className="text-sm font-medium flex items-center gap-2 mb-2">
                        <Timer className="h-4 w-4 text-orange-600" />
                        Durée du retard (minutes)
                      </Label>
                      <Input
                        id={`duree-${eleve.id}`}
                        type="number"
                        min="1"
                        max="120"
                        placeholder="Ex: 10"
                        value={dureesRetard.get(eleve.id) || ''}
                        onChange={(e) => {
                          const value = parseInt(e.target.value);
                          setDureesRetard((prev) => {
                            const newMap = new Map(prev);
                            if (value && value > 0) {
                              newMap.set(eleve.id, value);
                            } else {
                              newMap.delete(eleve.id);
                            }
                            return newMap;
                          });
                        }}
                        className="text-center text-lg font-semibold"
                      />
                      <p className="text-xs text-muted-foreground mt-1 text-center">
                        Minutes de retard enregistrées
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Bouton de validation fixe en bas */}
      {eleves.length > 0 && (
        <div className="mt-4 bg-card border-t border-border shadow-lg p-4">
          <div className="container mx-auto max-w-2xl">
            <Button
              className="w-full h-14 text-lg"
              size="lg"
              onClick={handleSave}
              disabled={isPending || success}
            >
              {isPending ? (
                'Enregistrement...'
              ) : success ? (
                <>✓ Enregistré</>
              ) : (
                <>
                  <Save className="h-5 w-5 mr-2" />
                  Valider l'appel ({stats.presents + stats.absents + stats.retards}/{stats.total})
                </>
              )}
            </Button>
            {stats.nonMarques > 0 && (
              <p className="text-center text-sm text-orange-600 mt-2">
                {stats.nonMarques} élève{stats.nonMarques > 1 ? 's' : ''} non marqué
                {stats.nonMarques > 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
