# Changelog

## 1.13.0

**Needs review, for Apple Pay.** Tap to pay and the purchase is saved straight away, even with the phone locked. Choose its category whenever you have a moment.

- **Needs review card on Home**, under the Ask bar: "3 entries need review", with the newest one underneath. It only shows when something is waiting. Not a new tab
- **Needs review screen** (`/review`): every entry still flagged, newest first. Tap one and a sheet opens with your categories. One tap saves the category, clears the flag and moves to the next entry. "Edit details" opens the full edit screen (rename a messy merchant, add a remark, split it); "Skip" leaves the entry for later
- **Reminder notification:** if an Apple Pay entry still has no category about 2 minutes after the tap, you get "Mixue · RM3.00, tap to choose a category". Tapping it opens the Needs review screen with the sheet already open. Nothing is sent if you categorised it in time
- **No hardcoded rules:** a merchant you have categorised before is categorised automatically next time, using your own history. Only new merchants need a tap
- Shortcut: the automation logs the purchase first (`log-applepay`), then shows the category popup if the phone is unlocked and saves your choice (`categorize`). See `docs/APPLE_PAY.md`
- Entries from the old Google Sheet that are flagged "To check" show up here too, so you can clear them in the same way
- Migration `20261209000000_apple_pay_review_queue.sql`: new server-only table `review_queue` and a once-a-minute job that sends the reminders. Edge Functions `log-applepay`, `categorize` and `review-push` are new, and `log-expense` is now in the repo. Nothing existing changes shape

## 1.12.0

- **Cleaner By category on Home:** shows how much of the budget is used, then only the categories that need a look (over budget, or 80% used or more) with "RM353 over" or "RM26 left". "Show all" opens a compact list of every category, most used first, one line each
- Categories with no budget no longer show in red as "over". They're listed on one line as "No budget: Healthcare RM49, Others RM28"
- **Pick the view in Settings > Home layout** (renamed from Home cards): Needs attention (default), Rings (2 per row, ring shows % used) or One bar (one bar for the whole budget with the biggest categories, Other and Unused)
- Migration `20261124000200_user_prefs_category_view.sql`: adds `user_prefs.category_view`

## 1.11.0

- **Customise Home cards:** new Settings > Home cards. Show or hide each card in Home's grid (Average per day, Burn rate, Savings and the rest) and move them up or down to change the order. Changes save straight away and apply on every device you sign in on. "Reset to default" brings back the original layout
- Each account has its own layout, so family members can set theirs
- Migration `20261124000100_user_prefs_home_cards.sql`: new table `user_prefs` (one row per user). Without a saved layout Home looks exactly as before

## 1.10.0

- **Budget pace follows your habits:** the pace marker on Home no longer splits the budget evenly across the month. The rest of your spending follows your usual pattern, learned from the last 3 months. With less than 2 months of history it stays an even split
- **Fixed bills on their due date:** new "Count in budget pace" switch on a subscription or bill (e.g. Car loan). The pace allows the full amount from its due date, or as soon as you log it if you pay early. Log the payment with the same name as the item
- **Burn rate** and **Projected month end** use the same pace, so an early car loan payment no longer makes the month look over budget
- Migration `20261124000000_budget_pace_habits.sql`: adds `recurring_items.count_in_pace` (off by default) and updates `dashboard_kpis`. Subscriptions and everything else on Home work as before

## 1.9.3

- **Edit a split:** opening a split expense now shows the whole bill with each friend's share filled in. Change amounts, add or remove friends, switch to an equal split, or turn the split off to make the full amount yours again. Saving updates the expense and Friends in one step (new database function `loan_set_split`, migration `20261105000000_edit_split.sql`)
- Friends kept in a split keep their item and its note; repayments are never changed
- An expense a friend paid for still shows "[name] paid for this" and is edited from their page

## 1.9.2

- **Edit friend items:** tap any item or repayment on a friend's page to change the amount, date, description or note, or to delete it. Editing an item never changes a linked expense in History
- **Notes on IOU items:** items now have an optional note, like repayments (migration `20261104000200_loan_entry_notes.sql`)
- **Totals on each friend's page:** what you paid for them, what they paid you back, and (when used) what they paid for you and what you paid them back

## 1.9.1

- **Split an existing expense:** "Split with friends" is now on the Edit expense screen too. Saving lowers the expense to your share and creates the IOUs in one step (new database function `loan_split_existing`). If your share is RM0, the expense is removed from History
- An expense can only be split once. Editing one that is already split shows who it was split with instead of the switch
- Placeholders no longer use personal examples, so family members can use their own accounts

## 1.9.0

**Friends & IOUs.** Track money between you and friends, in both directions. Not a new tab: open it from the card under the Ask bar on Home, or Settings > Friends and IOUs.

- **Split with friends** on the New expense screen: the amount is the whole bill, pick friends, split equally (with or without you) or type custom amounts. Your share is logged as a normal expense; the rest becomes IOUs. One database call, so it is all or nothing
- **Friend page:** net balance ("Ali owes you RM65"), open items, history, "I paid for Ali", "Ali paid for me" (optionally also logs your share as an expense), record a repayment, Settle up, delete items
- **Two-way:** items in opposite directions cancel out, and repayments clear the oldest items first
- **Remind** opens WhatsApp with a pre-filled message listing what is owed (add the friend's phone number to open their chat directly)
- **Ask** can answer "Who still owes me money?", "How much do I owe Mei?" and similar (new read-only tool, `get_friend_balances`)
- Repayments never touch the expense log, so nothing is counted twice. The dashboard, History, budgets and subscriptions are unchanged
- New migration `20261104000000_friends_iou_module.sql` (tables `loan_friends`, `loan_entries`, `loan_payments`, view `loan_balances`)

## 1.8.0

**Garage look.** The app now uses the same "Liquid Glass" styling as the Garage app. Looks only: no data, database or feature changes.

- New `src/glass.css` theme layer, loaded last in `src/main.tsx`: soft glow background, frosted glass cards, bigger rounded buttons, monochrome progress bars (over-budget stays red)
- Bottom bar is now a floating glass capsule with Home, History, Subscriptions and Settings, plus a round + button beside it to add an expense. Still five items; the due-soon badge on Subscriptions is kept
- Ask bar, Ask sheet, popups and the toast are frosted to match
- Status bar and home-screen icon background colours updated to match (`index.html`, `vite.config.ts`)
- To undo the look, delete the `import './glass.css'` line in `src/main.tsx` (and restore the old TabBar from git)

## 1.7.1

- Others now sits at the end of every category list, just before N/A

## 1.7.0

- Categories are listed A to Z, with N/A always last, in Settings > Categories, on the New / Edit expense screen and in the History filter pills (one shared sort in `src/api.ts`, `sortCategories`)
- History remembers the category and "To check" filters while the app is open: open an expense and go back, or save it, and the same filtered list is shown. Tap "All" to clear. The "To check" link on Home still opens with only that filter on
- A remembered category that has since been hidden or deleted is cleared automatically

## 1.6.0

**Delete categories, safely.** Settings > Categories now has a delete (bin) button on each category.

- A category that no expense uses can be deleted after a confirmation. If it had a budget, the popup warns that your total budget will go down
- A category that any expense uses can't be deleted. The popup says how many expenses use it and offers "Hide instead", so past expenses keep their category
- The database enforces the same rule, so even an expense logged by Apple Pay a moment before you tap Delete is protected
- Hidden badge now sits under long category names so names no longer break mid-word

## 1.5.0

**Remarks on expenses.** An optional note when you add or edit an expense in the web app.

- New Remarks field on the New expense / Edit expense screen (optional, up to 500 characters)
- History shows the remark in grey under the expense, and the search box now looks in remarks too
- "Ask about your expenses" also finds words in remarks
- CSV export puts the remark in the Remarks column (after "To check" if the expense is flagged)
- Apple Pay / Shortcuts entries are unchanged: they save with no remark, and you can add one later by editing
- Database: new nullable `remarks` column on `transactions` (`supabase/migrations/20261026000000_transaction_remarks.sql`)

## 1.3.0

**Ask about your spending.** Type a question and get an answer from your own transactions.

- Sparkle icon in the header of every main screen and an Ask bar at the top of Home, both opening the same chat
- Answers such as "How much have I spent on petrol this month?", "My 5 biggest expenses this month" or "Am I over budget on any category?", with the transactions behind the number shown underneath
- Follow-ups keep their context ("and last month?")
- Runs on Google Gemini's free tier through a Supabase Edge Function (`supabase/functions/ask-expenses`); the key stays on the server
- The assistant can only read: two new `security invoker` database functions, `ask_sum_spending` and `ask_search_transactions`, plus the existing budget breakdown
- Setup is in docs/SETUP.md section 5c, and docs/ASK.md explains privacy, limits and troubleshooting

## 1.2.0

Phone push notifications for subscription alerts.

- Settings > Notifications: turn on, send a test, turn off (per device)
- One notification per charge, around 9:00 AM Malaysia time on the day its alert window opens
- Free trials alert before they end so you can cancel; yearly renewals use their longer lead time
- More than three items on the same day are combined into one summary notification
- Tapping a notification opens that subscription
- Built on Web Push: a Supabase Edge Function (`supabase/functions/push`), a daily pg_cron job and a service-worker handler

## 1.1.0

New **Subscriptions** module for recurring payments, completely separate from the expense log.

- Upcoming list grouped by This week, Later this month, Later
- Monthly commitment (items in a free trial are not counted until the trial ends) and yearly cost per item
- Calendar view with a dot on every due date
- Alerts before the due date, set per item (1 to 30 days). Flagged items show a bell and a count badge on the tab
- Free trial end date with a "cancel before" banner
- Price history, recorded automatically whenever the amount changes
- Yearly renewals (default alert 30 days ahead)
- Optional attachments (photo or PDF, private storage)
- Pause, resume, mark as cancelled, delete
- Tab bar now has five tabs

## 1.0.0

First release, replacing the Google Sheets tracker.

- Quick add with description autocomplete that fills the category
- History with search, category filter and "To check" review
- Home dashboard: spent, budget pace, KPIs, category vs budget, day-by-day calendar
- Categories, budgets and income management (budgets apply from a month onward)
- One-time CSV import from the old Google Sheet with monthly reconciliation
- CSV export backup
- Installable PWA, light and dark mode
