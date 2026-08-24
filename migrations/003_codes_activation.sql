-- Codes d'activation requis pour acceder au formulaire d'inscription public
-- Usage unique : un code genere par l'admin est consomme a la premiere inscription soumise

CREATE TABLE IF NOT EXISTS public.codes_activation (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(20) NOT NULL,
    libelle character varying(150),
    expire_le timestamp with time zone,
    actif boolean DEFAULT true NOT NULL,
    utilise boolean DEFAULT false NOT NULL,
    utilise_le timestamp with time zone,
    inscription_id uuid,
    organisation_id uuid,
    cree_par character varying(255),
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT codes_activation_pkey PRIMARY KEY (id),
    CONSTRAINT codes_activation_code_key UNIQUE (code),
    CONSTRAINT codes_activation_inscription_id_fkey FOREIGN KEY (inscription_id) REFERENCES public.inscriptions(id) ON DELETE SET NULL,
    CONSTRAINT codes_activation_organisation_id_fkey FOREIGN KEY (organisation_id) REFERENCES public.organisations(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_codes_activation_code ON public.codes_activation(code);
CREATE INDEX IF NOT EXISTS idx_codes_activation_inscription_id ON public.codes_activation(inscription_id);
CREATE INDEX IF NOT EXISTS idx_codes_activation_organisation_id ON public.codes_activation(organisation_id);
