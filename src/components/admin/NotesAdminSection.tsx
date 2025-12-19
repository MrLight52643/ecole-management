'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trash2, Loader2 } from 'lucide-react';
import { creerNoteAdmin, getNotesEleve, supprimerNoteAdmin, type NoteAdminAvecAuteur } from '@/lib/actions/notes-admin';
import { formatDate } from '@/lib/utils/dates';

interface NotesAdminSectionProps {
  eleveId: string;
}

export function NotesAdminSection({ eleveId }: NotesAdminSectionProps) {
  const [notes, setNotes] = useState<NoteAdminAvecAuteur[]>([]);
  const [nouvelleNote, setNouvelleNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const chargerNotes = async () => {
    setLoading(true);
    const result = await getNotesEleve(eleveId);
    if (result.success && result.data) {
      setNotes(result.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    chargerNotes();
  }, [eleveId]);

  const handleAjouterNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nouvelleNote.trim()) return;

    setSubmitting(true);
    const result = await creerNoteAdmin({
      eleveId,
      contenu: nouvelleNote,
    });

    if (result.success) {
      setNouvelleNote('');
      await chargerNotes();
    } else {
      alert(result.error || 'Erreur lors de l\'ajout de la note');
    }
    setSubmitting(false);
  };

  const handleSupprimerNote = async (noteId: string) => {
    if (!confirm('Voulez-vous vraiment supprimer cette note ?')) return;

    const result = await supprimerNoteAdmin(noteId);
    if (result.success) {
      await chargerNotes();
    } else {
      alert(result.error || 'Erreur lors de la suppression');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes Privées Admin</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Formulaire d'ajout */}
        <form onSubmit={handleAjouterNote} className="space-y-3">
          <Textarea
            value={nouvelleNote}
            onChange={(e) => setNouvelleNote(e.target.value)}
            placeholder="Ajouter une note privée (visible uniquement par les admins)..."
            className="min-h-[100px]"
            disabled={submitting}
          />
          <Button type="submit" disabled={submitting || !nouvelleNote.trim()}>
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Ajout en cours...
              </>
            ) : (
              'Ajouter la note'
            )}
          </Button>
        </form>

        {/* Historique des notes */}
        <div className="space-y-3">
          <h4 className="font-semibold text-sm text-gray-700">Historique</h4>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : notes.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              Aucune note pour le moment
            </p>
          ) : (
            <div className="space-y-3">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="text-sm text-gray-900 whitespace-pre-wrap">
                        {note.contenu}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                        <span>
                          {note.admin
                            ? `${note.admin.prenom} ${note.admin.nom}`
                            : 'Admin'}
                        </span>
                        <span>•</span>
                        <span>{formatDate(note.created_at)}</span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSupprimerNote(note.id)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
