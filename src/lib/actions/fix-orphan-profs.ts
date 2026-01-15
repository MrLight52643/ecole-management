'use server';

import { createClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/email/send-email';
import { logger } from '@/lib/utils/logger';

type OrphanProf = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
};

type ActionResult = {
  success: boolean;
  error?: string;
  created?: number;
  fixed?: number;
};

/**
 * Génère un mot de passe temporaire aléatoire
 */
function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let password = '';
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

/**
 * Répare Ali Mehedbhi : ajoute le rôle "professeur" à son compte admin existant
 */
export async function fixAliMehedbhi(): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Récupérer son account actuel
    const { data: account, error: fetchError } = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', '37812775-001f-446d-ac33-fb32bda09799')
      .maybeSingle();

    if (fetchError || !account) {
      return { success: false, error: 'Compte admin d\'Ali introuvable' };
    }

    // Récupérer l'ID du professeur Ali
    const { data: prof } = await supabase
      .from('professeurs')
      .select('id')
      .eq('email', 'mehedhbiali78@gmail.com')
      .maybeSingle();

    if (!prof) {
      return { success: false, error: 'Fiche professeur d\'Ali introuvable' };
    }

    // Mettre à jour son account pour ajouter le rôle professeur et lier au prof
    const newRoles = Array.from(new Set([...(account.roles || []), 'professeur']));

    const { error: updateError } = await supabase
      .from('professeur_accounts')
      .update({
        professeur_id: prof.id,
        roles: newRoles,
        active_role: 'admin', // Garde admin comme rôle actif
      })
      .eq('id', account.id);

    if (updateError) {
      return { success: false, error: `Erreur mise à jour: ${updateError.message}` };
    }

    logger.log('✅ Ali Mehedbhi: rôle professeur ajouté');
    return { success: true, fixed: 1 };

  } catch (error) {
    logger.error('❌ Erreur fixAliMehedbhi:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Crée les comptes auth.users + professeur_accounts pour les profs orphelins
 */
export async function createOrphanProfsAccounts(): Promise<ActionResult> {
  try {
    const supabase = await createClient();

    // Liste des profs orphelins (sans Ali Mehedbhi qui est déjà géré)
    const orphanProfs: OrphanProf[] = [
      { id: '5b1a7b6c-78dc-4996-8224-9e45393b3bfa', nom: 'BERRIRI', prenom: 'NOUR', email: 'Nourberriri25@icloud.com', telephone: null },
      { id: '8b9622ac-3366-4419-ac1f-25c70a478a71', nom: 'Ka', prenom: 'Amadou', email: 'amadou.bellot@gmail.com', telephone: null },
      { id: 'fc26effd-9391-432e-a388-ec9c304d93c1', nom: 'Elfad', prenom: 'Nouh', email: 'nouhelfad7@gmail.com', telephone: null },
      { id: '0ea4c7a5-f46e-4d94-b2e0-932b0d295bbe', nom: 'Abou Oumeyma', prenom: 'Abd-Allah', email: 'abi.pro@hotmail.com', telephone: null },
      { id: '01105120-3412-4a29-98eb-ca3daa761785', nom: 'Camara', prenom: 'Djibril', email: 'gibharoun@gmail.com', telephone: null },
      { id: '9df75f6f-bba2-4374-a72e-94ad6680ee05', nom: '.', prenom: 'Mualima', email: 'Aladjigsp@gmail.com', telephone: null },
      { id: '2d72fc22-6b70-45d7-b129-d3fe3c3d2284', nom: 'Fakret', prenom: 'Amar', email: 'firqanajia@hotmail.com', telephone: null },
      { id: 'e8809660-865d-4631-bff7-1ff73326d663', nom: 'Ka', prenom: 'Oumar', email: 'oka26989@gmail.com', telephone: '0675407025' },
    ];

    let created = 0;
    const results: { email: string; password?: string; error?: string }[] = [];

    for (const prof of orphanProfs) {
      try {
        // Générer mot de passe temporaire
        const tempPassword = generateTempPassword();

        // Créer le compte auth.users
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: prof.email,
          password: tempPassword,
          email_confirm: true, // Auto-confirmer l'email
          user_metadata: {
            nom: prof.nom,
            prenom: prof.prenom,
          },
        });

        if (authError || !authData.user) {
          logger.error(`❌ Erreur création user ${prof.email}:`, authError);
          results.push({ email: prof.email, error: authError?.message || 'Erreur inconnue' });
          continue;
        }

        logger.log(`✅ User créé: ${prof.email} (${authData.user.id})`);

        // Récupérer l'organisation (pour l'instant on prend la première)
        const { data: orgs } = await supabase
          .from('organisations')
          .select('id')
          .limit(1);

        const orgId = orgs?.[0]?.id || null;

        // Créer le professeur_accounts
        const { error: accountError } = await supabase
          .from('professeur_accounts')
          .insert({
            user_id: authData.user.id,
            professeur_id: prof.id,
            organisation_id: orgId,
            role: 'professeur',
            roles: ['professeur'],
            active_role: 'professeur',
            actif: true,
          });

        if (accountError) {
          logger.error(`❌ Erreur création account ${prof.email}:`, accountError);
          results.push({ email: prof.email, error: accountError.message });
          continue;
        }

        logger.log(`✅ Account créé pour: ${prof.email}`);

        // Envoyer email avec identifiants
        try {
          await sendEmail({
            to: prof.email,
            subject: 'Votre compte professeur - Mosquée Omar',
            html: `
              <h2>Bienvenue ${prof.prenom} ${prof.nom}</h2>
              <p>Votre compte professeur a été créé.</p>
              <p><strong>Email :</strong> ${prof.email}</p>
              <p><strong>Mot de passe temporaire :</strong> <code>${tempPassword}</code></p>
              <p><strong>Connexion :</strong> <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login">Se connecter</a></p>
              <p><em>Pensez à changer votre mot de passe dès votre première connexion.</em></p>
            `,
          });
          logger.log(`✅ Email envoyé à: ${prof.email}`);
        } catch (emailError) {
          logger.error(`⚠️ Erreur envoi email ${prof.email}:`, emailError);
          // Continue même si l'email échoue
        }

        results.push({ email: prof.email, password: tempPassword });
        created++;

      } catch (error) {
        logger.error(`❌ Erreur globale pour ${prof.email}:`, error);
        results.push({
          email: prof.email,
          error: error instanceof Error ? error.message : 'Erreur inconnue',
        });
      }
    }

    logger.log('📊 Résumé:', { total: orphanProfs.length, created, errors: results.filter(r => r.error).length });
    logger.log('📋 Détails:', results);

    return {
      success: true,
      created,
      error: results.filter(r => r.error).length > 0
        ? `${results.filter(r => r.error).length} erreurs (voir console)`
        : undefined,
    };

  } catch (error) {
    logger.error('❌ Erreur createOrphanProfsAccounts:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}

/**
 * Fonction principale pour réparer tous les profs orphelins
 */
export async function fixAllOrphanProfs(): Promise<ActionResult> {
  try {
    // 1. Réparer Ali Mehedbhi
    logger.log('🔧 Étape 1: Réparation Ali Mehedbhi...');
    const aliResult = await fixAliMehedbhi();

    if (!aliResult.success) {
      logger.error('❌ Échec réparation Ali:', aliResult.error);
    }

    // 2. Créer les comptes orphelins
    logger.log('🔧 Étape 2: Création comptes orphelins...');
    const orphansResult = await createOrphanProfsAccounts();

    return {
      success: true,
      created: orphansResult.created || 0,
      fixed: (aliResult.fixed || 0) + (orphansResult.created || 0),
      error: [aliResult.error, orphansResult.error].filter(Boolean).join('; ') || undefined,
    };

  } catch (error) {
    logger.error('❌ Erreur fixAllOrphanProfs:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erreur inconnue',
    };
  }
}
