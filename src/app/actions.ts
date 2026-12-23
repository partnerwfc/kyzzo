"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { message: string } | undefined;

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signUp({
    email: String(form.get("email")),
    password: String(form.get("password")),
    options: {
      data: { business_name: String(form.get("business_name")).trim() },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) return { message: "Inscription impossible. Vérifiez l’e-mail et le mot de passe (8 caractères minimum)." };
  if (!data.session) return { message: "Consultez votre e-mail pour confirmer votre compte." };
  redirect("/espace");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")),
    password: String(form.get("password")),
  });
  if (error) return { message: "E-mail ou mot de passe incorrect." };
  redirect("/espace");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/connexion");
}
