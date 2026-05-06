'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { generateWhatsAppLink } from '@/lib/utils/whatsapp';
import { Send, MessageSquare, Bell, Copy, Check, Users, FileText } from 'lucide-react';
import type { ContactWhatsApp } from '@/app/api/notifications/broadcast/route';

type Filters = {
  inclure_eleves_actifs: boolean;
  inclure_eleves_anciens: boolean;
  filtre_groupe: 'tous' | 'avec_groupe' | 'sans_groupe';
  inclure_inscriptions: string[];
};

const INSCRIPTION_STATUTS = [
  { value: 'en_attente', label: 'En attente' },
  { value: 'contacte', label: 'Contacté' },
  { value: 'rdv_fixe', label: 'RDV fixé' },
  { value: 'valide', label: 'Validé' },
  { value: 'refuse', label: 'Refusé' },
];

type SendResult = {
  push: { sent: number; failed: number };
  whatsapp: {
    contacts_eleves: ContactWhatsApp[];
    contacts_inscriptions: ContactWhatsApp[];
    total: number;
  };
};

type PreviewResult = {
  stats: { eleves_cibles: number; contacts_whatsapp: number };
};

export function NotificationBroadcastForm() {
  const [titre, setTitre] = useState('');
  const [message, setMessage] = useState('');
  const [filters, setFilters] = useState<Filters>({
    inclure_eleves_actifs: false,
    inclure_eleves_anciens: false,
    filtre_groupe: 'tous',
    inclure_inscriptions: [],
  });

  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<SendResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [messageCopied, setMessageCopied] = useState(false);

  function toggleInscriptionStatut(statut: string) {
    setFilters((f) => ({
      ...f,
      inclure_inscriptions: f.inclure_inscriptions.includes(statut)
        ? f.inclure_inscriptions.filter((s) => s !== statut)
        : [...f.inclure_inscriptions, statut],
    }));
    setPreview(null);
  }

  async function handlePreview() {
    setError(null);
    setPreview(null);
    setPreviewing(true);
    try {
      const res = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titre, message: message || 'preview', preview: true, filters }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur serveur');
      setPreview(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSend() {
    if (!message.trim()) {
      setError('Le message est requis');
      return;
    }
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titre, message, preview: false, filters }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur serveur');
      setResult(data);
      setPreview(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function copyPhone(phone: string) {
    navigator.clipboard.writeText(phone);
    setCopiedPhone(phone);
    setTimeout(() => setCopiedPhone(null), 2000);
  }

  function copyMessage() {
    navigator.clipboard.writeText(message);
    setMessageCopied(true);
    setTimeout(() => setMessageCopied(false), 2000);
  }

  const hasTarget = filters.inclure_eleves_actifs || filters.inclure_eleves_anciens || filters.inclure_inscriptions.length > 0;
  const allContacts = result ? [...result.whatsapp.contacts_eleves, ...result.whatsapp.contacts_inscriptions] : [];

  return (
    <div className="space-y-6">
      {/* Message */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Message
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="titre">Titre (optionnel)</Label>
            <Input
              id="titre"
              placeholder="Message de l'école"
              value={titre}
              onChange={(e) => { setTitre(e.target.value); setPreview(null); }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="message">Message *</Label>
            <Textarea
              id="message"
              placeholder="Écrivez votre message ici..."
              rows={5}
              value={message}
              onChange={(e) => { setMessage(e.target.value); setPreview(null); }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Filtres */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Élèves */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4" />
              Élèves
              <span className="text-xs font-normal text-muted-foreground ml-1">Push + WhatsApp</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Statut</Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="eleves-actifs"
                  checked={filters.inclure_eleves_actifs}
                  onCheckedChange={(v) => {
                    setFilters((f) => ({ ...f, inclure_eleves_actifs: !!v }));
                    setPreview(null);
                  }}
                />
                <Label htmlFor="eleves-actifs">Actifs</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="eleves-anciens"
                  checked={filters.inclure_eleves_anciens}
                  onCheckedChange={(v) => {
                    setFilters((f) => ({ ...f, inclure_eleves_anciens: !!v }));
                    setPreview(null);
                  }}
                />
                <Label htmlFor="eleves-anciens">Anciens élèves</Label>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Groupe</Label>
              <div className="flex flex-col gap-1">
                {(['tous', 'avec_groupe', 'sans_groupe'] as const).map((val) => {
                  const labels = { tous: 'Tous', avec_groupe: 'Dans un groupe', sans_groupe: 'Sans groupe' };
                  return (
                    <label key={val} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="filtre_groupe"
                        value={val}
                        checked={filters.filtre_groupe === val}
                        onChange={() => {
                          setFilters((f) => ({ ...f, filtre_groupe: val }));
                          setPreview(null);
                        }}
                        className="accent-primary"
                      />
                      <span className="text-sm">{labels[val]}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Inscriptions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Inscriptions
              <span className="text-xs font-normal text-muted-foreground ml-1">WhatsApp uniquement</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {INSCRIPTION_STATUTS.map((s) => (
              <div key={s.value} className="flex items-center gap-2">
                <Checkbox
                  id={`insc-${s.value}`}
                  checked={filters.inclure_inscriptions.includes(s.value)}
                  onCheckedChange={() => toggleInscriptionStatut(s.value)}
                />
                <Label htmlFor={`insc-${s.value}`}>{s.label}</Label>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Erreur */}
      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div className="rounded-md bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800">
          <strong>{preview.stats.eleves_cibles}</strong> élève(s) ciblé(s) pour push —{' '}
          <strong>{preview.stats.contacts_whatsapp}</strong> numéro(s) WhatsApp disponibles
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={handlePreview}
          disabled={previewing || !hasTarget}
        >
          {previewing ? 'Calcul...' : 'Prévisualiser'}
        </Button>
        <Button
          onClick={handleSend}
          disabled={loading || !hasTarget || !message.trim()}
        >
          <Send className="h-4 w-4 mr-2" />
          {loading ? 'Envoi en cours...' : 'Envoyer'}
        </Button>
      </div>

      {/* Résultats */}
      {result && (
        <div className="space-y-4">
          {/* Push */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4 text-green-600" />
                Notifications push envoyées
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4 text-sm">
                <span className="text-green-700 font-medium">{result.push.sent} envoyées</span>
                {result.push.failed > 0 && (
                  <span className="text-destructive">{result.push.failed} échouées</span>
                )}
              </div>
            </CardContent>
          </Card>

          {/* WhatsApp */}
          {allContacts.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-green-500" />
                    WhatsApp — {allContacts.length} contact(s)
                  </CardTitle>
                  <Button variant="outline" size="sm" onClick={copyMessage}>
                    {messageCopied ? <Check className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                    Copier le message
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {allContacts.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium truncate">
                          {c.prenom} {c.nom}
                        </span>
                        <span className="text-muted-foreground shrink-0">{c.telephone}</span>
                        {c.source === 'inscription' && (
                          <Badge variant="outline" className="text-xs shrink-0">Inscription</Badge>
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyPhone(c.telephone)}
                        >
                          {copiedPhone === c.telephone ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-green-700 border-green-300 hover:bg-green-50"
                          onClick={() => window.open(generateWhatsAppLink(c.telephone, message), '_blank')}
                        >
                          WhatsApp
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
