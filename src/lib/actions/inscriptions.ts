'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/database.types';
import { getCurrentUserOrganisationId } from '@/lib/helpers/organisation';
import { generateTemporaryPassword } from '@/lib/utils/password';
import { sendParentCredentials } from '@/lib/email/send-credentials';
import { sendEmail } from '@/lib/email/send-email';
import {
  confirmationInscriptionTemplate,
  inscriptionContacteeTemplate,
  rendezVousFixeTemplate,
  inscriptionRefuseeTemplate,
} from '@/lib/email/templates';

export type Inscription = Tables<'inscriptions'>;
export type InscriptionInsert = TablesInsert<'inscriptions'>;
export type InscriptionUpdate = TablesUpdate<'inscriptions'>;

export type ActionResult<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
};

/**
 * Récupère toutes les inscriptions
 */
export async function getInscriptions(): Promise<ActionResult<Inscription[]>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('inscriptions')
      .select('*')
      .order('created_at', { ascending: false });

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return { success: true, data: data || [] };
  } catch (error) {
    console.error('Erreur getInscriptions:', error);
    return {
      success: false,
      error: 'Impossible de récupérer les inscriptions',
    };
  }
}

/**
 * Récupère une inscription par son ID
 */
export async function getInscriptionById(
  id: string
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    let query = supabase
      .from('inscriptions')
      .select('*')
      .eq('id', id);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data, error } = await query.single();

    if (error) throw error;

    return { success: true, data };
  } catch (error) {
    console.error('Erreur getInscriptionById:', error);
    return {
      success: false,
      error: 'Inscription introuvable',
    };
  }
}

/**
 * Crée une nouvelle inscription (formulaire public)
 */
export async function createInscription(
  formData: Omit<InscriptionInsert, 'id' | 'created_at' | 'updated_at'>
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Déterminer l'organisation selon la formule
    let organisationId: string | null = null;

    // Récupérer les organisations
    const { data: organisations } = await supabase
      .from('organisations')
      .select('id, nom');

    if (organisations && organisations.length > 0) {
      const formule = formData.formule_inscription?.toLowerCase() || '';

      // Si formule contient "arabe" → Filière Arabe
      if (formule.includes('arabe')) {
        const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
        organisationId = orgArabe?.id || null;
      }
      // Sinon (Qoran, homme, femme, enfant) → Filière Qoran
      else {
        const orgQoran = organisations.find(o =>
          o.nom.toLowerCase().includes('qoran') || o.nom.toLowerCase().includes('coran')
        );
        organisationId = orgQoran?.id || null;
      }
    }

    // Toujours créer avec statut "en_attente"
    const dataToInsert: InscriptionInsert = {
      ...formData,
      statut: 'en_attente',
      organisation_id: organisationId || undefined,
      type_inscrit: 'enfant', // Marquer comme inscription enfant
    };

    const { data, error } = await supabase
      .from('inscriptions')
      .insert(dataToInsert)
      .select()
      .single();

    if (error) throw error;

    // Envoyer email de confirmation de réception
    if (formData.email_tuteur) {
      try {
        await sendEmail({
          to: formData.email_tuteur,
          subject: 'Confirmation de réception de votre inscription',
          html: confirmationInscriptionTemplate({
            parentName: `${formData.prenom_tuteur} ${formData.nom_tuteur}`,
            studentName: `${formData.prenom} ${formData.nom}`,
            formule: formData.formule_inscription || 'Non spécifiée',
          }),
        });
        console.log('✅ Email de confirmation envoyé');
      } catch (emailError) {
        console.error('❌ Erreur envoi email confirmation:', emailError);
        // Ne pas bloquer la création même si l'email échoue
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    console.error('Erreur createInscription:', error);
    return {
      success: false,
      error: "Erreur lors de l'enregistrement de l'inscription",
    };
  }
}

/**
 * Met à jour le statut d'une inscription
 */
export async function updateInscriptionStatut(
  id: string,
  statut: 'en_attente' | 'contacte' | 'rdv_fixe' | 'valide' | 'refuse',
  notes?: string,
  dateRdv?: string,
  raisonRefus?: string
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const { data: inscription } = await supabase
        .from('inscriptions')
        .select('organisation_id')
        .eq('id', id)
        .single();

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    const updateData: InscriptionUpdate = {
      statut,
      updated_at: new Date().toISOString(),
    };

    if (notes !== undefined) updateData.notes_admin = notes;
    if (dateRdv !== undefined) updateData.date_rdv = dateRdv;
    if (raisonRefus !== undefined) updateData.raison_refus = raisonRefus;

    const { data, error } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // Envoyer email selon le nouveau statut
    const inscriptionData = data as any;
    if (inscriptionData?.email_tuteur) {
      try {
        const parentName = `${inscriptionData.prenom_tuteur} ${inscriptionData.nom_tuteur}`;
        const studentName = `${inscriptionData.prenom} ${inscriptionData.nom}`;

        switch (statut) {
          case 'contacte':
            await sendEmail({
              to: inscriptionData.email_tuteur,
              subject: 'Votre inscription est en cours de traitement',
              html: inscriptionContacteeTemplate({
                parentName,
                studentName,
                notes,
              }),
            });
            console.log('✅ Email "contacté" envoyé');
            break;

          case 'rdv_fixe':
            if (dateRdv) {
              await sendEmail({
                to: inscriptionData.email_tuteur,
                subject: 'Votre rendez-vous est confirmé',
                html: rendezVousFixeTemplate({
                  parentName,
                  studentName,
                  dateRdv,
                  notes,
                }),
              });
              console.log('✅ Email "rendez-vous fixé" envoyé');
            }
            break;
        }
      } catch (emailError) {
        console.error('❌ Erreur envoi email changement statut:', emailError);
        // Ne pas bloquer si l'email échoue
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    console.error('Erreur updateInscriptionStatut:', error);
    return {
      success: false,
      error: 'Erreur lors de la mise à jour du statut',
    };
  }
}

/**
 * Valide une inscription et la convertit en élève actif
 */
export async function validerInscription(
  inscriptionId: string
): Promise<ActionResult<Tables<'eleves'>>> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // 1. Récupérer l'inscription
    let query = supabase
      .from('inscriptions')
      .select('*')
      .eq('id', inscriptionId);

    // Si l'utilisateur a une organisation, filtrer par celle-ci
    if (orgId !== undefined && orgId !== null) {
      query = query.eq('organisation_id', orgId);
    }

    const { data: inscription, error: fetchError } = await query.single();

    if (fetchError) throw fetchError;

    // 2. Créer automatiquement le compte parent si email fourni
    const inscriptionData = inscription as any;
    let parentAccountId: string | null = null;

    if (inscriptionData.email_tuteur) {
      try {
        // Vérifier si un compte existe déjà avec cet email
        const { data: existingUser } = await supabase.auth.admin.listUsers();
        const userExists = existingUser?.users?.some(
          (u) => u.email === inscriptionData.email_tuteur
        );

        if (!userExists) {
          // Générer mot de passe temporaire
          const tempPassword = generateTemporaryPassword();

          // Créer le compte Supabase Auth
          const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email: inscriptionData.email_tuteur,
            password: tempPassword,
            email_confirm: true, // Auto-confirmer l'email
          });

          if (authError) {
            console.error('Erreur création compte Auth:', authError);
            throw new Error(`Erreur création compte: ${authError.message}`);
          }

          if (!authData.user) {
            throw new Error('Compte créé mais utilisateur non retourné');
          }

          parentAccountId = authData.user.id;

          // Créer l'entrée parent_accounts
          const { error: parentAccountError } = await (supabase
            .from('parent_accounts') as any)
            .insert({
              id: authData.user.id,
              nom: inscriptionData.nom_tuteur,
              prenom: inscriptionData.prenom_tuteur,
              email: inscriptionData.email_tuteur,
              telephone: inscriptionData.telephone_tuteur,
              adresse: inscriptionData.adresse,
              ville: inscriptionData.ville,
              code_postal: inscriptionData.code_postal,
              actif: true,
              organisation_id: orgId || undefined,
            });

          if (parentAccountError) {
            console.error('Erreur création parent_accounts:', parentAccountError);
            // Supprimer le compte Auth créé
            await supabase.auth.admin.deleteUser(authData.user.id);
            throw new Error(`Erreur création parent: ${parentAccountError.message}`);
          }

          // Envoyer l'email avec les identifiants
          const parentName = `${inscriptionData.prenom_tuteur} ${inscriptionData.nom_tuteur}`;
          await sendParentCredentials(
            inscriptionData.email_tuteur,
            tempPassword,
            parentName
          );

          console.log(`✅ Compte parent créé pour ${inscriptionData.email_tuteur}`);
        } else {
          // Si le compte existe, récupérer son ID
          const existingParent = existingUser?.users?.find(
            (u) => u.email === inscriptionData.email_tuteur
          );
          parentAccountId = existingParent?.id || null;
          console.log(`ℹ️ Compte parent existe déjà pour ${inscriptionData.email_tuteur}`);
        }
      } catch (error) {
        console.error('Erreur lors de la création du compte parent:', error);
        // Ne pas bloquer la validation si la création du compte échoue
        // L'admin pourra le créer manuellement
      }
    }

    // 3. Créer l'élève
    const eleveData: TablesInsert<'eleves'> = {
      nom: inscriptionData.nom,
      prenom: inscriptionData.prenom,
      date_naissance: inscriptionData.date_naissance,
      lieu_naissance: inscriptionData.lieu_naissance,
      sexe: inscriptionData.sexe,
      nom_tuteur: inscriptionData.nom_tuteur,
      prenom_tuteur: inscriptionData.prenom_tuteur,
      telephone_tuteur: inscriptionData.telephone_tuteur,
      telephone_tuteur_2: inscriptionData.telephone_tuteur_2,
      email_tuteur: inscriptionData.email_tuteur,
      adresse: inscriptionData.adresse,
      code_postal: inscriptionData.code_postal,
      ville: inscriptionData.ville,
      situation_parents: inscriptionData.situation_parents,
      nombre_freres_soeurs: inscriptionData.nombre_freres_soeurs,
      handicap: inscriptionData.handicap,
      allergies: inscriptionData.allergies,
      autorisation_sortie: inscriptionData.autorisation_sortie,
      autorisation_photo: inscriptionData.autorisation_photo,
      formule_inscription: inscriptionData.formule_inscription,
      classe_id: inscriptionData.classe_id || null, // Utilise la classe si assignée lors de l'inscription
      photo_url: inscriptionData.photo_url || null, // Copie la photo uploadée lors de l'inscription
      organisation_id: orgId || undefined,
      actif: true,
      date_inscription: new Date().toISOString().split('T')[0],
    };

    const { data: eleve, error: createError } = await supabase
      .from('eleves')
      // @ts-expect-error - Types générés Supabase incomplets
      .insert(eleveData)
      .select()
      .single();

    if (createError) {
      console.error('Erreur création élève:', createError);
      throw new Error(`Erreur création élève: ${createError.message} (code: ${createError.code}, details: ${createError.details || 'N/A'})`);
    }

    // 4. Créer la liaison parent-élève si un compte parent a été créé
    if (parentAccountId) {
      try {
        const { error: liaisonError } = await (supabase
          .from('parent_eleves') as any)
          .insert({
            parent_account_id: parentAccountId,
            eleve_id: (eleve as any).id,
            lien_parente: 'Tuteur légal',
            actif: true,
            organisation_id: orgId || undefined,
          });

        if (liaisonError) {
          console.error('Erreur création liaison parent-élève:', liaisonError);
          // Ne pas bloquer si la liaison échoue
        } else {
          console.log(`✅ Liaison parent-élève créée`);
        }
      } catch (error) {
        console.error('Erreur lors de la création de la liaison:', error);
      }
    }

    // 5. Mettre à jour l'inscription (statut validé + lien vers élève + organisation)
    const { error: updateError } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'valide',
        eleve_id: (eleve as any).id,
        organisation_id: orgId || undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inscriptionId);

    if (updateError) {
      console.error('Erreur mise à jour inscription:', updateError);
      throw new Error(`Erreur mise à jour inscription: ${updateError.message} (code: ${updateError.code})`);
    }

    revalidatePath('/admin/inscriptions');
    revalidatePath('/admin/eleves');
    revalidatePath('/admin/prises-en-charge');
    revalidatePath('/admin/parents');

    return { success: true, data: eleve };
  } catch (error) {
    console.error('Erreur validerInscription:', error);
    return {
      success: false,
      error: "Erreur lors de la validation de l'inscription",
    };
  }
}

/**
 * Refuse une inscription
 */
export async function refuserInscription(
  inscriptionId: string,
  raison: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Récupérer l'organisation de l'utilisateur
    const orgId = await getCurrentUserOrganisationId();

    // Vérifier que l'inscription appartient à la même organisation
    if (orgId) {
      const { data: inscription } = await supabase
        .from('inscriptions')
        .select('organisation_id')
        .eq('id', inscriptionId)
        .single();

      if (inscription?.organisation_id !== orgId) {
        return { success: false, error: 'Inscription d\'une autre organisation' };
      }
    }

    // Récupérer les infos de l'inscription avant de la mettre à jour
    const { data: inscriptionInfo } = await supabase
      .from('inscriptions')
      .select('*')
      .eq('id', inscriptionId)
      .single();

    const { error } = await supabase
      .from('inscriptions')
      // @ts-expect-error - Types générés Supabase incomplets
      .update({
        statut: 'refuse',
        raison_refus: raison,
        updated_at: new Date().toISOString(),
      })
      .eq('id', inscriptionId);

    if (error) throw error;

    // Envoyer email de refus
    const inscData = inscriptionInfo as any;
    if (inscData?.email_tuteur) {
      try {
        await sendEmail({
          to: inscData.email_tuteur,
          subject: 'Réponse à votre demande d\'inscription',
          html: inscriptionRefuseeTemplate({
            parentName: `${inscData.prenom_tuteur} ${inscData.nom_tuteur}`,
            studentName: `${inscData.prenom} ${inscData.nom}`,
            raison,
          }),
        });
        console.log('✅ Email de refus envoyé');
      } catch (emailError) {
        console.error('❌ Erreur envoi email refus:', emailError);
        // Ne pas bloquer si l'email échoue
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true };
  } catch (error) {
    console.error('Erreur refuserInscription:', error);
    return {
      success: false,
      error: "Erreur lors du refus de l'inscription",
    };
  }
}

/**
 * Crée une nouvelle inscription adulte (formulaire public)
 * Adapté pour les adultes sans les champs tuteur/famille
 */
export async function createInscriptionAdulte(
  formData: {
    nom: string;
    prenom: string;
    date_naissance: string;
    lieu_naissance: string | null;
    sexe: 'M' | 'F';
    telephone_principal: string;
    email: string;
    adresse: string;
    code_postal: string | null;
    ville: string | null;
    situation_personnelle: string | null;
    handicap: string | null;
    allergies: string | null;
    autorisation_photo: boolean;
    besoin_prise_en_charge: boolean;
    accepte_prise_en_charge: boolean;
    formule_inscription: string;
    photo_url: string | null;
  }
): Promise<ActionResult<Inscription>> {
  try {
    const supabase = await createClient();

    // Déterminer l'organisation selon la formule
    let organisationId: string | null = null;

    const { data: organisations } = await supabase
      .from('organisations')
      .select('id, nom');

    if (organisations && organisations.length > 0) {
      const formule = formData.formule_inscription?.toLowerCase() || '';

      if (formule.includes('arabe')) {
        const orgArabe = organisations.find(o => o.nom.toLowerCase().includes('arabe'));
        organisationId = orgArabe?.id || null;
      } else {
        const orgQoran = organisations.find(o =>
          o.nom.toLowerCase().includes('qoran') || o.nom.toLowerCase().includes('coran')
        );
        organisationId = orgQoran?.id || null;
      }
    }

    // Mapper les champs adulte vers les champs BDD
    const dataToInsert: InscriptionInsert = {
      // Identité
      nom: formData.nom,
      prenom: formData.prenom,
      date_naissance: formData.date_naissance,
      lieu_naissance: formData.lieu_naissance,
      sexe: formData.sexe,

      // Coordonnées (mappées vers champs tuteur)
      telephone_tuteur: formData.telephone_principal,
      email_tuteur: formData.email,
      adresse: formData.adresse,
      code_postal: formData.code_postal,
      ville: formData.ville,

      // Situation personnelle (mappée vers situation_parents)
      situation_parents: formData.situation_personnelle,

      // Champs tuteur/famille = NULL pour adultes
      nom_tuteur: formData.nom, // Même nom que l'adulte pour cohérence
      prenom_tuteur: formData.prenom, // Même prénom
      telephone_maman: formData.telephone_principal, // Même tél pour cohérence
      telephone_tuteur_2: null,
      nombre_freres_soeurs: 0,
      autorisation_sortie: false, // N/A pour adultes

      // Informations spécifiques
      handicap: formData.handicap,
      allergies: formData.allergies,
      autorisation_photo: formData.autorisation_photo,
      besoin_prise_en_charge: formData.besoin_prise_en_charge,
      accepte_prise_en_charge: formData.accepte_prise_en_charge,

      // Formule et photo
      formule_inscription: formData.formule_inscription,
      photo_url: formData.photo_url,

      // Métadonnées
      statut: 'en_attente',
      organisation_id: organisationId || undefined,
      type_inscrit: 'adulte', // ← IMPORTANT : Marquer comme inscription adulte
    };

    const { data, error } = await supabase
      .from('inscriptions')
      .insert(dataToInsert)
      .select()
      .single();

    if (error) throw error;

    // Envoyer email de confirmation (avec le nom/prénom de l'adulte lui-même)
    if (formData.email) {
      try {
        await sendEmail({
          to: formData.email,
          subject: 'Confirmation de réception de votre inscription',
          html: confirmationInscriptionTemplate({
            parentName: `${formData.prenom} ${formData.nom}`,
            studentName: `${formData.prenom} ${formData.nom}`, // Même personne
            formule: formData.formule_inscription || 'Non spécifiée',
          }),
        });
        console.log('✅ Email de confirmation envoyé (adulte)');
      } catch (emailError) {
        console.error('❌ Erreur envoi email confirmation:', emailError);
      }
    }

    revalidatePath('/admin/inscriptions');

    return { success: true, data };
  } catch (error) {
    console.error('Erreur createInscriptionAdulte:', error);
    return {
      success: false,
      error: "Erreur lors de l'enregistrement de l'inscription adulte",
    };
  }
}
