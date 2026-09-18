-- Le parent peut retirer un message de l'ecole de son tableau de bord.
-- Masquage plutot que suppression : l'admin garde l'historique de la campagne.

ALTER TABLE public.notifications_envoyees
    ADD COLUMN IF NOT EXISTS masque_at timestamp with time zone;
