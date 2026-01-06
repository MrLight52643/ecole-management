# Tâche : Implémenter les notifications push manquantes

## 📋 Contexte

Le système de notifications push est **déjà fonctionnel** pour :
- ✅ Absences (prof marque absent)
- ✅ Déductions de points (prof/admin)
- ✅ Récitations (prof enregistre)
- ✅ Nouvelles inscriptions (notifie admins)

Il reste à implémenter les notifications pour **4 autres fonctionnalités**.

---

## 🎯 Objectif

Ajouter des notifications push aux parents pour les événements suivants :

1. **Justifications** (validées ou refusées)
2. **Inscriptions** (approuvées ou refusées)
3. **Devoirs** (nouveau devoir créé)
4. **Prises en charge** (assignation et réponse)

---

## 📦 Code de référence

### Template à suivre

Voici le pattern utilisé dans tout le code (exemple tiré de `comportement.ts:316-363`) :

```typescript
// 1. Imports nécessaires
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';

// 2. Dans la fonction, APRÈS l'opération principale réussie
console.log('📤 [nomFonction] Préparation notification pour élève:', eleveId);

const { data: eleve } = await supabase
  .from('eleves')
  .select('nom, prenom')
  .eq('id', eleveId)
  .single();

if (eleve) {
  const eleveNom = `${eleve.prenom} ${eleve.nom}`;
  console.log('📤 [nomFonction] Élève trouvé:', eleveNom);

  const subscriptions = await getParentSubscriptionsForEleve(eleveId);
  console.log(`📤 [nomFonction] ${subscriptions.length} subscription(s) trouvée(s)`);

  if (subscriptions.length > 0) {
    const notifBody = `Ton message de notification ici`;

    console.log('📤 [nomFonction] Envoi notification...');
    console.log('📤 [nomFonction] Title:', eleveNom);
    console.log('📤 [nomFonction] Body:', notifBody);

    const result = await sendPushToSubscriptions(subscriptions, {
      title: eleveNom,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'deduction', // ou 'absence', 'recitation', etc.
        eleveId: eleveId,
        url: `/parent/enfants/${eleveId}`,
      },
    }).catch((error) => {
      console.error('❌ [nomFonction] Erreur envoi notification:', error);
      return { sent: 0, failed: subscriptions.length };
    });

    console.log(`✅ [nomFonction] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
  } else {
    console.log('⚠️ [nomFonction] Aucune subscription, notification non envoyée');
  }
} else {
  console.log('⚠️ [nomFonction] Élève non trouvé, notification non envoyée');
}
```

---

## 🔧 Tâches détaillées

### 1. Justifications d'absence

**Fichier :** `src/lib/actions/justifications.ts`

#### 1.1 Fonction `validerJustification()` (ligne ~428)

**Ajouter APRÈS** la ligne 485 (`if (presenceError) throw presenceError;`) :

```typescript
// Envoyer notification push au parent
console.log('📤 [validerJustification] Préparation notification');

// Récupérer l'élève depuis la présence
const { data: presenceData } = await supabase
  .from('presences')
  .select('eleve:eleves!eleve_id(id, nom, prenom)')
  .eq('id', justifData.presence_id)
  .single();

if (presenceData?.eleve) {
  const eleve = presenceData.eleve as any;
  const eleveNom = `${eleve.prenom} ${eleve.nom}`;
  console.log('📤 [validerJustification] Élève trouvé:', eleveNom);

  const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
  console.log(`📤 [validerJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

  if (subscriptions.length > 0) {
    const notifBody = `Justification d'absence validée ✅`;

    const result = await sendPushToSubscriptions(subscriptions, {
      title: eleveNom,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'absence',
        eleveId: eleve.id,
        url: `/parent/enfants/${eleve.id}`,
      },
    }).catch((error) => {
      console.error('❌ [validerJustification] Erreur envoi notification:', error);
      return { sent: 0, failed: subscriptions.length };
    });

    console.log(`✅ [validerJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
  }
}
```

**Imports à ajouter en haut du fichier :**
```typescript
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
```

---

#### 1.2 Fonction `refuserJustification()` (ligne ~508)

**Ajouter APRÈS** la ligne 559 (`if (updateError) throw updateError;`) :

```typescript
// Envoyer notification push au parent
console.log('📤 [refuserJustification] Préparation notification');

// Récupérer la justification complète avec l'élève
const { data: justifComplete } = await supabase
  .from('justifications')
  .select('presence:presences!presence_id(eleve:eleves!eleve_id(id, nom, prenom))')
  .eq('id', justificationId)
  .single();

if (justifComplete?.presence?.eleve) {
  const eleve = (justifComplete.presence as any).eleve;
  const eleveNom = `${eleve.prenom} ${eleve.nom}`;
  console.log('📤 [refuserJustification] Élève trouvé:', eleveNom);

  const subscriptions = await getParentSubscriptionsForEleve(eleve.id);
  console.log(`📤 [refuserJustification] ${subscriptions.length} subscription(s) trouvée(s)`);

  if (subscriptions.length > 0) {
    const notifBody = `Justification d'absence refusée ❌ - ${raisonRefus}`;

    const result = await sendPushToSubscriptions(subscriptions, {
      title: eleveNom,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'absence',
        eleveId: eleve.id,
        url: `/parent/enfants/${eleve.id}`,
      },
    }).catch((error) => {
      console.error('❌ [refuserJustification] Erreur envoi notification:', error);
      return { sent: 0, failed: subscriptions.length };
    });

    console.log(`✅ [refuserJustification] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
  }
}
```

---

### 2. Inscriptions

**Fichier :** `src/lib/actions/inscriptions.ts`

**Imports à ajouter :**
```typescript
import { getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscription } from '@/lib/notifications/sendWebPush';
```

#### 2.1 Fonction `validerInscription()` (ligne ~313)

**Ajouter APRÈS** la ligne 466 (`revalidatePath('/admin/parents');`) :

```typescript
// Envoyer notification push au parent (si email parent fourni)
if (inscriptionData.email_tuteur) {
  console.log('📤 [validerInscription] Préparation notification pour email:', inscriptionData.email_tuteur);

  try {
    // Récupérer le user_id depuis l'email
    const { data: authUser } = await supabase.auth.admin.listUsers();
    const parentUser = authUser?.users?.find(u => u.email === inscriptionData.email_tuteur);

    if (parentUser) {
      const subscriptions = await getUserSubscriptions(parentUser.id);
      console.log(`📤 [validerInscription] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        const studentName = `${inscriptionData.prenom} ${inscriptionData.nom}`;
        const notifBody = `Inscription approuvée ✅ - ${inscriptionData.formule_inscription || 'Inscription validée'}`;

        const result = await sendPushToSubscriptions(subscriptions, {
          title: `Inscription de ${studentName}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'inscription',
            eleveId: (eleve as any).id,
            url: `/parent/enfants/${(eleve as any).id}`,
          },
        }).catch((error) => {
          console.error('❌ [validerInscription] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        console.log(`✅ [validerInscription] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      }
    } else {
      console.log('⚠️ [validerInscription] User auth non trouvé pour email:', inscriptionData.email_tuteur);
    }
  } catch (error) {
    console.error('❌ [validerInscription] Erreur récupération subscriptions:', error);
  }
}
```

---

#### 2.2 Fonction `refuserInscription()` (ligne ~482)

**REMPLACER** le bloc email (lignes 523-541) par :

```typescript
// Envoyer email ET notification push au parent
const inscData = inscriptionInfo as any;
if (inscData?.email_tuteur) {
  // 1. Email (existant - garder)
  try {
    await sendEmail({
      to: inscData.email_tuteur,
      subject: 'Réponse à votre demande d\'inscription',
      html: inscriptionRefuseeTemplate({
        parentName: `${inscData.prenom_tuteur} ${inscData.nom_tuteur}`,
        studentName: `${inscData.prenom} ${inscData.nom}`,
        raison,
      }),
    });
    console.log('✅ Email de refus envoyé');
  } catch (emailError) {
    console.error('❌ Erreur envoi email refus:', emailError);
  }

  // 2. Notification push (NOUVEAU)
  try {
    console.log('📤 [refuserInscription] Préparation notification pour email:', inscData.email_tuteur);

    const { data: authUser } = await supabase.auth.admin.listUsers();
    const parentUser = authUser?.users?.find(u => u.email === inscData.email_tuteur);

    if (parentUser) {
      const subscriptions = await getUserSubscriptions(parentUser.id);
      console.log(`📤 [refuserInscription] ${subscriptions.length} subscription(s) trouvée(s)`);

      if (subscriptions.length > 0) {
        const studentName = `${inscData.prenom} ${inscData.nom}`;
        const notifBody = `Inscription refusée ❌ - ${raison}`;

        const result = await sendPushToSubscriptions(subscriptions, {
          title: `Inscription de ${studentName}`,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'inscription',
            url: '/parent/dashboard',
          },
        }).catch((error) => {
          console.error('❌ [refuserInscription] Erreur envoi notification:', error);
          return { sent: 0, failed: subscriptions.length };
        });

        console.log(`✅ [refuserInscription] Résultat: ${result.sent} envoyées, ${result.failed} échouées`);
      }
    }
  } catch (error) {
    console.error('❌ [refuserInscription] Erreur récupération subscriptions:', error);
  }
}
```

---

### 3. Devoirs

**Fichier :** `src/lib/actions/devoirs.ts`

**Imports à ajouter :**
```typescript
import { getParentSubscriptionsForEleve } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
```

#### 3.1 Fonction `createDevoir()`

**Ajouter APRÈS** l'insertion du devoir réussie (chercher le `revalidatePath`) :

```typescript
// Envoyer notification push aux parents de tous les élèves de la classe
console.log('📤 [createDevoir] Préparation notifications pour classe:', data.classe_id);

try {
  // Récupérer tous les élèves de la classe
  const { data: eleves } = await supabase
    .from('eleves')
    .select('id, nom, prenom')
    .eq('classe_id', data.classe_id)
    .eq('actif', true);

  if (eleves && eleves.length > 0) {
    console.log(`📤 [createDevoir] ${eleves.length} élève(s) dans la classe`);

    // Envoyer une notification à chaque parent
    for (const eleve of eleves) {
      const eleveNom = `${eleve.prenom} ${eleve.nom}`;
      const subscriptions = await getParentSubscriptionsForEleve(eleve.id);

      if (subscriptions.length > 0) {
        const notifBody = `Nouveau devoir : ${data.titre}`;

        await sendPushToSubscriptions(subscriptions, {
          title: eleveNom,
          body: notifBody,
          icon: '/icon-192x192.png',
          data: {
            type: 'deduction', // Pas de type "devoir" pour l'instant
            eleveId: eleve.id,
            url: `/parent/devoirs`,
          },
        }).catch((error) => {
          console.error(`❌ [createDevoir] Erreur envoi notification pour ${eleveNom}:`, error);
        });
      }
    }

    console.log('✅ [createDevoir] Notifications envoyées');
  }
} catch (error) {
  console.error('❌ [createDevoir] Erreur envoi notifications:', error);
  // Ne pas bloquer la création du devoir si les notifications échouent
}
```

---

### 4. Prises en charge

**Fichier :** `src/lib/actions/prises-en-charge.ts`

**Imports à ajouter :**
```typescript
import { getParentSubscriptionsForEleve, getUserSubscriptions } from '@/lib/notifications/getSubscriptions';
import { sendPushToSubscriptions } from '@/lib/notifications/sendWebPush';
```

#### 4.1 Fonction `assignerPriseEnCharge()`

**Ajouter APRÈS** l'insertion de la prise en charge :

```typescript
// Envoyer notification au parent de l'enfant
console.log('📤 [assignerPriseEnCharge] Préparation notification pour élève:', data.eleve_id);

const { data: eleve } = await supabase
  .from('eleves')
  .select('nom, prenom')
  .eq('id', data.eleve_id)
  .single();

if (eleve) {
  const eleveNom = `${eleve.prenom} ${eleve.nom}`;
  const subscriptions = await getParentSubscriptionsForEleve(data.eleve_id);

  if (subscriptions.length > 0) {
    const notifBody = `Un parent bénévole a été assigné pour la prise en charge`;

    const result = await sendPushToSubscriptions(subscriptions, {
      title: eleveNom,
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'deduction',
        eleveId: data.eleve_id,
        url: `/parent/enfants/${data.eleve_id}`,
      },
    }).catch((error) => {
      console.error('❌ [assignerPriseEnCharge] Erreur envoi notification:', error);
      return { sent: 0, failed: subscriptions.length };
    });

    console.log(`✅ [assignerPriseEnCharge] Résultat: ${result.sent} envoyées`);
  }
}
```

---

#### 4.2 Fonction `repondrePriseEnCharge()`

**Ajouter APRÈS** la mise à jour de la prise en charge :

```typescript
// Notifier le parent demandeur de la réponse
console.log('📤 [repondrePriseEnCharge] Préparation notification');

// Récupérer les infos complètes de la prise en charge
const { data: priseEnCharge } = await supabase
  .from('prises_en_charge')
  .select(`
    eleve:eleves!eleve_id(id, nom, prenom),
    parent_demandeur:professeur_accounts!parent_demandeur_id(user_id)
  `)
  .eq('id', priseEnChargeId)
  .single();

if (priseEnCharge?.parent_demandeur?.user_id) {
  const eleve = (priseEnCharge.eleve as any);
  const eleveNom = `${eleve.prenom} ${eleve.nom}`;

  const subscriptions = await getUserSubscriptions((priseEnCharge.parent_demandeur as any).user_id);

  if (subscriptions.length > 0) {
    const notifBody = data.accepte
      ? `Prise en charge acceptée pour ${eleveNom} ✅`
      : `Prise en charge refusée pour ${eleveNom} ❌`;

    const result = await sendPushToSubscriptions(subscriptions, {
      title: 'Réponse prise en charge',
      body: notifBody,
      icon: '/icon-192x192.png',
      data: {
        type: 'deduction',
        eleveId: eleve.id,
        url: '/parent/dashboard',
      },
    }).catch((error) => {
      console.error('❌ [repondrePriseEnCharge] Erreur envoi notification:', error);
      return { sent: 0, failed: subscriptions.length };
    });

    console.log(`✅ [repondrePriseEnCharge] Résultat: ${result.sent} envoyées`);
  }
}
```

---

## ✅ Checklist de validation

Après implémentation, vérifier pour **CHAQUE fonctionnalité** :

1. [ ] Les imports sont bien ajoutés en haut du fichier
2. [ ] Le code est ajouté APRÈS l'opération principale (pas avant)
3. [ ] Les logs console sont présents (📤, ✅, ❌, ⚠️)
4. [ ] Le `.catch()` est présent pour ne pas bloquer en cas d'erreur
5. [ ] L'URL de destination (`data.url`) est correcte
6. [ ] Le `type` de notification est cohérent ('absence', 'deduction', 'recitation', 'inscription')
7. [ ] Tester manuellement en local avec `/api/notifications/test`

---

## 🧪 Tests

Pour tester chaque notification :

1. Activer les notifications push sur ton compte parent (cliquer sur Bell)
2. Faire l'action (valider justification, créer devoir, etc.)
3. Vérifier :
   - Logs console serveur montrent `✅ Résultat: X envoyées`
   - Notification reçue sur le téléphone (même app fermée)
   - Clic sur notification ouvre la bonne page

---

## 📝 Notes importantes

- **Ne jamais bloquer l'opération principale** si la notification échoue → toujours utiliser `.catch()`
- **Logs détaillés** → permet de debugger facilement
- **getUserSubscriptions** → pour notifier par email/user_id
- **getParentSubscriptionsForEleve** → pour notifier les parents d'un élève

---

## ⚠️ Problèmes connus

- `auth.admin.listUsers()` peut être lent → à optimiser si nécessaire
- Si un parent n'a jamais cliqué sur Bell, il ne recevra aucune notification (normal)
- Les notifications arrivent uniquement si le service worker est enregistré (PWA installée ou site ouvert une fois)

---

**Bon courage ! 🚀**
