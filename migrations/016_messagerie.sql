-- Messagerie privee parent <-> professeur
-- Une conversation par (parent, professeur, eleve) : le prof sait toujours de quel enfant on parle.
-- Pas de conversation entre parents, et aucun acces admin : les echanges restent prives.
-- Tables prefixees messagerie_ : une table messages vide, heritee du schema initial
-- et inutilisee, existe deja ; on ne la touche pas.
-- Un message "demande" attend la decision du prof (validee / refusee, commentaire facultatif).

CREATE TABLE IF NOT EXISTS public.messagerie_conversations (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    parent_account_id uuid NOT NULL REFERENCES public.professeur_accounts(id) ON DELETE CASCADE,
    professeur_id uuid NOT NULL REFERENCES public.professeurs(id) ON DELETE CASCADE,
    eleve_id uuid NOT NULL REFERENCES public.eleves(id) ON DELETE CASCADE,
    organisation_id uuid,
    dernier_message_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT messagerie_conversations_unique UNIQUE (parent_account_id, professeur_id, eleve_id)
);

CREATE INDEX IF NOT EXISTS idx_messagerie_conversations_professeur ON public.messagerie_conversations (professeur_id, dernier_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_messagerie_conversations_parent ON public.messagerie_conversations (parent_account_id, dernier_message_at DESC);

CREATE TABLE IF NOT EXISTS public.messagerie_messages (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    conversation_id uuid NOT NULL REFERENCES public.messagerie_conversations(id) ON DELETE CASCADE,
    auteur text NOT NULL CHECK (auteur IN ('parent', 'professeur')),
    type text NOT NULL DEFAULT 'message' CHECK (type IN ('message', 'demande')),
    contenu text NOT NULL,
    statut_demande text CHECK (statut_demande IN ('en_attente', 'validee', 'refusee')),
    commentaire_decision text,
    decision_at timestamp with time zone,
    lu_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT messagerie_messages_demande_statut CHECK ((type = 'demande') = (statut_demande IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_messagerie_messages_conversation ON public.messagerie_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messagerie_messages_non_lus ON public.messagerie_messages (conversation_id) WHERE lu_at IS NULL;
