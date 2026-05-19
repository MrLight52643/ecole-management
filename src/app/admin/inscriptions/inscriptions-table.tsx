'use client';

import { useState } from 'react';
import { useUrlFilter } from '@/hooks/use-url-filter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Search, Eye, MessageCircle } from 'lucide-react';
import type { Tables } from '@/types/database.types';
import { InscriptionActions } from './inscription-actions';
import Link from 'next/link';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';

type Inscription = Tables<'inscriptions'>;

const STATUT_COLORS = {
  en_attente: 'bg-orange-100 text-orange-800 border-orange-300',
  contacte: 'bg-blue-100 text-blue-800 border-blue-300',
  rdv_fixe: 'bg-purple-100 text-purple-800 border-purple-300',
  valide: 'bg-green-100 text-green-800 border-green-300',
  refuse: 'bg-red-100 text-red-800 border-red-300',
};

const STATUT_LABELS = {
  en_attente: 'En attente',
  contacte: 'Contactée',
  rdv_fixe: 'RDV fixé',
  valide: 'Validée',
  refuse: 'Refusée',
};

const FORMULE_COLORS = {
  'Coran Homme': 'bg-blue-100 text-blue-800',
  'Coran Enfant': 'bg-green-100 text-green-800',
  'Coran Femme Semaine': 'bg-pink-100 text-pink-800',
  'Coran Femme Weekend': 'bg-pink-100 text-pink-800',
  'Arabe Enfant': 'bg-orange-100 text-orange-800',
  'Arabe Adulte': 'bg-orange-100 text-orange-800',
};

interface InscriptionsTableProps {
  inscriptions: Inscription[];
}

export function InscriptionsTable({ inscriptions }: InscriptionsTableProps) {
  const [searchQuery, setSearchQuery] = useUrlFilter('q', '');
  const [statutFilter, setStatutFilter] = useUrlFilter('statut', 'all');
  const [tri, setTri] = useUrlFilter<'alphabetique' | 'date_inscription'>('tri', 'alphabetique');

  // Filtrer les inscriptions
  const filteredInscriptions = inscriptions.filter((inscription) => {
    const matchesSearch =
      inscription.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inscription.prenom.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inscription.nom_tuteur.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inscription.telephone_tuteur.includes(searchQuery);

    const matchesStatut =
      statutFilter === 'all' || inscription.statut === statutFilter;

    return matchesSearch && matchesStatut;
  });

  // Trier les inscriptions
  const sortedInscriptions = [...filteredInscriptions].sort((a, b) => {
    if (tri === 'date_inscription') {
      return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
    }
    // alphabétique par défaut
    const nomA = (a.nom ?? '').toLowerCase();
    const nomB = (b.nom ?? '').toLowerCase();
    if (nomA !== nomB) return nomA.localeCompare(nomB, 'fr');
    return (a.prenom ?? '').toLowerCase().localeCompare((b.prenom ?? '').toLowerCase(), 'fr');
  });

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Rechercher par nom, tuteur, téléphone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <Select value={statutFilter} onValueChange={setStatutFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filtrer par statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="en_attente">En attente</SelectItem>
            <SelectItem value="contacte">Contactée</SelectItem>
            <SelectItem value="rdv_fixe">RDV fixé</SelectItem>
            <SelectItem value="valide">Validée</SelectItem>
            <SelectItem value="refuse">Refusée</SelectItem>
          </SelectContent>
        </Select>

        <Select value={tri} onValueChange={(v) => setTri(v as 'alphabetique' | 'date_inscription')}>
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue placeholder="Trier par" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alphabetique">Tri alphabétique</SelectItem>
            <SelectItem value="date_inscription">Ordre d&apos;inscription</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Compteur */}
      <div className="text-sm text-gray-600">
        {sortedInscriptions.length} inscription(s) sur {inscriptions.length}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#e5e7eb] overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Tuteur</TableHead>
              <TableHead>Téléphone</TableHead>
              <TableHead>Formule</TableHead>
              <TableHead>Date demande</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedInscriptions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                  Aucune inscription trouvée
                </TableCell>
              </TableRow>
            ) : (
              sortedInscriptions.map((inscription) => (
                <TableRow key={inscription.id}>
                  <TableCell className="font-medium">
                    {inscription.nom} {inscription.prenom}
                  </TableCell>
                  <TableCell>
                    {inscription.prenom_tuteur} {inscription.nom_tuteur}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">
                        {inscription.telephone_tuteur}
                      </span>
                      <WhatsAppButton
                        phoneNumber={inscription.telephone_tuteur}
                        message={`السلام عليكم ورحمة الله وبركاته ${inscription.prenom_tuteur} ${inscription.nom_tuteur},\n\nNous avons bien reçu votre demande d'inscription pour ${inscription.prenom} ${inscription.nom}.`}
                        variant="ghost"
                        size="sm"
                        showText={false}
                        className="h-8 w-8 p-0"
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        FORMULE_COLORS[
                          inscription.formule_inscription as keyof typeof FORMULE_COLORS
                        ]
                      }
                    >
                      {inscription.formule_inscription}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDate(inscription.created_at)}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        STATUT_COLORS[inscription.statut as keyof typeof STATUT_COLORS]
                      }
                    >
                      {STATUT_LABELS[inscription.statut as keyof typeof STATUT_LABELS]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link href={`/admin/inscriptions/${inscription.id}`}>
                        <Button variant="outline" size="sm">
                          <Eye className="mr-2 h-4 w-4" />
                          Voir
                        </Button>
                      </Link>
                      <InscriptionActions inscription={inscription} />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
