# KYZZO

Prérequis : Node 22+, Docker.

```bash
npm install
npx supabase start          # base locale + migrations
cp .env.example .env.local  # puis coller la clé publishable affichée par `npx supabase status`
npm run dev
npm test                    # isolation entre comptes (base locale uniquement)
```

En ligne : `npx supabase link` puis `npx supabase db push`. Dans Supabase > Authentication > URL Configuration, autoriser `https://<domaine>/auth/callback`.
