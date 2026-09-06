import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { getMesClasses, getElevesClasse } from '@/lib/actions/professeur';
import { Users, Eye, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { getProxiedImageUrl } from '@/lib/utils/image';
import { PhotoLightbox } from './[id]/photo-lightbox';
import { ClasseCollapsible } from './classe-collapsible';
import NoterRecitationButton from '../recitations/noter-recitation-button';
import DevoirRecitationDialog from '../recitations/devoir-recitation-dialog';

export default async function ProfElevesPage() {
  const classesResult = await getMesClasses();
  const mesClasses = classesResult.data || [];

  // Récupérer tous les élèves de toutes les classes
  const elevesPromises = mesClasses.map(async (classe) => {
    const result = await getElevesClasse(classe.id);
    return {
      classe,
      eleves: result.data || [],
    };
  });

  const classesAvecEleves = await Promise.all(elevesPromises);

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

  // Badge formule
  const getFormuleBadge = (formule: string) => {
    const colors: Record<string, string> = {
      'Coran Homme': 'bg-blue-100 text-blue-800',
      'Coran Femme': 'bg-pink-100 text-pink-800',
      'Coran Enfant': 'bg-green-100 text-green-800',
      'Arabe': 'bg-orange-100 text-orange-800',
    };

    return colors[formule] || 'bg-gray-100 text-gray-800';
  };

  const totalEleves = classesAvecEleves.reduce((sum, c) => sum + c.eleves.length, 0);

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Mes Élèves</h1>
        <p className="text-gray-600 mt-1">
          {totalEleves} élève{totalEleves > 1 ? 's' : ''} dans {mesClasses.length} classe{mesClasses.length > 1 ? 's' : ''}
        </p>
      </div>

      {/* Liste par classe */}
      {classesAvecEleves.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">
              Aucune classe affectée
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {classesAvecEleves.map(({ classe, eleves }) => (
            <ClasseCollapsible
              key={classe.id}
              nom={classe.nom}
              nombreEleves={eleves.length}
              defaultOpen={classesAvecEleves.length === 1}
            >
                {eleves.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">
                    Aucun élève dans cette classe
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-[#e5e7eb] bg-[#fafafa]">
                          <th className="text-left py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap w-16">
                            Photo
                          </th>
                          <th className="text-left py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap">
                            Élève
                          </th>
                          <th className="text-left py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap">
                            Âge
                          </th>
                          <th className="text-left py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap">
                            Formule
                          </th>
                          <th className="text-left py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap">
                            Téléphone
                          </th>
                          <th className="text-right py-3 px-[18px] font-semibold text-[12.5px] text-[#6b7280] whitespace-nowrap">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {eleves.map((eleve) => (
                          <tr key={eleve.id} className="border-b border-[#e5e7eb] hover:bg-[#f9fafb] transition-colors">
                            <td className="py-3 px-4">
                              <PhotoLightbox
                                src={getProxiedImageUrl(eleve.photo_url)}
                                alt={`${eleve.prenom} ${eleve.nom}`}
                                initiales={`${eleve.prenom?.[0] || ''}${eleve.nom?.[0] || ''}`}
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium">
                                {eleve.nom} {eleve.prenom}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-gray-600">
                                {getAge(eleve.date_naissance)} ans
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <Badge
                                variant="secondary"
                                className={getFormuleBadge(eleve.formule_inscription)}
                              >
                                {eleve.formule_inscription}
                              </Badge>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col gap-2">
                                {eleve.formule_inscription.toLowerCase().includes('enfant') ? (
                                  <>
                                    {/* Enfant : afficher téléphones des parents */}
                                    {eleve.telephone_tuteur && (
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-blue-600 text-xs">Papa:</span>
                                        <span className="text-sm font-mono">{eleve.telephone_tuteur}</span>
                                        <WhatsAppButton
                                          phoneNumber={eleve.telephone_tuteur}
                                          message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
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
                                          message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                                          variant="ghost"
                                          size="sm"
                                          showText={false}
                                          className="h-8 w-8 p-0"
                                        />
                                      </div>
                                    )}
                                    {!eleve.telephone_tuteur && !eleve.telephone_maman && (
                                      <span className="text-gray-400 text-sm">Non renseigné</span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    {/* Adulte : afficher son propre numéro */}
                                    {eleve.telephone_tuteur && (
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-gray-600 text-xs">Tél:</span>
                                        <span className="text-sm font-mono">{eleve.telephone_tuteur}</span>
                                        <WhatsAppButton
                                          phoneNumber={eleve.telephone_tuteur}
                                          message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom} ${eleve.nom},\n\nNous vous contactons au sujet de votre cours.\n\nCordialement,\nMosquée Omar`}
                                          variant="ghost"
                                          size="sm"
                                          showText={false}
                                          className="h-8 w-8 p-0"
                                        />
                                      </div>
                                    )}
                                    {!eleve.telephone_tuteur && (
                                      <span className="text-gray-400 text-sm">Non renseigné</span>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-2">
                                <NoterRecitationButton
                                  eleveId={eleve.id}
                                  eleveNom={`${eleve.prenom} ${eleve.nom}`}
                                  classeId={classe.id}
                                  classeNom={classe.nom}
                                  triggerVariant="row"
                                />
                                <DevoirRecitationDialog
                                  mode="create"
                                  eleveId={eleve.id}
                                  eleveNom={`${eleve.prenom} ${eleve.nom}`}
                                  classeId={classe.id}
                                  classeNom={classe.nom}
                                />
                                <Link href={`/prof/eleves/${eleve.id}`}>
                                  <Button variant="outline" size="sm">
                                    <Eye className="h-4 w-4 mr-2" />
                                    Voir
                                  </Button>
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </ClasseCollapsible>
          ))}
        </div>
      )}
    </div>
  );
}
