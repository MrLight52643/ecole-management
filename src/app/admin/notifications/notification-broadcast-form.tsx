'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { WhatsAppButton } from '@/components/ui/whatsapp-button';
import { Send, MessageSquare, Bell, Copy, Check, Users, FileText, Target } from 'lucide-react';
import { getClassesActives } from '@/lib/actions/groupes';
import { getElevesForDevoirs } from '@/lib/actions/eleves';
import type { ContactWhatsApp } from '@/app/api/notifications/broadcast/route';

type Filters = {
  inclure_eleves_actifs: boolean;
  inclure_eleves_anciens: boolean;
  filtre_groupe: 'tous' | 'avec_groupe' | 'sans_groupe';
  inclure_inscriptions: string[];
  classe_ids: string[];
  eleve_ids: string[];
};

type Classe = { id: string; nom: string };
type EleveCible = { id: string; nom: string; prenom: string; classe_id: string | null; classe_nom: string | null };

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
  stats: {
    eleves_cibles: number;
    contacts_whatsapp: number;
    parents_joignables: number;
    parents_sans_appareil: number;
  };
};

export function NotificationBroadcastForm() {
  const [titre, setTitre] = useState('');
  const [message, setMessage] = useState('');
  const [filters, setFilters] = useState<Filters>({
    inclure_eleves_actifs: false,
    inclure_eleves_anciens: false,
    filtre_groupe: 'tous',
    inclure_inscriptions: [],
    classe_ids: [],
    eleve_ids: [],
  });

  const [classes, setClasses] = useState<Classe[]>([]);
  const [eleves, setEleves] = useState<EleveCible[]>([]);
  const [rechercheEleve, setRechercheEleve] = useState('');

  const [loading, setLoading] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<SendResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [messageCopied, setMessageCopied] = useState(false);

  useEffect(() => {
    Promise.all([getClassesActives(), getElevesForDevoirs()]).then(([classesResult, elevesResult]) => {
      if (classesResult.success) setClasses(classesResult.data || []);
      if (elevesResult.success) setEleves(elevesResult.data || []);
    });
  }, []);

  const elevesFiltres = useMemo(() => {
    const recherche = rechercheEleve.trim().toLowerCase();
    if (!recherche) return eleves;
    return eleves.filter((e) =>
      `${e.prenom} ${e.nom} ${e.classe_nom || ''}`.toLowerCase().includes(recherche)
    );
  }, [eleves, rechercheEleve]);

  function toggleClasse(classeId: string) {
    setFilters((f) => ({
      ...f,
      classe_ids: f.classe_ids.includes(classeId)
        ? f.classe_ids.filter((id) => id !== classeId)
        : [...f.classe_ids, classeId],
    }));
    setPreview(null);
  }

  function toggleEleve(eleveId: string) {
    setFilters((f) => ({
      ...f,
      eleve_ids: f.eleve_ids.includes(eleveId)
        ? f.eleve_ids.filter((id) => id !== eleveId)
        : [...f.eleve_ids, eleveId],
    }));
    setPreview(null);
  }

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

  const hasTarget =
    filters.inclure_eleves_actifs ||
    filters.inclure_eleves_anciens ||
    filters.inclure_inscriptions.length > 0 ||
    filters.classe_ids.length > 0 ||
    filters.eleve_ids.length > 0;
  const allContacts = result ? [...result.whatsapp.contacts_eleves, ...result.whatsapp.contacts_inscriptions] : [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Nouveau message
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Envoyé en notification push aux parents, et ouvre WhatsApp pour chaque contact.
            Les inscriptions n&apos;ont pas de compte parent : elles sont jointes par WhatsApp seulement.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Contenu */}
          <div className="space-y-4">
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
          </div>

          <Separator />

          {/* Destinataires */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">Destinataires</h3>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    Élèves
                  </Label>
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
                  <Label className="text-sm text-muted-foreground">Appartenance à un groupe</Label>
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
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  Inscriptions
                </Label>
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
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Target className="h-4 w-4" />
                  Groupes {filters.classe_ids.length > 0 && `(${filters.classe_ids.length} sélectionné(s))`}
                </Label>
                <div className="max-h-48 overflow-y-auto space-y-2 rounded-md border p-3">
                  {classes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aucun groupe actif</p>
                  ) : (
                    classes.map((classe) => (
                      <div key={classe.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`classe-${classe.id}`}
                          checked={filters.classe_ids.includes(classe.id)}
                          onCheckedChange={() => toggleClasse(classe.id)}
                        />
                        <Label htmlFor={`classe-${classe.id}`}>{classe.nom}</Label>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Target className="h-4 w-4" />
                  Élèves précis {filters.eleve_ids.length > 0 && `(${filters.eleve_ids.length} sélectionné(s))`}
                </Label>
                <Input
                  placeholder="Rechercher un élève..."
                  value={rechercheEleve}
                  onChange={(e) => setRechercheEleve(e.target.value)}
                />
                <div className="max-h-40 overflow-y-auto space-y-2 rounded-md border p-3">
                  {elevesFiltres.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aucun élève</p>
                  ) : (
                    elevesFiltres.map((eleve) => (
                      <div key={eleve.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`eleve-${eleve.id}`}
                          checked={filters.eleve_ids.includes(eleve.id)}
                          onCheckedChange={() => toggleEleve(eleve.id)}
                        />
                        <Label htmlFor={`eleve-${eleve.id}`} className="font-normal">
                          {eleve.prenom} {eleve.nom}
                          {eleve.classe_nom && (
                            <span className="text-muted-foreground"> — {eleve.classe_nom}</span>
                          )}
                        </Label>
                      </div>
                    ))
                  )}
                </div>
                {filters.eleve_ids.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Une sélection nominative remplace les filtres Élèves, Appartenance et Groupes.
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Erreur */}
      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div className="rounded-md bg-blue-50 border border-blue-200 px-4 py-3 text-sm text-blue-800">
          <strong>{preview.stats.eleves_cibles}</strong> élève(s) ciblé(s) —{' '}
          <strong>{preview.stats.parents_joignables}</strong> parent(s) joignable(s) par push,{' '}
          <strong>{preview.stats.parents_sans_appareil}</strong> sans appareil —{' '}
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
                        <WhatsAppButton
                          phoneNumber={c.telephone}
                          size="sm"
                          variant="outline"
                          className="text-green-700 border-green-300 hover:bg-green-50"
                        />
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
