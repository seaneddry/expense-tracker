import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const userId = Deno.env.get("OWNER_USER_ID")!;

// Placeholder category for purchases that have not been categorised yet.
// They are flagged needs_review, so they are easy to find and fix.
const PLACEHOLDER = "Others";
const REMIND_AFTER_MS = 90_000;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => "\\" + m);

// Apple Pay "Transaction" automation: logs the tap straight away (works with the phone locked).
// Returns the entry's id so the Shortcut can set its category from the popup (see `categorize`).
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  if (req.headers.get("x-shortcut-token") !== Deno.env.get("SHORTCUT_TOKEN")) {
    return new Response("Unauthorized", { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response("Body must be JSON (set Request Body to JSON in the Shortcut)", { status: 400 });
  }

  const description = String(body.description ?? "").trim();
  const amount = Number(String(body.amount ?? "").replace(/[^0-9.]/g, ""));
  if (!description) return new Response("Missing description", { status: 400 });
  if (!isFinite(amount) || amount <= 0) {
    return new Response(`Invalid amount: "${body.amount}"`, { status: 400 });
  }

  // Date in Malaysia time (avoids the wrong day near midnight)
  const occurredOn = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());

  // Duplicate guard: same merchant + amount within 2 minutes -> return the existing entry
  const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: dupe } = await supabase.from("transactions").select("id, needs_review")
    .eq("user_id", userId).eq("description", description)
    .eq("amount", amount).gte("created_at", since).limit(1);
  if (dupe && dupe.length) {
    return Response.json({ ok: true, id: dupe[0].id, needs_review: dupe[0].needs_review, duplicate: true });
  }

  const { data: cats, error: catErr } = await supabase.from("categories")
    .select("id, name, is_active").eq("user_id", userId);
  if (catErr) return new Response(`Categories lookup failed: ${catErr.message}`, { status: 500 });
  const byId = new Map((cats ?? []).map((c) => [c.id as string, c]));

  // Learn from history: reuse the category you last gave this merchant (no hardcoded rules)
  const { data: past } = await supabase.from("transactions").select("category_id")
    .eq("user_id", userId).eq("needs_review", false)
    .ilike("description", escapeLike(description))
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(5);
  const learnedId = (past ?? []).map((p) => p.category_id as string)
    .find((id) => byId.get(id)?.is_active);

  let categoryId = learnedId;
  if (!categoryId) {
    categoryId = (cats ?? []).find((c) => c.name.trim().toLowerCase() === PLACEHOLDER.toLowerCase())?.id;
  }
  if (!categoryId) {
    const { data: created, error } = await supabase.from("categories")
      .insert({ user_id: userId, name: PLACEHOLDER, sort_order: 7 }).select("id").single();
    if (error) return new Response(`Could not create placeholder category: ${error.message}`, { status: 500 });
    categoryId = created.id;
  }

  const needsReview = !learnedId;
  const { data: row, error } = await supabase.from("transactions").insert({
    user_id: userId,
    occurred_on: occurredOn,
    description,
    category_id: categoryId,
    amount,
    needs_review: needsReview,
  }).select("id").single();
  if (error) {
    console.error("insert failed:", error.message);
    return new Response(`Insert failed: ${error.message}`, { status: 500 });
  }

  // Queue the "tap to categorize" push. review-push skips it if you categorise in time.
  if (needsReview) {
    const { error: qErr } = await supabase.from("review_queue").insert({
      transaction_id: row.id,
      due_at: new Date(Date.now() + REMIND_AFTER_MS).toISOString(),
    });
    if (qErr) console.error("queue insert failed:", qErr.message);
  }

  return Response.json({
    ok: true,
    id: row.id,
    needs_review: needsReview,
    category: byId.get(categoryId)?.name ?? PLACEHOLDER,
  });
});
