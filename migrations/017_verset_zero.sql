-- Une recitation ou un devoir peut porter sur 0 verset (eleve present, rien recite) :
-- les versets acceptent desormais 0. La regle "meme sourate : fin >= debut" est inchangee.

ALTER TABLE public.recitations_coran
    DROP CONSTRAINT IF EXISTS recitations_coran_verset_debut_check,
    ADD CONSTRAINT recitations_coran_verset_debut_check CHECK (verset_debut >= 0);

ALTER TABLE public.recitations_devoirs
    DROP CONSTRAINT IF EXISTS recitations_devoirs_verset_debut_check,
    ADD CONSTRAINT recitations_devoirs_verset_debut_check CHECK (verset_debut >= 0),
    DROP CONSTRAINT IF EXISTS recitations_devoirs_verset_fin_check,
    ADD CONSTRAINT recitations_devoirs_verset_fin_check CHECK (verset_fin >= 0);
