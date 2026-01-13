'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { User, Users, ArrowRight } from 'lucide-react';

export function ChoixFormule() {
  return (
    <div className="grid gap-8 md:grid-cols-2 max-w-5xl mx-auto">
      {/* Inscription Enfant */}
      <Card className="border-2 hover:border-blue-500 transition-all hover:shadow-lg">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
            <Users className="h-8 w-8 text-blue-600" />
          </div>
          <div>
            <CardTitle className="text-2xl text-foreground">Inscription Enfant</CardTitle>
            <CardDescription className="text-base mt-2">
              Pour inscrire votre enfant aux cours de Coran ou d'Arabe
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm text-muted-foreground">
            <p className="flex items-start gap-2">
              <span className="text-blue-600 font-bold mt-0.5">•</span>
              <span>Cours adaptés aux enfants</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-600 font-bold mt-0.5">•</span>
              <span>Informations sur le tuteur légal requises</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-blue-600 font-bold mt-0.5">•</span>
              <span>Autorisations parentales nécessaires</span>
            </p>
          </div>
          <Link href="/inscription/enfant" className="block">
            <Button className="w-full bg-blue-600 hover:bg-blue-700" size="lg">
              Inscrire un enfant
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Inscription Adulte */}
      <Card className="border-2 hover:border-green-500 transition-all hover:shadow-lg">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <User className="h-8 w-8 text-green-600" />
          </div>
          <div>
            <CardTitle className="text-2xl text-foreground">Inscription Adulte</CardTitle>
            <CardDescription className="text-base mt-2">
              Pour vous inscrire personnellement aux cours
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 text-sm text-muted-foreground">
            <p className="flex items-start gap-2">
              <span className="text-green-600 font-bold mt-0.5">•</span>
              <span>Cours pour adultes (hommes et femmes)</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-green-600 font-bold mt-0.5">•</span>
              <span>Formulaire simplifié</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="text-green-600 font-bold mt-0.5">•</span>
              <span>Inscription en votre nom propre</span>
            </p>
          </div>
          <Link href="/inscription/adulte" className="block">
            <Button className="w-full bg-green-600 hover:bg-green-700" size="lg">
              M'inscrire en tant qu'adulte
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
