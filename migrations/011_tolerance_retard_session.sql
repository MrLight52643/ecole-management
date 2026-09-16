-- Tolerance de 5 minutes avant de compter un retard de professeur.
-- Un cours de 10h00 : une arrivee jusqu'a 10h05 reste "a l'heure". Au-dela,
-- le retard reste compte depuis l'heure prevue (arrivee 10h07 = 7 minutes).
--
-- retard_minutes est une colonne GENERATED ALWAYS STORED : elle est entierement
-- derivee de heure_arrivee et heure_prevue_debut. La recreer ne perd aucune
-- donnee, les lignes existantes sont recalculees avec la nouvelle regle.

ALTER TABLE public.sessions_cours DROP COLUMN IF EXISTS retard_minutes;

ALTER TABLE public.sessions_cours
    ADD COLUMN retard_minutes integer GENERATED ALWAYS AS (
        CASE
            WHEN heure_arrivee > heure_prevue_debut + interval '5 minutes'
                THEN EXTRACT(epoch FROM (heure_arrivee - heure_prevue_debut)) / (60)::numeric
            ELSE (0)::numeric
        END
    ) STORED;
