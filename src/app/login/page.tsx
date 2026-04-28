import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LoginForm } from './login-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/lib/auth/auth';

export default async function LoginPage() {
  // Si déjà connecté, rediriger directement vers le dashboard
  // Exception : l'opérateur voit le formulaire (permet de se connecter en tant qu'autre utilisateur)
  const session = await auth();
  if (session?.user && !session.user.isOperateur) {
    const role = session.user.role;
    if (role === 'admin_system') redirect('/admin-system');
    if (role === 'admin') redirect('/admin/dashboard');
    if (role === 'professeur') redirect('/prof/dashboard');
    if (role === 'parent') redirect('/parent/dashboard');
    redirect('/admin/dashboard');
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <div className="w-full max-w-md space-y-4">
        <Link href="/">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Button>
        </Link>
        <Card className="w-full">
          <CardHeader className="space-y-4">
            <div className="flex justify-center">
              <Image
                src="/logo.png"
                alt="Logo"
                width={120}
                height={120}
                priority
                className="object-contain"
              />
            </div>
            <CardTitle className="text-2xl font-bold text-center">
              Connexion
            </CardTitle>
            <CardDescription className="text-center">
              Application de Gestion
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
