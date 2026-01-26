import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/auth';
import { queryOne, execute } from '@/lib/db';
import { logger } from '@/lib/utils/logger';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { professeurId, accountId, userId, nom, prenom, telephone } = body;

    logger.log('[update-professeur] Body reçu:', { professeurId, accountId, userId, nom, prenom, telephone });

    if (!nom || !prenom) {
      logger.error('[update-professeur] Erreur: nom ou prenom manquant');
      return NextResponse.json(
        { success: false, error: 'nom et prenom requis' },
        { status: 400 }
      );
    }

    if (!professeurId && !accountId) {
      logger.error('[update-professeur] Erreur: professeurId et accountId manquants');
      return NextResponse.json(
        { success: false, error: 'professeurId ou accountId requis' },
        { status: 400 }
      );
    }

    // Vérifier que l'utilisateur actuel est admin via NextAuth
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: 'Non authentifié' },
        { status: 401 }
      );
    }

    const account = await queryOne<{
      role: string;
      roles: string[] | null;
      active_role: string | null;
    }>(
      'SELECT role, roles, active_role FROM professeur_accounts WHERE user_id = $1',
      [session.user.id]
    );

    const isAdminSystem =
      account?.role === 'admin' ||
      account?.roles?.includes('admin') ||
      account?.active_role === 'admin';

    if (!isAdminSystem) {
      logger.error('[update-professeur] Accès refusé:', account);
      return NextResponse.json(
        { success: false, error: 'Accès réservé aux admin' },
        { status: 403 }
      );
    }

    logger.log('[update-professeur] Auth OK, professeurId:', professeurId);

    let data;

    if (professeurId) {
      // Mettre à jour le professeur existant
      data = await queryOne<{ id: string; nom: string; prenom: string; telephone: string | null }>(
        `UPDATE professeurs SET nom = $1, prenom = $2, telephone = $3, updated_at = NOW()
         WHERE id = $4 RETURNING id, nom, prenom, telephone`,
        [nom, prenom, telephone || null, professeurId]
      );
    } else {
      logger.log('[update-professeur] Création nouveau professeur pour userId:', userId);

      // Récupérer l'email depuis la table users
      let email = null;
      if (userId) {
        const user = await queryOne<{ email: string }>('SELECT email FROM users WHERE id = $1', [userId]);
        email = user?.email || null;
        logger.log('[update-professeur] Email récupéré depuis users:', email);
      }

      const emailToUse = email || `${prenom.toLowerCase()}.${nom.toLowerCase()}@temp.local`;
      logger.log('[update-professeur] Email à utiliser:', emailToUse);

      // Créer le nouveau professeur
      data = await queryOne<{ id: string; nom: string; prenom: string; telephone: string | null }>(
        `INSERT INTO professeurs (nom, prenom, email, telephone)
         VALUES ($1, $2, $3, $4)
         RETURNING id, nom, prenom, telephone`,
        [nom, prenom, emailToUse, telephone || null]
      );

      logger.log('[update-professeur] Résultat insertion:', data);

      // Mettre à jour le compte pour lier le professeur
      if (data && accountId) {
        logger.log('[update-professeur] Mise à jour professeur_id dans account:', accountId);
        await execute(
          'UPDATE professeur_accounts SET professeur_id = $1, updated_at = NOW() WHERE id = $2',
          [data.id, accountId]
        );
      }
    }

    return NextResponse.json({ success: true, data });
  } catch (error: any) {
    logger.error('[update-professeur] Erreur:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Erreur serveur' },
      { status: 500 }
    );
  }
}
