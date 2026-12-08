import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanUsername, isUsernameTaken, validateUsername } from "@/lib/profiles";
import { SOLO_ORIGIN } from "@/solo/api";

/** Same account and username constraints as web; no alternative account store. */
export async function registerClubAccount(client: SupabaseClient, input: { email: string; password: string; confirmation: string; username: string }) {
  const invalid = validateUsername(input.username);
  if (invalid) throw new Error(invalid);
  if (!input.email.trim() || !input.email.includes("@")) throw new Error("Saisis une adresse email valide.");
  if (input.password.length < 6) throw new Error("Le mot de passe doit contenir au moins 6 caractères.");
  if (input.password !== input.confirmation) throw new Error("Les mots de passe ne correspondent pas.");
  const username = cleanUsername(input.username);
  if (await isUsernameTaken(client, username)) throw new Error("Ce pseudo est déjà pris.");
  const { data, error } = await client.auth.signUp({ email: input.email.trim(), password: input.password,
    options: { data: { username }, emailRedirectTo: SOLO_ORIGIN + "/auth/callback?next=%2Fprofile" } });
  if (error) throw new Error("Création impossible. Vérifie ton adresse, ton mot de passe et ta connexion.");
  if (!data.user || data.user.identities?.length === 0) throw new Error("Cet email est déjà utilisé.");
  return { confirmed: Boolean(data.session) };
}
