import { randomInt } from 'crypto';
import { cookies } from 'next/headers';
import { queryOne, execute } from '@/lib/db';

export const CODE_ACTIVATION_COOKIE = 'inscription_code';

// Alphabet sans caracteres ambigus (0/O, 1/I/L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export type CodeActivation = {
  id: string;
  code: string;
  libelle: string | null;
  expire_le: string | null;
  actif: boolean;
  utilise: boolean;
  utilise_le: string | null;
  inscription_id: string | null;
  organisation_id: string | null;
  cree_par: string | null;
  created_at: string | null;
};

/**
 * Genere un code au format XXXX-XXXX
 */
export function genererCodeAleatoire(): string {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function normaliserCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Verifie qu'un code existe, est actif, non utilise et non expire
 */
export async function validerCode(code: string): Promise<CodeActivation | null> {
  return queryOne<CodeActivation>(
    `SELECT * FROM codes_activation
     WHERE code = $1
       AND actif = true
       AND utilise = false
       AND (expire_le IS NULL OR expire_le > now())`,
    [normaliserCode(code)]
  );
}

/**
 * Lit le code depuis le cookie pose apres verification et le revalide
 */
export async function lireCodeValideDepuisCookie(): Promise<CodeActivation | null> {
  const cookieStore = await cookies();
  const code = cookieStore.get(CODE_ACTIVATION_COOKIE)?.value;

  if (!code) return null;

  return validerCode(code);
}

export async function poserCodeCookie(code: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(CODE_ACTIVATION_COOKIE, normaliserCode(code), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 2 * 60 * 60,
  });
}

export async function effacerCodeCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(CODE_ACTIVATION_COOKIE);
}

/**
 * Marque le code comme consomme (usage unique) et le rattache a l'inscription
 */
export async function consommerCode(codeId: string, inscriptionId: string): Promise<void> {
  await execute(
    `UPDATE codes_activation
     SET utilise = true, utilise_le = now(), inscription_id = $2
     WHERE id = $1`,
    [codeId, inscriptionId]
  );
}
