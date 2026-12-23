"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "./actions";

export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const isSignUp = mode === "signup";
  const [state, action, pending] = useActionState(isSignUp ? signUp : signIn, undefined);
  return (
    <main>
      <h1>{isSignUp ? "Créer mon compte pro" : "Connexion"}</h1>
      <form action={action}>
        {isSignUp && (
          <label>
            Nom de l’établissement
            <input name="business_name" required />
          </label>
        )}
        <label>
          E-mail
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Mot de passe
          <input
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 8 : undefined}
            required
          />
        </label>
        <button disabled={pending}>{isSignUp ? "S’inscrire" : "Se connecter"}</button>
        {state && <p role="alert">{state.message}</p>}
      </form>
      {isSignUp ? <Link href="/connexion">J’ai déjà un compte</Link> : <Link href="/inscription">Créer un compte</Link>}
    </main>
  );
}
