-- Une recitation peut s'etendre sur plusieurs sourates (ex. Al-Fajr 18 -> Al-Balad 8) :
-- verset_fin < verset_debut y est legitime. La regle est deja couverte par
-- recitations_versets_meme_sourate_valides, qui ne compare les versets que sur une meme sourate.

ALTER TABLE public.recitations_coran
    DROP CONSTRAINT IF EXISTS recitations_coran_check;
