'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ArrowRightLeft } from 'lucide-react';
import { transfererEleveFiliere, type OrgAvecGroupes } from '@/lib/actions/transfert-filiere';

export const FORMULES_PAR_FILIERE: Record<string, string[]> = {
  coran: ['Coran Homme', 'Coran Enfant', 'Coran Femme Semaine', 'Coran Femme Weekend'],
  arabe: ['Arabe Enfant', 'Arabe Adulte'],
};

export function getTypeFiliere(orgNom: string): 'coran' | 'arabe' | null {
  const nom = orgNom.toLowerCase();
  if (nom.includes('qoran') || nom.includes('coran')) return 'coran';
  if (nom.includes('arabe')) return 'arabe';
  return null;
}

interface EleveTransfertFiliereProps {
  eleveId: string;
  organisationActuelleId: string | null;
  formuleActuelle: string | null;
  classeActuelleId: string | null;
  orgGroupes: OrgAvecGroupes[];
}

export function EleveTransfertFiliere({
  eleveId,
  organisationActuelleId,
  formuleActuelle,
  classeActuelleId,
  orgGroupes,
}: EleveTransfertFiliereProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const orgActuelle = orgGroupes.find((o) => o.orgId === organisationActuelleId);

  const [selectedOrgId, setSelectedOrgId] = useState<string>(organisationActuelleId ?? '');
  const [selectedFormule, setSelectedFormule] = useState<string>(formuleActuelle ?? '');
  const [selectedClasseId, setSelectedClasseId] = useState<string>(classeActuelleId ?? 'non-affecte');

  const selectedOrg = orgGroupes.find((o) => o.orgId === selectedOrgId);
  const typeFiliere = selectedOrg ? getTypeFiliere(selectedOrg.orgNom) : null;
  const formulesDisponibles = typeFiliere ? FORMULES_PAR_FILIERE[typeFiliere] : [];

  const hasChanged =
    selectedOrgId !== (organisationActuelleId ?? '') ||
    selectedFormule !== (formuleActuelle ?? '') ||
    selectedClasseId !== (classeActuelleId ?? 'non-affecte');

  const handleOrgChange = (orgId: string) => {
    setSelectedOrgId(orgId);
    setSelectedFormule('');
    setSelectedClasseId('non-affecte');
  };

  const handleTransfert = () => {
    if (!selectedOrgId || !selectedFormule) return;

    startTransition(async () => {
      const result = await transfererEleveFiliere(
        eleveId,
        selectedOrgId,
        selectedClasseId === 'non-affecte' ? null : selectedClasseId,
        selectedFormule
      );

      if (result.success) {
        const changeDeFiliere = selectedOrgId !== organisationActuelleId;
        toast({
          title: 'Transfert effectué',
          description: changeDeFiliere
            ? `L'élève a été transféré vers ${selectedOrg?.orgNom ?? 'la nouvelle filière'}. Sa fiche est visible depuis cette filière.`
            : `L'élève a été transféré vers ${selectedOrg?.orgNom ?? 'la nouvelle filière'}.`,
        });
        // La fiche n'est plus dans la filière active : la recharger donnerait un 404
        if (changeDeFiliere) router.push('/admin/eleves');
      } else {
        toast({
          title: 'Erreur',
          description: result.error || 'Impossible d\'effectuer le transfert',
          variant: 'destructive',
        });
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRightLeft className="h-4 w-4" />
          Transfert de filière
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-muted-foreground">
          Filière actuelle :{' '}
          <Badge variant="outline">{orgActuelle?.orgNom ?? 'Non affectée'}</Badge>
          {formuleActuelle && (
            <Badge variant="secondary" className="ml-2">{formuleActuelle}</Badge>
          )}
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <div className="text-sm font-medium">Filière de destination</div>
            <Select value={selectedOrgId} onValueChange={handleOrgChange} disabled={isPending}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner une filière" />
              </SelectTrigger>
              <SelectContent>
                {orgGroupes.map((org) => (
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
          onClick={handleTransfert}
          disabled={!hasChanged || !selectedFormule || isPending}
          className="w-full"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Transfert en cours...
            </>
          ) : (
            'Transférer'
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
