import { ClipboardCheck } from 'lucide-react';
import { getMesEnfants } from '@/lib/actions/parent';
import { getResultatsControlesEleve } from '@/lib/actions/controles';
import ResultatsControles from '@/components/shared/resultats-controles';
import { getEleveOrganisationType } from '@/lib/helpers/organisation';
import BilansEleve from '@/components/bilans/bilans-eleve';
import { getVersionsBilanEleve } from '@/lib/actions/bilans';

export const dynamic = 'force-dynamic';

export default async function ParentResultatsPage() {
  const tousEnfants = (await getMesEnfants()).data || [];
  const types = await Promise.all(tousEnfants.map((enfant) => getEleveOrganisationType(enfant.id)));
  const enfants = tousEnfants.filter((_, i) => types[i] === 'coran');
  const arabe = tousEnfants.filter((_, i) => types[i] === 'arabe');
  const bilans = await Promise.all(arabe.map((enfant) => getVersionsBilanEleve(enfant.id)));
  const enfantsArabe = arabe.filter((_, i) => (bilans[i].data ?? []).length > 0);

  const resultats = await Promise.all(
    enfants.map((enfant) => getResultatsControlesEleve(enfant.id))
  );
  const enfantsAvecResultats = enfants.filter(
    (_, i) => (resultats[i].data ?? []).length > 0
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ClipboardCheck className="h-6 w-6" />
          Résultats
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Les résultats des contrôles et les bilans de vos enfants
        </p>
      </div>

      {enfantsAvecResultats.map((enfant) => (
        <div key={enfant.id} className="space-y-2">
          <h2 className="text-lg font-semibold">
            {enfant.prenom} {enfant.nom}
          </h2>
          <ResultatsControles eleveId={enfant.id} />
        </div>
      ))}

      {enfantsArabe.map((enfant) => (
        <div key={enfant.id} className="space-y-2">
          <h2 className="text-lg font-semibold">
            {enfant.prenom} {enfant.nom}
          </h2>
          <BilansEleve eleveId={enfant.id} accuseLecture />
        </div>
      ))}
    </div>
  );
}
