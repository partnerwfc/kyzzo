import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../actions";

export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/connexion");
  const { data: pro } = await supabase.from("professionals").select("business_name").single();
  return (
    <main>
      <h1>{pro?.business_name || "Mon espace"}</h1>
      <p>{data.claims.email}</p>
      <form action={signOut}>
        <button>Se déconnecter</button>
      </form>
    </main>
  );
}
