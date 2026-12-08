import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { registerClubAccount } from "../src/club/sign-up";
import { createClubSocial } from "../src/club/social";

test("native registration validates drafts and uses the existing account service once", async () => {
  const calls: unknown[] = [];
  const client = { rpc: async () => ({ data: false, error: null }), auth: { signUp: async (input: unknown) => { calls.push(input); return { data: { user: { identities: [{}] }, session: null }, error: null }; } } } as unknown as SupabaseClient;
  const input = { email: "club@example.test", password: "test-password", confirmation: "test-password", username: "  Joueur   Club  " };
  await assert.rejects(registerClubAccount(client, { ...input, confirmation: "different" }), /correspondent/);
  assert.equal(calls.length, 0);
  assert.deepEqual(await registerClubAccount(client, input), { confirmed: false });
  assert.equal(calls.length, 1);
  assert.equal((calls[0] as { options: { data: { username: string } } }).options.data.username, "Joueur Club");
});

test("native social uses bearer auth, shared contracts and no automatic mutation replay", async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const api = createClubSocial(async (url, init) => { requests.push({ url: String(url), init }); return new Response(JSON.stringify({ data: { status: "accepted" } }), { status: 200 }); });
  const who = { user: { id: "local-test-owner" }, access_token: "test-only-bearer" };
  await api.action(who, "local-request", "accept");
  assert.equal(requests.length, 1); assert.equal(requests[0].init?.method, "POST");
  assert.equal((requests[0].init?.headers as Record<string, string>).Authorization, "Bearer test-only-bearer");
  assert.ok(requests[0].url.endsWith("/api/social/friend-requests/local-request/accept"));
  await assert.rejects(api.snapshot({ ...who, expires_at: 1 }), /expiré/);
  assert.equal(requests.length, 1);
  let failures = 0;
  const failing = createClubSocial(async () => { failures++; throw new Error("offline"); });
  await assert.rejects(failing.send(who, "local-test-player"), /offline/);
  assert.equal(failures, 1);
});
