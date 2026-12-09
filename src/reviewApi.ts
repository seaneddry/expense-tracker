import { supabase } from './supabase';
import type { Transaction } from './types';

// Needs review: entries waiting for a category. These are Apple Pay taps logged by the Shortcut
// (saved straight away, then categorised here) and imported rows flagged "To check".
// Kept in its own file so the whole feature is easy to find.

/** Entries still flagged for review, newest first. */
export async function listNeedsReview(limit = 100): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('id,occurred_on,description,category_id,amount,needs_review,remarks')
    .eq('needs_review', true)
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as Transaction[];
}

/** Gives an entry its category and clears the review flag in one step. */
export async function categorizeTransaction(id: string, categoryId: string): Promise<void> {
  const { error } = await supabase
    .from('transactions')
    .update({ category_id: categoryId, needs_review: false })
    .eq('id', id);
  if (error) throw new Error(error.message);
}
