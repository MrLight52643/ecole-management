import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { vapidConfig, validateVapidConfig } from '@/lib/notifications/vapid';
import { logger } from '@/lib/utils/logger';

/**
 * Route de diagnostic pour vérifier la configuration des notifications push
 * GET /api/notifications/status
 *
 * Vérifie :
 * - Configuration VAPID (clés publique/privée)
 * - Subscriptions de l'utilisateur
 * - État du service worker
 */
export async function GET() {
  try {
    const supabase = await createClient();

    // 1. Vérifier l'authentification
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    const status: any = {
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV,
      checks: {},
    };

    // 2. Vérifier la configuration VAPID
    status.checks.vapid = {
      publicKeySet: !!vapidConfig.publicKey,
      publicKeyLength: vapidConfig.publicKey?.length || 0,
      privateKeySet: !!vapidConfig.privateKey,
      privateKeyLength: vapidConfig.privateKey?.length || 0,
      subjectSet: !!vapidConfig.subject,
      subject: vapidConfig.subject,
      isValid: validateVapidConfig(),
    };

    // Masquer les clés mais montrer leur présence
    if (vapidConfig.publicKey) {
      status.checks.vapid.publicKeyPreview =
        vapidConfig.publicKey.substring(0, 10) + '...' +
        vapidConfig.publicKey.substring(vapidConfig.publicKey.length - 10);
    }

    // 3. Vérifier l'utilisateur et ses subscriptions
    if (user) {
      status.user = {
        id: user.id,
        email: user.email,
        authenticated: true,
      };

      // Récupérer les subscriptions de l'utilisateur
      const { data: subscriptions, error: subError } = await supabase
        .from('notification_subscriptions')
        .select('id, endpoint, actif, device_info, created_at, updated_at')
        .eq('user_id', user.id);

      if (subError) {
        status.checks.subscriptions = {
          error: subError.message,
        };
      } else {
        status.checks.subscriptions = {
          total: subscriptions?.length || 0,
          active: subscriptions?.filter((s) => s.actif).length || 0,
          inactive: subscriptions?.filter((s) => !s.actif).length || 0,
          devices: subscriptions?.map((s) => ({
            id: s.id,
            actif: s.actif,
            endpoint: s.endpoint?.substring(0, 60) + '...',
            endpointType: s.endpoint?.includes('fcm.googleapis.com')
              ? 'FCM (Chrome/Android)'
              : s.endpoint?.includes('mozilla.com')
                ? 'Mozilla (Firefox)'
                : s.endpoint?.includes('windows.com')
                  ? 'WNS (Windows/Edge)'
                  : s.endpoint?.includes('apple.com')
                    ? 'APNs (Safari/iOS)'
                    : 'Autre',
            userAgent: (s.device_info as { userAgent?: string } | null)?.userAgent?.substring(0, 50) || 'Non renseigné',
            createdAt: s.created_at,
            updatedAt: s.updated_at,
          })),
        };
      }
    } else {
      status.user = {
        authenticated: false,
        error: authError?.message || 'Non connecté',
      };
      status.checks.subscriptions = {
        error: 'Authentification requise',
      };
    }

    // 4. Diagnostics et recommandations
    status.diagnostics = [];

    if (!status.checks.vapid.publicKeySet) {
      status.diagnostics.push({
        level: 'error',
        message: 'NEXT_PUBLIC_VAPID_PUBLIC_KEY non défini',
        fix: 'Ajouter la variable d\'environnement dans Vercel/production',
      });
    }

    if (!status.checks.vapid.privateKeySet) {
      status.diagnostics.push({
        level: 'error',
        message: 'VAPID_PRIVATE_KEY non défini',
        fix: 'Ajouter la variable d\'environnement dans Vercel/production',
      });
    }

    if (status.checks.vapid.publicKeyLength > 0 && status.checks.vapid.publicKeyLength < 80) {
      status.diagnostics.push({
        level: 'warning',
        message: 'La clé publique VAPID semble trop courte',
        fix: 'Régénérer les clés avec: node scripts/generate-vapid-keys.js',
      });
    }

    if (user && status.checks.subscriptions?.total === 0) {
      status.diagnostics.push({
        level: 'warning',
        message: 'Aucune subscription enregistrée pour cet utilisateur',
        fix: 'Cliquer sur le bouton de notification pour s\'abonner',
      });
    }

    if (user && status.checks.subscriptions?.active === 0 && status.checks.subscriptions?.total > 0) {
      status.diagnostics.push({
        level: 'warning',
        message: 'Toutes les subscriptions sont inactives',
        fix: 'Les subscriptions ont peut-être expiré. Se réabonner.',
      });
    }

    if (status.diagnostics.length === 0) {
      status.diagnostics.push({
        level: 'success',
        message: 'Configuration correcte',
      });
    }

    // 5. Résumé
    status.summary = {
      vapidConfigured: status.checks.vapid.isValid,
      userAuthenticated: !!user,
      hasActiveSubscription: (status.checks.subscriptions?.active || 0) > 0,
      ready: status.checks.vapid.isValid && !!user && (status.checks.subscriptions?.active || 0) > 0,
    };

    logger.log('📊 [Status Notif]', JSON.stringify(status, null, 2));

    return NextResponse.json(status);
  } catch (error) {
    logger.error('❌ [Status Notif] Erreur:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur inconnue',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
