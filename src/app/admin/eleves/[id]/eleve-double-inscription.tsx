'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Copy } from 'lucide-react';
import {
  inscrireEleveAutreFiliere,
  type OrgAvecGroupes,
  type FicheJumelle,
} from '@/lib/actions/transfert-filiere';
import { switchOrganisation } from '@/lib/actions/organisation-switcher';
import { FORMULES_PAR_FILIERE, getTypeFiliere } from './eleve-transfert-filiere';

interface EleveDoubleInscriptionProps {
  eleveId: string;
  organisationActuelleId: string | null;
  orgGroupes: OrgAvecGroupes[];
  ficheJumelle: FicheJumelle | null;
}

export function EleveDoubleInscription({
  eleveId,
  organisationActuelleId,
  orgGroupes,
  ficheJumelle,
}: EleveDoubleInscriptionProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const autresOrgs = orgGroupes.filter((o) => o.orgId !== organisationActuelleId);

  const [selectedOrgId, setSelectedOrgId] = useState<string>(autresOrgs[0]?.orgId ?? '');
  const [selectedFormule, setSelectedFormule] = useState<string>('');
  const [selectedClasseId, setSelectedClasseId] = useState<string>('non-affecte');

  const selectedOrg = autresOrgs.find((o) => o.orgId === selectedOrgId);
  const typeFiliere = selectedOrg ? getTypeFiliere(selectedOrg.orgNom) : null;
  const formulesDisponibles = typeFiliere ? FORMULES_PAR_FILIERE[typeFiliere] : [];

  const handleOrgChange = (orgId: string) => {
    setSelectedOrgId(orgId);
    setSelectedFormule('');
    setSelectedClasseId('non-affecte');
  };

  // La fiche jumelle est hors de la filière active : y basculer avant de l'ouvrir, sinon 404
  const ouvrirFicheJumelle = () => {
    if (!ficheJumelle) return;
    startTransition(async () => {
      const result = await switchOrganisation(ficheJumelle.orgId);
      if (result.success) {
        router.push(`/admin/eleves/${ficheJumelle.id}`);
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible de changer de filière',
          variant: 'destructive',
        });
      }
    });
  };

  const handleInscription = () => {
    if (!selectedOrgId || !selectedFormule) return;

    startTransition(async () => {
      const result = await inscrireEleveAutreFiliere(
        eleveId,
        selectedOrgId,
        selectedClasseId === 'non-affecte' ? null : selectedClasseId,
        selectedFormule
      );

      if (result.success) {
        toast({
          title: 'Double inscription effectuée',
          description: `L'élève est aussi inscrit en ${selectedOrg?.orgNom ?? 'autre filière'}.`,
        });
        router.refresh();
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible d\'effectuer la double inscription',
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Copy className="h-4 w-4" />
          Double inscription
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {ficheJumelle ? (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">
              Aussi inscrit en <Badge variant="outline">{ficheJumelle.orgNom}</Badge>
              {ficheJumelle.classeNom && (
                <Badge variant="secondary" className="ml-2">{ficheJumelle.classeNom}</Badge>
              )}
            </div>
            <Button variant="outline" className="w-full" onClick={ouvrirFicheJumelle} disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Voir la fiche dans l&apos;autre filière
            </Button>
          </div>
        ) : autresOrgs.length === 0 ? (
          <div className="text-sm text-muted-foreground">Aucune autre filière disponible.</div>
        ) : (
          <>
            <div className="text-sm text-muted-foreground">
              Crée une seconde fiche dans l&apos;autre filière, liée aux mêmes parents.
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="text-sm font-medium">Filière</div>
                <Select value={selectedOrgId} onValueChange={handleOrgChange} disabled={isPending}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une filière" />
                  </SelectTrigger>
                  <SelectContent>
                    {autresOrgs.map((org) => (
                      <SelectItem key={org.orgId} value={org.orgId}>
                        {org.orgNom}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <div className="text-sm font-medium">Formule</div>
                <Select
                  value={selectedFormule}
                  onValueChange={setSelectedFormule}
                  disabled={isPending || formulesDisponibles.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une formule" />
                  </SelectTrigger>
                  <SelectContent>
                    {formulesDisponibles.map((f) => (
                      <SelectItem key={f} value={f}>{f}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <div className="text-sm font-medium">Groupe</div>
                <Select
                  value={selectedClasseId}
                  onValueChange={setSelectedClasseId}
                  disabled={isPending || !selectedOrg}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un groupe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="non-affecte">
                      <span className="text-muted-foreground">Non affecté</span>
                    </SelectItem>
                    {selectedOrg?.groupes.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              onClick={handleInscription}
              disabled={!selectedFormule || isPending}
              className="w-full"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Inscription en cours...
                </>
              ) : (
                'Inscrire aussi dans cette filière'
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
