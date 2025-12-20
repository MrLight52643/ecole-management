'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { KeyRound, Mail, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface ResetPasswordSectionProps {
  userId: string;
  userEmail?: string;
  userName?: string;
}

export function ResetPasswordSection({ userId, userEmail, userName }: ResetPasswordSectionProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [customPassword, setCustomPassword] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [result, setResult] = useState<{
    type: 'success' | 'error';
    message: string;
    password?: string;
  } | null>(null);

  const handleAutoReset = async () => {
    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/admin-system/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          sendEmail: true,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setResult({
          type: 'success',
          message: data.emailSent
            ? `Nouveau mot de passe généré et envoyé par email à ${userEmail || 'l\'utilisateur'}`
            : `Nouveau mot de passe généré : ${data.newPassword}`,
          password: data.newPassword,
        });
      } else {
        setResult({
          type: 'error',
          message: data.error || 'Erreur lors de la réinitialisation',
        });
      }
    } catch (error) {
      setResult({
        type: 'error',
        message: 'Erreur lors de la réinitialisation du mot de passe',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualReset = async () => {
    if (!customPassword || customPassword.length < 8) {
      setResult({
        type: 'error',
        message: 'Le mot de passe doit contenir au moins 8 caractères',
      });
      return;
    }

    setIsLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/admin-system/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          customPassword,
          sendEmail,
        }),
      });

      const data = await response.json();

      if (data.success) {
        let message = 'Mot de passe modifié avec succès';
        if (sendEmail && data.emailSent) {
          message += ` et envoyé par email à ${userEmail || 'l\'utilisateur'}`;
        } else if (sendEmail && !data.emailSent) {
          message += ` (email non envoyé: ${data.emailError || 'erreur inconnue'})`;
        }

        setResult({
          type: 'success',
          message,
        });
        setCustomPassword('');
      } else {
        setResult({
          type: 'error',
          message: data.error || 'Erreur lors de la modification',
        });
      }
    } catch (error) {
      setResult({
        type: 'error',
        message: 'Erreur lors de la modification du mot de passe',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" />
          Réinitialisation du mot de passe
        </CardTitle>
        <CardDescription>
          Générez automatiquement un nouveau mot de passe ou définissez-en un manuellement
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Résultat */}
        {result && (
          <Alert variant={result.type === 'error' ? 'destructive' : 'default'}>
            {result.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>
              {result.message}
              {result.password && !result.message.includes(result.password) && (
                <div className="mt-2 p-2 bg-muted rounded font-mono text-sm">
                  {result.password}
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Génération automatique */}
        <div className="space-y-3">
          <div>
            <h4 className="font-medium mb-2">Génération automatique</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Génère un mot de passe sécurisé aléatoire et l'envoie par email à l'utilisateur
            </p>
          </div>
          <Button
            onClick={handleAutoReset}
            disabled={isLoading || !userEmail}
            className="w-full sm:w-auto"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Génération en cours...
              </>
            ) : (
              <>
                <Mail className="mr-2 h-4 w-4" />
                Générer et envoyer par email
              </>
            )}
          </Button>
          {!userEmail && (
            <p className="text-sm text-orange-600">
              Email non disponible pour cet utilisateur
            </p>
          )}
        </div>

        <div className="border-t pt-6">
          {/* Définition manuelle */}
          <div className="space-y-4">
            <div>
              <h4 className="font-medium mb-2">Définir manuellement</h4>
              <p className="text-sm text-muted-foreground">
                Choisissez un mot de passe personnalisé (min. 8 caractères)
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <Label htmlFor="custom-password">Nouveau mot de passe</Label>
                <Input
                  id="custom-password"
                  type="password"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Minimum 8 caractères"
                  disabled={isLoading}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="send-email"
                  checked={sendEmail}
                  onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                  disabled={isLoading || !userEmail}
                />
                <Label
                  htmlFor="send-email"
                  className="text-sm font-normal cursor-pointer"
                >
                  Envoyer le nouveau mot de passe par email
                </Label>
              </div>

              <Button
                onClick={handleManualReset}
                disabled={isLoading || !customPassword}
                variant="outline"
                className="w-full sm:w-auto"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Modification en cours...
                  </>
                ) : (
                  <>
                    <KeyRound className="mr-2 h-4 w-4" />
                    Définir ce mot de passe
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
