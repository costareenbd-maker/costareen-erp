# LinkedIn Premium Business: what changes in the ERP (18 Dec 2026)

Owner, 18 Dec: the LinkedIn rules and plans were written for the FREE account; he now pays for
**LinkedIn Premium Business** on his personal profile and wants every plan updated so no paid feature is missed.
Shared note (all desks): `G:\_ai\LINKEDIN-PREMIUM.md`. That is NOT Sales Navigator and NOT a Premium Company Page.
The Benndar LinkedIn desk checks the real feature list on his account and fills the "Verified features" table there;
until a line is verified, treat it as "likely".

## Where the ERP assumed a free account

| Place | Free-account assumption | Premium change | Status |
|---|---|---|---|
| Leads, source "LinkedIn" (`handlers/leads.js` SOURCES) | paste a profile/page or import an export | same intake (still no scraping, no API); the note now also names InMail replies and profile viewers as places a lead comes from | done 18 Dec |
| Leads, lead record | stages New / Contacted / ... only; no LinkedIn touch kinds | log LinkedIn touches on the lead's timeline: connection sent, InMail sent, InMail replied, viewed my profile | built 18 Dec (li-premium-1) |
| Leads, ranking | no company facts | Premium company insights (headcount, growth, hiring) typed in by hand on the lead: `size`, `growth`, `hiring` | built 18 Dec (li-premium-1) |
| Brand desk LinkedIn lane (brand-17; bridge in `G:\bendar-brand`) | connection note <= 200 chars; few personalised notes a month; DMs only to connections | note length 300 once verified; InMail as a fourth draft kind to non-connections, counted against the shared InMail ledger | Brand desk owns the bridge; told via the shared note |
| Brand desk caps (connect 80/week, warm-up 5/8/8, invites stop under 30% acceptance) | community numbers for any account | **unchanged** until the real weekly invite limit is seen on his account | no change |
| benndar.com RFQ desk (bx-rfq-1, release #105) | none: RFQs come from the website form | a LinkedIn buyer who later sends an RFQ is linked by e-mail to the lead (already de-duplicated by e-mail) | no change needed |
| Sales agent / CRM tools | no LinkedIn step | none | no change needed |

## Stage li-premium-1 (owner said yes 18 Dec; built, on dev; live after his yes)

1. Lead timeline: `erpLeadAct({id, li: 'connect'|'inmail'|'inmail_reply'|'viewed'})` writes an event ("LinkedIn: InMail sent")
   and moves a New lead to Contacted on connect/InMail, Interested on an InMail reply. Owner-only ("Only me") like Leads.
2. InMail count: the Leads screen shows "InMail used this month" from those events, so the ledger in
   `G:\_ai\LINKEDIN-PREMIUM.md` and the ERP agree. Credits left is typed by hand (LinkedIn gives no API).
3. Company facts on a lead: `size` (employees), `growth` (% a year), `hiring` (yes/no), typed from the Premium
   company page. Sorting by "best fit" uses them after the existing priority.
4. Tests in `supabase/tests/leads_test.mjs` (touch events, stage moves, other business untouched, staff refused).
5. Deploy to the dev ERP only; live after the owner's yes.

## Rules that do not change

Manual, human pace in his own Chrome; no automation, scrapers, auto-invites or auto-messages. Every invite batch,
InMail, message or public post on his name needs his own yes. No AI note on LinkedIn. Brand fence holds:
Benndar, Oliareen, Costareen and the Brand desk never share leads or facts. Benndar outreach excludes Magpie Foils.
