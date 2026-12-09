import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);
const userId = Deno.env.get("OWNER_USER_ID")!;

// Sets the category of an existing entry and clears its review flag.
// Called by the iPhone Shortcut after you pick a category from the popup.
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

  const id = String(body.id ?? "").trim();
  const category = String(body.category ?? "").trim();
  if (!id) return new Response("Missing id", { status: 400 });
  if (!category) return new Response("Missing category", { status: 400 });

  const { data: cats } = await supabase.from("categories")
    .select("id, name").eq("user_id", userId);
  const cat = (cats ?? []).find(
    (c) => c.name.trim().toLowerCase() === category.toLowerCase(),
  );
  if (!cat) return new Response(`Unknown category: "${category}"`, { status: 400 });

  const { data: updated, error } = await supabase.from("transactions")
    .update({ category_id: cat.id, needs_review: false })
    .eq("id", id).eq("user_id", userId)
    .select("id");
  if (error) {
    console.error("update failed:", error.message);
    return new Response(`Update failed: ${error.message}`, { status: 500 });
  }
  if (!updated || updated.length === 0) return new Response("Transaction not found", { status: 404 });

  // Categorised in time, so no reminder is needed
  await supabase.from("review_queue")
    .update({ sent_at: new Date().toISOString() })
    .eq("transaction_id", id).is("sent_at", null);

  return new Response("ok");
});
