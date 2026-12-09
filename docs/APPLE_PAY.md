# Apple Pay auto-logging

Every Apple Pay tap is logged immediately (even with the phone locked). If the merchant has been categorised before, the same category is reused. Otherwise the entry is saved as **Others**, flagged **Needs review**, and you can categorise it either from the popup (phone unlocked) or later from the Home card / reminder notification.

## Server side (already live in Supabase)

| Piece | Purpose |
| --- | --- |
| `log-applepay` | Logs the tap, learns categories from history, queues a reminder |
| `log-expense` | GET returns category names for the popup; POST logs a manual expense |
| `categorize` | Sets the category of an entry and clears the review flag |
| `review-push` | Sends the "Tap to choose a category" push (called every minute by pg_cron when something is due) |

All functions are called with the header `x-shortcut-token` (the `SHORTCUT_TOKEN` secret). `review-push` uses `x-cron-secret` instead.

## iPhone Shortcut (Automation > Transaction)

Run Immediately on, Notify When Run off.

1. Wait 3 seconds
2. Get Numbers from *Amount* -> Set variable `amountNum`
3. Get Contents of URL: POST `.../functions/v1/log-applepay`, JSON body `description` = Merchant, `amount` = `amountNum`
4. Get Dictionary Value `id` -> Set variable `entryId`
5. Get Contents of URL: GET `.../functions/v1/log-expense` (category list)
6. Choose from List, prompt "Category for [Merchant]"
7. Get Contents of URL: POST `.../functions/v1/categorize`, JSON body `id` = `entryId`, `category` = *Chosen Item*

If the phone is locked, steps 1-4 still log the entry. The popup (5-7) only works when unlocked; otherwise the reminder push arrives about 90 seconds later and opens the category sheet.

## App side

- Home shows a **Needs review** card while any entry is flagged.
- `/review` lists them; `/review?open=1` (the push link) opens the category sheet on the newest one.
