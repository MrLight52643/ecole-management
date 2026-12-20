-- Contrôle Coran : une question n'est plus qu'une note sur ses points.
-- La plage évaluée (nombre de hesb) est stockée dans notes_controle.nb_recites de la matière 'coran'.

ALTER TABLE public.questions_controle_coran
    DROP COLUMN IF EXISTS sourate,
    DROP COLUMN IF EXISTS verset;
