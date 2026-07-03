-- Index manquants sur les colonnes de cle etrangere (jointures/DELETE cascade lents sans index)
CREATE INDEX IF NOT EXISTS idx_deductions_points_motif_id ON deductions_points(motif_id);
CREATE INDEX IF NOT EXISTS idx_inscriptions_eleve_id ON inscriptions(eleve_id);
CREATE INDEX IF NOT EXISTS idx_justifications_valideur_id ON justifications(valideur_id);
CREATE INDEX IF NOT EXISTS idx_messages_classe_id ON messages(classe_id);
CREATE INDEX IF NOT EXISTS idx_notes_admin_eleves_admin_account_id ON notes_admin_eleves(admin_account_id);
CREATE INDEX IF NOT EXISTS idx_points_comportement_professeur_id ON points_comportement(professeur_id);
CREATE INDEX IF NOT EXISTS idx_presences_professeur_id ON presences(professeur_id);
CREATE INDEX IF NOT EXISTS idx_prises_en_charge_parent_eleve_id ON prises_en_charge(parent_eleve_id);
CREATE INDEX IF NOT EXISTS idx_punitions_deduction_id ON punitions(deduction_id);
