import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const newClient = () => createClient(url, key, { auth: { persistSession: false } });

type Pro = { db: SupabaseClient; id: string; client: string; service: string; appointment: string };

async function insert(db: SupabaseClient, table: string, row: object) {
  const { data, error } = await db.from(table).insert(row).select("id").single();
  if (error) throw error;
  return data.id as string;
}

async function createPro(name: string): Promise<Pro> {
  const db = newClient();
  const { data, error } = await db.auth.signUp({
    email: `${randomUUID()}@example.com`,
    password: randomUUID(),
    options: { data: { business_name: name } },
  });
  if (error || !data.session) throw error ?? new Error("Pas de session : confirmation e-mail activée ?");
  const client = await insert(db, "clients", { full_name: `Cliente ${name}` });
  const service = await insert(db, "services", { name: "Soin", duration_minutes: 60, price_cents: 6500 });
  const appointment = await insert(db, "appointments", {
    client_id: client,
    service_id: service,
    starts_at: "2027-01-05T10:00:00Z",
    ends_at: "2027-01-05T11:00:00Z",
  });
  return { db, id: data.user!.id, client, service, appointment };
}

let a: Pro;
let b: Pro;

beforeAll(async () => {
  // Le test crée des comptes : il refuse de tourner sur une base distante.
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Base locale uniquement");
  a = await createPro("A");
  b = await createPro("B");
});

const tables = (pro: Pro) =>
  [
    ["professionals", pro.id, { business_name: "pirate" }],
    ["clients", pro.client, { full_name: "pirate" }],
    ["services", pro.service, { name: "pirate" }],
    ["appointments", pro.appointment, { status: "cancelled" }],
  ] as const;

describe.each([
  ["A contre B", () => [a, b]],
  ["B contre A", () => [b, a]],
])("%s", (_, pair) => {
  it("ne voit que ses propres lignes", async () => {
    const [me, other] = pair();
    for (const [table, id] of tables(me)) {
      const { data, error } = await me.db.from(table).select("id");
      expect(error).toBeNull();
      expect(data).toEqual([{ id }]);
    }
    for (const [table, id] of tables(other)) {
      expect((await me.db.from(table).select().eq("id", id)).data).toEqual([]);
    }
  });

  it("ne peut ni modifier, ni supprimer, ni créer chez l'autre", async () => {
    const [me, other] = pair();
    const before = await Promise.all(tables(other).map(([t]) => other.db.from(t).select()));

    for (const [table, id, patch] of tables(other)) {
      const updated = await me.db.from(table).update(patch).eq("id", id).select("id");
      expect(updated.data ?? []).toEqual([]);
      const deleted = await me.db.from(table).delete().eq("id", id).select("id");
      expect(deleted.data ?? []).toEqual([]);
    }
    const planted = await me.db.from("clients").insert({ pro_id: other.id, full_name: "pirate" });
    expect(planted.error?.code).toBe("42501");
    const given = await me.db.from("clients").update({ pro_id: other.id }).eq("id", me.client);
    expect(given.error?.code).toBe("42501");

    const after = await Promise.all(tables(other).map(([t]) => other.db.from(t).select()));
    expect(after.map((r) => r.data)).toEqual(before.map((r) => r.data));
  });

  it("ne peut pas lier un rendez-vous à la cliente ou à la prestation de l'autre", async () => {
    const [me, other] = pair();
    const slot = { starts_at: "2027-02-01T10:00:00Z", ends_at: "2027-02-01T11:00:00Z" };
    for (const ids of [
      { client_id: other.client, service_id: me.service },
      { client_id: me.client, service_id: other.service },
    ]) {
      const { error } = await me.db.from("appointments").insert({ ...ids, ...slot });
      expect(error?.code).toBe("23503");
    }
  });
});

describe("rendez-vous", () => {
  const book = (from: string, to: string) =>
    a.db.from("appointments").insert({
      client_id: a.client,
      service_id: a.service,
      starts_at: `2027-01-05T${from}:00Z`,
      ends_at: `2027-01-05T${to}:00Z`,
    });

  it("refuse un chevauchement, accepte un créneau contigu", async () => {
    expect((await book("10:30", "11:30")).error?.code).toBe("23P01");
    expect((await book("11:00", "12:00")).error).toBeNull();
  });
});

describe("visiteur non connecté", () => {
  it("n'accède à aucune table", async () => {
    for (const [table] of tables(a)) {
      expect((await newClient().from(table).select()).error?.code).toBe("42501");
    }
  });
});
