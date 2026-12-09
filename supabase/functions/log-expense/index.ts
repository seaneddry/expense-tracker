import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const userId = Deno.env.get("OWNER_USER_ID")!;

const klDate = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(d);

// Accepts yyyy-MM-dd, other date strings, or nothing (falls back to today in KL)
function normaliseDate(input: unknown): string {
  const s = String(input ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (s && !isNaN(parsed.getTime())) return klDate(parsed);
  return klDate(new Date());
}

// The Action Button shortcut: pick a category, log an expense in one go.
Deno.serve(async (req) => {
  if (req.headers.get("x-shortcut-token") !== Deno.env.get("SHORTCUT_TOKEN")) {
    return new Response("Unauthorized", { status: 401 });
  }

  // GET -> active category names, so the Shortcut's picker stays in sync
  if (req.method === "GET") {
    const { data } = await supabase
      .from("categories").select("name")
      .eq("user_id", userId).eq("is_active", true).order("sort_order");
    return Response.json((data ?? []).map((c) => c.name));
  }

  // POST -> insert a transaction
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response("Body must be JSON (set Request Body to JSON in the Shortcut)", { status: 400 });
  }

  const description = String(body.description ?? "").trim();
  const amount = Number(String(body.amount ?? "").replace(/[^0-9.]/g, ""));
  const category = String(body.category ?? "").trim();

  if (!description) return new Response("Missing description", { status: 400 });
  if (!isFinite(amount) || amount <= 0) {
    return new Response(`Invalid amount: "${body.amount}"`, { status: 400 });
  }
  if (!category) return new Response("Missing category", { status: 400 });

  // Case-insensitive category match
  const { data: cats } = await supabase
    .from("categories").select("id, name").eq("user_id", userId);
  const cat = (cats ?? []).find(
    (c) => c.name.trim().toLowerCase() === category.toLowerCase(),
  );
  if (!cat) return new Response(`Unknown category: "${category}"`, { status: 400 });

  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    occurred_on: normaliseDate(body.date),
    description,
    category_id: cat.id,
    amount,
  });
  if (error) {
    console.error("insert failed:", error.message);
    return new Response(`Insert failed: ${error.message}`, { status: 500 });
  }

  return new Response("ok");
});
