# 📋 Phase 6 - Interface Professeur - Plan Complet

**Date:** 2025-11-27
**Développeur:** James (Dev Agent) 💻
**Statut:** 🔵 PLANIFICATION COMPLÈTE

---

## 🎯 Objectifs Phase 6

Créer une interface complète pour les professeurs permettant:
1. **Appel ultra-rapide** (1 clic par élève)
2. **Modification post-appel** (corriger une erreur)
3. **Vue élèves** (informations limitées selon permissions)
4. **Dashboard professeur** (mes classes, statistiques)
5. **Système de rôles** (Admin/Prof/Parent dans Supabase)

---

## 📊 Architecture Technique

### 1. Système de Rôles

#### Table `professeur_accounts`
Nouvelle table pour lier auth.users aux professeurs existants:

```sql
CREATE TABLE professeur_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  professeur_id UUID NOT NULL REFERENCES professeurs(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'professeur' CHECK (role IN ('admin', 'professeur', 'parent')),
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id),
  UNIQUE(professeur_id)
);

-- Index pour performance
CREATE INDEX idx_professeur_accounts_user_id ON professeur_accounts(user_id);
CREATE INDEX idx_professeur_accounts_professeur_id ON professeur_accounts(professeur_id);
CREATE INDEX idx_professeur_accounts_role ON professeur_accounts(role);

-- Trigger updated_at
CREATE TRIGGER set_updated_at
BEFORE UPDATE ON professeur_accounts
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
```

#### RLS Policies Professeurs

**Table `presences`** - Professeurs peuvent:
- SELECT: Voir uniquement leurs classes
- INSERT: Créer présences pour leurs classes
- UPDATE: Modifier présences de leurs classes (même jour uniquement)

```sql
-- Professeurs voient uniquement leurs classes
CREATE POLICY "Professeurs voient leurs classes"
ON presences FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM affectations_profs_classes apc
    JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND apc.classe_id = presences.classe_id
      AND apc.actif = true
  )
);

-- Professeurs créent présences pour leurs classes
CREATE POLICY "Professeurs créent présences"
ON presences FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM affectations_profs_classes apc
    JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND apc.classe_id = presences.classe_id
      AND apc.actif = true
  )
);

-- Professeurs modifient présences du jour
CREATE POLICY "Professeurs modifient présences du jour"
ON presences FOR UPDATE
TO authenticated
USING (
  date = CURRENT_DATE AND
  EXISTS (
    SELECT 1 FROM affectations_profs_classes apc
    JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND apc.classe_id = presences.classe_id
      AND apc.actif = true
  )
);
```

**Table `eleves`** - Professeurs peuvent:
- SELECT: Voir uniquement élèves de leurs classes (infos limitées)
- UPDATE: Non autorisé (sauf si admin délègue permissions futures)

```sql
-- Professeurs voient élèves de leurs classes
CREATE POLICY "Professeurs voient leurs élèves"
ON eleves FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM affectations_profs_classes apc
    JOIN professeur_accounts pa ON pa.professeur_id = apc.professeur_id
    WHERE pa.user_id = auth.uid()
      AND apc.classe_id = eleves.classe_id
      AND apc.actif = true
  )
);
```

---

### 2. Routes & Navigation

#### Routes Professeur
```
/prof
├── /dashboard          # Dashboard prof (statistiques, mes classes)
├── /appel             # Interface appel mobile-first
│   └── /[classeId]    # Appel pour une classe spécifique
├── /eleves            # Liste élèves de mes classes
│   └── /[id]          # Détail élève (infos limitées)
└── /historique        # Historique mes appels
```

#### Middleware Protection
Mise à jour `/src/proxy.ts`:
- Routes `/admin/*` → Rôle "admin" requis
- Routes `/prof/*` → Rôle "professeur" requis
- Routes `/parent/*` → Rôle "parent" requis (Phase 7)

---

### 3. Composants & Pages

#### Dashboard Professeur (`/prof/dashboard`)
**Fichier:** `/src/app/prof/dashboard/page.tsx`

**Contenu:**
- Carte "Mes Classes" (liste classes affectées)
- Statistiques du jour (présences/absences/retards)
- Boutons rapides "Faire l'appel" par classe
- Historique récent (5 derniers appels)

---

#### Interface Appel Mobile-First (`/prof/appel`)
**Fichier:** `/src/app/prof/appel/page.tsx`

**Workflow:**
1. Sélection classe (si plusieurs)
2. Liste élèves avec 3 gros boutons par élève:
   - ✅ Présent (vert)
   - ❌ Absent (rouge)
   - ⏱️ Retard (orange)
3. Statut visuel immédiat (optimistic UI)
4. Bouton "Valider l'appel" en bas (sticky)

**Design Mobile-First:**
- Boutons tactiles 60px minimum
- Espacement 16px entre éléments
- Scroll liste élèves
- Barre sticky en haut (classe + date)
- Barre sticky en bas (validation)

---

#### Appel Classe Spécifique (`/prof/appel/[classeId]`)
**Fichier:** `/src/app/prof/appel/[classeId]/page.tsx`

**Fonctionnalités:**
- Récupération élèves de la classe
- Vérification présences déjà enregistrées (édition si existe)
- Marquage 1 clic par élève
- Sauvegarde automatique (debounce 500ms)
- Confirmation finale avant sortie

---

#### Liste Élèves Professeur (`/prof/eleves`)
**Fichier:** `/src/app/prof/eleves/page.tsx`

**Informations affichées (limitées):**
- Nom complet
- Âge
- Classe
- Formule
- Dernière présence
- Taux présence (%)

**Informations MASQUÉES:**
- Adresse tuteur
- Téléphones tuteur
- Email tuteur
- Situation familiale
- Handicap/allergies (sauf si nécessaire pour cours)

---

#### Détail Élève Professeur (`/prof/eleves/[id]`)
**Fichier:** `/src/app/prof/eleves/[id]/page.tsx`

**Cartes affichées:**
1. Identité (nom, âge, sexe)
2. Classe et formule
3. Historique présences (30 derniers jours)
4. Statistiques (taux présence, absences, retards)

**Pas d'accès à:**
- Modifier élève
- Voir infos tuteur complètes
- Désactiver élève

---

### 4. Actions Serveur

#### `/src/lib/actions/professeur.ts`
Nouvelles actions:

```typescript
// Récupère le professeur connecté
export async function getProfesseurActuel(): Promise<ActionResult<Professeur>>

// Récupère les classes du professeur
export async function getMesClasses(): Promise<ActionResult<Classe[]>>

// Récupère élèves d'une classe (prof only)
export async function getElevesClasse(classeId: string): Promise<ActionResult<Eleve[]>>

// Récupère présences du jour pour une classe
export async function getPresencesDuJour(classeId: string): Promise<ActionResult<Presence[]>>

// Marque présences multiples (appel complet)
export async function marquerPresences(
  classeId: string,
  presences: Array<{eleveId: string, statut: 'present' | 'absent' | 'retard'}>
): Promise<ActionResult>

// Modifie une présence du jour
export async function modifierPresence(
  presenceId: string,
  nouveauStatut: 'present' | 'absent' | 'retard'
): Promise<ActionResult>

// Statistiques prof (dashboard)
export async function getStatistiquesProfesseur(): Promise<ActionResult<StatsProfesseur>>
```

---

### 5. Composants UI

#### Header Professeur
**Fichier:** `/src/app/prof/prof-header.tsx`

**Contenu:**
- Logo école
- Menu navigation:
  - Dashboard
  - Faire l'appel
  - Mes élèves
- Nom professeur
- Bouton déconnexion

---

#### Bouton Statut Élève (Appel)
**Fichier:** `/src/app/prof/appel/statut-eleve-button.tsx`

**Props:**
- `eleveId: string`
- `nom: string`
- `statut: 'present' | 'absent' | 'retard' | null`
- `onChange: (statut) => void`

**Design:**
- Carte élève avec nom + âge
- 3 boutons côte à côte (33% width chacun)
- Highlight du statut actuel
- Feedback tactile (vibration mobile si supporté)

---

#### Carte Classe (Dashboard)
**Fichier:** `/src/app/prof/dashboard/classe-card.tsx`

**Props:**
- `classe: Classe`
- `nombreEleves: number`
- `dernierAppel: Date | null`

**Design:**
- Nom classe
- Nombre élèves
- Horaires
- Badge jours semaine
- Bouton "Faire l'appel"

---

## 🔐 Sécurité

### Vérifications Middleware
```typescript
// /src/lib/auth/actions.ts
export async function getCurrentUserRole(): Promise<'admin' | 'professeur' | 'parent' | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: account } = await supabase
    .from('professeur_accounts')
    .select('role')
    .eq('user_id', user.id)
    .eq('actif', true)
    .single();

  return account?.role ?? null;
}

export async function requireRole(allowedRoles: string[]) {
  const role = await getCurrentUserRole();
  if (!role || !allowedRoles.includes(role)) {
    redirect('/login');
  }
  return role;
}
```

---

## 📱 Design Mobile-First

### Principes
1. **Touch-friendly**: Boutons ≥ 60px
2. **Scroll vertical**: Pas de scroll horizontal
3. **Feedback immédiat**: Optimistic UI
4. **Offline-ready**: Cache local (Phase 7)
5. **Performance**: Chargement < 2s sur 3G

### Breakpoints
- Mobile: 320px - 767px (design principal)
- Tablet: 768px - 1023px
- Desktop: 1024px+ (bonus)

---

## 🧪 Tests

### Tests Manuels Requis
1. ✅ Créer compte professeur
2. ✅ Se connecter en tant que prof
3. ✅ Voir dashboard prof
4. ✅ Accéder à une classe
5. ✅ Marquer présences (3 statuts)
6. ✅ Modifier une présence
7. ✅ Voir liste élèves
8. ✅ Voir détail élève
9. ✅ Vérifier permissions (pas accès admin)
10. ✅ Tester sur mobile réel

---

## 📊 Ordre d'Implémentation

### Étape 1: Base de Données (30 min)
- [x] Créer migration `professeur_accounts`
- [x] Appliquer RLS policies professeurs
- [x] Créer fonction `getCurrentUserRole()`

### Étape 2: Système Rôles (1h)
- [ ] Modifier `/src/lib/auth/actions.ts`
- [ ] Créer script création compte professeur
- [ ] Tester authentification par rôle

### Étape 3: Actions Serveur (1h)
- [ ] Créer `/src/lib/actions/professeur.ts`
- [ ] Implémenter toutes les actions listées
- [ ] Tester avec Supabase

### Étape 4: Dashboard Prof (1.5h)
- [ ] Créer `/src/app/prof/layout.tsx`
- [ ] Créer `/src/app/prof/prof-header.tsx`
- [ ] Créer `/src/app/prof/dashboard/page.tsx`
- [ ] Créer composants cartes classes

### Étape 5: Interface Appel (2h)
- [ ] Créer `/src/app/prof/appel/page.tsx` (sélection classe)
- [ ] Créer `/src/app/prof/appel/[classeId]/page.tsx`
- [ ] Créer composant `statut-eleve-button.tsx`
- [ ] Implémenter sauvegarde optimiste

### Étape 6: Liste Élèves Prof (1h)
- [ ] Créer `/src/app/prof/eleves/page.tsx`
- [ ] Créer `/src/app/prof/eleves/[id]/page.tsx`
- [ ] Limiter infos affichées

### Étape 7: Tests & Documentation (1h)
- [ ] Tests manuels complets
- [ ] Corrections bugs
- [ ] Documentation Phase 6

**Total estimé:** 8 heures de développement

---

## 🚀 Améliorations Futures (Phase 8)

- [ ] Messages WhatsApp auto parents (absences)
- [ ] Système points comportementaux
- [ ] Alertes préventives élèves à risque
- [ ] Export PDF appel du jour
- [ ] Mode offline complet (PWA)

---

**Plan créé par James (Dev Agent) - 2025-11-27**
