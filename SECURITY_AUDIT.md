# Collaviya: RLS and security audit

**Date:** 28 November 2026
**Scope:** every table, view, storage bucket and database function in the Supabase project
**Result:** 2 problems found and fixed (update `010_security_hardening.sql`). Everything else passed.

## Summary

| Check | Result |
|---|---|
| Row-level security switched on for every table in `public` (17 tables) | ✅ Pass |
| Every table has rules for who can read, add, change and delete | ✅ Pass (45 rules) |
| Storage: chat files, brand files and shoot videos open only for the right people | ✅ Pass |
| Nobody can sign up as staff, or change their own role or status | ✅ Pass |
| Emails and phone numbers hidden from other users | ✅ Pass |
| Secret settings (push key) unreachable from the website | ✅ Pass. They're kept in a private schema that the website can't reach. |
| Database functions run with a fixed, safe search path | ✅ Pass (35 of 35) |
| **Internal functions callable directly through the API** | ❌ **Found → fixed in 010** |
| **Directory view: visitors could list users, signed-in users could edit others' profiles** | ❌ **Found → fixed in 010** |

## Problems found

### 1. Internal functions were open to anyone
Supabase lets anyone call database functions through the API unless they're locked. Four internal helpers weren't locked:

| Function | What someone could do with it |
|---|---|
| `notify` | Send any user a fake notification, for example *"Your account is suspended, log in at evil-site.com"*, without even being logged in |
| `log` | Write fake entries into the team's activity log |
| `staff_ids` | Get the list of team account IDs |
| `profile_name` | Look up the name of any account, including unverified ones |

**Fix:** only the database's own triggers can use these now. Trigger functions are also blocked from direct calls. The site's own actions (`pick_applicant`, `remind_invoice`, `remind_booking`, `save_push_subscription`, `remove_push_subscription`) are limited to signed-in users, and each one also checks who is calling.

### 2. The directory view could be misused
`directory` is the list of verified users that the site shows, for example influencers to book. It has no emails or phones. A database view runs with the owner's rights, and Supabase's default permissions also allow changes through views. Together that meant:
- a logged-out visitor could download the whole list of verified users (names, companies, addresses, rates)
- a signed-in user could **edit another user's** company name, address or bio through the view

We reproduced both on a test copy with Supabase's default permissions. For example, one user renamed another's business to "SCAM - do not trust".

**Fix:** the directory is now read-only and readable only by signed-in users. It's also marked `security_barrier`, so its filter can't be bypassed.

## Who can do what (main tables)

| Table | Read | Add | Change | Delete |
|---|---|---|---|---|
| profiles | own profile; team sees all | (sign-up only) | own profile; team any. Role, status and email: team only | nobody |
| directory (view) | signed-in users: verified people, no email or phone | nobody | nobody | nobody |
| campaigns | business, its manager, team; managers see open ones | business (own) | members, within the stage rules | nobody |
| drafts | campaign members | assigned manager | manager edits; only the business approves | nobody |
| messages | campaign members | members, as themselves | nobody | nobody |
| invoices | business, manager, team | automatic | team only | nobody |
| bookings | business, influencer, booker, team | business, its manager, team | people on the booking. The fee can't change; only the business approves | nobody |
| shoot_calls | business, team, verified influencers (open calls) | business (own) | business, team. Can't reopen | nobody |
| shoot_applications | applicant, call owner, team | verified influencer, open calls only | withdraw / apply again; picking only via `pick_applicant` | nobody |
| brand_kits, brand_files | business, its managers, booked influencers, team | business | business | business, team |
| posts, social_accounts | business, team | business, team | business, team | business, team |
| notifications | own only | automatic | mark own as read | nobody |
| activity | team; members see their campaign | automatic | nobody | nobody |
| packages | everyone sees visible ones; team sees all | team | team | team |
| push_subscriptions | own devices | via `save_push_subscription` | nobody | via `remove_push_subscription` |

## How it was tested
- **Database tests** (`supabase/test/`): 6 test sets act as each kind of user (visitor, business, manager, influencer, team) and try both allowed and forbidden actions. The new `test_security.sql` repeats the attacks above and confirms they're blocked.
- **Results before and after the fix are identical** for every allowed action, so nothing that should work was broken.
- **Website tests** (`build/test/`): 9 browser test sets click through every role.

## Recommended next steps
1. **Run `010_security_hardening.sql` on the live database** (Supabase → SQL Editor). The last line should show `false | false`.
2. Turn **email confirmation** back on once the domain email is set up, so nobody can sign up with someone else's email.
3. Turn on **2FA** for the Vercel, Supabase and GitHub accounts.
4. Re-run this audit after every database update. The tests make it a few minutes' work.
