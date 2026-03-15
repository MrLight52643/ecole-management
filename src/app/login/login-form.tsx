'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { login, getCurrentUserRole } from '@/lib/auth/actions';
import { Eye, EyeOff } from 'lucide-react';
import { ForgotPasswordDialog } from '@/components/forgot-password-dialog';
import { logger } from '@/lib/utils/logger';

export function LoginForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    logger.log('🔐 [LOGIN FORM] Starting login...');
    const formStart = Date.now();

    startTransition(async () => {
      logger.log('🔐 [LOGIN FORM] Calling login action...');
      const loginStart = Date.now();
      const result = await login(email, password, rememberMe);
      logger.log(`⏱️  [LOGIN FORM] login() took ${Date.now() - loginStart}ms`);

      if (result.success) {
        logger.log('✅ [LOGIN FORM] Login successful, getting role...');

        // Récupérer le rôle et rediriger intelligemment
        const roleStart = Date.now();
        const role = await getCurrentUserRole();
        logger.log(`⏱️  [LOGIN FORM] getCurrentUserRole() took ${Date.now() - roleStart}ms - Role: ${role}`);

        // Déterminer l'URL de redirection selon le rôle
        let redirectUrl = '/admin/dashboard';

        if (role === 'admin_system') {
          logger.log('🔀 [LOGIN FORM] Redirecting to /admin-system');
          redirectUrl = '/admin-system';
        } else if (role === 'admin') {
          logger.log('🔀 [LOGIN FORM] Redirecting to /admin/dashboard');
          redirectUrl = '/admin/dashboard';
        } else if (role === 'professeur') {
          logger.log('🔀 [LOGIN FORM] Redirecting to /prof/dashboard');
          redirectUrl = '/prof/dashboard';
        } else if (role === 'parent') {
          logger.log('🔀 [LOGIN FORM] Redirecting to /parent/dashboard');
          redirectUrl = '/parent/dashboard';
        } else {
          logger.log('⚠️  [LOGIN FORM] No role, redirecting to /admin/dashboard by default');
          redirectUrl = '/admin/dashboard';
        }

        // Utiliser window.location.href pour forcer un rechargement complet
        // Cela garantit que les cookies Supabase sont synchronisés
        logger.log(`🔄 [LOGIN FORM] Hard redirect to ${redirectUrl}`);
        window.location.href = redirectUrl;

        logger.log(`✅ [LOGIN FORM] Total form submit took ${Date.now() - formStart}ms`);
      } else {
        logger.error('❌ [LOGIN FORM] Login failed:', result.error);
        setError(result.error || 'Erreur de connexion');
      }
    });
  };

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="admin@ecole.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          disabled={isPending}
          autoComplete="email"
        />
      </div>

<div className="space-y-2">
  <Label htmlFor="password">Mot de passe</Label>

  <div className="relative">
    <Input
      id="password"
      type={showPassword ? 'text' : 'password'}
      placeholder="••••••••"
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      required
      disabled={isPending}
      autoComplete="current-password"
      className="pr-10"
    />

    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
      tabIndex={-1}
    >
      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </div>
</div>


      <div className="flex items-center space-x-2">
        <input
          id="remember-me"
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          disabled={isPending}
          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
        />
        <Label htmlFor="remember-me" className="text-sm font-normal cursor-pointer">
          Rester connecté (7 jours)
        </Label>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={isPending}
      >
        {isPending ? 'Connexion...' : 'Se connecter'}
      </Button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowForgotPassword(true)}
          className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
        >
          Mot de passe oublié ?
        </button>
      </div>

      <div className="mt-4 pt-4 border-t text-center text-sm text-muted-foreground">
        <p>Pour créer un compte admin, contactez l'administrateur système.</p>
      </div>
    </form>

    <ForgotPasswordDialog
      open={showForgotPassword}
      onOpenChange={setShowForgotPassword}
    />
    </>
  );
}
