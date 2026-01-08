'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InlineEdit } from '@/components/ui/inline-edit';
import { updateEleve } from '@/lib/actions/eleves';
import { useToast } from '@/hooks/use-toast';
import type { Tables } from '@/types/database.types';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';

type Eleve = Tables<'eleves'>;

interface EleveEditableFieldsProps {
  eleve: Eleve;
}

export function EleveEditableFields({ eleve }: EleveEditableFieldsProps) {
  const { toast } = useToast();

  const handleUpdate = async (field: string, value: string) => {
    const result = await updateEleve(eleve.id, { [field]: value || null } as any);

    if (result.success) {
      toast({
        title: 'Mise à jour réussie',
        description: 'Les informations ont été mises à jour.',
      });
    } else {
      toast({
        title: 'Erreur',
        description: result.error || 'Impossible de mettre à jour.',
        variant: 'destructive',
      });
      throw new Error(result.error);
    }
  };

  return (
    <>
      {/* Tuteur */}
      <Card>
        <CardHeader>
          <CardTitle>Tuteur Légal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Prénom</div>
            <InlineEdit
              value={eleve.prenom_tuteur || ''}
              onSave={(val) => handleUpdate('prenom_tuteur', val)}
              placeholder="Prénom du tuteur"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Nom</div>
            <InlineEdit
              value={eleve.nom_tuteur || ''}
              onSave={(val) => handleUpdate('nom_tuteur', val)}
              placeholder="Nom du tuteur"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">Téléphone principal (Père)</div>
            <div className="flex items-center gap-2">
              <InlineEdit
                value={eleve.telephone_tuteur || ''}
                onSave={(val) => handleUpdate('telephone_tuteur', val)}
                placeholder="Téléphone"
                className="font-mono flex-1"
              />
              {eleve.telephone_tuteur && (
                <WhatsAppButton
                  phoneNumber={eleve.telephone_tuteur}
                  message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                  variant="outline"
                  size="sm"
                  showText={true}
                />
              )}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">Téléphone secondaire (Père)</div>
            <div className="flex items-center gap-2">
              <InlineEdit
                value={eleve.telephone_tuteur_2 || ''}
                onSave={(val) => handleUpdate('telephone_tuteur_2', val)}
                placeholder="Téléphone secondaire (optionnel)"
                className="font-mono flex-1"
              />
              {eleve.telephone_tuteur_2 && (
                <WhatsAppButton
                  phoneNumber={eleve.telephone_tuteur_2}
                  message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                  variant="outline"
                  size="sm"
                  showText={true}
                />
              )}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground mb-2">Téléphone maman</div>
            <div className="flex items-center gap-2">
              <InlineEdit
                value={eleve.telephone_maman || ''}
                onSave={(val) => handleUpdate('telephone_maman', val)}
                placeholder="Téléphone maman (optionnel)"
                className="font-mono flex-1"
              />
              {eleve.telephone_maman && (
                <WhatsAppButton
                  phoneNumber={eleve.telephone_maman}
                  message={`السلام عليكم ورحمة الله وبركاته ${eleve.prenom_tuteur} ${eleve.nom_tuteur},\n\nNous vous contactons concernant ${eleve.prenom} ${eleve.nom}.\n\nCordialement,\nMosquée Omar`}
                  variant="outline"
                  size="sm"
                  showText={true}
                />
              )}
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Email</div>
            <InlineEdit
              value={eleve.email_tuteur || ''}
              onSave={(val) => handleUpdate('email_tuteur', val)}
              placeholder="Email (optionnel)"
            />
          </div>

          {/* Préférences WhatsApp */}
          <div className="pt-3 border-t">
            <div className="text-sm font-medium text-muted-foreground mb-2">Numéros WhatsApp</div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    eleve.whatsapp_pere ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm text-gray-700">Inclure numéro père</span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`h-3 w-3 rounded-full ${
                    eleve.whatsapp_maman ? 'bg-green-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm text-gray-700">Inclure numéro mère</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Adresse */}
      <Card>
        <CardHeader>
          <CardTitle>Adresse</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Adresse complète</div>
            <InlineEdit
              value={eleve.adresse || ''}
              onSave={(val) => handleUpdate('adresse', val)}
              placeholder="Adresse"
              type="textarea"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Code postal</div>
            <InlineEdit
              value={eleve.code_postal || ''}
              onSave={(val) => handleUpdate('code_postal', val)}
              placeholder="Code postal"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Ville</div>
            <InlineEdit
              value={eleve.ville || ''}
              onSave={(val) => handleUpdate('ville', val)}
              placeholder="Ville"
            />
          </div>
        </CardContent>
      </Card>

      {/* Situation Familiale */}
      <Card>
        <CardHeader>
          <CardTitle>Situation Familiale</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Situation des parents</div>
            <InlineEdit
              value={eleve.situation_parents || ''}
              onSave={(val) => handleUpdate('situation_parents', val)}
              placeholder="Situation (optionnel)"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Nombre de frères et sœurs</div>
            <InlineEdit
              value={eleve.nombre_freres_soeurs?.toString() || '0'}
              onSave={(val) => handleUpdate('nombre_freres_soeurs', val)}
              type="number"
            />
          </div>
        </CardContent>
      </Card>

      {/* Informations Spécifiques */}
      <Card>
        <CardHeader>
          <CardTitle>Informations Spécifiques</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Handicap / Besoins spéciaux</div>
            <InlineEdit
              value={eleve.handicap || ''}
              onSave={(val) => handleUpdate('handicap', val)}
              placeholder="Aucun"
              type="textarea"
            />
          </div>

          <div>
            <div className="text-sm font-medium text-muted-foreground">Allergies</div>
            <InlineEdit
              value={eleve.allergies || ''}
              onSave={(val) => handleUpdate('allergies', val)}
              placeholder="Aucune"
              type="textarea"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${eleve.autorisation_sortie ? 'bg-green-500' : 'bg-gray-300'}`} />
              <span className="text-sm">Autorisation de sortie seul(e)</span>
            </div>

            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${eleve.autorisation_photo ? 'bg-green-500' : 'bg-gray-300'}`} />
              <span className="text-sm">Autorisation de prise de photos</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
