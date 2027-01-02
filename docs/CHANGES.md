# Deliberate changes since the web app stopped following the sheet ERP

2026-10-02
- Sign-up closed; e-mail confirmation required; passwords 10+ characters.
- The not-signed-in role has no permissions at all (021_lockdown.sql).
- Wrong staff codes are limited per internet address (20 / 15 min) as well as per device (5 / 15 min); counts forget after 15 quiet minutes.
- `sheet-sync@costareen.app` service login deleted (the sheet mirror was never built).
- Browser security headers (Content-Security-Policy etc.).
- Read-only requests run in parallel; list tables become cards on phones.

2026-10-02 — Phase 1 (app frame)
- `web/app.html` is now the page's source (forked from the patched sheet page; old build kept in `web/legacy/`). `web/build.py` only stamps the server address.
- Every `window.confirm / prompt / alert` (59 places) became an in-page dialog (`uiConfirm`, `uiPrompt`, `uiAlert`): heading + explanation, red button for risky actions, Enter / Escape, keyboard kept inside.
- Each screen has an address (`#/sales`); Back, Forward and reload stay inside the app.
- Sign-in screen: Staff / Owner tabs, "Forgot the password?", no error shown on a first visit, top bar hidden until signed in.
- Phone: bottom bar with Invoice, Sales, Customers, Products, More.
- Tools became "Maintenance" with only the six jobs that still mean something (sheet repairs removed).
- Wording: no more "sheet", tab names (SALES_LOG …) or "Drive" in what people read.
- Save-invoice summary shows what is paid now and what is due by the chosen pay mode (it used to show the whole total as due).
- "No internet connection" bar.
- Not in this phase after all: global search (comes with the invoice / customer / product pages in Phase 2-3), owner second step (Phase 5, with the Security section), removing Refresh (kept as an icon until data refreshes by itself, Phase 6).

2026-10-02 — Phase 2 (daily screens)
- New server functions (handlers/pages.js, tests/pages_test.mjs): `erpInvoice` (one invoice: lines, payments, returns, parcel, change history), `erpCustomerPage` (one customer: figures, invoices, payments, dues, advance), `erpSearch` (invoices, customers, products). All read-only, sales role and up, no cost or profit in them.
- `erpSales` takes `offset`: the Sales list pages through every invoice (100 a page) instead of stopping at the newest 100.
- Invoice page (`#/sales/<invoice no>`): everything about one sale, with Open PDF, Receive payment, Send parcel, Return, Fix details, Cancel sale. It re-reads itself after any save.
- Customer page (`#/customers/<key>`): owes / advance / bought / average, invoices, payments, with New invoice, Statement, Receive payment, Edit.
- "Receive payment" now opens on the Sales screen and the invoice page (the box used to be drawn only on Customers).
- Search box in the top bar (press `/`): type part of an invoice number, name, phone or product. Enter opens the first result.
- New invoice: customer and product search on the left, invoice lines and totals on the right (wide screens). Typing an exact SKU (or a search with one match) and pressing Enter adds it to the invoice.
- Bug fixes: a phone stored with spaces/dashes/+880 is matched again (`'\D'` inside a JS template reached Postgres as `'D'`; now `'[^0-9]'` in catalog.js, sales.js, pages.js); a sale with no address no longer wipes the customer's saved address.
- Still to do in this area: the Customers list itself is filtered in the browser and shows 300 rows at a time (search reaches everyone); database paging for it comes with Phase 6.

2026-10-02 — Phase 3 (goods)
- `supabase/022_product_history.sql`: table `product_changes` + a trigger on `products`. Every change of selling price, wholesale price, cost or status is written down by the database itself, with who did it.
- New server functions (handlers/goods.js, tests/goods_test.mjs, 25 checks): `erpProductPage` (one product: figures, stock ledger with running balance, 12 months of sales, latest invoices, supplier orders on the way, price/cost changes) and `erpStockCount` (a physical count: one ledger line per difference, all or nothing). Supplier is manager and up; cost, margin, stock value at cost, receipt prices and cost changes are shareholder and owner only - left out on the server, not hidden in the page.
- Product page (`#/products/<sku>`): opened by clicking a product name or a search result. Actions: Add to invoice, Edit, Receive, Adjust, Discontinue / Reactivate. It re-reads itself after any save.
- Stock entry is four tabs instead of one long page: Receive, Count & adjust, Supplier orders, To order. Ticking products under "To order" and pressing "Add to a new order" switches to Supplier orders.
- Stock count: type what is on the shelf beside what the books say; the difference shows as you type; saving corrects the books and records "counted X, books said Y".
- The Diagnostics card is gone from Products (it stays under Maintenance).
- Test harness: the stand-in `auth.uid()` no longer fails on an empty session (the real one never did).

2026-10-02 — Phase 4 (money)
- Dashboard: every attention card opens the list behind it already filtered (out of stock, To order, invoices with a due, parcels to send - new card). Top products open the product page, recent orders open the invoice. The data-quality notes and the "saved copy, updating" stamp are gone. Sales has a "To send" filter.
- Profit & loss: 6 or 12 months, Earlier / Later, Download as CSV (opens in Excel). Click a month to see it invoice by invoice (net sale, goods cost, profit) with a jump to that month's expenses. Server: `erpPnl` takes `to`; new `erpPnlMonth`.
- Expenses: a receipt (photo or PDF, up to 3 MB; phone photos are shrunk before upload) can be kept with any entry and opened later - `erpExpenseReceipt`, `erpExpenseReceiptUrl`, files under `receipts/`, column `expenses.receipt` (023). The owner can change the category lists of each section - `erpExpenseCategory`, kept in config `expense_categories`.
- Capital has two tabs: Capital and Partnership (handlers/partners.js, tests/phase4_test.mjs, 59 checks). The rules are the database's (005_partnership.sql):
  - In your own business: start a joint pool (you get an invite code), join a partner's pool with a code, see partners' stock counts (never cost or price), switch that off for your own stock, and write down sales from each other's own stock (record, other side confirms, owed side marks paid).
  - A joint pool is a business in the top menu, marked "(joint pool)". Inside it the Partnership tab shows the month: sales, profit, capital, stock at cost; per partner capital, share, sales, profit share, cash held, cash due, and who hands how much to whom. The pool's book takes capital in / out, expenses a partner paid, and cash handed over. A finished month can be closed (frozen).
  - In a pool, a partner set to "wholesale" is offered the wholesale price of a product where one is set (catalog.js).
- 023_phase4.sql: `expenses.receipt`; `create_pool_invite` no longer depends on pgcrypto being on the search path.
- Not done here: wholesale price is not yet a field on the product form (set per product in a later phase); P&L PDF export.

2026-10-02 — Phase 5 (settings and security)
- Settings is five tabs: Business (logo, defaults, add a business, a company for a partner) · People (requests, staff, devices) · Lists · Connections (AI access, WhatsApp, courier) · Security (second step, activity, backups). Connections and Security are the owner's only.
- Second step for the owner (authenticator app, Supabase TOTP): switched on under Settings → Security by scanning a QR and confirming a code. The sign-in screen then asks for the 6-digit code after the password. The server enforces it (index.ts `verifyUser`): an account with a confirmed second step is only let in by a session that passed it. If the phone is lost, the factor is removed with the admin API (`DELETE /auth/v1/admin/users/<id>/factors/<factor id>`).
- Activity log (024_security.sql `erp_activity`, core.js `logActivity`, handlers/security.js `erpSecurity`): who opened the app (once per half hour per person) and every change, in plain words, with device and internet address. Only a few safe words of what was touched are kept (invoice number, SKU, month) - never a payload. Kept 90 days. Owner only.
- A company for a partner (`erpPartnerCompany`): makes a separate business owned by the partner's own login (their e-mail), e-mails them a link to choose a password. The creator is not a member of it. The old sheet-era "Start a business for a partner" card is gone.
- Product form has a Wholesale price (optional); changes show in the product's price history.
- BUG FIXED (was live): handlers that read a secret or the kept dashboard from inside their transaction (`ctx.sql`) took a second connection from the same pool of three. Three such calls at once stopped the function for good - seen as a screen that loads forever. `ctx.sql` is now its own small pool (`deps.sqlAux`). tests/phase5_test.mjs has a check that fails without it.
- Not done here: secrets into Supabase Vault; staff session expiry / PIN; alerts to the owner (Phase 6).

2026-10-02 — Phase 6 (scale and alerts)
- Measured first (local, real data and the same data x10 = 10,450 invoices). Every screen call grew from ~40 ms to ~300 ms. The cause was not the queries but row-level security: `is_member(business_id)` was called once for every row a query looked at.
- 026_rls_fast.sql: the 171 policies written as `is_member / is_manager / is_shareholder / is_owner (business_id)` now ask once per query - `business_id in (select my_business_ids('<level>'))`, and that function is built from the same four functions, so who may see what is unchanged. All 17 suites (cross-business isolation, partnership, roles) pass against it; outside access still refused. Result at x10: erpSales 300 -> 40 ms, erpCustomers 270 -> 20, erpCatalog 210 -> 30, erpPnl 290 -> 35, dashboard 350 -> 95. On today's data everything is 5-30 ms.
- lib/tabs.js: the sales log is kept in memory between calls and reused while its fingerprint (row counts + newest change, `xmin`) is unchanged; rows are frozen. A sale, an edit, a delete, a direct database change and a rolled-back save are each covered by a test.
- Customers: `erpCustomerList` filters, sorts and pages on the server (100 a page); the screen no longer downloads every customer, and they are no longer loaded at start-up.
- No Refresh button. Figures are read again when the window is come back to (after a minute away), every five minutes while open, and after every save. Nothing is redrawn under someone who is typing or has a form open.
- Alerts (handlers/alerts.js, 025_alerts.sql): a bell in the top bar for the owner and shareholders - a device waiting to be let in, a night job that failed, no backup for 36 hours, many refused actions. The owner can add a WhatsApp number; a new timer (`erp-alerts`, every 10 minutes) sends what is new, once each, through the business's own WhatsApp link.
- A staff device not used for 30 days has to be allowed again (core.js `DEVICE_IDLE_DAYS`).
- Timers (jobs.js) use the side pool for `ctx.sql` too.
- Not done: secrets into Supabase Vault; the dashboard is still worked out in JavaScript (95 ms at x10 - fine for years at this size).

2026-10-02 — Phase 7 (go-live, prepared)
- `deploy/start_fresh.py`: empties one business's trial data in one transaction after writing a copy to disk. Without `--yes-delete "<name>"` it only lists what would go and what would stay. `--keep-lists` keeps products, customers (totals cleared), cost book and expense set-up. The invoice counter is left alone.
- `tests/golive_test.mjs` (26 checks, needs IMPORT_DIR): the same wipe on a copy of the real data, then every screen on empty books, opening stock, first invoice.
- Stock count: a product counted for the first time is written as OPENING stock at its cost price ("Opening stock <date>"), not as an adjustment.
- `docs/GOLIVE.md`: the day, step by step.
- Not run on live: the wipe itself (waits for the owner's day), Supabase plan.
- Known gap: customers' unpaid amounts at go-live have no "opening balance" entry yet.

2026-10-03 — Sign-in removed: access by private link (owner's decision; a different per-person system is to replace it later)
- No sign-in screen. A device gets in by opening `https://erp.costareen.com/#k=<key>` once; the key is kept on the device and taken out of the address bar at once. Without a key the page says "Private system" and the server answers nothing.
- 027_access_keys.sql `erp_access_keys`: only a SHA-256 of each key is stored; server-only table. A key acts as the owner (everyone who gets in has full access). core.js `authenticate`: key first; with `deps.linkOnly` (set in index.ts) staff codes and owner e-mail sessions open nothing. Wrong keys are limited per internet address (20 in 15 minutes).
- Settings → Security → Access links (handlers/access.js): make a link per person or device (shown once), see when each was last used, switch one off (stops at once). The link a device is using cannot switch itself off. The activity log names the link.
- Settings lost the People tab and the second-step card (codes, devices and the authenticator are not in use). The code for them is still there, switched off.
- "Sign out" is "Forget device".
- tests/access_test.mjs (26). First key for the owner made with a one-off script; a lost link is replaced the same way (insert a new hash).
- First full run of the live site signed in (through the link): dashboard, product page, sales, invoice page, P&L, customers, partnership, security all open.

2026-10-03 — Look 2 (Odoo-style), step 1: the shell
- Owner asked for the look and way of working of Odoo. Patterns are followed; no Odoo code, icons, logo or name is used.
- Home screen (`#/home`, the landing page): a grid of apps - Dashboard, Sales, Contacts, Inventory, Accounting, Settings - with a count badge. `APPS` in web/app.html maps each app to the existing screens.
- Top bar: apps button, the open app's name, its screens as a menu (New invoice / Invoices / Web orders / Quotations …), search, business, bell, account menu (name, theme, Forget device). The side menu and the phone bottom bar are gone (hidden; the old nav element is still what roles and routes read).
- Breadcrumb row under the bar: `Invoices / INV-…`; the first part goes back to the list. The "← All …" links are hidden.
- Colours and shapes: purple primary, teal links, flat cards, 4-6 px corners, grey table headers, underline tabs. Light theme is the starting theme (once; the person's own choice holds after).
- All of it is one block at the very end of web/app.html ("look 2 - step 1"); the screens underneath are unchanged.
- Next steps: list view (search facets, group by, select + bulk), form view (status bar, smart buttons, tabs, notes), kanban, graph / pivot.

2026-10-03 — Look 2, step 1b and step 2
- 1b: the apps button opens a drop-down over the screen instead of replacing it; the app opens on the Dashboard (Products for staff below shareholder).
- 2: the list view, as in Odoo, for Invoices, Products and Customers.
  - Server: `handlers/listview.js` `erpListView({model, search, filters, groupBy, group, order, offset, limit, exportAll})` (read, role per list). Each model declares its search fields, filters (grouped in sets: "or" inside a set, "and" between sets), group-bys, columns and totals. Money columns / filters only for manager and up (customers' "Owes"), supplier group only for manager and up. `erpSales({all:true})` gives every invoice (no outside call) for it. tests/listview_test.mjs (31).
  - Page: search box that turns typing into facets ("Search Customer for: …", arrows + Enter, Backspace removes the last facet); ▼ menu with Filters, Group by and Favourites (saved per device); click a column to sort; groups fold open with their counts and totals; tick boxes with "select all N", Export (CSV) and, for products, Discontinue / Reactivate; pager 80 a page; totals row; a row opens its record page. Phone: fewer columns, menu stacked.
  - Kept around the lists: Invoices - the due box, "Waiting for Steadfast", Steadfast money; Customers - the account box, the customer form, "Customers who owe" / advances; Products - the product form ("New").
  - Gone from the list rows: the per-row buttons (Add, Edit, Return, Fix, Cancel, Statement, Due …) - each is on the record page that the row opens.


2026-10-03 — Look 2: side menu back
- Owner: the apps button and top menus made getting around harder; colours, icons and the rest are liked. The side menu is the navigation again (always on screen; drawer + bottom bar on phones, as before), in the new look: each screen has a coloured icon tile in its app's colour. Apps button, app name, top menus and the apps drop-down are hidden (code kept). Purple top bar keeps search, business, bell, account menu. Breadcrumb row and the list views stay.

2026-10-03 — Theme library
- Account menu → Themes…: 12 ready-made themes (Plum, Ocean, Forest, Teal, Indigo, Royal, Rose, Crimson, Sunset, Gold, Slate, Midnight), "my own colours" (main colour + link colour), and Light / Dark. A theme is two colours; top bar, buttons, selected menu line, soft tints and the dark variant are worked out from them (`:root[data-pal]`, `--pal`, `--pal2`), and the text on the main colour turns dark when the colour is light.
- Kept per person: `erp_prefs.look` (028_look.sql), `erpSetLook`, returned by `erpBusinesses`; also in localStorage `cz_look` so it is there before the server answers. The server accepts only a theme name or `custom|#rrggbb|#rrggbb`.

2026-10-03 — Plan A1 and A2 (profit is right)
- **A1 - the cost of a sale is fixed on the day of the sale.** `invoice_lines.unit_cost` is written when the line is saved (the product's own cost, or the price book's where it has none) and every profit figure reads the line (`soldCost` in handlers/dashboard.js; the sales log carries it as `SL.unit_cost`). A later shipment or a price-book change no longer moves a month that is over. A return takes the cost of the sale it returns. A line sold when no cost was known falls back to today's cost until one exists. `erpFreezeSaleCosts` (owner) writes today's cost on lines made before this - run once on live: 1,588 of 1,591 lines, figures unchanged. 029_sale_cost.sql, tests/a1_test.mjs (16).
- **A2 - one net profit.** `pnlFor(ctx, months)` is the only place a month's profit is worked out: sales - returns - cost + delivery charged +/- courier differences - what the courier kept - expenses. Profitability, Expenses (now shows the delivery-and-courier part between gross and net; export has the lines too), Dashboard (`profit.monthNet`) and Capital (shareholders' earned profit, month close) all read it. Before, Expenses and Capital used gross less expenses. tests/a2_test.mjs (8). On live the September figure on Expenses/Capital moved from 300,219 to 301,224 (delivery charged), now equal to the P&L.

2026-10-03 — Plan A3 (money accounts)
- New screen **Money** (side menu, under Money): the accounts the owner makes - cash, banks, wallets, the courier holding collected cash - each with what it holds, and the statement of any one of them with a running balance. Accounts are added, renamed, given an opening balance and retired freely (a retired one keeps its history; it must be empty first).
- Nothing is entered twice. `payments`, `expenses`, `capital_book` and `courier_payouts` each got `account_id`, written when the row is made; a statement is read from those rows. `money_moves` holds only transfers between accounts and corrections after a count (030_money_accounts.sql). handlers/cash.js; tests/a3_test.mjs (43).
- Where money goes by itself: each payment method is mapped to an account, expenses have a usual account, courier payouts a usual bank (config `money_rules`). The map decides NEW rows only; a row already written keeps its account, and one row is moved with "Wrong account" (owner, logged). What is not money - Adjusted, Returned, Advance - touches no account. A refund leaves the account; a struck-out expense gives the money back; an investor's return is counted once.
- "Waiting for an account": courier payouts with no bank yet, and payments taken by a method that has no account - in no balance until placed.
- Move money (transfer, both sides), Count / correct (the book follows the count, with the reason), strike out - never delete.
- Expenses: "Paid from". Capital: "Account" in place of "How".
- Fixed on the way: courier payout dates left by the import as spreadsheet serial numbers were unreadable, so courier fees were missing from the P&L (`looseDate` in lib/time.js).
- Go-live wipe keeps the accounts and empties their movements.

2026-10-03 — Plan C1 (row buttons back)
- The list rows carry their most-used actions again, one click: Invoices - Pay (when something is due), Return, PDF; Products - Add (to the invoice being written), Edit; Customers - Invoice, Pay (when they owe), Statement, Edit. A click elsewhere on the row still opens its page. Hidden on phones (the row opens the page there). Server rows carry a small `act` object for this (handlers/listview.js).

2026-10-03 — Plan A4 (suppliers, and what is owed to them)
- New screen **Suppliers** (side menu, Goods): everyone the business buys from - names already used on products, orders and stock appear without any typing - with what is owed to each, and the total owed. A supplier's page: details (country, currency, phone / WeChat, note, what was owed at the start), products from them, orders on the way, and the account line by line with the balance after each.
- A shipment received with the supplier named on it adds a bill for the goods (not the freight): from the shipment total, or line by line at the order's prices when a supplier order is ticked off. A bill can also be typed in. A payment comes out of a money account (required once accounts exist), may carry the amount in their currency and how it was sent; paying more than is owed is an advance. Struck out, never deleted - a struck-out payment gives the money back to its account.
- A rename follows through products, stock movements, orders, bills, payments and the suppliers list.
- 031_suppliers.sql (suppliers, supplier_bills, supplier_payments), handlers/suppliers.js, tests/a4_test.mjs (25). Money statements show "Paid to supplier …". Managers see suppliers; paying and bills are shareholder and up; striking out is the owner's.

2026-10-03 — Plan A5 (currencies and landed cost)
- **Currencies** card on Product cost: every currency the business buys in, its rate in taka, and each earlier rate by date. RMB and USD are offered from the start; any other is added there. The old single "TK per RMB" box is gone (RMB is one of the currencies; the old setting is kept in step).
- Price book: each row has a price and the currency it was quoted in (TK, RMB, USD, ...). A new rate changes what the book lands at; stock already bought keeps its cost.
- Receive stock: "Imported — foreign money" takes any currency with the rate of THAT shipment (a rate far from the usual one is refused). "Other costs of this shipment" (customs duty, C&F agent, local transport, ...) are each written down and spread into the unit cost with the freight. Goods, shipping and each other cost can name the money account that paid (shareholder and up); the account statement says what it paid for. The supplier is billed for the goods only, in the foreign amount and taka.
- 032_currencies.sql (currencies, currency_rates, shipment_costs, cost_book.buy_amount/buy_cur), handlers/currency.js, tests/a5_test.mjs (27).
- Not done yet: a separate buying price per product per supplier.

2026-10-03 — Plan A6 (capital corrections)
- **Investor return, month by month.** Each month's return is worked out on the money the investor had in during THAT month (a percentage day by day, so money added on the 16th earns from the 16th; a fixed monthly amount is the amount). Adding or taking back money no longer rewrites earlier months. It falls due when the month ends; the running month shows as "this month so far".
- **A cost of the month it fell due in.** Profit and loss, Expenses, Dashboard and Capital all carry the return in the month it was earned ("Investor returns"). Paying it only settles what is owed - it is no longer a second expense on the day of payment (and still moves the money account).
- **No profit without an owner.** The "stays with the business" wording is gone: shares under 100% show a warning, and a month cannot be closed until the shares make 100%.
- **A closed month closes the whole books.** Nothing can be dated into a closed month or any month before it, nor struck out of it: sales, expenses, capital lines, supplier bills and payments, transfers. Voiding an invoice of a closed month is refused (cancel it instead - the goods come back today). The owner can reopen the latest closed month, with a reason.
- 033_book_lock.sql (books_locked_through(), delete policy for reopening), lib/period.js, handlers/returns.js, erpCapitalReopen, tests/a6_test.mjs (28).

2026-10-03 — Plan A7 (partnership corrections)
- **Settlement on money received.** A partner "holds" the cash actually taken from customers, by whoever took it (payments.received_by, set inside a pool) - not the invoices raised. A sale on credit is profit, but nobody's cash: "Customers still owe" is shown and shared by the capital ratio, like the stock. Returned goods, adjustments and credit moved about are not money.
- **One set of books for the pool's costs.** Inside a pool the normal Expenses screen takes no entries and points to the pool's book; the pool's Profitability, Dashboard and Expenses totals read their expenses from that book, so they agree with the settlement.
- **Lines are struck out, never removed.** A reason is required; the line stays, crossed through, with who and why, for every partner.
- **Capital inside a pool** shows only Partnership: no second shareholder/investor system there.
- 034_partnership_fix.sql (pool_settlement rewritten, received_by trigger, pool_ledger.voided_*), lib/pool.js; phase4_test.mjs now 75.

2026-10-03 — Plan B1 + B2 (the partner gets in; one inventory screen)
- **B1.** "A company for a partner" (Settings) now hands back the partner's own private access link, shown once. It opens THEIR login and company only - nothing of the creator's business. E-mail is optional (the sign-in screen is off). The partner makes further links for their own devices under Settings > Access links, and joins the pool with the invite code as before.
- **B2.** Products has a switch **Mine · Joint pool · Partner's · All, side by side** (only when the business is in a pool). Counts only for what is not ours; a partner who stopped sharing, and staff who are not in the pool, are told why a column is empty. Handler erpSharedStock (manager and up).
- Tests: phase5_test (37), phase4_test (80).

2026-10-03 — Plan B3 (one invoice, any stock)
- **Sell from the joint pool without switching business.** New invoice has "Selling from: My stock / Joint pool" (shown to pool members only). A pool sale is the pool's in every way - stock, tier price, invoice number, books - made by the person as the pool member they are; the money taken counts as held by them in the settlement. One invoice comes from one stock (no mixing on one paper). erpCreateInvoice `from`, erpPoolCatalog.
- **A partner's item moves the stock.** A partner deal can name the product code. The stock owner's books then carry it as a real invoice to "<Partner> (partner)" at the agreed price: stock out, cost, revenue, a due. It is made when the stock owner acts (records it, or confirms the other side's request). "Paid" receives the money on that invoice. A deal whose stock has left cannot be withdrawn - cancel the invoice first.
- 035_partner_deal_stock.sql (partner_deals.sku, invoice_no, partner_deal_note()). Fixed on the way: nothing. Tests: phase4_test (95).
- Not done: the selling side has no automatic purchase/sale lines for the partner's item in its own books (it sells something it never stocked); it records its customer sale and the cost by hand.

2026-10-03 — Plan C2 (one table style everywhere)
- Every table on the older screens (Stock, Expenses, Capital, Money, Suppliers, Product cost, Web orders, Quotations, Settings...) now has the look of the new lists: shaded header in normal case, same row height, row highlight, framed, group rows like the list's groups, sticky header in long tables. Style only (one CSS block "plan C2" at the end of app.html) - no screen logic changed. Phone card layout untouched.
- Not done: the older screens do not get the new list's search box / filters / group-by / favourites; that needs a server list model per screen.

2026-10-03 — Plan C3 (New invoice: faster, fits a phone)
- A bar that stays at the bottom of the screen: products and units, grand total, what is due, the first thing still missing, and **Save invoice** - no scrolling to the end to see the total or to save. On a phone it sits just above the bottom menu.
- Quantity keys (− / +) around every quantity box. Remove is a small ✕.
- Customer takes two lines instead of five (phone + name, delivery + date, address). On a phone the help lines are hidden and fields sit two to a row.
- Ctrl+Enter saves. Typing a code and pressing Enter (already there) now also works when selling from a joint pool.
- Layout only: every field, rule and id is as before (one block "plan C3" at the end of app.html).
- Not done: product photos in the search (products have no photos stored).

2026-10-03 — Plan C4 (dashboard trimmed)
- The dashboard keeps what needs doing, today and the month so far (with its two charts) in sight. Stock and cash, Top products / Stock health and Recent orders sit behind three tabs under them; the chosen tab is remembered on the device. Nothing was removed and no figure changed (block "plan C4" at the end of app.html).

2026-10-03 — Plan C5 (small things)
- **One search.** On a list screen (Sales, Products, Customers) the top search offers "Filter this list for …" first; Enter applies it to the list. The other results (open an invoice, customer or product) are still there to click.
- **Short help.** An explanation longer than a line is cut to one line with a "?" beside it; "?" opens and closes it, and it stays open while you are on that screen.
- **Phone menu.** The menu's groups fold (tap the group name). Overview and Sell start open, the group you are in is always open, the choice is remembered on the device.
- One block "plan C5" at the end of app.html; nothing else changed. Track C complete.

2026-10-03 — Plan D4 (quotation → invoice)
- **Invoice** button on every quotation in the list, and **Make invoice** on the open quotation. One click puts it on the New invoice screen: customer name, phone and address; each product at the quoted rate (as a discount per piece under the price list); the quotation's discount; its delivery charge. Then check and Save - the invoice notes which quotation it came from.
- It says plainly what could not be carried: lines that are not products in the list (services, free-text items), lines quoted above the price list (the invoice uses the price list), and VAT (invoices here have no VAT line).
- Page only (block "plan D4"); createInvoice already took a note.

2026-10-03 — Plan D3, first half (product photos)
- A **Photo** card on every product's page: add, change, remove (manager and up). The picture is made smaller in the browser before it is sent (full picture up to 1200 px kept in storage; a tiny square one kept with the product for lists).
- The small picture shows in the Products list, in the product search on New invoice, and in Receive stock's search. Tapping the photo on the product page opens the full picture.
- 036_product_photos.sql (products.photo, products.thumb), goods.js erpProductPhoto / erpProductPhotoUrl / erpProductThumbs, tests/d3_test.mjs (13).
- Not done yet: photos in the price-list PDF; colour variants (second half of D3).

2026-10-03 — Plan D3, second half (colour families)
- A **family** is a label shared by the colours of one product. Each colour stays its own product (code, stock, cost, history), so nothing recorded before changes and "Take apart" undoes it fully.
- Products → **Colour families…** (manager and up): suggests groups from category + brand + type, names can be edited, nothing is written until "Group the ticked ones" is confirmed. Existing families are listed with "Take apart".
- New invoice search shows a family as ONE row (colours, total stock, price); tap it and pick the colour (stock beside each, sold-out greyed). The Products list can be grouped by family.
- 037_product_family.sql (products.family), goods.js erpFamilies / erpFamilyApply / erpFamilyClear, catalogue + list carry `family`; tests/d3_test.mjs (24).
- Live: nothing grouped yet - 16 families are suggested (124 of 138 products) and wait for the owner's confirmation.

2026-10-03 — Plan D5 (notes and files on every record)
- A **Notes and files** card at the foot of every product, customer, supplier and invoice page: write a note, attach a photo or a PDF (photos are made smaller first; PDF up to 3 MB). Each line shows who wrote it and when. A manager can strike a line out with a reason - it stays readable, crossed through.
- Supplier notes are for managers and up, like the supplier pages themselves.
- 038_record_notes.sql (record_notes), handlers/notes.js (erpNotes, erpNoteAdd, erpNoteVoid, erpNoteFileUrl), tests/d5_test.mjs (19).
- Not done: an automatic "who changed what" history per record (the Security activity log is per business, not per record); notes on a shipment (shipments have no page of their own - use the supplier's page).
- Go-live wipe empties record_notes with the rest of the books.

2026-10-03 — Owner feedback: things that existed but could not be found
- Money: "Set up" is now **+ Add / change accounts** (primary button) and "Count / correct" is **Correct a balance**. Nothing else changed: adding a bank, wallet or gateway, renaming, retiring and the payment-method map were already there.
- Dues: the button "Receive payment" is now **Receive / adjust due** (it always opened the box that also reduces or increases a due, with a reason; shareholder and up).
- Sheet ERP cross-check (read only): the live sheet is at build b261003-0358; the web app was cloned from b261002-1321. Difference: Steadfast Express (delivery method, 105 first kg, same-day Dhaka city only), a consignment number typed on the invoice or added later from Sales (erpExpressLink), "Check deliveries now" + hourly check that clears the due when a parcel is delivered (erpCheckDeliveries), dashboard line for parcels that came back. NOT yet in the web app.

2026-10-03 — Caught up with the sheet ERP (build b261003-0358)
- **Steadfast Express** in the delivery list: same day, Dhaka city only, 105 TK first kilo; outside the city the form says so. It is booked by hand in Steadfast's panel, so it is not offered "Send parcel".
- **Consignment number on the invoice**: a box on New invoice (Express, or a courier parcel already booked in the panel), or "Add consignment number" on the invoice's page later. One parcel, one invoice. (erpExpressLink)
- **Check deliveries now** on Sales (manager and up) and an **hourly** check: a parcel the courier says is delivered has its payment recorded ("COD (Steadfast)", still with Steadfast until the payout) and the due cleared. Parcels that came back or were part delivered are listed for a person and counted on the dashboard. Website orders are followed through the website; an invoice typed by hand for a website order is first brought up to what the website charged. Every round is written to delivery_checks. (erpCheckDeliveries, job "deliveries", 039_delivery_checks.sql)
- tests/s1_test.mjs (22). Timer erp-deliveries installed on the live project.

2026-10-03 — Plan D1 (serial numbers and warranty)
- Product page → **Serial numbers and warranty**: "Sold by serial number" and the warranty in months. The warranty can be changed any time; it applies to sales from then on - units already sold keep what they were sold with.
- Numbers come in with the shipment (Receive stock shows a box per serialised product) or are added on the product page, never more than the units on the shelf; duplicates are refused by name.
- New invoice: a serialised product shows a serial picker per unit and the warranty for this sale (prefilled with the product's; a special deal can type another). The sale cannot save without naming the units (unless none is numbered yet). The invoice page and the PDF show S/N and "warranty until".
- Returns name the unit coming back (or, when the whole line comes back, every unit); damaged ones are marked. Cancelling an invoice brings its units back.
- Look up any serial from the top search or the product page: who bought it, when, warranty left. A shareholder can change one sold unit's warranty with a reason.
- 040_serials.sql (products.serialised, warranty_months; table serials), handlers/serials.js, hooks in invoice.js / sales.js / stock.js / pages.js; tests/d1_test.mjs (34).
- Not done: a warranty "end date" typed directly at the sale (months only); serials on the quotation; the go-live wipe clears the serials table with the rest (products keep their flags).

2026-10-03 — Plan D2 (repair / service jobs)
- New screen **Repairs** (Sell): a machine comes in (serial number first - one sold here fills in the machine, the customer and whether it is under warranty), the problem, what it came with. Job numbers JOB-yymmdd-nn.
- On the job: diagnosis, parts (searched from the product list; they leave the shelf when put on and come back when taken off; under warranty they are priced at 0 unless typed), labour, the charge = labour + parts. Status: received → diagnosed → waiting for parts → repaired → returned to customer; cancel (manager) puts every part back.
- Money: receive payments on the job (manager and up; they land in the money account by payment method); the due stays on the job. Repair income and the parts used go into the profit and loss (and the Expenses screen's net) in the month the machine was returned.
- 041_service_jobs.sql, handlers/repairs.js (erpJobs, erpJob, erpJobOpen, erpJobSave, erpJobPay, serviceFor), tests/d2_test.mjs (23).
- Not done: a job slip / receipt to print for the customer; jobs on the customer's page; the P&L screen shows repair income inside the net only (no line of its own yet); the go-live wipe clears jobs.

2026-10-03 — Plan D6 (Excel out, spreadsheet in)
- An **Excel** button on Products, Customers, Invoices, Suppliers and Repairs (manager and up) opens one panel: export any list as .xlsx (products, customers, invoices, suppliers, serial numbers, repair jobs, 90 days of stock movements, the price book for shareholders); import products, customers or suppliers from an .xlsx or .csv.
- Import reads the file in the browser (an .xlsx is unzipped and parsed there, no library), matches columns by their headings loosely ("Sell price", "Price", "sell_price"...), shows what would be added, changed, refused and skipped, and writes only after "Yes". Stock figures in a file are never applied (use Stock count). A manager's file cannot change cost (shareholder and up can). The same customer twice in a file: the later row wins.
- handlers/excel.js (erpExport, erpImport), tests/d6_test.mjs (26). The xlsx writer is the one Expenses already had.
- Not done: importing stock counts, invoices or payments from a file (on purpose - those are movements, not lists); Excel buttons on the older non-list screens (Stock, Money) - their data exports from the panel anyway.

2026-10-03 — Per-person sign-in (Odoo's way)
- Sign-in by **e-mail + password** is the door again for everyone (Supabase Auth; the screen existed and was switched off). "Forgot the password?" e-mails a link to choose a new one - the recovery root when a phone or PC is lost. "Have an access link?" keeps the old link way as a fallback; existing links still open.
- Settings → **Users** (owner): everyone in the business with role, last sign-in, devices. **Invite** by name + e-mail + role: a login is made (or an existing one found) and an e-mail to choose a password is sent; "Resend e-mail". Change a role from the list. **Switch off** a user: signed out everywhere at once, nothing opens for them, history keeps the name; switch on again. Nobody can switch off or demote themselves; the last owner cannot be removed. Sessions per user with "End" and "Sign out everywhere".
- Roles now mean what they say for every login: sales / manager / shareholder / owner, enforced by the server (allow.js) and by the database (RLS sees only active memberships).
- 2-step sign-in (authenticator app) was already under Settings → Security; the Users list shows who has it on.
- 042_users.sql (memberships.active, member_role/is_member on active only, erp_add_member for e-mail logins, erp_set_member), handlers/users.js, index.ts linkOnly=false, tests/u1_test.mjs (28).
- Live: the only login is the owner (costareen.bd@gmail.com). Staff still have no logins - invite them under Users before go-live. Old 6-digit code logins (Settings → People) remain for the transition and are to be retired at go-live.
- Not done: the platform admin panel (next); automatic e-mail when a role changes; a session's access token stays valid up to an hour after "End".

2026-10-03 — Platform admin panel (Odoo's database manager)
- New screen **Platform** (System, shown only to platform admins): every business on the system with its owner(s) and their last sign-in, active users, last activity, invoices in 30 days, errors in 7 days (click for the list), storage used; the timers with their last run.
- **A new business** with its first owner (e-mailed a link to choose a password; an existing login is reused); its lists start with the usual values. **Suspend / Resume** a business with a reason: nobody in it can open anything ("This business has been suspended…"); the business you are working in cannot be suspended from inside it. **Send reset** e-mails an owner a password link - the admin never sees passwords.
- A platform admin has no role inside a customer's business. Every platform action is written to that business's own activity log (who: "Platform admin: …"), in the same transaction (platform_log()).
- 043_platform.sql (platform_admins - server-only, seeded with costareen.bd@gmail.com; businesses.suspended_at/reason; platform_log()), handlers/platform.js, core.js (suspended businesses refused, erpHello says platform), tests/p1_test.mjs (25). Local trial server makes the local owner a platform admin.
- Found on live while checking: 14 × "That image could not be read." on Quotations (a logo/signature the imported quotation settings point to is not in storage - re-upload under Quotations > Settings, or ignore), 9 × "Website sync key not set" (the web ERP has no website key yet - set it at go-live). The nightly timer shows "not run yet" only because the timers were re-installed today.
- Not done: billing / plans (table-ready later), "log in as" (deliberately not built).

2026-10-03 — Go-live preparation (nothing deleted)
- Dry run of the wipe on live: 19 tables would empty (1,045 invoices, 2,041 stock movements, 481 payments...), products / customers / price book / money accounts / settings stay. Keep-list extended: currencies + rates and WhatsApp opt-outs always stay; shareholders list and saved quotation items stay with --keep-lists.
- `start_fresh.py --next-invoice <n>` sets the invoice counter in the same transaction as the wipe. Today: sheet's latest invoice INV-20261002-1890, web counter 1884.
- Sheet script re-read: still build b261003-0358 - nothing new to port.
- docs/GOLIVE.md rewritten for the e-mail sign-in system, with a status column of what is done and what is the owner's.

2026-10-03 — Customers: the red "Customers who owe" box now sits at the top of the screen, above the customer list (owner's request).

2026-10-03 — No money lost: the Sales "Unpaid and at risk" box and money alerts
- **Sales screen, top**: "Unpaid and at risk" - owed in all, over 30 days, over 60 days, delivered but Steadfast has not paid, came back but goods not taken back. Tabs: Unpaid (every unpaid invoice, age-coloured, WhatsApp reminder and Receive / adjust due on each), Courier not paid, Came back, Website orders. Green "nothing at risk" when that is so. Managers and up.
- **Money alerts** in the bell (managers now see the bell too, but only the money alerts meant for them; system alerts stay with shareholders and the owner): a due turning 7/30/60 days old; a due reduced or increased by hand (who, how much, why); an invoice cancelled or deleted; a sale below cost; a big discount; a money account found short when counted; a parcel delivered but not paid out after N days; a parcel back but its goods not taken back after N days; stock written off over N taka; a website order not entered after N hours.
- **Settings → Alerts** (owner; shareholders read): each alert on/off, its threshold, who sees it (owner / shareholders / managers too), WhatsApp yes/no. WhatsApp alerts can go to up to three numbers (set in the bell). Things that happened are told once; things still open stay in the bell until fixed.
- handlers/risk.js (erpRisks, erpAlertRules, erpAlertRulesSave, moneyAlerts), alerts.js (money alerts first, role-filtered; up to 3 numbers), tests/r1_test.mjs (33); phase6_test updated for the new rule (managers get money alerts, never system ones).
- Not done yet: supplier bills falling due (bills have no due date), the 9 am WhatsApp summary, automatic reminders to customers (round 2).

2026-10-03 — Settings → Connections: one place for every outside service
- At the top of Connections: a status card for each service - Website, Courier (Steadfast), WhatsApp, E-mail sending, Google Drive, AI access - green works, amber needs a step, grey not connected.
- New **Website** card: the sync address and key (the key is never shown back), **Test connection** (asks the website's /ping), **Remove the key**, and a **Live sync** switch. The website sync now stays **off** until switched on here, even with a key saved (the timer only syncs switched-on businesses), so it can be set up before go-live without the sheet and the ERP both pushing stock.
- E-mail: `deploy/set_smtp.py` sends invitations and password resets through a real mail service (e.g. Gmail with an app password, ~500 a day) instead of Supabase's built-in mailer (a few an hour); the card then shows it.
- handlers/connections.js (erpConnections, erpWebsiteSet, erpWebsiteTest, erpWebsiteSync), jobs.js websync gated by website_sync_on, tests/c1_test.mjs (14), jobs_test updated.
- Fixed before shipping: Save read the typed key after the screen was redrawn, so the key was lost.
- Not done: Google Drive (next step), a standard WooCommerce / Shopify connection for shops without the plugin.

2026-10-03 — Google Drive copies
- Settings → Connections → **Google Drive**: "Connect Google Drive" sends the owner to Google to allow access (permission drive.file: the ERP sees only the files and folders it makes, nothing else in the Drive). Then every invoice, return, statement, quotation PDF, expense receipt, Excel export, note file and the nightly backup is also copied into the owner's Drive: "ERP - <business> / Invoices / 2026-10", Returns, Quotations, Expense receipts, Excel exports, Notes and files, Backups. The card shows the account, copied / waiting / failed, the last problem, "Open the Drive folder", "Copy older files too" and "Disconnect" (which also tells Google to forget the permission).
- Copies go through a queue and a 10-minute timer (job "drive"), so a slow or broken Google never slows or fails a sale; a file that cannot go is retried and the reason shown. If the permission is withdrawn in Google, the card says so.
- A quotation made Ready is now also kept as a PDF on the server (erpQuotePdfSave), so it can be copied too.
- 044_drive.sql (drive_queue), handlers/google.js, saveFile queues the file, index.ts answers Google's redirect (GET ?google=back), tests/g2_test.mjs (27).
- To switch on (once per system): create a Google OAuth app and run `deploy/set_google.py` (steps inside), then each owner presses Connect. Not done until then: nothing is copied on live yet.

2026-10-03 — Live backup sheet, and going back to a backup
- Settings → Connections → **Live backup sheet** (owner; needs Google Drive connected): "Make the backup sheet" creates one Google Sheet in the business's Drive folder with a "Read me" tab and one tab per list (invoices first, then lines, payments, stock movements, customers, products, expenses, money, suppliers, capital, serials, repairs...). A 10-minute timer (job "sheet", cron erp-sheet) rewrites only the tabs whose content changed (fingerprint per list), at most ten per run, so edits and cancellations show, not only new rows. Numbers stay numbers, phone numbers and codes stay text. Secrets, access keys, AI keys, caches and logs never go into it. Card: Open the sheet, Write changes now, Stop updating it, last written, tabs with row counts, the last Google problem said plainly (e.g. the sheet was deleted in Google).
- The sheet is a read-only copy: changing it changes nothing in the ERP. A two-way sheet was not built on purpose - two places that both accept edits is how money gets lost.
- Settings → Security → Backups: every kept copy now has **Go back to this copy**. It shows, list by list, what is here now against what the copy holds, then asks the owner to type the business name. Before anything is touched, today is copied ("before restore"), so a restore can itself be undone. All or nothing (one transaction); numbering carries on after the restored rows. Users, sign-in, keys, secrets, devices and the logs are never taken from the copy. Checked on the full trial data locally.
- Backup file names now carry seconds (yyyy-MM-dd HHmmss) and never overwrite one another.
- handlers/sheet.js (erpSheet, erpSheetCreate, erpSheetStop, erpSheetSyncNow, sheetTick), handlers/restore.js (erpRestorePreview, erpRestore), tests/g3_test.mjs (16), tests/g4_test.mjs (16), settings_test updated.
- Not done: nothing is written to a sheet on live until Google is set up (deploy/set_google.py) and the owner presses Connect and Make the backup sheet.

2026-10-03 — Any website: the open door, and matching products whose SKUs differ
- Settings → Connections → **Any website — open door** (owner): "Make the website key" (shown once, kept only as a hash; a new key stops the old one; Remove shuts the door), the last time the website called, and a "For the website's programmer" part with the four calls and a ready PHP example. Full guide: docs/WEBSITE-API.md.
- The door (no sign-in, header x-shop-key) at `.../functions/v1/erp?shop=`: `ping`, `stock` (every active product's qty less website orders not entered yet, cancelled ones not held), `order` (one order; sent twice = kept once; sent again with status cancelled updates it), `products` (the website's own list, so it can be matched before the first order). Orders land in Web orders like the plugin's and are entered by a person as before. Browser JavaScript cannot call it (no CORS) - on purpose, the key belongs on the website's server.
- **Match website products** box at the top of Web orders (manager+): every website item that matches nothing, waiting orders first, with the three closest products suggested by words and letters ("Bambu Lab" finds "Bambulab"; a different size like 1kg/3kg is held back). One click links it for good; or type our SKU. Same SKU (capitals/spaces ignored) and same barcode (also a barcode in the website's SKU field) match by themselves. Items with no SKU are remembered by name. Links can be undone. Nothing is ever matched by a guess.
- Linked items: website orders enter as our product; stock goes out under our SKU AND the website's SKU (the WordPress plugin push too). Entering an unmatched order now says which items to match.
- Found on the trial data: 9 website items (real costareen.com orders) already match nothing, e.g. CZ04434 "SUNLU PETG SKYBLUE", the Bambu A1 / P1S printers, two Polymaker colours - Rahman can link them in the new box.
- 045_shop_links.sql (web_product_links, web_catalog), lib/match.js, handlers/shop.js, weborders.js (addWebLines, stockItems, matching in enter/pending), jobs.js exports asBusiness/owners, index.ts route ?shop=, tests/w1_test.mjs (34).
- Not done: Shopify and WooCommerce-without-plugin connectors (they would sit on this door), automatic stock push to such sites (they poll ?shop=stock).

2026-10-03 — WooCommerce and Shopify without the plugin
- Settings → Connections → Website now has three kinds: **Costareen plugin** (as before), **WooCommerce** (shop address + consumer key/secret from WooCommerce → Settings → Advanced → REST API, Read/Write) and **Shopify** (shop address - the admin.shopify.com/store/<name> address is understood too - + a custom app's Admin API token with read_orders, read_products, write_inventory, read_locations). Where-the-keys-are steps are on the card. Keys are stored as secrets and never shown back. Changing the kind switches the live sync off.
- New buttons once keys are saved: **Test connection**, **Check for orders now**, **Preview stock changes** - all usable before the live sync is switched on.
- Orders: the last 7 days' new or changed orders every 15 minutes (Woo modified_after, Shopify updated_at_min), into Web orders like the plugin's: name, BD phone, address, payment words, per-line totals after discounts (Shopify discount allocations), cancellations picked up.
- Stock: every shop item (Woo simple products and variations, Shopify variants) matched to a product (link > same SKU > barcode) gets our stock less website orders not entered yet. Woo: batch updates, stock keeping switched on for that item. Shopify: set at the first active location, only "Track quantity" items, 60 changes per run (rate limit; the rest next run). Items that match nothing are never touched. The shop's product list is kept, so its unmatched items show in Match website products before any order.
- handlers/stores.js (storePull, storePush, storeTest), weborders pull/push dispatch on website_kind, connections.js kind/store_url/keys, jobs websync for any kind with keys, httpFetch returns the Link header, tests/w2_test.mjs (23).
- Not done / limits: Shopify stores with several locations get stock at the first one only (setting shopify_location exists, no screen yet); Woo product pages past 3000 products are not read; no webhooks (15-minute polling).

2026-10-04 — tidy-1: how it is paid, delivery types, COD collected, parcel labels, new business from the dropdown
- **How was this paid?** is one question with four answers: **Paid now** (+ "Paid by"; COD is not offered as a method), **Cash on delivery** (only for a Courier or Own-rider delivery; optional advance now with its own method, e.g. 100 by bKash; the rest is collected by the courier/rider), **Part paid** (received now + paid by; 0 = Due, everything = Paid), **Due** (no method). The status always follows the money really received. Confirm box and the save bar say it ("cash on delivery 1,825"). The server enforces the same rule for every way an invoice is made: the New invoice form (also quotation -> invoice, joint-pool sales), website orders (COD website order -> COD invoice; paid online -> paid; else due) and partner deals (due, no method).
- Old invoices are not rewritten; on screens a payment method on an invoice with nothing paid is shown as nothing (465 "Cash" with nothing paid in the trial data).
- **Delivery options** are the business's own list now (Settings → Lists → Delivery options), each with a type: Pickup / Courier / Own rider (Costareen's usual list with types guessed until changed). Cash on delivery is offered only for Courier and Own rider. Before, the list was hard-wired.
- **Delivered & collected** for cash on delivery the ERP does not follow (Pathao, own rider, Steadfast without a number): on the invoice page and in Sales → Unpaid and at risk → **With the courier**: "Delivered — cash came" (Cash to the shop) or "Delivered — courier holds it" (method "COD (<delivery>)", map it to the courier's money account). Steadfast parcels with a consignment number still clear themselves on delivery.
- Cash on delivery not yet collected is no longer "customer owes" (not in Unpaid, no "owes for 7 days" alert); it has its own figure and tab, and a new alert "A cash-on-delivery sale still not collected" after 14 days (Settings → Alerts).
- **Courier field**: Steadfast courier asks "Already booked in Steadfast?" No/Yes (Yes shows the number box); Steadfast Express shows the box (optional). The long explanation under the box is gone.
- **Parcel labels**: "Print label" right after booking, "Print parcel label" on a booked invoice, "Print today's labels" in Sales. Shop name/phone, customer, phone, address, COLLECT amount (or PAID), invoice, items, consignment number with a Code 128 barcode. A4 sheet of six now; "Sticker 100×75 mm" for a label printer later (remembered per computer).
- **New business** only from the dropdown at the top: a small window (name, currency, optional logo) → created and switched to. "Add a business of your own" and "A company for a partner" are gone from Settings (joint pools untouched).
- Fixed on the way: the invoice form's currency was hard-wired to BDT; it is the business's own now.
- lib/delivery.js, handlers/cod.js (erpCodCollected), catalog.js (erpDeliveryOptions/Save, currency), courier.js erpParcelLabels, invoice.js payment rule, risk.js (isCodDue, cod_waiting), tabs.js display, weborders/partners, settings.js currency; tests t1_test.mjs (25); sales_test and r1_test updated for the deliberate changes.
- Not done: the barcode is checked for structure, not yet with a real scanner; Pathao/RedX booking from the ERP (only "Delivered & collected" by hand).

2026-10-04 — tidy-2: explanations behind "?"
- One rule for every screen (and windows opened over it): a long explanation under a card title or a field is hidden; a small "?" next to the title or field name shows it (tap again to hide; it stays open while you move around until the page is reloaded). Text that carries figures (counts, money) stays as one line, the rest behind the same "?". Long hints inside field names ("saved - type a new one only to change it") move behind the field's "?". Long plain information notes shrink to one line.
- Never hidden: amber and red notes (warnings, errors), anything with a button, link or field inside, empty-list messages, tables, toasts, and the questions in confirm boxes.
- Replaces plan C5's one-line "?" (same place, now hides fully).
- Checked on Dashboard, New invoice, Sales, Web orders, Money, Products and every Settings tab: no long explanation left on screen.
- Not done: the texts themselves were not rewritten shorter; that comes with the Bangla stage (each phrase is touched then anyway).

2026-10-04 — lang-1: English / বাংলা per person
- A **বাংলা / EN** button in the top bar (next to refresh). Each person's choice is kept with their login (046_lang.sql erp_prefs.lang, erpSetLang, returned by erpBusinesses), so it follows them to every device; the device remembers it too for a fast start.
- In Bangla: the menu, screen titles, buttons, field names, table headings, choices (e.g. এখনই পরিশোধ / ক্যাশ অন ডেলিভারি / আংশিক পরিশোধ / বাকি), empty-list messages, the "?" explanations shown so far, placeholders and hover hints - about 610 phrases and 26 patterns with numbers ("3 days ago" -> "3 দিন আগে"). Font Hind Siliguri. Digits stay English (money is easier to check).
- Not translated, on purpose: product, brand, colour, category, unit, payment-method and delivery names, customer data, month names - they are the business's own words. A drop-down option keeps its English value, so what is saved never changes with the language.
- Done as a dictionary applied to whatever is drawn, so the existing screens did not have to be rewritten; new words are added to the dictionary.
- Checked locally: menu, New invoice (saved a COD invoice in Bangla), Sales, Customers, Products, Web orders, Stock, Expenses, Money, Quotations, Repairs, Suppliers, Profit - no screen phrase left in English except data. tests/l1_test.mjs (5).
- Not yet (lang-2): the confirm-box questions, toasts and the server's own messages (errors, "Saved ... "), Settings long texts, PDFs/invoices for customers (a business setting), and the owner's review of shop words.

2026-10-04 — lang-2: Bangla for messages, confirm boxes and customer invoices
- Every message the page or the server can show was pulled out of the code (887 lines: 577 fixed, 297 with moving parts such as names and amounts) and given Bangla. Confirm boxes are translated line by line; a message inside a message is translated too ("সেভ হয়নি: Sunlu PLA Black-এর যথেষ্ট স্টক নেই: স্টকে 0, চাওয়া হয়েছে 1।"). Names, products and amounts inside stay as written.
- কাস্টমার -> গ্রাহক everywhere (owner's word).
- **Customer documents** (Settings → Business, owner): English or বাংলা for the invoice PDF the customer receives - labels only (ইনভয়েস, ক্রেতা, পণ্যের বিবরণ, সাবটোটাল, মোট বাকি, পেমেন্টের তথ্য, "আপনার অর্ডারের জন্য ধন্যবাদ।"); product names, customer data and figures stay as typed. The PDF server has Noto Sans Bengali. lib/doclang.js, erpDocLang.
- tests: l1_test (8).
- Not done: quotation PDFs, statements and the price-list PDF are still English (next if wanted); a few long explanations behind "?" that contain numbers are still English; a handful of messages assembled in unusual ways may still show English - send a screenshot and the line is added.

2026-10-04 — lang-3: the business's own Bangla words
- The Bangla was written by the AI (no ready-made ERP dictionary fits shop Bangla), so the business can correct it: Settings → Lists → **Bangla words** (manager or owner): every phrase with the built-in Bangla and a "Your word" box; search; "Download for review" (CSV for Excel, staff mark their words) and "Upload corrections". Own words win everywhere for everyone in the business at once ({1}, {2} stand for names and amounts). Kept in business_config bn_words (erpBnWords / erpBnWordsSet, logged as a change). Empty = back to the built-in word.
- Fixed on the way: the screen translated before the business's words were loaded; it now waits for them.
- tests l1 (12).

2026-10-04 — installer-1: a company builds its own copy in its own Supabase account; the provider keeps control
- **Release**: `deploy.py release` keeps this version's server files, database steps, storage and timers in erp_releases on the provider's system. Every install is built from the newest one.
- **Install link** (Platform → Company copies → "+ Install link for a company"): single use, 14 days. The company opens `erp.costareen.com/#/install/<code>`: company name, owner name and e-mail, and a Supabase access token from its own free account (steps on the page). The ERP then builds itself there, one short step at a time while the page is open: project (Singapore) → wait until it runs → keys → 47 database files → file storage → private settings (who it is, where its provider is, the PDF service, its own timer key) → the ERP server → timers → the company's business and owner login (e-mailed to choose a password; the owner is the platform admin of their own copy). "Open my ERP" then opens THEIR copy on that device (#/use/<id>; #/use/main goes back).
- **Control**: every copy checks in every hour (job heartbeat): version, users, invoices in 30 days, errors in 7 days. Platform → Company copies lists them (running / not heard from / switched off / install failed, with the step and Supabase's own words). **Switch off** (a reason is required and shown to them) stops the copy within the hour - nobody in it can open anything, their data stays theirs; **Switch on** reopens it. If the provider cannot be reached, a copy keeps working on the last answer. A copy never installs others. A failed install says why (e.g. the free plan's 2-project limit) and can carry on from the failed step.
- Checked against Supabase itself (on the provider's account, with a throwaway function deleted afterwards): organisations, project status, keys, and uploading a multi-file server all work as the installer uses them. Not yet checked for real: creating a whole new project end to end - the first real install (the friendly company) is that test.
- 047_installs.sql (erp_releases, erp_installs, erp_install_invites, erp_control), handlers/installer.js, lib/control.js, core.js refuses a switched-off copy, jobs.js heartbeat, cron erp-heartbeat, index.ts routes ?install= / ?control=, page: install wizard, #/use/, Platform → Company copies; tests/i1_test.mjs (25).
- Not yet (installer-2/3): pushing a new release to existing copies (Update), their own web address, "Connect Supabase" one-click sign-in instead of pasting a token, deleting a copy.

2026-10-04 — installer-2: updates for company copies, their own web address
- **Update**: Platform → Company copies shows each copy's version against the newest release; **Update to <release>** (one copy) or **Update every copy** runs, one short step at a time: the database files that copy has not had yet (nothing twice), then its server, then its timers with a fresh key and its new version. Nothing happens when a copy is already on the newest. The release is the one already running on Costareen's own ERP (deploy order: own system first, then `deploy.py release`, then Update).
- If the company's Supabase token was removed or expired, the update stops and says so; **New Supabase token** takes the one they send (checked against their project first) and the update carries on.
- **Own web address**: **Web address** on a copy (e.g. erp.theirshop.com). The company adds a CNAME to costareen-erp.pages.dev, the provider runs `python deploy.py domains` once; opening that address then opens their own copy (the page asks the provider which copy lives there; a switched-off copy still opens its sign-in page, which says why). The tab title shows the company's name.
- 048_install_updates.sql, installer.js (erpInstallUpdate, erpInstallToken, erpInstallDomain, ?install=host), deploy.py domains, tests/i2_test.mjs (19).
- Not done: "Connect Supabase" one-click sign-in (needs an OAuth app registered by the provider at Supabase); the sign-in page does not show the company's logo yet; deleting a copy (the company deletes its Supabase project itself).

2026-10-04 — installer-3: guided set-up, "Connect Supabase", the company's own website address, no provider name
- The install link now opens a **guided set-up in 5 screens** with a step bar: 1 Your company (name, owner, owner e-mail, "your website, if you have one") → 2 Connect Supabase → 3 Build (progress, "Try again" on a failure) → 4 Your address → 5 Ready (password e-mail, "Open my ERP", the address to keep). It remembers where it was if the page is closed or reloaded.
- **Connect Supabase** (one click, OAuth with PKCE): Supabase's own sign-in/sign-up opens, "Authorize", and the person is back on the same screen. The connection renews itself (also for later updates). Until the provider registers the OAuth app (deploy/set_installer.py) the screen guides the token paste instead (buttons straight to Supabase's sign-up and Access Tokens pages).
- **Their own website address**: with a website (e.g. xyzenterprise.com) the ERP opens on erp.xyzenterprise.com (the word "erp" can be changed: office, manage...). The screen shows the one CNAME record to add with Copy buttons and where to add it (cPanel, Namecheap, GoDaddy, Cloudflare, BD hosting), then checks by itself every 20 s: waiting for the record → record found, securing → ready; with the Cloudflare key set, the address is switched on automatically; their website and e-mail are untouched. Without a website: a free neutral address. The copy's own links (alerts) use its address once ready.
- **No provider name**: install links and copies without their own address use a neutral page (office-erp.pages.dev, same app); a customer's record points there; titles say "<Business> ERP"; "Costareen plugin" -> "WordPress plugin"; the built-in delivery list says "Own delivery"; message links use the copy's own address. Costareen's own business keeps its website address and "Costareen Delivery" (050 writes them down as its own settings first). Opened on the neutral address without a link, the page shows nobody's ERP.
- 049_install_oauth.sql, 050_keep_own_defaults.sql, installer.js (oauthStart/oauthBack/tokenOf, domainSet/domainCheck, caps), deploy.py web also publishes office-erp, deploy/set_installer.py, tests/i3_test.mjs (19).
- Needs the owner (at connection time): run `python deploy/set_installer.py` - it sets the neutral address and asks (hidden) for a Cloudflare token with only "Pages: Edit" and for the Supabase OAuth app's id/secret (steps inside). Not checked for real: Supabase's OAuth screens and a real customer domain - the first real install is that test.

2026-10-04 — tidy-3: explanations hide fully
- The "?" rule now hides every how-to text whole (from 40 characters), also those with bold words - before, text with bold words or numbers stayed on one line (e.g. "Invoice lines", "Receive stock"). Only a short status line with figures (under 120 characters, e.g. "3 of 14 not yet entered") stays, on one line. State notes ("Connect Google Drive first") and warnings stay visible.
- Swept every screen (Dashboard, New invoice with lines, Sales and an invoice page, Stock with Receive / Count / Supplier orders / To order, Products, Customers and a customer page, Profit, Expenses, Capital, Money, Suppliers, Repairs, Quotations and the editor, Campaigns, Web orders, Product cost, Maintenance, Platform, every Settings tab): no how-to text left on screen.

2026-10-04 — tidy-4: switching business, one way to add one, Maintenance table
- Switching business left boxes of the previous one on screen (Unpaid and at risk, money alerts, connections, backup sheet, website matching, delivery list, documents language, and more): everything that belongs to a business is now cleared on the switch and read again for the new one; its own Bangla words too. (The server always sent the right business; the page kept old copies.)
- "A new business" (business name + owner name + e-mail) is gone from Platform: a business of your own is added from the dropdown at the top (switchable, same login); another company gets its own ERP (Platform → Company copies → install link).
- Maintenance: short descriptions in table cells stay as they are (the "?" broke the table).
- Checked: a second business added from the dropdown has its own (empty) website connection and kind, courier keys, WhatsApp, Google Drive and backup sheet, website door key, customer documents language, delivery list, invoices, money and risk figures - it behaves as a separate business; only the login and the switch are shared.

2026-10-04 — db-pool-1: the database ran out of connection slots
- Seen live: "remaining connection slots are reserved for roles with the SUPERUSER attribute". Every running copy of the server opened its own direct database connections (up to 5), and the timers start several copies at once; on the free plan the slots run out and calls fail. The server now goes through Supabase's connection pooler (transaction mode, port 6543; secret ERP_POOL_HOST) - same user and password, nothing else changes. Checked live: calls answer, and the server holds no direct connections any more. The installer sets the pooler host for every company copy too.

2026-10-04 — tidy-5: messages, website products, service buttons, Connections tiles, greeting, delete a business
- **Messages** now appear at the top centre; a problem stays until its ✕ is pressed, good news fades. The ✕ on a red note in a screen (e.g. "Customer name is required.") closes it.
- **Greeting** follows Dhaka's clock (it said "Good morning" late at night on a device set to another time).
- **Website products to match** is behind a button at the top of Web orders ("Website products to match (7)" / "Hide"). No more percentage guesses: each website product has **Add to ERP** (name and SKU from the website, you give category and prices; the same SKU then matches by itself) or **Link** to one of your SKUs (with search). Prices may differ: linking only ties stock; a website order keeps the website's price.
- **Status buttons** on pages that need an outside service: Web orders (Website), Sales (Courier), Campaigns (WhatsApp) - green connected, grey not; pressing one opens the same set-up as Settings in a window over the page (owner; others are told to ask the owner). Web orders no longer shows the red "Could not read the courier" when the website is not connected.
- **Connections tiles**: small and all the same size: dot, name, one word (Connected / Not connected / Needs a step); "?" shows the detail; pressing a tile goes to its card.
- **Delete a business** (Settings → Business → Your businesses, owner, not the one you are working in, not your last): type its name; a full copy is made first (kept 90 days in the ERP, and copied to Google Drive when connected), then all its records are cleared. **Deleted businesses → Restore** brings it back with all its records (staff and connections are set up again). 051_deleted_businesses.sql, handlers/bizdelete.js (restore.js putBack shared), tests/d9_test.mjs (18).
- erpConnStatus (states only, for everyone).

2026-10-04 — Dashboard: a past day shows its gross profit
- Picking another day on the Dashboard now shows Revenue, Orders, Units sold and **Gross profit** with its margin (shareholder and owner, the same rule as today's card), worked out the same way as today's (each line's cost at the time of the sale). Others still see the average order. tests/d10_test.mjs.

2026-10-04 — ui-6: account menu, a sidebar that folds to icons, the business's background photo
- Backup of the design before this: git tag `design-before-ui6` (go back with `git checkout design-before-ui6 -- web/app.html`, build and deploy web).
- **Account menu** (photo or initial, top right): your photo (tap to change; made small in the browser), name, e-mail, role and business; **Appearance** Light / Auto (follows the phone or computer) / Dark in one place; **Language** English / বাংলা (the quick button in the top bar stays); **Background photo** On / Off for yourself (when the business has one); Colour theme…; **My account** (name, photo, password change for e-mail sign-in, 2-step sign-in, sign out on every device); Help & shortcuts; **Sign out** (replaces "Forget device"). On a phone it opens as a sheet from the bottom.
- **Sidebar folds to icons**: the « / » button at the top next to the business name; folded, each icon shows its name when pointed at and the counts (e.g. Web orders 14) stay on the icons; each device remembers its choice; phones keep their slide-in menu.
- **Background photo** (Settings → Business, owner or manager): a photo for the business behind the screens. Cards, tables and forms stay solid so text is always readable; the photo shows around them under a soft layer in the page's own colour (Subtle / Medium / Strong), lightly blurred; titles over it get a shadow. Made small in the browser (≤ 1600 px). Each person can switch it off for themselves.
- 052_look_photos.sql (profiles.avatar, erp_prefs.bg_off), shell.js erpProfile/erpProfileSave/erpBg/erpBgSave/erpBgOff, erpSetTheme takes "auto"; tests/u6_test.mjs.

2026-10-04 — ui-6b: no flicker of explanations, language in one place, background photo from the account menu
- Long explanations showed for a moment on loading or redrawing a screen, then hid behind "?" (the hiding ran on a 30 ms timer, after the screen was drawn). It now runs before the screen is drawn: they never show.
- Language is only in the account menu now (the top-bar বাংলা button is gone).
- The background photo can be added or changed from the account menu ("Add a background photo" / "Change background photo", owner and manager), as well as in Settings → Business.
- ui-6c: the old account menu ("Themes… / Switch to Light / Forget device") showed for a moment after a reload until the new one was built; the new menu is now built as the page loads and the old one is never drawn. The Themes window no longer has its own light/dark switch (Appearance in the account menu is the one place).
- Platform: "Timers" became **Automatic jobs** in plain words (Nightly backup - every night at 3:00 AM..., Money alerts, WhatsApp campaigns, Delivered parcels, Copies to Google Drive, Live backup sheet, Website sync, Check-in of company copies), with "✓ worked / ✕ failed / not run yet" and when it last ran; the technical name shows when pointed at.
- Errors counter (Platform): the two noisy sources are gone - a quotation picture never uploaded is simply not shown (was 26 "That image could not be read" in 7 days), and Web orders no longer asks the website courier report when no website is connected (was 16). What stays counted is a real fault or a refused sign-in.

2026-10-04 — owner safety: recovery checklist, emergency link, two owners agree
- **Settings → Security → Recovery** (owner): four checks with a red ✕ / green ✓ and a button for each - a second owner e-mail (Invite), 2-step sign-in (Turn on), an **emergency link** (Make it: a full-access link shown once, to print or keep in a password manager; a new one stops the old one), backups in Google Drive (Connect). "You cannot be locked out" when all four are green. The last resort is the Supabase account itself.
- **Two owners agree**: switching off an owner, or lowering an owner's role, no longer happens at once. Both owners - the one asking and the one concerned - get a one-time link in their own e-mail (the login system's own sign-in link, so opening it proves the mailbox); each opens it, sees what is asked and agrees or refuses. Only when both agree is the change made; one refusal stops it; it lapses after 48 hours. Waiting changes show under Settings → Users (the asker can cancel). One owner can never use the other's link; nobody switches themselves off; the last owner is never removed.
- Until the owner's own mail service is set up (deploy/set_smtp.py, which now also sets this e-mail's text), Supabase's free plan sends the link with its standard "sign-in link" wording; the link works the same and the ERP shows the full change.
- Found on the way: company copies did not get their login e-mail address set (password e-mails would have pointed at Supabase's default); the installer now sets it (their own page, ?use=<id>, and their own address once ready), and the page understands ?use=<id>.
- 053_owner_safety.sql, handlers/owners.js, users.js (owner changes), index.ts sendMagic; tests/o1_test.mjs (17), u1_test updated for the deliberate change.
- The background photo has one place now: the Themes window (account menu → "Theme & background…"): add or change, remove, how strong (owner and manager), and "for me" show or hide (everyone). Removed from the account menu and from Settings → Business.
- The background photo is kept on the device and shown at once; the server sends it again only when it changed (a version per photo). The page shell was already cached by the app's service worker; business data always comes fresh.
- Found: the site's security rules (web/_headers) allowed only the provider's own Supabase server, so a company copy's page could not have talked to its own server; now any *.supabase.co.
- tidy-6: no rows of their own above pages: on Web orders the website state and "Website products to match" sit in the Website orders box next to "Check the website for new orders"; on Sales the courier state sits in the existing button row; Campaigns already had a WhatsApp state pill (the extra one is gone) and that pill now opens the set-up.

## tidy-7 — page buttons in the title bar; no browser autofill in key boxes (2026-10-04)
- The rows of buttons a page started with (Excel; Sales: courier chip, Print today's labels, Check deliveries now; Products: Colour families…) now sit at the right of the page's title bar (#o_cp) on every page, via one step after each repaint (`titleActions`). Moved as DOM nodes, so their click handlers keep working. Phone width: they wrap under the title.
- Key/password boxes inside the ERP get `autocomplete="new-password"`, other card text boxes `off` (sign-in screen untouched). WhatsApp instance/key boxes have their own names so Chrome stops putting the owner's e-mail and saved password there. Chrome may still offer a "suggested password" on key boxes; harmless.
- WhatsApp QR: already built — after "Save and test" succeeds against a running Evolution server, "Link a WhatsApp number (QR code)" shows the QR (refreshes until scanned in WhatsApp → Linked devices).
- Not done: nothing else on this list.
- tidy-7b: every title-bar button/chip is one size (34px, 13px text, same corners). Web orders now follows the same rule: Check the website for new orders, Website products to match, Website chip sit in the title bar instead of inside the box.
- tidy-7c: Web orders: Check the website for new orders + Website products to match back inside the Website orders box, right side of its heading; only the Website chip stays in the title bar.

## tidy-8 — no box that appears and vanishes on Web orders (2026-10-04)
- The Courier box on Web orders was drawn before the connection status arrived, then removed when the website turned out not connected (a flash on every reload). It now waits for the status and shows only when the website is connected AND Steadfast reports parcels (or an error); an all-zero box is not drawn. Kept, not removed: once the website is live it is the only place showing each website parcel's courier state.

## game-1 — "Print Run" under New invoice (2026-10-04)
- A small symbolic runner in the empty space under New invoice: a print head on the bed lays a filament line; jump blobs and spaghetti, duck gantry bars (after layer 50), catch spools (+20 layers). Score in layers, speed shown as 50→300 mm/s, best kept per device (localStorage). Canvas, thin lines in the theme's colours, no assets.
- Never in the way: sits after #view (repaints don't touch it), takes half of the free height (max 260 px), hides itself under 110 px or below 760 px wide. Keys reach it only while the canvas has focus; any key, click or tap outside pauses it; tab hidden pauses it. ✕ hides it on that device; Settings → Business brings it back.
- Owner decides who sees it: erpGame / erpGameSet (business_config game_who = owner | all | none, default owner). Test g1 (7 checks).
- No internet (browser 'offline' event): a window at the bottom says nothing typed is lost and, if allowed, holds the game; 'online' removes it.
- Not done: leaderboard across staff (deliberately); phone play (hidden there).

## game-2 — Print Run in colour, filament runout, more print faults; a game switcher (2026-10-04)
- Colour spools (red, blue, green, yellow, orange, white, purple; rare Silk gold +50, rare Rainbow = layers count double for 5 s). Grabbing one changes the filament: the line printed from there on is that colour, so the bed shows a striped multi-colour print. Same colour in a row: ×2, ×3 points.
- Filament runout: a bar empties over ~24 s; every spool refills it; empty = "Filament ran out at layer N". Spools come more often when it runs low.
- New faults unlock by layer: stringing (50, duck), gantry (80, duck), warped corner (100, jump), loose screw rolling at you (150), binder clip (220, hold jump for a higher one), thermal runaway flame that flickers on/off (300, pass while off).
- Game over shows "Your print": the whole run as a colour bar. Colourful head (brass nozzle, red heater, filament in the current colour), amber bed sheet, faint plate grid.
- A bar above the canvas with game tabs (only Print Run now; GAME_LIST takes more) and ✕. Wider gap under the invoice (36 px).
- Checked with a scripted player: 40 s, every obstacle type cleared, colours changed 8 times, runout ends the game.

## tidy-9 — Defaults in plain words; game setting moved (2026-10-04)
- Settings → Business → Defaults: each known value has a plain name with its explanation behind "?" (Business name, Currency, Reorder level for new products, Supplier delivery days, Google Drive folder for invoice PDFs, Next invoice number, Website address for orders). Values the system keeps for itself (courier caches, delivery/money rules saved by their own screens, anything unknown) are folded under "Values the system keeps for itself — for support only", still editable there.
- "Game under New invoice" moved from Settings → Business to the bottom of Maintenance.

## tidy-10 — system values locked, undo on Defaults; no flame in the game (2026-10-04)
- "Values the system keeps for itself": read-only. "Change…" warns (can break invoices, deliveries or money; only if support asks) before the box opens.
- Every Defaults save (plain ones too) can be undone: an Undo button in the row and in the "Saved" toast puts back the value from before, while the page is open. "Nothing changed" when the value is the same.
- Print Run: the thermal-runaway flame is removed (too hard to time). The drawing code stays unused.

## game-3 — Costareen Brawl (fighting game, 2nd tab) (2026-10-04)
- New tab "Brawl" in the game strip. One player against the computer: choose a fighter, beat the others one by one (each level the computer reacts faster, blocks more, hits harder), last level the Spaghetti Monster (160 HP). Best level kept per device.
- Keys (only while the canvas has focus): ← → move, ↑ jump, ↓ block, A punch, S kick, D special, hold F to power up (aura), F when full = Print Blast (layered-filament beam, 30 damage).
- Specials: Filament Whip, Spool Throw, Hot Nozzle Dash, Resin Splash (slowing puddle), Layer Wall (blocks shots), Support Pillars, Laser Engraver, Heated Bed Slam (shockwave), Speed Print 300 (flurry).
- 9 fighters from photos of staff who agreed (owner confirmed): pixel heads 28×34, 9–13 colours, made with a script (grabCut background cut, outline). Names: Rafiq, Sabbir, Tanvir, Jubayer, Nayeem, Shakil, Arif, Rakib, Imran.
- Privacy: the faces are NOT in any public file. They are in the business's own data (business_config 'fighters'), read with erpFighters (any member) and saved with erpFightersSet (owner, every field checked). Other businesses / the neutral copy get three plain faceless fighters.
- The game code is web/games/fight.js (30 KB), fetched only when the Brawl tab first opens; deploy.py now publishes web/games; _headers no-cache for /games/*.
- Fixed on the way: the account menu read LANG before it existed at page load (ReferenceError on every load since ui-6), which skipped the photo/background reload after switching business and the saved "auto" theme.
- Tests: g1 +6 checks (fighters read/save/refusals). Scripted play: lost → retry, two level wins, supers on both sides, every special lands.
- Not done: "Add a fighter" upload in Maintenance (fighters are loaded by script for now); 2-player; sounds.

## game-4 — Brawl v2: how to play, real moves, fight effects (2026-10-04)
- "How to play" button in the game bar (both games): a window over the game with every key and each fighter's special move; it pauses the game.
- First fight starts with a lesson (punch, 3-hit combo, kick, block, jump, special, power up, Print Blast) - steps in any order, Esc skips, remembered per device; nobody can be knocked out during it.
- Bodies are now skeletons (torso, bending arms and legs, fists, boots) tweened between key poses: idle breathing, walk cycle, jab → cross → uppercut combo (presses are buffered, even during the hit freeze), kick, ↓+S sweep, flying kick, block, hit recoil, knockdown + get-up (short invulnerability), double-tap dash, win pose.
- Effects: hit freeze, screen shake, impact ring + star + sparks, POW/BAM/THUD words, damage numbers, punch trails, dust on landing/dashes, afterimages on dashes and flurries, glowing power aura with rising sparks, slow-motion K.O. with flash, health bars with a draining "ghost", segmented power bar with MAX, face portraits, a workshop background (shelves, printers with moving nozzles and blinking lights, spools, wooden floor).
- Specials redrawn: whip with glow, spinning spool with trail, fire dash, resin blob + bubbling puddle, layer wall printed by a moving nozzle, support pillars printed layer by layer, laser with glow, slam shockwave, Print Blast as a scrolling stripe beam with a charging ball of filament.
- The computer is gentler at level 1 (damage ×0.75) and rises 8% per level; combos, sweeps, jump-ins and jumping over sweeps at higher levels.
- Checked with captured frames (kick, blast, combo, pillars) and a scripted lesson run.

## game-5 — Brawl v3: smarter computer, rounds, supers, sound, endless (2026-10-04)
- The computer reads your attacks (reaction time and accuracy rise with the level and the Easy/Normal/Hard choice): blocks, jumps over sweeps and spools, steps back from big moves, jabs through slow moves, punishes after a block, breaks combos with 25 power ("BREAK!"), escapes corners when low, keeps distance if it has a ranged special, sweeps when you block high, and remembers if you spam kicks.
- Rounds: best of 3 per level, 60 s timer (time up: more health wins), round dots, "PERFECT!".
- Each fighter has his own super (F at MAX) with a dark-screen banner: Whip Storm, Spool Storm, Inferno Rush, Resin Flood, Wall Crush, Mega Pillar, Laser Sweep, Earthquake, Speed Print 1000; the boss: Spaghetti Storm.
- Brutal (cartoon, no blood): juggles in the air, wall splat off the floor edge, dizzy stars after 3 heavy hits, sweat drops, floor cracks, camera zoom on heavy hits, slow-motion "FINISH!", combo counter.
- Better bodies: thick shaded limbs, broad-shouldered torso, fists, shoes, belt; outfits T-shirt, panjabi, vest, tracksuit, suit with tie.
- Taunts before each fight (Banglish), shown on the select screen too.
- Sound made in code (no files): hits, blocks, whooshes, jumps, super, K.O. bell, round jingle and a low beat while fighting; off by default, M or the speaker turns it on.
- Endless mode (select screen: Story / Endless): one round each, health carries over (+35), the boss every 6th fight, damage keeps rising; best streak kept per device. Champion screen with confetti.
- fight.js 87 KB (26 KB downloaded), still only when the Brawl tab opens.
- Checked: all 9 supers deal damage (scripted), level-5 computer beat a button-mashing script, endless streak and health carry-over, sound on/off without errors, captured frames.

## stick-1 — stick fight across the ERP pages (2026-10-04)
- A red ninja (headband, sword, shuriken) fights black stickmen all day on the outlines of the page, in the style of the Terkoiz "Shock" videos the owner showed. Own code (ideas from GitHub stickman projects: bone skeleton, verlet ragdolls, enemy waves), web/games/stickfight.js, 30 KB, loaded only when it is on.
- Floors = top lines of cards, buttons, the save bar, list views, chips, the game strip, the title-bar buttons; walls = sides of tall boxes (not the narrow gap between two boxes). They never fly: jumps are real arcs to ledges they can reach, wall cling + wall jump, drop off edges, ride along on scroll; floors re-read on scroll, resize and every 0.5 s.
- Moves: punch, kick, uppercut, roundhouse, sword slash (crescent), flying kick, shuriken, block, taunt; knockback off ledges, tumbles; knocked-out fighters become ragdolls that tumble down the boxes and fade; new enemies appear in smoke.
- Blood (cartoon): red drops that land on the ledges as splats and fade after ~9 s; switchable. Stickmen are faceless.
- Keeps clear of the mouse (a ~190 px circle: they flip or run to a ledge outside it) and of the field being typed in.
- Never on New invoice or Quotations (button hidden there too), never while a dialog/popup/print preview is open, when the tab is hidden, or below 900 px. Esc twice hides it at once; the ⚔ button (bottom right) brings it back and offers On / Calm / Off and Blood on/off, remembered per person. The owner's Maintenance switch (who sees the games) covers it too.
- Checked on a test page and in the ERP (Sales, Customers, Products): fights, deaths/ragdolls, blood decals, off on New invoice, cursor circle empty after 1 s, Esc-twice hide, button restore. Not checked: real mouse use and how distracting it is over a full day.

## stick-2 — one ninja against one at a time, throws, long leaps (2026-10-04)
- Owner's changes: no white outline; the hero is light yellow (darker yellow in the light theme) with a red headband, the enemies blue; no sword, no shuriken, no health bar.
- One against one: the yellow ninja can never be beaten (no damage; he blocks or slips away from ~90% of attacks and counters, escapes ~95% of grabs). Only one blue fighter at a time; when he is knocked out the next leaps in from the far side of the screen across the buttons.
- The blue ones find him anywhere: a route of long jumps between ledges (breadth-first over which ledge can reach which, up to 640 px across and 300 px up) is worked out on every look. They use the same moves: jab-cross-uppercut chains, kicks, roundhouse, sweep, flying kick, block, grab.
- Grabs and throws: the thrower lifts and hurls the other one; a flung body spins and bounces off the sides and undersides of buttons and boxes (with a dent burst and damage) and off the tops when falling fast, then lands and gets up. Knock-outs become ragdolls that bounce the same way.
- Long ninja leaps (flips and afterimages on long ones); the ninja sometimes hides crouched at the end of a ledge and ambushes with a flying kick, and after a good exchange often leaps far away so the fight moves across the whole page. Fixed: a fighter landing on the very tip of a button kept falling off and "landing" again.
- Checked on a test page: in 40 s both visited 12-13 areas of the screen, 2 knock-outs, all moves including throws and hides seen, the ninja never lost health.

## stick-3 — calmer, muted colours, no getting stuck (2026-10-04)
- 30% slower overall; muted colours: the ninja mustard yellow (#c9a43a, darker in the light theme) with a dark-red headband, the enemies deep navy.
- The next enemy comes from a random side (left / right / dropping in from the top), not always opposite the ninja.
- Table rows are floors too (lists are mostly rows), so they no longer keep falling off the narrow Paid/Due pills.
- A planned jump lands on the ledge it aimed for instead of the first one it passes (stacked rows used to stop every jump one row down).
- Anyone at the bottom of the screen leaps back up after 0.7 s; anyone who cannot get closer for 3.5 s vanishes in smoke and reappears near the other (ninja style).
- Blood cut to about a third, smaller splats that fade in 5 s; a little light-blue sweat flies off on some hits.
- Checked on a Sales-like test page (18 rows, pills, Pay buttons): together on the same ledge ~75% of the time, 19 areas visited in 40 s, enemies entered from the top and the right.

## stick-4 — a fight with a story: scenes, hidden health, chase, bow, parkour, searching (2026-10-04)
- A "director" picks the scene, never the same twice in a row: duel (guard stance, step in, an exchange, sometimes a step back), stand-off (circling at arm's length, taunts), ambush (the ninja hides at a ledge end; the enemy searches: slow steps, turns, hand over the eyes, a "?"), breather (both pant, wipe sweat), chase, retreat.
- Hidden health: the enemy, when beaten down (<24 of 70), runs away across the ledges once per life and the ninja chases; cornered he may turn and fight back. The ninja has hidden stamina (he can now be hit about 1 in 4 but never hurt for real); worn out he runs off, pants until recovered, the enemy hunts him, then he comes back.
- Bow: in 1 chase in 3, when the runner is 180-620 px away, the ninja draws a bow and shoots up to 3 arrows in real arcs (aimed with a little lead and spread); a hit knocks the enemy down, misses stick in ledges and box sides for 3 s.
- Parkour instead of constant jumping: walk off an edge to drop to a ledge below, a quick vault (no flip) to a ledge just above, flips only over long gaps, a roll after a hard landing; the ninja waits on guard for the enemy to come in duels; very few random flying kicks.
- Throws are slower and clear: lift over the head, a beat, then the hurl (grab reach 30, more grabs).
- Kept from the last round as the owner decided: less blood + sweat, the smoke vanish when stuck.
- Checked on a Sales-like test page: all scenes appear, a full sequence seen (enemy leaps in, grab and throw, breather, chase along the bottom, the enemy turns and fights back), forced bow shot and searching pose captured, no errors.

## stick-5 — the whole page, edge margins, looking before leaping, no vanish (2026-10-04)
- Floors everywhere: the side menu buttons, the top bar (search, business picker, buttons), tabs, segment buttons and fields join the boxes, rows and buttons.
- About an inch (96 px) kept clear at the left, right and bottom: floors are cut to it, fighters and ragdolls bounce off it, a last-resort floor sits an inch above the bottom and anyone landing there leaps back up within ~0.3 s towards the enemy. No limit at the top.
- Solid things are only buttons, chips, pills and fields (not the big boxes or rows they stand inside). Every jump checks its arc first; if a solid thing is in the way it tries a higher (capped) arc, a lower one, or another landing spot on the ledge; if none is clear it picks another ledge. Thrown bodies, ragdolls and arrows only hit solid things.
- Pursuit: the shortest chain of jumps first; if that is blocked, any reachable ledge that brings him closer with a clear arc (both fighters).
- Always towards the enemy: the ninja's retreat removed; hiding only at the end of his own ledge facing the enemy; shorter landing slides and rolls (and rolls face the enemy); the mouse-escape prefers ledges towards the enemy.
- The smoke vanish is off (owner's request); a stuck fighter takes another route or looks around.
- Light theme uses lively colours (amber-yellow ninja, bright blue enemy, red headband); the dark theme keeps the muted ones.
- Checked on a test page with side menu + top bar + rows (light theme): 0 margin violations in 40 s, a quarter of the time spent on the side menu/top bar, almost no passes through buttons.

## stick-6 — more action and real body physics; dashboards understood (2026-10-04)
- More action: the ninja dodges/blocks ~45% (was 72%; still never hurt), the enemy blocks 7% (was 18%), shorter guard pauses, faster decisions, longer combos, harder kicks/roundhouse/uppercut, stand-off and ambush rarer than duels.
- Real physics: a heavy hit, a throw, an arrow or a knock-out turns the body into a ragdoll (11 points joined by sticks) that tumbles, bounces off ledges and solid things (buttons, chips, fields) with sparks, a dent burst, a little shake and damage on hard bumps; when it settles on a floor he gets up from where he lies. Knock-outs stay ragdolls and fade.
- Impact: a short hit-stop (0.03–0.12 s), a slight shake of the drawing on heavy hits, star + shock lines, white kick trails.
- Dashboards: KPI tiles, the banner, the quick-action row, notes, grid cells, section titles and charts are floors too; next-door tiles at the same height count as one fighting ground, and they hop the gap between tiles instead of walking into it (the old ping-pong to the bottom floor). Nobody walks off an edge by accident any more.
- The ninja goes after a far enemy (he waits on guard only when the enemy is within ~260 px).
- Checked on a dashboard-like test page: throws, held lifts, ragdoll tumbles and get-ups, fights on tiles; no errors.

## stick-7 — on every page; switches in Maintenance (2026-10-04)
- The stick fight now also runs on New invoice and Quotations (owner's choice; Esc twice still hides it at once, the ⚔ button stays).
- Maintenance → "Games and stick fight" now has per-device switches: Stick fight On / Calm / Off and Blood On / Off (same as the ⚔ menu), shown to everyone who may see the games; the owner's "Who sees it" stays above.

## game-6 — Brawl: fighting-game systems from the genre (2026-10-04)
- Studied open GitHub fighters (alfredang/street-fighter-game, StreetPhyter, shadow-fight) and fighting-game design notes (input buffering, hitstun/blockstun, cancels, juggles); took the ideas, wrote our own code (their code/sprites are licensed or copyrighted).
- Input buffer: a key pressed up to 0.15 s before a move ends is kept and used once.
- Cancels: a hit that lands can go straight into the special (D, "CANCEL!") or the super (F).
- Throw (W): grab, lift over the head, hurl; can't be blocked; hold ← or → to throw that way; W at the right moment breaks a throw ("BREAK!"); the computer breaks some (more at higher levels) and throws players who keep blocking.
- Parry: ↓ pressed just before a hit (0.16 s) = no damage, the attacker staggers, +15 power, "PARRY!" with a flash and a freeze; the computer parries sometimes at higher skill.
- The computer punishes missed moves (jab/uppercut into the gap).
- Camera: follows the middle of the two fighters and zooms in up to 14% when they are close (smoothed; clamped to the arena).
- Smear frames: two ghost copies of the body on the active frames of heavy moves.
- Knock-outs are real ragdolls (12 points + sticks, fixed 1/60 s steps so slow motion stays right), with the pixel head on the neck; they tumble across the floor.
- fight.js 97 KB (29 KB downloaded). Checked on a standalone page: throw (12 damage), parry, cancel jab→special, camera zoom, ragdoll K.O. arc and landing.

## game-7 — Brawl: pixel-art muscular fighters, stickman-style moves, more physics, throw/parry sounds (2026-10-04)
- Sounds: a grab-and-heave for throws (+ whoosh and a body slam on release), a bright metallic ping for parries, a heavy slam for elbow drops and wall splats.
- Pixel art: the fighters are drawn into a canvas 2–3× smaller and scaled up with hard pixels, so the bodies match the pixel faces. Muscular bodies: deltoids, biceps, forearms, thighs and calves, broader shoulders, chest and abs lines under T-shirt/vest/tracksuit.
- New moves: ←A spinning backfist, →S running dropkick (while walking/dashing), ↓A elbow drop on a downed fighter (hits on the ground), ←↑ backflip (short invulnerability), ↑ at the floor's edge in the air = wall jump, air punch (A) → air kick (S), ↓S dive kick from the air, ↑ after an uppercut = super-jump chase for an air combo. Flips turn the body around the hips.
- Physics: every knockdown (not only K.O.) is a ragdoll that tumbles and gets up when it comes to rest; flying ragdolls can be juggled (hits re-throw them, up to 4); ragdolls slamming into the edge of the floor = WALL SPLAT.
- The computer: long flipping leaps that end in a dive kick, dropkicks at mid range, backfists, backflip dodges against big attacks, wall jumps when cornered, super-jump air combos after its uppercut, elbow drops on a downed player.
- fight.js 109 KB (32 KB downloaded). Checked on a standalone page: backfist, dropkick, pixel look and muscles in captured frames, a 40 s fight with no errors where the computer used air punch, backfist, dropkick and the player became a ragdoll 8 times and got up.
- The neutral office-erp copy did not get this upload (the PC ran out of memory twice); erp.costareen.com has it.

## game-8 — Brawl: Mortal-Kombat-style finishers and look (our own "PRINT-ALITY") (2026-10-04)
- FINISH HIM!: when a knock-out decides the match (and half the time in Endless), the loser stands dazed, the screen darkens, "FINISH HIM!" in red metal letters with a 3-key combo shown as boxes (turn green as typed) and a 3.6 s timer bar. Typed in time → a finisher; missed → normal K.O. The computer, when it wins, finishes the player about 2 in 3 times.
- Six printing finishers, chosen by the winner's special, ending in "PRINT-ALITY!": Spool Storm (spools rain and pile up over him), Resin Tomb (frozen in a green resin block that cracks and shatters), Print Over (a giant print head prints layers over him into a block), Spaghetti Wrap (filament wraps him, he is dragged away), Laser Engrave ("LOSER" engraved into the floor with a glowing laser), Pillar Launch (a mega pillar fires him into the sky; he crashes down as a ragdoll). The boss uses Spaghetti Wrap. No gore on the real faces (owner agreed).
- CRUSHER (↓+F with a full power bar): slow motion, three blows with a bone-crack sound, white flash, freeze and close zoom, "CRACK!", then a launch; the computer uses it too.
- BRUTAL!: the next heavy hit after a 5-hit combo = slow motion, big launch, sound.
- Look: night arena (dark red sky, red moon, floor fog), red pulsing screen edges when the player is low, Impact-style metal lettering for FIGHT!, K.O., NAME WINS, FINISH HIM!, PRINT-ALITY!.
- Cartoon blood (small red squares on hits), B switches it, remembered.
- Sounds: bone crack, the deep finish drone, brutal hit.
- Never stuck in slow motion (a guard returns to normal speed). fight.js 125 KB (36 KB downloaded).
- Checked on a standalone page: FINISH HIM → typed combo → Spool Storm / Spaghetti Wrap / Laser Engrave → next level or champion; a 38 s fight with no errors; captured FINISH HIM and PRINT-ALITY frames. Both web copies (erp.costareen.com and office-erp) updated.

## game-9 — Brawl: 12 finishers, six more moves (2026-10-04)
- Six more PRINT-ALITY finishers: Bed Flip (a giant print bed slides under him and flips him into the sky), Filament Lasso (whirled round on a filament line, hurled away, a twinkle in the sky), Scale 10% (shrunk to a tenth and kicked away), Calibration Cube (printed into an XYZ cube, then kicked rolling off), Support Cage (support pillars grow round him, a roof prints, the cage is lifted away), Thermal Runaway (orange glow and flames, he comes out sooty-black and falls over). Each finish picks his own special's finisher about half the time, otherwise one of the six new ones.
- New moves: → A headbutt (up close; leaves him dizzy), A during a dash = shoulder charge, ↓ S while running at him = slide tackle (low), jump close + A = flying knee (anti-air launcher), ↑ S in the air = tornado kick (four spinning hits), ↓ W = knee bash grab (three knees, then a shove).
- The computer: flying knee against a jumping player, charge/slide/dropkick at mid range, headbutts and knee bashes up close, tornado kicks at the end of its flipping leaps.
- Fixed: a slide pressed right after ↓ turned into a block-then-sweep; running is remembered for 0.3 s.
- fight.js 136 KB (39 KB downloaded). Checked on a standalone page: all 12 finishers run through FINISH HIM with no errors (frames captured for 9 of them), headbutt→dizzy, slide, knee bash, charge and tornado trigger. Both web copies updated.

## Connection limit fix (2026-10-04)
Owner saw "(EMAXCONN) max client connections reached, limit: 200" - the Supabase pooler refuses
clients past 200 when many copies of the Edge Function run at once. Fix: each copy holds at most
2 + 1 connections (was 3 + 2) and drops idle ones after 5 s (was 20 s); the server retries a
call refused this way up to 3 times (400 ms / 1 s / 2 s + jitter; it is refused while connecting,
before any work, so a retry cannot do work twice) and then says "The database is busy for a
moment"; the page waits 2.5 s and tries once more before showing anything. Timers spread so no
two start in the same minute (alerts :x2, drive :x4, sheet :x6, websync :08/:23/:38/:53,
heartbeat :29). Checked live: 60 calls at once, all answered. Not done: a bigger pooler limit
needs a paid compute size - not needed unless it comes back.

## Toast back at the bottom; e-mail setup checks the login (2026-10-04)
Messages (toasts) moved back to the bottom centre (close button kept). set_smtp.py now logs in to the
mail server before saving: a wrong Gmail password (normal password instead of an app password) is
refused on the spot with how to make an app password; spaces in the app password are removed. Gmail
was refusing the saved password (recover -> 500 "Error sending recovery email").

## Stray label tabs fixed (2026-10-04)
Clicking any table cell in phone/card view opened a "Parcel labels" tab ("No booked parcel for this invoice..."): the card view puts data-label (column heading) on every cell, and the Print label button used the same attribute. The button now uses data-plabel.

## Every home owner is a platform admin (2026-10-04)
054_home_owners_platform.sql: trigger on memberships - an owner of the home business (one whose owners include a founding platform admin) is added to platform_admins (note "home owner (054)") and removed when no longer owner. Nazir added. Founding admin rows never touched.

## Stick fight v7: written fights, a third man, natural run (2026-10-04)
When the ninja and an enemy meet on one ledge a scripted fight plays (7 two-man and 3 three-man scripts): every move lands at its set moment and the answer (block, parry, duck, lean away, take it, gut, go down, slam over the head, fly) is timed to it; new moves hook, knee, elbow, headbutt, stomp, axe kick, spinning kick, backflip, slam. Slow motion on the last blow, hit-stop, shake, whoosh on a dodge, ground hits on a downed man. Only the last blow of a script can kill. A bigger purple third man drops in (6 rounds in 10, 4-10 s in) for two-on-one; he waits his turn while others fight; when the blue one dies the purple one takes his place. Run: leaning in, bent arms pumping, trailing knee folds, stride speed follows running speed. Checked: contact sheets of a two-man and a three-man fight, 80 s of play with no error and no stuck fight. app.html loads stickfight.js?v=7.

## Set-password links (2026-10-04)
Staff could not get in: their links were never opened (tokens unused) and a used/expired link landed on a silent sign-in screen. Now: an expired or used link says so and tells them to press "Forgot the password?" (page keeps the opening address in ERP_HASH0 before anything tidies it); the set-password box says "Welcome! Choose your password" (not "owner account"), Cancel explains what next; a wrong password tells a new person to use the e-mail link or Forgot the password. The Supabase recovery e-mail now reads "Choose your password for the ERP" with a button and the one-hour / newest-e-mail rule. Tested live end to end with a throwaway account (deleted).

## Stick fight v8 + Brawl hints (2026-10-04)
Stick fight: always two blue men (one team) against the ninja - the second arrives right after the first, a replacement 2-3.5 s after one dies; three-man scripted fights come first (the ninja waits ~1.5 s for the second man), 4 new three-man scripts where both sides read each other (parry-counter-parry, an elbow behind without looking, both blues attacking in unison, a split kick into both); a runner always faces where he runs; a hit flashes red on light pages (white made him vanish). Brawl: the key list along the floor is gone; a small key hint (e.g. "-> + S", "down", "W", "down + A") shows under the player bar for ~2 s only when that move fits (enemy down, dizzy, blocking, attacking, cornered, in the air, mid range, far, power full); the sound switch moved to the bottom-right corner. fight.js?v=13, stickfight.js?v=8.

## Game under New invoice for staff (2026-10-04)
The setting was already Everyone; staff on shorter laptop screens never saw it because the game hid itself when under 150px was free below the invoice. Now it always shows below the invoice (at least 190px; scroll a little on short screens). When hidden on a device, a small "Show the game" button sits under the invoice (Maintenance, the old way back, is not open to managers/sales). Still hidden on screens under 760px wide (phones) and on an open invoice.

## Online Brawl (multi-1 + multi-2, 2026-10-04)
People of one business challenge each other. "Online N" on the game bar lists who has the ERP open (Supabase Realtime presence in a private per-business room, erpArena makes it once and keeps it in business_config arena_room); Challenge -> an invitation card on any screen (Accept / Decline, 30 s); both pick a fighter and press Ready; the challenger's browser runs the fight (fight.js net mode: the guest sends keys, the host sends the state 15 times a second plus special/super/crusher events and round/end), best of 3, no finishers online; the host writes the result (erpArenaResult, 055_arena.sql arena_matches; only a player may write, once per match); leaderboard and last results in the panel. Heartbeat every 2 s, 9 s silence or a "bye" = no contest. Needed: Realtime presence switched on (was off) and wss://*.supabase.co added to the CSP connect-src. Checked: arena_test (8), a two-copy fight over a fake 70 ms network (keys, damage, rounds, 2-0 end identical on both), Realtime round trip ~150 ms, and the whole flow live with a scripted second player (stopped before the end so no test result is kept). Not done: the cross-company arena (stage 3), phones (keyboard only).

## Phones plain + Brawl arena with other companies (multi-3, 2026-10-04)
Phones and tablets (narrower than 760px, or no mouse: hover:none / coarse pointer) get the plain ERP: no game, no "Show the game", no stick fight or its button, no online room (window.erpDesk). Arena with other companies: an owner ticks "Owners of other companies can challenge our owners" in the Online panel (erpArenaWorldSet, business_config arena_world); owners of companies with it on meet in one world room (arena_settings world_room, server-only), listed as name - company under "Other companies"; invitations show the company; the match room sits under the world room; the result goes to arena_world (server-only, both companies kept) and a world top 5 shows in the panel; staff never get the world room. 056_arena_world.sql. Tests: arena_test 18. Checked live: phone view plain; laptop view with a scripted owner of "Bot Company" (challenge both ways, decline, match opened in the world room, left as no contest; nothing saved). The switch is OFF: there is no other company on this server yet (businesses: Costareen only; company copies: none). Not done: company copies on their own Supabase servers cannot reach this world room yet - they need a join through the provider server (CONTROL_API), to be built when the first copy exists.

## Sorting everywhere (2026-10-04)
The big lists (Products, Invoices, Customers) already sorted by clicking a heading, but nothing showed it. Now: a visible "Sort by" menu with an up/down button next to New/search (numbers start highest first, words A-Z), and a faint up-down mark on every sortable heading. Every other table on a screen (suppliers, web orders, expenses, dashboard tables, ...) sorts by clicking its heading (up/down mark; numbers, BDT amounts, (bracketed) minus amounts, percentages and dates read as such); the choice is kept per screen and table on that device and comes back after a refresh. Left out on purpose: tables with typing boxes (forms), tables with grouped/merged rows, and the Profit statements (their order is the statement). Checked live on Products (by stock, both ways), Suppliers (both ways), Web orders, Profit (not sortable).

## Connections: the Website tile opens the Website card (2026-10-04)
The tile jumped to the second card mentioning "website" (Any website - open door) instead of the Website card with Live sync. Now a tile opens the card whose title starts with its name, else the first that mentions it. Checked live: Website, Courier, WhatsApp, Google Drive, AI access each open their own card. E-mail has no card on that page (the e-mail card is still to be built).

## easy-1: connections made simple (2026-10-04)
WooCommerce in one click: type the shop address, press "Connect with one click"; the shop's own WooCommerce approve page opens (wc-auth/v1/authorize, read_write), and on Approve WooCommerce POSTs the keys to ?woo=keys (wooauth.js: one-time code per business, 20 min, ck_/cs_ checked, kept as WOO_KEY/WOO_SECRET; live sync stays off); back in Settings a message says whether it worked or Approve was not pressed. Pasting keys stays as a fallback ("Prefer to paste the keys by hand?"). Steadfast: a numbered guide with an "Open Steadfast" link; Save checks the keys with Steadfast by itself. Tiles say the next step in plain words (Live / Next: switch on live sync / Next: press Connect / Next: paste 2 keys / Optional / Set up by the provider). Tests: wooauth_test 12, c1 courier g2 i3 s1 w2 green. Checked live: www.costareen.com forwards the approve link to WooCommerce's sign-in/approve page; ?woo=keys answers and refuses bad data. The approve itself was not pressed (it needs the shop's WordPress login and would make a second key). Not done: WhatsApp QR (needs a shared server - owner to choose), Google consent screen name/publish (owner, in Google).

## Go-live move from the sheet ERP (2026-10-05)
The sheet stopped (owner turned its website sync OFF). deploy/sheet_to_web.py (one-time): fresh export, the importer into a throwaway local database, merged with the live business (sheet books replace the trial copy; products by SKU and customers by key keep the web ERP ids/photos/families/serial settings; web ERP settings, connections, money accounts, website catalogue kept), checked, written as a backup file; uploaded to the business backups and brought in with the web ERP's own Restore (before-restore copy: "Costareen - backup 2026-10-04 214909.json"). Result: 1064 invoices, 1640 lines, 495 payments, 2104 stock moves, 140 products, 301 customers; stock per SKU equals the sheet for all 140 (2700 units); next invoice 1903. The sheet's COURIER_LOG (3 parcels, not read by the importer) added to courier_log. Website: preview listed the 11 changes (preview now lists them), pushed, live sync ON, order pull OK. Courier: Steadfast connected; delivery check OK. Found: website orders' parcel numbers come from the WordPress sync plugin (/cod) - the plugin key lives only in the sheet's script properties (its SETTINGS value is a placeholder), so a "Website orders' parcel numbers" key field was added next to WooCommerce (erpWebsiteSet pluginKey); owner pastes it from WordPress.

Website orders' parcel numbers: the sync plugin key is the wp_option cz_sync_shared_secret (mu-plugin cz-sheet-sync.php, no admin page) - read with wp-cli over the office-VPS hop and saved as CZ_SYNC_KEY through erpWebsiteSet pluginKey (never printed). Delivery check now runs with no errors; WooCommerce stays the main connection.

## WordPress key page + any other website (2026-10-05)
New mu-plugin wp-content/mu-plugins/cz-erp-key.php on costareen.com (separate file, nothing else changed): WordPress admin > Settings > Costareen ERP shows the cz_sync_shared_secret key (Show / Copy) and "Make a new key" (nonce, confirm). The ERP's parcel-key field now says exactly that. Website card: a 4th button "Any other website" opens the open-door card, renamed "Any other website (PHP, Laravel, Wix ...)". Source of the mu-plugin kept in the scratchpad copy only (website files are not in this repo).

## Any other website: inside the Website box + a ready PHP file (2026-10-05)
The open-door card no longer sits at the bottom of Connections: it opens inside the Website box only when "Any other website" is pressed (pressed again: closed; the button shows it is open). New "Download the PHP file": costareen-erp.php with the door address and - right after "Make a new key" - the key inside; functions erp_ping, erp_send_order, erp_stock, erp_send_products (curl, PHP 7.4+). Checked: php -l clean on the website host, erp_ping reaches the door (refuses the placeholder key as it should); live: hidden by default, opens inside the Website box, closes again.

## Audit against the sheet (2026-10-05)
Web orders showed "not entered": the importer marked the 14 orders entered but not their 32 lines (the screen reads lines). Fixed live (32 lines) and in import_sheet.py (each line keeps its own entered_in_sheet). deploy/audit_vs_sheet.py compares the live ERP with the sheet export field by field: invoices 1064 (totals, discount, delivery, advance, due, payment/delivery status, method, customer, phone, lines, units), invoice lines (sku, qty, unit price), payments 495 (sum 3,919,812), customers 301 (orders, spent, type, source, status), products 140 (cost, price, reorder, name, category, brand, colour, status), courier payout lines 574 and payouts (1,126,854 to bank), stock types, expense items, settings. Result: all equal after two fixes - INV-20260514-1080 due 16500 -> 3820 (the sheet's own rows disagree: the first line says 3820 = 16500 - 2 x 6340 bKash, the other lines 16500) and the stale business_config next_invoice_num 1884 -> 1903 (Settings reads the real counter anyway). Left as in the sheet: one stock move for spmcw031, a SKU not in the product list.

## Exports and the backup sheet show what the ERP uses (2026-10-05)
Products export: Cost is the cost the ERP uses (own cost, else the price book landed cost) + a "Cost from" column; 138 of 140 products now show their landed cost (2 have no buy price in the price book: bma1cn, bpa6gf102). Customers export: notes and added date came from columns that do not exist (notes/date_added) - now note/created_at. Price book export: landed cost, products, typical sell, margin % (as on the screen). Stock export: "Unit cost" renamed "Unit price" (sales carry the selling price). Import: a Cost equal to the price-book landed cost (as exported) is not taken as a product cost. Backup sheet: products tab gets cost_used and stock, rewritten when the price book or stock changes. Tests: excel_cost_test 5, d6 26, g3 16.

## One phone = one customer; invoice number opens the PDF (2026-10-05)
Root cause of the duplicates: an invoice with a known phone renamed the saved customer to whatever was typed. Now: createInvoice uses the saved customer's name for a known phone; upsertCustomer never renames; erpSaveCustomer (customer page) refuses a phone that is another customer's and carries a new name onto all their invoices and payments; erpFixInvoice refuses a name change for a saved customer's phone (changing the phone brings that customer's name). Data: saved names tidied (trailing , ; : and double spaces), every invoice of a saved phone carries the saved name - the typed name kept in the invoice note "[name typed: ...]" (193 invoices); payments follow; no phone has two names now (backup made first, 11:13 PM). Screen: New invoice locks the name box for a saved phone (unlocks for another phone) and says to change it on the Customers page; Sales list: the invoice number opens the PDF, the PDF button is gone; Due box invoice numbers open the PDF too. Tests: custname_test 8; customers 60, sales 109, pages 36.

## New product from Stock entry > Receive is created at once (2026-10-05)
A product added with the "new product" button inside Receive was only a draft line of the shipment, created when Receive was pressed; leaving or reloading the page without receiving lost it silently ("we entered empty spools but cannot find it" - no erpSaveProduct ever reached the server, not in the sheet either). Now it is created at once with no stock (on the product list straight away), the quantity typed in the form goes onto the shipment line, and Receive adds exactly that quantity. Checked locally: created (stock 0), found after leaving without receiving, shipment line qty 25, Receive -> stock 25.

## Full audit for silent failures (2026-10-05)
Two code reviews (page and server) plus a click-through on a local copy. Fixed:
- A save sent twice is saved once: every write from the page carries a one-time key (opKey); after a timeout the same press sends the same key and the server returns the first result (057_op_keys.sql, claimed in the same transaction in core.js; kept 3 days). Covers invoices, receiving, box arrivals, adjustments, payments and every other write. Live-checked: second call answered "replayed".
- Repair job: removing a part saved the wrong part's quantity/price (read the boxes first now); a payment first saves typed diagnosis/labour/parts.
- Money, supplier and job forms keep what was typed while saving and get it back if the save fails (formSnap/formPut); a busy click says "wait" instead of nothing.
- Supplier order / box "+ New product" is created at once (like Receive); "Will not come" clears only that product's number, not the whole box.
- Stock count typed so far is kept on the device and comes back after a reload; leaving with an unsaved invoice, shipment, order, product or repair job asks first; Clear on the invoice and on Receive asks first.
- Quotation PDF copy and due-reminder marks that failed now say so; a note typed during an upload is not erased; the quotation's own retry knows the page's words for a lost connection; the page's list of reads = the server's.
- Server: a no-phone sale no longer wipes the customer's phone; void refused when payments, a return, numbered units or a parcel hang on the invoice (cancel instead) and otherwise takes it off the customer's totals; a customer's name/phone change moves their invoices, payments and advance ([acct:key]) with them; timer jobs run as one ACTIVE owner per business (no empty backup from a switched-off owner, no double runs); entering a web order takes the sale lock first (no double invoice); Record payment and COD collected use the Dues screen's "owed" (no overpayment); product page and opening stock from a count use the price-book cost; editing an invoice's phone moves it (and its payments) to that customer.
Not changed (low): webAlignTotal does not reset a Paid status; quiet syncInvoiceStatus calls. Tests: opkey 6, audit2 7, customers 60 (legacy ledger-only payment rule replaced by the Dues rule), all 57 suites green.

## Receive without a shipment, work kept across refresh, dark mode remembered (2026-10-05)
- Receive: "Where from" (shipment / bought locally / campaign exchange / other); reference is optional and filled automatically (e.g. "Bought locally 2026-10-05 14:20"). New "New stock" column after "In stock now" and "Receiving", live while typing.
- Unsaved work (invoice cart + customer, receive, new purchase order, new job, product and customer forms) is kept per tab and brought back after a refresh / hard refresh with a toast; a second tab starts clean. Products/stock changed in one tab refresh the other open tabs within seconds without losing their cart.
- Dark mode: the device choice wins; the first-visit "look 2" code no longer forces light (it had reset the owner's saved theme whenever a fresh browser opened the ERP). Owner's saved theme set back to dark.
Not done: drafts live in this browser only (not across devices). Tests: stock 119.

## Manager: no discount limit (2026-10-05)
Manager discount cap raised from 10% to 100% (same as owner). Sales stays at 5%. Not done: per-person / per-role limits set by the owner in Settings.

## Discount limits and manager access (2026-10-05)
- Discount: sales up to 20%; manager, shareholder, owner no limit.
- Manager: Settings opens with the Lists tab only (no Business, Users, Alerts, Connections, Security; business values not sent); Product cost page opens to them (cost book, rates, handling/margin). Dashboard stays hidden.
- Fixed: erpBundle settings/costs parts are now held to their own call's role (sales could read them through the bundle before).
Not done: per-person ability switches in Settings > Users. Tests: mgr_access 11; settings, dashboard, a5, erp_server updated; all suites green.

## Abilities per person (2026-10-05)
- Settings > Users > "Abilities" (next to each non-owner's role): 12 switches on top of the role - Dashboard, Product cost, Settings lists, Profitability, Expenses, Stock and receiving, Suppliers and purchase orders, Web orders and parcels, Campaigns, Add and edit products, Returns and invoice fixes, Dues and payments - plus an own discount limit. Ticks marked "role" come from the role; "set by you" are the owner's. "Back to the role's abilities" clears them. Owners always have all.
- Server: memberships.powers (058); allow.js ERP_POWERS groups calls by ability; core gate, bundle parts, scrub, dashboard tier and the handlers' own checks follow the abilities. erpUserPowers (owner). Page: menu, Settings tabs and buttons follow ME.powers.
- Change of default: a manager now sees buying prices everywhere (product page, Excel, catalog), because "Product cost" is a manager ability. Switch it off per person if not wanted.
- Not switchable (stay with shareholder/owner): money accounts, capital, users, connections, security. Dropped a "void invoices" switch: there is no Void button on the page.
Tests: powers 33; d6/erp_server/goods/stock switch the manager's Product cost off where they test the hidden-cost view; all suites green.

## Hover on everything you can press (2026-10-05)
One CSS layer (mouse only): buttons lift with a shadow and sink when pressed; tabs, chips, phone tab bar, drop-downs, side-menu group headers, dashboard alert cards, list pager, home tiles and links light up. Keyboard focus gets a blue ring. Audit over every screen: no clickable element left without a hover (except the tab already open). Respects reduced motion.

## Stick fight v9: parkour (2026-10-05)
No more giant leaps. Moves a person can do: running hop (max 150 across, 50 up), jump to a higher edge then hang and pull up (105 up), run up a box side then hang and pull up (170 up), climb over a box edge from inside (table rows, cards), step off or lower-hang-drop (380 down). Roll after a hard landing, slide after a fast one. Route finder (quickest chain of moves) for chases; new "pursuit" scene (one runs, the other follows). New fighters drop in from the top. Nobody stays on the bottom line: they climb back up; written fights never start there. Checked by simulation on 15 screens: highest hop 52px, longest 122px, no stuck spells, no errors, about 0.3 ms a frame. Not watched live in a real browser window (the preview pane was hidden).

## Stick fight v10: grappling hook (2026-10-05)
When the ninja has no climbing route to the enemy (or only a very long one) he looks up ("!"), fires a rope with a 3-claw hook to the edge of that floor (spark on catch), climbs hand over hand (pulled fast when high), hangs, pulls over and goes straight into a flying kick. Range up to 460px / 60% of the screen height, rope must be clear of buttons, 8 s cool-down. Blue men have no hook: when they cannot reach him they wait as close as possible and point at him (at most every 4.5 s), otherwise look about or taunt. Two blue men on one ledge step apart. Checked by simulation on a bare test page (no route: hook, climb, thrown down, hook again, flying kick, fight) and on 6 real screens (hook used once, no stacking, no errors).

## Stick fight v11: the ninja senses them (2026-10-05)
Rope now reaches almost the whole screen height; with no climbing route the ninja fires it at once to their floor, or within ~1.5 s to the object that leads on to it, then free-runs. Rope down too: when they are far below with no way down he hooks the edge and slides down (he no longer waits up top for men who cannot climb back). Blue men sense him only within ~380px or after he hits them; otherwise they patrol and look around. Simulated: 680px gap, hook after 0.1 s; rope down after 0.5 s; 4 real screens no errors, ninja never still more than ~3 s.

## Installer: "could not be reached" fixed, step-by-step Supabase guide (2026-10-05)
Cause: install links open on the public copy (office-erp.pages.dev) but the server only allowed erp.costareen.com, so the browser blocked every installer call and the page blamed the internet. Now the public installer routes (?install=, ?control=) answer any address; normal calls also allow office-erp.pages.dev and a copy's own ERP_APP_URL / ERP_PUBLIC_URL. The Connect Supabase screen now walks through every step (account, e-mail confirm, organisation, no own project, Access Tokens, Generate, Never expiry, copy once, paste) with a live check of the pasted token (sbp_ vs a project key) and a "Something not working?" list (free 2-project limit). Errors now say offline / server error / no answer instead of always "check the internet". The unused install link still works. Not tested: a full install end to end (needs a real Supabase account token).

## Stick fight v11.1: the ninja senses them anywhere (2026-10-05)
Far from every enemy (over 300px) he looks about for 2-5 game seconds (about 3-7 real), shows "!" and goes: free-running, rope up or rope down. He no longer waits up high for an enemy who has not noticed him, and the duel "let him come" pause only applies to an enemy who is aware and coming. Simulated: ninja on a high ledge, unaware enemies far below: lock-on, rope down, contact; 6 real screens: never far from an enemy more than ~9 s, no errors.

## Stick fight v12: the story, the bow rope, earned moves (2026-10-05)
Opening: the ninja leans on a button smoking (ember, smoke puffs) while two blue men drop in and smash the page; after 4-5 s he flicks the cigarette away and goes. Smashing = kicks and punches on the element they stand on, leaving cracks, flying bits and a small shake - drawn on the stick layer only, the page is never touched; when that man dies his cracks mend with a sparkle. Busy smashing they notice the ninja only within ~170px; a man who is hit shouts ("!") and his mate joins. New men drop in somewhere else and smash; the ninja senses and comes (rope if needed). The rope is now shot with the bow (drawn bow, arrow with the rope trailing). Earned moves (kills counted per computer, no banner; count shown in the stick-fight menu "Moves learned x / 16"): basics from the start; round kick 3, backflip 5, slide tackle 7, flying kick 9, counter-throw 12, spin 14, slam 17, axe kick 20, rope pull 24 (bow rope into him, pulls him in, uppercut), split kick 28; written fights only use moves he has learnt. Between waves he sometimes lights up again. Simulated on 5 screens with 0 and with all moves: no errors; every new move seen.

## Sign-in e-mail first; copies reachable; builder name out of sight (2026-10-05)
- Sign-in: step 1 e-mail + Next. Never signed in: the choose-a-password e-mail goes out and the screen says "Check your e-mail" with "I have set my password - sign in", "Send the e-mail again", "Use another e-mail". Has a password: step 2 password (e-mail shown, Change). No account: says so. The e-mail is remembered: next visit opens on the password. Forgot goes through the server. Public route ?signin=check|forgot (handlers/signin.js, tests signin 7). Note: step 1 reveals whether an e-mail has an account here (accepted for clarity).
- Company copies: their server answers any page address (calls carry their own sign-in, never cookies) - the copy at erp.rmabidur.com could not sign in because its server only allowed erp.costareen.com. E-mailed links (set / reset password) now come back to the copy's own address instead of erp.costareen.com. A copy has no default website (was costareen.com).
- Builder name: removed from visible text (WooCommerce approve screen shows the business name, plugin texts say "ERP", PHP kit erp-connect.php, Brawl title, placeholders, comments in page/service worker); home-screen icons now a neutral box instead of "C". Still in the page code: our domains inside two technical address checks (only visible to someone reading the source).

## Stick fight: fewer, fainter cracks (2026-10-05)
Half the smash blows leave no mark; a mark has 2-3 short lines (was 3-5 long), fainter, at most two per element and 12 on the page; each fades by itself after ~3.5 s (still mends at once when its maker dies). Fewer flying bits.

## Stick fight v13: weapons and the sniper (2026-10-05)
Rage (hidden) rises with smashing near him (+3), hits he takes (+10), close fighting (+3/s); falls when nobody is near, by 15 per kill, and an angry spell ends after ~15 s. Angry + learnt: katana combo (down, up, lunge; blade arc). Medium range with a clear line: bow, or two pistols (alternating hands, tracers, 70% hits). Long range same level when angry: rifle burst (80%). Far or high above: sniper - walks to a spot with a clear line if needed, kneels, red line settles on the head, one sure shot; Blood on: head flies off and bounces, short neck fountain; Blood off: hat flies, he drops. Sniper at most one kill in five. Earned: katana 4, pistols 10, rifle 18, sniper 22 (menu total now 20). Calm mode: no guns. Simulated on 4 screens with all weapons learnt: every weapon used, headshot works, no guns in Calm, no errors.

## Stick fight v14: the drama (2026-10-05)
Waves of 3-5 men, then a 9-12 s break: he walks to a smashed spot and mends it (crouch, sparkle), then lights up - the lighter needs 2-3 tries; a smoke never passes 10 s and the next wave cuts it short; a man near him gets the cigarette flicked in his face; a man who reaches him can kick it out of his mouth (straight to the katana). Every 10th man is a purple boss (bigger, 160 hp) with a shield that stops fists, arrows and bullets from the front; three katana hits or a throw break it; against it the ninja picks the katana or a throw. A hit can knock the katana away: it spins and lands; he rolls to grab it back (or draws a spare after 6 s). The last man of a wave goes down in slow motion with the screen dimmed round him. Thrown, the ninja may catch an edge with one hand and pull up. Simulated on 6 screens: all events seen, no errors.

## Stage 1a: the bridge - every company runs on the provider's server (2026-10-05)
Plan: docs/PLATFORM-BLUEPRINT.md. A company's Supabase now holds only tables, storage and sign-in; the provider's Edge Function runs its ERP over a database connection whose URL and service key are sealed (AES-GCM, ERP_BRIDGE_KEY in the function secrets and deploy/secrets.env) in erp_tenants (059, control-only: never copied to companies). index.ts: projectParts() builds sign-in/files/e-mail/login parts for any project; a request with x-erp-tenant (page) or ?t= (callbacks) runs the same ERP code with that company's parts (tenantSource caches them 5 min); locked/disconnected companies get a plain message. Timers run the provider's business then every active company; the nightly run also checks every connection (disconnected = locked). Installer: steps project, wait, keys, db (control-only files skipped), storage, bridge (fresh database password via the Management API, sealed), finish (business + owner made over the bridge); no server code, secrets or timers go into the company's project any more. erpInstallBridge moved the existing test copy "example": answered over the bridge, then its timers and server code were removed (its old server now 404). Page: sends x-erp-tenant; picks up a moved company's new address by itself. Checked live: own ERP unchanged (141 products); example: sign-in check and a signed-in owner session (business, lists, theme) through the bridge (temporary test key deleted). Not yet: lock screen design, health check in Platform (1c), compliance view (1d), database functions still in company databases (1e). Tests: bridge 11, i1 rewritten for the bridge (28), all 61 suites green.

## Stage 1b: the permanent install link, terms, brand, automatic company addresses (2026-10-06)
https://erp.3dowala.com/start (3dowala.com moved to the provider's Cloudflare; erp CNAME -> office-erp.pages.dev; Pages custom domain active). /start and the bare erp.3dowala.com open the install wizard with code "open": no invite needed (personal invite links still work). Every new owner must tick the terms (version 2026-10, 8 plain clauses incl. the provider connection, the logged compliance view, no copying); version, time and sign-up address kept on erp_installs (060, control-only). Limits on the open link: 3 sign-ups an hour per address, 30 a day in all. No e-mail confirmation and no bot check: an install needs the company's own Supabase token, and the owner proves the e-mail by setting a password from their own project's e-mail (the provider's auth e-mails say "Costareen ERP" and its sign-up is off). Brand (erp_brand: name "3D Owala ERP", sponsor line, colour, logo) shown on install pages and under every company's sign-in; edited in Platform. Platform: Install link card with the link, a QR code (PNG/SVG download, qrcode-generator from jsdelivr), and a copy-paste website button. Free address: the installer makes <company>.3dowala.com by itself (DNS record + Pages domain, -2 for a taken name, reserved names) and waits for the certificate. Function secrets: ERP_PUBLIC_URL=https://erp.3dowala.com/, ERP_CF_TOKEN, ERP_FREE_ZONE(_ID). Checked live: /start -> wizard with brand and terms; brand and caps routes; own ERP unchanged. Not done: a real end-to-end install from /start (needs a fresh Supabase token); the terms need a lawyer's review before wide sharing; Turnstile bot check (add if spam appears). Tests: signup 15, i1/i3 updated; all 62 suites green.

## Stage 1c: Platform health, announcements, lock screen (2026-10-06)
Company list: for companies on the provider's server the State column shows the connection (connected / connection lost with why), when it was checked, and a Check now button (erpInstallHealth); the check also reads the usage figures over the bridge (copyStats: businesses, users, invoices 30d, errors 7d, last activity) into erp_installs.stats, so the list is filled without the old hourly check-in. The health check runs every hour (with the deliveries timer) and nightly. Announcements (061 erp_news, control-only): Platform card to post (news / important, 3/7/30 days or until ended) and end; every company's ERP shows live ones in a bar at the top (closable per device), read from the public ?install=news. Lock screen: any call answered "locked" (switched off, or connection lost) covers the company's ERP with a lock card: the reason, "your data is safe, nothing deleted", Try again. Update all already existed. Checked live on the test company: switched off -> locked with the reason, on again -> opens; Check now -> connected with figures. Tests: news 11; all 63 suites green.

## Stage 1d: compliance view and the verified provider key (2026-10-06)
Platform > Compliance check (handlers/compliance.js): pick a company on the provider's server, what (stock / invoices / payments / money movements = payments in + expenses out + transfers/corrections) and a period, and a reason (10+ characters, the company sees it); a read-only table (up to 1,000 rows). Each view is written into every business of that company as an activity-log entry "Provider (compliance check) - <what> - reason: <reason>" and into the provider's own erp_compliance_log (062, control-only), listed under "Your recent checks". A switched-off company can be checked; its ERP stays locked (tenantSource get(id, {any:true}); locked parts are not cached). Company side, Settings > Security (owner, bridged companies only): "Provider key - verified" with a fingerprint derived from the secrets the provider holds for it (SHA-256 of service key + database URL), what the connection is for, the database logins with any unknown one flagged in red, and every provider check with its reason. Activity words: "Provider compliance check (read only)". Checked live: a stock check on the test company appeared in its own activity log with the reason. Tests: compliance 19; all 64 suites green.

## Stage 1e: dead database logic out, page minified, address lock (2026-10-05)
063_drop_legacy.sql drops the 11 database functions nothing calls any more (create_invoice, next_invoice_no, void_invoice, receive_stock, pool_receive_stock, adjust_stock, sheet_products/stock/sales/movements/customers) by name, without cascade; applied to the provider's database and, through Update, to the test company. 45 functions remain in public: row-security helpers, triggers, dhaka_date, mark_dirty, are_partners and the pool/partner functions the server still calls - moving those out is a bigger separate refactor (NOT done). Legacy supabase/tests/test_partnership.py moved to tests/legacy (not run). deploy/minify.mjs (esbuild in deploy/.tools, gitignored): deploy.py web minifies only the published copy (index.html script/style blocks, HTML comments outside them, games/*.js); source stays readable. Page 1.43 MB -> 1.18 MB. Address lock: a company's calls (x-erp-tenant) are answered only from https pages on the provider's addresses, *.3dowala.com, the *.pages.dev projects, or the company's own domain; any other page (including localhost) gets 403 "not licensed at this address" and the page shows a lock card. Calls with no Origin (servers, timers) still pass but need a valid sign-in. Honest limit: Origin stops copies of the page in a browser, not a determined person with their own script and a valid sign-in. Tests: all 64 suites green. Checked live: evil origin 403, erp.3dowala.com 200, own ERP unchanged, page minified on both Pages projects.

## Stage 2: open market (2026-10-05)
New Market screen (Goods > Market, every role). "Find stock": search + category over the central list; each row shows product, brand/colour/unit, "In stock" or "Low" (never the number), price or "Ask", "Supplier · <city>" (never a name) and how long ago it was updated. Visibility: every business sees the provider's own listings (source 'self', unlabelled); a business that shares its own stock also sees every other sharing business; nobody sees their own; a switched-off company's listings and sellers not refreshed for 3 days are hidden. "What I share" (owner): switch "Share my stock on the market", city (required), per-product tick with "My price" / "Ask", "Tick all in stock" / "Untick all", Save (lists at once). Company database: 064_market_shares.sql (market_shares; switch and city in business_config). Provider database: 065_market_listings.sql (control-only erp_market_listings: name, category, brand, colour, unit, band, price, city - never cost, SKU, stock number, customers or sales). The websync timer (every 15 min) re-lists every sharing business, for the provider and every company on the bridge; sold-out products drop off, stock ≤ reorder level (min 2) shows "Low". deps.control = the provider's pool in both. Old stand-alone copies (own server) are refused politely. Terms 2026-10.2: new section 9 "The market" incl. "the platform operator may also list stock there". NOT done: ordering / contacting a seller (Stage 3), photos in listings, Bangla words for the new screen. Tests: market 23.

## Stage 3: deals between ERPs on the market (2026-10-05)
Market gets a third button, Requests (red count on it and on the Market menu item = things waiting for this business; refreshed on opening and every 10 min). Flow: Find stock > Request (qty, phone, note) -> the seller sees the buyer's business name, city and phone under "Asked of me" -> Give price (price each, delivery, valid days, phone, note; also creates/updates a Draft quotation in the seller's own Quotations, id = request id) -> the buyer now sees the seller's name and phone, Accept price (refused once expired) -> seller Make invoice (a normal unpaid sale at the agreed price via createInvoice partnerDeal, customer = buyer business, source "Market"; stock goes down) -> buyer Receive into stock (choose own product or "New product"; booked as a local purchase at price + delivery share, owed to the seller under Suppliers) -> Rate supplier (1-5 stars; average shows on that seller's listings). Seller can Decline / buyer Cancel with a reason before the invoice. Pricing, accepting, invoicing, receiving, rating: manager+; asking and cancelling: any staff. Limits: 50 requests a day per business, one open request per product. 066_market_requests.sql (control-only). Found while checking: the provider's DB pool has only 2 connections, so market calls holding a transaction could lock up under parallel use - the market now has its own small pool (deps.control = ctlSql); test fires 8 calls at once. NOT done: messages/chat between the two sides, payment through the market (paid as with any supplier), seller rating the buyer, photos. Tests: market3 32.

## Stage 4: wanted board, low-stock hints, price guide, shared names (2026-10-05)
Market gets "Wanted board" (between Find stock and Requests): a manager/owner posts what they need (item, qty, open for N days, phone, note); others see it as "Buyer · city" and press "I have it" (choose own in-stock product, price, delivery, valid days, phone, note) - that creates a market request already priced (+ a quotation in the supplier's Quotations), which the poster finds under Requests and continues as a normal deal; the post counts its offers; Close; expired/closed posts leave the board; one open offer per supplier per post; 30 open posts per business. Find stock shows "Running low on your shelf - on the market now" (own products at or below reorder level, min 2, that match a visible listing; with seller count and lowest price; click = search). What I share has a "Market price" column (range and number of sellers for the same product, only from listings this business may see). Product names: the New/Edit product name field suggests names already on the market and fills brand/category when still empty and the business has that choice. Matching = same words in any order, sizes (1kg, 175mm) ignored, "+" kept (PLA ≠ PLA+, Black ≠ Twinkling Black). 067_market_wanted.sql (control-only; requests.wanted_id). NOT done: a central curated catalogue (names come from what sellers list), wanted posts with photos, notifications by SMS/e-mail. Tests: market4 22.

## Invoice designs (2026-10-06)
Settings > Invoice design (manager+): 6 designs - Wave (original), Modern, Minimal, Classic, Bold, Receipt 80 mm; main and dark colour, letters (sans/serif/rounded/mono), title (INVOICE / CASH MEMO ...), show/hide bank accounts, payment QR, signature, phone, delivery; thank-you line, terms, a payment QR just for invoices (or the quotation one), company details and logo (shared with quotations); live preview of the latest real invoice, "Sample PDF", Reset. handlers/invoicedesign.js (erpInvoiceDesign, erpInvoiceDesignSave, erpInvoicePreview, erpInvoiceSamplePdf, erpInvoiceQrUpload), tests invoicedesign 23. Fixed: invoice/quotation images were read from the wrong folder, so the logo and QR never appeared on invoices - they do now (checked on a live sample PDF). Live design left on Wave (unchanged look) until the owner picks one. Started in the second account session, finished here. Also: market3/market4 tests made independent of the time of day (Dhaka vs test-server date).

## Invoice: type the selling price, the discount fills in (2026-10-06)
The Price on each invoice line is now a box: type the price you are selling at (e.g. 1,600 for a 1,700 item); on leaving the box Disc. per pc becomes 100 and the price goes back to 1,700. Page only - the invoice is saved and printed as before (price 1,700, discount 100). Above the normal price is refused with a message. Discount limits per person still apply on saving.

## Quotations: type the price, the discount per piece fills in (2026-10-06)
Quotation lines now have a discount per piece (item.off; amount = qty x (rate - off); totals on server and page count it; a whole-quotation discount comes after). In the Rate box type the price you are giving: on leaving the box a lower price becomes "-100 each" under the box and the rate goes back; a higher price simply changes the rate (quotes have free prices). The x removes the discount. The customer's quotation shows the rate, "- 100 each" and the amount. Quotation -> invoice uses the price after the discount. Tests: quoteoff 3, quotes 79.

## Invoice layout: full A4, 5 rows, PAID/DUE stamp, big amount at the bottom; design moved to Invoices (2026-10-06)
Every A4 design (Wave, Modern, Minimal, Classic, Bold) now fills the A4 page with the money part at its foot, shows at least 5 item rows (empty ones under the sold ones; 6 items = 6 rows ...), a rubber-stamp PAID (green) / PARTLY PAID (amber) / DUE (red) in the top corner, and the big amount as a bar near the bottom ("Total" in the main colour, or a red "Amount due"). Option "The big amount: at the top" brings back the old corner amount (no stamp, no bar). Logo size small/medium/large and logo side left/right (Classic stays centred). The 80 mm receipt is unchanged. The design screen moved from Settings to Invoices > "Invoice design" tab (managers and up). Live design is still Wave, so current invoices now get the new layout. Checked as real A4 PDFs with 1, 2, 3, 4, 7 and 14 items in every design (1 page up to 4 items with a large logo; 14 items flow to page 2) and a live sample PDF. Tests: ivdlayout 28, invoicedesign 23.

## Quotation looks (2026-10-06)
Quotations had three look names but only Signature had its own styling. Now five real looks, the same family as the invoice designs: Signature (original), Modern band (stored as Executive), Minimal, Classic (centred serif letterhead, boxed table), Bold (dark header, reference in a colour box). Chosen per quotation with picture cards under "Signatory & look" (live preview), default for new quotations in Quotations > Settings > "Look for new quotations". Colours, letters and size as before; text on the main colour turns dark on light colours. The saved PDF uses the same look (all page styles go into it). Server accepts Classic and Bold. Not done: the invoice-only extras (5 rows, stamp, logo size/side) on quotations.

## Round seals on invoices; customer statement on the invoice design (2026-10-06)
Invoices: the top corner is clean again (no stamp, no amount); a round rubber-stamp seal drawn in SVG - green PAID with THANK YOU around it, red PAYMENT DUE with stars (also for part paid) - sits tilted, a little see-through (multiply) half over the big amount bar near the bottom, which is now paper-coloured with a coloured edge so the seal shows; every figure stays readable. With "big amount at the top" the seal sits on the totals. Customer statement PDF (Customers > statement) now uses the business's invoice design: same header, colours, footer and seal (PAID when the balance is nil, PAYMENT DUE otherwise); lines Date / Details / Charged / Paid / Balance (at least 5 rows), totals Brought forward / Charged / Total / Paid in this period / Balance, a "Balance due" (or "Balance: Nothing due") bar, advance and unpaid invoices noted. Receipt design falls back to Modern for statements. Tests: ivdlayout 34, customers 60, sales 109 (old top-band checks moved to the bottom bar); goods_test made independent of the time of day.

## Brand logo up to 250 KB (2026-10-06)
Platform > Brand logo limit raised from 150 KB to 250 KB (page check and server check).

## Seal over the amount; QR says Bangla QR (2026-10-06)
The PAID / PAYMENT DUE seal now sits over the big amount itself (right side of the bar), see-through (opacity .62, multiply) so the figure reads under it. The words under the payment QR default to "Bangla QR" with "Scan with any bank app, bKash, Nagad or Rocket" (an old saved "Scan to pay" counts as the default); own words still possible in Invoice design.

## Seal a bit darker (2026-10-06)
PAID / PAYMENT DUE seal: opacity .62 -> .8, fewer worn holes. Amount still reads under it.

## game-10 — Brawl: make your own fighter from a photo; stick fight: men come in by themselves (2026-10-06)
- New fighter "Bajpakhi Bablu" (owner's photo, made with the grabCut script like the first nine; Hot Nozzle Dash).
- "+ My fighter" on the Brawl bar (any user who sees the game). Choose a photo -> the browser finds the head (the person against the background: top of the hair, widest row above the neck; skin colour as backup on busy backgrounds), cuts the background (flood from the edges, Lab colours, edges stop it, the middle of the face is never cut), 28x34 pixels, 12 colours, dark outline - web/games/facepix.js, loaded only when the window opens. No AI; the photo never leaves the device, only the pixel head is saved. The user can drag / resize the box (wheel or corner) and slide "Background cut" (less keeps a white cap or light hair).
- Random tough-guy name (dice for another, or type one), random special (+ its super), colour and abilities: speed, power, health, defence, 1-9 each, always 20 in all (4 % per point: walk speed, damage dealt, life, damage taken). Shown on the choose screen and in How to play. Old fighters count as 5/5/5/5.
- Server: erpFighterMine (one per person, a new photo replaces it; owner can tick "someone else" to add others without limit), erpFighterRemove (own, or any for the owner); fighters now carry an id and the maker (never sent to the page, only "mine"); limit 24 -> 60; abilities checked (1-9, sum 20). erpFightersSet keeps makers by id. fighter2_test (19).
- One own fighter now plays with the plain ones (before, fewer than 2 meant only the faceless three).
- Stick fight v19: nobody is flung in or dropped from the sky. The next man sprints in along the floor from off the screen (now and then a front flip, double flip, aerial or dive roll on the way in), or runs in at the height of a top near the edge and dives onto it (a tuck flip half the time), or slides down a rope from the top onto a top; then free-runs up to the ninja. Simulated 10 minutes: 24 entries of 8 kinds, none left off screen, no big upward leap, no errors.
- Weak spot (said to the owner): the in-browser cut-out is rough on busy backgrounds (trees, rooms); a plain wall or sky works best. Bangla words for the new window not added yet.

## joint-1 — Joint stock, step 1: the switch and the page (2026-10-06)
Blueprint: docs/JOINT-POOL-BLUEPRINT.md; build notes: docs/JOINT-BUILD-NOTES.md.
- Off for every company. Platform > Businesses has a "Joint stock: on/off" button per company (erpPlatformJoint; server-only table joint_flags, joint_enabled()). Switched ON for Costareen live. A company in a pool cannot be switched off. erpPoolCreate / erpPoolJoin refuse while off.
- New menu item Goods > Joint stock (owners all tabs, managers Stock only, sales staff none), opened from inside the company - nobody switches business. Selector at the top when there is more than one pool. Tabs: Overview, Stock, Money, Month end, Settings.
- Set-up on the page: make the partner's company (own link, own books; the provider's switch is turned on for it in the same step), start a joint stock (invite code), or join with a code.
- Stock tab: add / change a joint product (retail, wholesale, floor price, cost), receive stock (who paid; cost becomes the average), correct a count (valued at cost = the pool's loss or gain; reason required).
- Money tab = the pool's book (capital, expenses, cash handed over, strike out with a reason). Month end = partners table and who pays whom. Settings = price tiers, invite code, slow-payer days (45 by default, 7-180).
- Server: handlers/joint.js, lib/system.js (asSystem: a window with row-level security off inside the same transaction, used after the handler's own checks - staff are not members of the pool). 068_joint.sql also adds products.floor_price, invoice_lines.pool_id, joint_sales for the next steps.
- Tests: joint1_test (41). All suites green. Checked on screen as both companies (set-up, product, receive, capital, all tabs).
- Not done yet: selling (step 2), money split / returns (step 3), floor enforcement, 45-day rule, both-owner Agree, statement PDF, dashboard card (step 4). The old Capital > Partnership tab is still there until step 4.

## joint-2 / joint-3 / joint-4 — Joint stock: selling, the books, month end (2026-10-06)
- **Mixed invoices.** Joint products are in the New invoice search with a "Joint" tag, beside the company's own; one invoice can mix them. The invoice is the seller's own (number, header, customer, due). Sales staff and managers of either company can sell joint stock; they see name, price, floor and count - never cost. The customer's paper shows nothing of the pool.
- **How it is kept.** A joint line in the seller's books: `invoice_lines.pool_id`, code = pool code + `~Jxxxx` (stripped wherever a person or the customer sees it), cost = its price, so the seller's own profit is untouched (a note under Profitability says how much of the sales was joint). For each pool on the invoice the server makes the pool's own copy (createInvoice `opts.mirror`): pool stock out, pool cost, pool number, sold_by = the seller, customer shown as "<company> · <invoice no>" - the partner never sees the other's customers. Link: `joint_sales`.
- **Money** (money.js syncInvoiceStatus -> joint.js syncJoint): real money on the seller's invoice x joint part / what is still billed = what the pool has, written in the pool as a payment "Joint", received by the seller. Adjustments and returns are not money. Part payments split by share; a refund takes the pool's part back.
- **Floor price:** staff are refused below it (per piece and through an invoice discount); an owner may, and the shortfall is flagged (`joint_sales.below_floor`, 069) on the Sales tab, Month end and the statement.
- **Returns / cancel:** the goods go back on the pool's shelf, the pool gets a return note of its own (dated today, at the pool's cost), its money follows. An invoice with joint stock cannot be removed (void) - cancel it.
- **Month end** (070): returns reduce the pool's sales (the old sum did not); slow-payer rule - a joint sale unpaid after N days (45, changeable 7-180) counts as held by the company that sold it; a month closes only when BOTH owners pressed "I agree" (`pool_month_agreed`; a yes can be taken back until the other agrees); statement PDF (erpJointStatementPdf).
- **Page:** Joint stock > Sales tab (every joint sale: who, what, paid, not paid, late, under floor), Month end (late money, flags, Agree, PDF), dashboard card for owners (one line per pool: profit, your share, you pay / you get), Profitability note. The old "Selling from: Joint pool" switch is gone. Capital > Partnership shows only where joint stock is on, renamed "Partner's own stock" (deals from each other's private shelf).
- Tests: joint2_test (44), joint3_test (21); phase4 unchanged and green.
- Not done: serial-numbered joint products (not sold with serials); a joint line on a quotation or a web order; Bangla words for the new screens; a nightly re-check of the pool's share for courier payouts whose sync failed silently (the share is recomputed on the next payment or return of that invoice); stock corrections do not need the partner's approval (he sees them); VAT treatment not verified - ask a VAT consultant if either company is registered.

## joint-5 — simpler words (2026-10-06)
Card 1 now says it IS the partner's ERP (made here because a joint stock needs both companies on the same server). Price tiers (retail / wholesale) are gone from the joint screens: one selling price and a floor price per product; any lower price is typed on the invoice, never below the floor. The tier setting still exists underneath (erpPoolTier), unused.

## sf-retry — Steadfast night check: their server hiccups (2026-10-06)
The dashboard said "last night's Steadfast check failed - HTTP 502". 502 = Steadfast's own gateway was down for a moment at 3:00 AM; keys and connection were fine (the connection test passes). The note stayed until the next night. Now: reading calls to Steadfast are tried 3 times (2.5 s, 5 s) on 5xx / no answer; a booking is never repeated (could book twice); a 5xx says plainly "Steadfast's server was down ... their side, not your settings"; opening Courier money and reading it without trouble clears last night's warning (and the kept dashboard). Ran the missed check live: nothing new from Steadfast, warning gone. courier_test 118.

## joint-x — Joint stock with a partner on his OWN Supabase (2026-10-06)
Owner's decision: every company keeps its own Supabase; the joint pools live in the provider's database (shared space, like the market). Costareen keeps the one-step path; a partner company copy on the bridge sells joint stock across databases.
- His sale: the pool's copy is written first in the provider's database (marked pending), his invoice in his own; if his save fails the copy is taken out at once (new after-save / on-failure hooks in core.js); when it succeeds the copy is confirmed. His money share and returns reach the pool right after his save. A nightly + hourly check (jointReconcile) confirms or removes anything left pending after a crash, re-works the money of his joint sales (90 days) and writes returns the pool missed. Pending sales stay out of the month-end sums.
- He joins with the invite code; in the provider's database a stand-in row (no login, no members) stands for his company. Only provider-side companies start pools.
- Platform > Company copies: "Joint stock: on/off" per copy (erp_tenants.joint, 076). Joint stock page card 1 = "Make an install link for them" (partner installs his own ERP); a partner on his own database sees only the join card.
- Also fixed: company copies on the bridge could not make PDFs or reach the internet through deps (a comment in index.ts swallowed fetch and renderPdf since Stage 2).
- Tests: joint4_test (45) with a second database as the partner's; all 75 suites green. Deployed db (075, 076), function, web, release.
- Not done / limits: a partner on his own database cannot START a pool (asks his provider-side partner for a code); two partners who are both company copies would need one of them to start it - not possible yet. Not clicked through on screen with a real second copy (needs a real install); the flow is covered by joint4_test. Bangla words not added.

## stage-n1 — warranty rules, phone-camera scanning, the Printer Passport register, the customer page (2026-10-06)
Stage 1 of `docs/NETWORK-BLUEPRINT.md` (N0 + N1). All of it is for the printers and other serial-numbered machines a business sells.
- **Warranty rules** (Products > Warranty rules, manager and up): one rule per category, with a brand or for any brand: sold by serial number or not, months of warranty, whether the warranty moves with the machine when resold. A new product of that kind takes the rule by itself (New product, Excel import); "Apply to existing" puts it on the products already there; "Set serial & warranty" works on the ticked products of the list. `077_warranty_rules.sql` (`warranty_rules`, `products.warranty_transferable`).
- **Scan with the phone camera**: a camera button beside every place a serial number is typed - numbering stock, receiving a purchase, picking the unit on an invoice, a return, a repair job, the one search. Android Chrome uses the browser's own reader; iPhone and other browsers load the bundled ZXing reader (`web/vendor/zxing.min.js`, Apache-2.0) only when the camera opens. `_headers` now allows the camera for the page itself.
- **Printer Passport register** (provider control tables, `078_passports.sql`): every sale with a serial number writes the unit's passport by itself - seller, product, sale month, warranty, level "verified"; a return marks it returned; a warranty change and a repair job (came in / went back) go on the record. The buyer and the job number are never public. Public check page **erp.3dowala.com/check?s=&lt;serial&gt;** (`web/check.html`, Bangla and English, its own scan button) reads the function's `?pub=check` route (GET only, 60 checks an hour per address). The owner chooses whether the shop's name shows or only "Supplier · city" (the Market city). "Publish every sold serial to the register" writes the sales made before today. Two sellers claiming one serial: both records say disputed.
- **Warranty card**: a printable A6 card (product, serial, sold, warranty, the check QR, the shop) from the invoice page and from a product's sold list.
- **Customer page**: a second QR "My orders & warranty" on every invoice design (a switch in the design screen) opens **erp.costareen.com/my?t=&lt;token&gt;** (`web/my.html`): his invoices with paid and due, the parcel's status (Steadfast, the newest three), the invoice PDF, his warranties with check links, reorder on WhatsApp. The token is derived from the provider's secret and only its hash is stored (`erp_customer_links`), so every invoice of one customer carries the same link; "Customer's page link" (copy / WhatsApp) on the invoice page and the customer page. Companies on the bridge get their pages at erp.3dowala.com/my.
- Tests: `warranty_test` (25), `passport_test` (40). `sw.js` v3: only the app itself is kept for offline opening, never the public pages. `deploy.py web` publishes `check.html`, `my.html` and `vendor/` (Cloudflare Pages serves /check and /my from them by itself; a `_redirects` rule for that made a redirect loop).
- Not done: registration by a buyer who bought outside the system (stage N2), Lite accounts, points, Print Doctor, Colour Finder; the scanner was tested by code only, not on a real iPhone; the two public pages carry the server's address in their HTML (a company hosting its own copy later would need it stamped in); Bangla words only on the two public pages; the check address stays plain until the public name is chosen.

## auto-update — company copies follow every release by themselves (2026-10-06)
The provider deploys once (`deploy.py all` = db + function + web + release); the hourly timer (updateAll, in the deliveries job on the provider server only) brings every company copy to the newest release: new database files, and for pre-bridge copies the server and timers. A copy whose update stopped with an error (refused token) is left for the Platform screen, where the button still works. i2_test +3.

## stage-n2 — the buyer whose seller is outside the system: self-registration, the confirm link, Lite sellers (2026-10-06)
Stage N2 of `docs/NETWORK-BLUEPRINT.md` (section 5). Public, no sign-in, on the same check page.
- **Register it yourself**: when a serial is not in the register, the owner registers the printer on erp.3dowala.com/check - model, month of purchase, the warranty he was promised, who sold it (name, mobile, city), his own name and mobile, a photo of the invoice and of the serial sticker (shrunk on the phone before upload), and a plain-words consent line (Personal Data Protection Ordinance 2025). The passport exists at once as **declared** (grey). He gets an **owner link** (status, send again, remove everything) and a **confirm link** with a ready WhatsApp message for his seller - he sends it himself, so nobody is spammed.
- **The seller confirms** on erp.3dowala.com/confirm: sees the claim and the photos, types the shop's name, mobile and city (a **Lite seller** record kept on the provider's side; the first name given for a number stays, a stranger cannot rename a shop) and presses *Yes, we sold it*, *Yes, but correct the details* (month, months) or *No, not ours*. Confirmed: the passport turns **confirmed** (green), named or "Supplier · city" as the seller chooses. The seller gets his own page (erp.3dowala.com/lite): every unit he confirmed, a printable digital warranty card for each, his city / e-mail / name switch.
- The check page: verified and confirmed records first, a declaration never makes a "disputed" mark, "the seller named says this sale is not theirs" when rejected; the history shows registered / confirmed / not ours. A serial a seller's ERP already wrote cannot be declared; one declaration per serial; a verified sale written later sits above the declaration.
- Limits per address: 5 registrations, 10 answers an hour. Photos: JPEG/PNG/WebP, 1.5 MB each, checked by their bytes, stored under public/passports/<id>/ in the provider's bucket, deleted with the registration.
- Platform admin: a *Public register* card on the Platform screen - registrations with proof links and *Remove* (abuse only), Lite sellers with *Block / Unblock* (`erpPlatformRegister`, `erpPlatformRegisterRemove`, `erpPlatformLiteBlock`).
- `079_passports_public.sql` (control-only): claim / proof / links / consent columns on `erp_passports`, three new event kinds, `erp_lite_sellers`. Code: `handlers/publicreg.js`; `passport.js` pubRoute now takes POST. Pages: `web/check.html` (form + owner view), `web/confirm.html`, `web/lite.html`. Tests: `register_test` (49).
- Not done: no identity check on the seller - whoever opens the confirm link can answer as any shop (the buyer chooses whom he sends it to; the admin can remove abuse); no SMS or e-mail (costs money) - the links are the only way in, so the pages say "save this link"; the Lite page has no orders inbox or shop page yet (blueprint section 4); transfer of a used printer and repair notes by a shop are later stages; Bangla only on the public pages.

## stage-n3 — Print Doctor: pictures, causes and fixes in two languages; settings, monsoon, power; members' cases (2026-10-06)
Stage N3 of `docs/NETWORK-BLUEPRINT.md`. Public page **erp.3dowala.com/doctor** (`web/doctor.html`, content in `web/doctor-data.js`).
- **24 problems** with a drawn picture each, in Bangla and English: what it looks like, then "check these in order" (ticks are kept on the phone), material notes, when to ask the seller (with a link to the Printer Passport). Written for here: humidity first, cheap filament, load shedding. Search and category chips; `?q=` from the Repairs screen, `?p=` opens a problem.
- **Tested settings**: starting ranges per material (PLA, PLA+, PETG, ABS/ASA, TPU, Nylon, CF) with drying times; **Monsoon guide** (how wet filament shows, drying that works, storage, buying); **Power cuts & UPS**: resume-after-power-loss, flickers, IPS/UPS sizing with a small calculator (printer class × hours → Wh, Ah at 12 V, VA).
- **Community parts** (`handlers/doctor.js`, `080_doctor.sql`, control-only): "Did this help?" votes (one per address per problem per day, shown as "helped N people"); **Send your case** (story, printer, material, photo shrunk on the phone, first name, optional contact, consent line) - the sender gets a case link where the guide's answer appears; **Share your settings** (pending until a guide approves; others press "works for me too", one per address); tips published under a problem with the member's first name.
- The platform admin is the first guide: Platform screen > **Print Doctor** card - answer a case, tick *Publish* to make it a tip, approve or remove shared settings, remove tips. Repairs screen: a **Print Doctor** button under "What is wrong" opens the page searched for that problem. The check page and the customer page link to it.
- Tests: `doctor_test` (42). Rate limits per address: 5 cases, 5 settings an hour; 120 reads.
- Not done: volunteer guides (only the platform admin answers for now); photos of real failed prints (drawings are used - no copyrighted pictures); "which UPS to buy" product links; the ERP does not yet log which Print Doctor problem a repair job matched; Bangla wording was written by the model, not yet read by a native speaker - the owner should skim it; open-content licence for the guides still the owner's decision.

## joint-privacy — owner's check for back doors (2026-10-06)
Audit of every path a partner can use: none reaches the company's own invoices, customers, products, money or settings (remote partners: only pool tables through ctx.deps.control, every query scoped to pools found by the partner's own stand-in row; market / passport / public register / doctor read only their own control tables). Closed three soft spots: (1) 082: pool_partners.share_stock default false and switched off everywhere (partners could see each other's own stock COUNTS); (2) only the partner who started a pool makes or sees invite codes (a joined partner could have let a third company in); (3) the hidden "make their company" action is platform-admin only. joint2_test +6, phase4 opts in to sharing explicitly. 79/79 suites green. Deployed (db 082, function, web, release).

## stage-n4 — print-business kit: jobs on a board with their true cost, printers, spools, the quote calculator, your own quote link (2026-10-06)
Stage N4 of `docs/NETWORK-BLUEPRINT.md` (section 4). New side-menu item **Print jobs** (Sales group), for a business that prints for customers.
- **Jobs**: a board Queued → Printing → Finishing → Ready → Delivered (or Failed / Cancelled). "+ New job": what is printed, customer, printer, the opened spool (or the filament), planned grams and hours, labour minutes, extras, price; the **cost shows as you type** (filament by the gram from the spool's own cost, machine time at the printer's hour rate, labour, packaging) with a **suggested price** (failure allowance + margin). "Print done" asks the actual grams, hours and wasted grams - they leave the spool then and the **true cost** replaces the plan; corrections give grams back. Finished jobs: a list with cost, price and profit (failed jobs count in the cost).
- **Printers**: name, model, serial, what it cost, life in hours, watts, maintenance per hour → its rate per hour (wear + electricity + maintenance).
- **Spools**: "Open a spool" takes one unit off the shelf (stock movement "Opened for printing") and tracks grams left; set the grams after weighing; a spool that runs short is finished with a note.
- **Rates** (manager): taka per kWh, labour per hour, failure allowance %, margin %, packaging per job.
- **Your quote link** (Requests tab): erp.3dowala.com/quote?b=… - the customer writes material, colour, quantity, a description or a link to the file, name and mobile, with a consent line (`web/quote.html`, Bangla/English). It lands in the inbox; *Quote* a price (with a note) or *Decline*; the customer sees it on his request link and presses Accept; *Make a job* puts it on the board with the price and the customer. On/off switch and an intro text. Copy / share on WhatsApp.
- `081_print_kit.sql` (company database: printers, filament_spools, print_jobs, print_requests), `handlers/printkit.js`, public routes `?pub=printquote` / `?pub=printreq` (run as the business's owner, bridged companies through their tenant), limits 5 requests an hour per address. Tests: `printkit_test` (50).
- Not done: no file upload on the quote page (the customer gives a link or sends the file on WhatsApp - uploads of 50 MB STL files need a different path); no invoice is made from a job (type the invoice number on the job; a service line on invoices is still a leftover); no "which printer is free" planning or time estimates from the slicer; the product form has no "grams per spool" field (asked when the spool is opened, default 1000); Bangla only on the public quote page.

## stage-n5 — Find stock: the market goes public for shops that want it; shop pages, orders, "tell me when it is back" (2026-10-06)
Stage N5 of `docs/NETWORK-BLUEPRINT.md` (section 4.1). Public page **erp.3dowala.com/find** (`web/find.html`, Bangla/English).
- **Search**: a product, brand or colour → which shops have it now ("In stock" / "Running low"), the price or "ask", the city, updated when; brand / colour / category chips. Nothing of a shop is shown until its owner switches it on.
- **The shop's switch** (Market > What I share): "Show my shop and the ticked products to everyone" (the same products already shared on the trade market, now with the shop's name, city and phone), "Take orders from the public page", a line for buyers (delivery areas, charges, hours), the shop's own page link (copy / share on WhatsApp). The shop row and the listings refresh together (on save and every 15 minutes).
- **Shop page** `find?s=<shop>`: profile, WhatsApp, its listings; pick quantities and **order** (name, mobile, address, note, consent) → the order lands under the shop's **Web orders** like a website order (number FS-…, payment "to arrange", the note in the address line); the customer gets the order number and a WhatsApp link to the shop. Prices "ask" → "the shop tells you the total".
- **Tell me when it is back**: a product nobody has in stock → the buyer leaves a number with consent; every shop that lists that product sees it under Market > What I share > **Waiting buyers**, with a one-tap WhatsApp message and "Told them". Expires after 60 days.
- `083_find_stock.sql` (control-only: `erp_market_shops`, `erp_stock_alerts`), `handlers/findstock.js`, `market.js` (shop row, public switches, waiting buyers), public routes `?pub=find|shop|order|alert`. The market listings carry no SKU, cost or stock number (unchanged); an order goes by product name and the shop's matcher resolves it. Limits per address: 120 searches, 10 orders, 10 alerts an hour. Tests: `find_test` (31); market suites unchanged.
- Not done: no e-mail or SMS to waiting buyers (no mail service; the shop messages them); no photos on the public listings; no ratings on the public shop page yet (the market's ratings exist between businesses); no map or distance; "Help me choose" / Colour Finder are N5b.

## stage-n1b — community base: the ideas board, the public updates page, guides and credits (2026-10-06)
Stage N1b of `docs/NETWORK-BLUEPRINT.md` (section 4.5: what makes "made with its community" true). Public page **erp.3dowala.com/ideas** (`web/ideas.html`, Bangla/English), linked from the check, doctor and find pages.
- **Ideas board**: anyone proposes (title, what and why, first name, optional contact, consent); anyone votes once per idea; every idea shows where it stands - new / planned / **being built** / done / not for now - and the team's reply. Being-built first, then planned, new, done, declined; most voted first inside a group.
- **Updates page**: what changed, newest first, in plain words, with the credit ("from an idea by Sumon"). Writing an update from an idea marks the idea done and credits its author; "also announce inside every ERP" posts it as an announcement too (the existing `erp_news`).
- **Credits**: the guides (name, what they check, since) with a badge, and the contributors: ideas taken up, Print Doctor cases published, settings approved - counted from what is already on the platform.
- Platform screen > **Community** card: answer ideas and set their state, remove abuse, write updates, take them down, add or retire guides. `084_community.sql` (control-only: `erp_ideas`, `erp_idea_votes`, `erp_updates`, `erp_guides`), `handlers/community.js`, routes `?pub=ideas|idea|ideavote`. Limits per address: 5 ideas, 60 votes an hour. Tests: `community_test` (28).
- Not done: guides have no login of their own yet (the admin checks everything; guides are names on the credits page); no e-mail to an idea's author when it is answered (the board shows the reply); points for contributions are counts, not a scheme; the open-content licence for guides is still the owner's decision.

## stage-n5b — Colour Finder and "Help me choose": closest filament colours in stock, which filament, which printer (2026-10-06)
Stage N5b of `docs/NETWORK-BLUEPRINT.md` (section 4.1). Public page **erp.3dowala.com/choose** (`web/choose.html`, Bangla/English), linked from the other public pages.
- **Colour Finder**: open the camera with a plain white paper beside the thing (the paper tells the phone what white is in that light), press Match - or tap two points on a photo, or pick a colour. The three closest filament colours that shops list publicly, each "very close / close / roughly" (CIEDE2000 distance, `web/colour-math.js`, written from the published formula and checked against its test pairs), with the shops that have them, in stock or running low, price or ask, a link to the shop page; none in stock → the closest that is, and "tell me when it is back". It always says closest, never exact; finishes (silk, matte, glitter) are marked roughly.
- **Swatches**: a shop sets the true colour of each colour name it uses (Market > What I share > Colour swatches, a colour picker per name; `erpMarketSave({colours})`, kept in `business_config market_colours`, carried on the listing as `color_hex`). Without a swatch a general value for the name is used (`web/colour-data.js`: ~36 colour groups, English and Bangla names) and the match is capped at "close".
- **Which filament**: what you print (decorative, functional, flexible, outdoors, heat, stiff and light), open or enclosed printer, direct or bowden, experience → the material with the reason, a second choice, honest notes (TPU on bowden, PETG outdoors, hardened nozzle for CF), a link to the starting settings, and what shops have in stock of it.
- **Which printer**: budget band and main use → the class to look at with the reason (small bed vs 300 mm, enclosed for ABS, AMS for multi-colour, two small printers for a business), the China-version note, the Passport reminder, and printers shops have in stock.
- `085_colour.sql` (control-only: `color_hex` on the listings - still no SKU, cost or stock number), `market.js`, `findstock.js` (hex on the public rows), `web/colour-math.js`, `web/colour-data.js`. Tests: `colour_test` (27: CIEDE2000 pairs, dictionary, swatches through to the public page).
- Not done: the printed match card in parcels (a white paper does the same for now); colour values measured by a device (shops pick with the picker, from a photo of the spool); no printer-model database (classes only); the pickers' advice is the model's writing, not yet read by a native speaker in Bangla.

## stage-n6 — keep-customers kit: points and levels, refill reminders, the delivery-history check (2026-10-06)
Stage N6 of `docs/NETWORK-BLUEPRINT.md` (section 4). Inside the ERP, per business; the customer sees his side on his own page.
- **Points**: every paid invoice earns points (rate per 100 taka; the invoice's points follow what was really paid for goods kept - a refund or a return takes them back; idempotent). Levels Bronze / Silver / Gold from lifetime points with a perk line the owner writes. Managers give **bonus** points (a photo review, a friend brought) or **redeem** them (the discount itself is given on the invoice as today; points never move money by themselves). Customer page: points, level, progress to the next level, ledger; Customers > **Points rules** for the numbers and the switch, and **Count past invoices** (once, idempotent) so levels mean something from day one.
- **Refill reminders**: from each customer's own rhythm on consumables (filament, resin): who is likely to be running out now. Customers > **Refill reminders**: "Ready" (agreed) with a one-tap WhatsApp message and *Sent*; "Ask first" with a message that asks. Consent is recorded (who, when, how); the customer can switch it on or off on his own page (/my), which also shows when he usually buys again.
- **Delivery-history check**: this business's own parcels for the number - delivered, returned, pending - as a plain word on the invoice page, the customer page and every web order: *New customer* / *N delivered* / *watch (1 return)* / *Risky (N returned)* with advice (confirm on WhatsApp, ask an advance). Own data only; no cross-network checker.
- `086_loyalty.sql` (company database: `customer_points`, `customer_consent`, `reminder_log`), `handlers/loyalty.js`, hook in `money.js` after a payment status change, `passport.js` (points and the switch on the customer page, `?pub=my` POST), `my.html`. Tests: `loyalty_test` (30).
- Not done: reminders go out by hand (one tap), not automatically; no referral codes; no "your colour is back" from here (Find stock's waiting list does that); the COD check uses only this business's parcels; points are not shown on the invoice PDF yet.

## restock — waiting orders: the rest from the market, then one parcel (2026-10-06)
Owner's question: a customer wants more than the shelf has; how does the ERP get the rest from the nationwide stock and deliver? Built the "restock" way (the market sends to the shop, the shop sends one parcel; COD and the shop's name as usual). New invoice: an own line short of stock shows "Not enough on your shelf ... Find the rest on the market"; a window lists, per short product, the shops whose market listing is the same product (words match, sizes ignored: the market's own rule), in stock first, same city, cheapest; "Ask and keep the order waiting" sends one normal market request per product (note "For a customer order (name)") and keeps the whole order as a waiting order (restock_orders, 088). Waiting orders card on New invoice: each request's state with its button (Accept price / It arrived - put on shelf, which is the market's own Receive onto the shop's own product), Cancel (closes requests not yet invoiced); when everything is on the shelf: "Make the invoice" fills the invoice (customer, items) and saving closes the waiting order (createInvoice payload.restockId). Dashboard: "N waiting orders are ready to send". Nothing is reserved while waiting (if the other goods are sold meanwhile it shows short again). handlers/restock.js uses the market's existing calls (no change to market.js). restock_test (21); 85/85 suites green; clicked through locally as buyer and seller (found and fixed: the typed phone was lost when sending).
Not done: direct-to-customer delivery from the other shop (dropship) - the courier label would show that shop's name and COD cannot go to the seller; the "it arrived" step stays a button (the other shop's courier status is in its own ERP).

## stage-n7 — Get it printed: the public board of print jobs (2026-10-06)
Stage N7 of `docs/NETWORK-BLUEPRINT.md` (section 4.1). Public page **erp.3dowala.com/print** (`web/print.html`, Bangla/English), linked from the other public pages. The platform is only the board: it holds no money, and the provider's own business neither prints nor passes jobs - it simply never offers.
- **The buyer**: drops an STL or OBJ (3MF, STEP, ZIP, a photo or PDF of a sketch also go through, without an estimate). The file is read **in his browser**: volume by signed tetrahedra (the numpy-stl / admesh formula), surface, bounding box → grams (solid shell of about 1.2 mm on the surface + infill inside, PLA 1.24 / PETG 1.27 / ABS 1.04 / TPU 1.21 g/cm³, +8% waste), hours (~18 g/h), and a **fair price range** (1.3× to 2.2× of grams×1.2 Tk + hours×8 Tk + 50 Tk), with an infill slider, per piece and for all pieces; "saved in inches?" and "bigger than 250 mm" hints. He fills material, colour, how many, notes or a link, city, name, mobile, and a plain consent line, and posts. The file goes **straight into storage** with a one-time signed upload address (`storage.signUpload`, `public/printjobs/<job>/`); the post gets a job number GP-… and a job link `/print?t=` (the only way back; farms never see his name or number until he chooses one).
- **The farm** (any business with the Print jobs kit): Print jobs > **Jobs board** - open jobs with city, what, the browser estimate, the file link, how many offers; **Offer a price** (whole job, days, a note; offering again replaces; Withdraw). It appears as its public shop name when Find stock is on, else "Farm · city". **Given to you**: the jobs whose buyer chose it, with his name, number and file; **Make a job** → a normal print job (planned grams and hours from the estimate × pieces, the agreed price, the file link in the notes); when that job is **delivered** the board job is done.
- **The buyer's link**: the offers with each farm's **rating** (★ average and count of rated jobs; "new farm" before any), price, days, note; **Choose this farm** → the farm's name, address, phone (call / WhatsApp) and "pay the farm directly"; **Close this job** while open; after delivery **How was the farm?** (1–5 stars + words, shown on that farm's future offers). The rating also shows on the farm's Find stock shop page (`shop.rating`).
- Rate limits per address (start 10/h, post 10/h, view 60/h, actions 30/h); file types and 40 MB checked at the start; consent recorded with time and address. `087_print_board.sql` (control-only: `erp_print_board`, `erp_board_offers`, `erp_farm_ratings`), `handlers/printboard.js`, `passport.js` (route `?pub=printjob`), `printkit.js` (delivered → board done), `findstock.js` (rating on the shop page), `index.ts` (`storage.signUpload`), `allow.js`/`security.js`, `web/app.html` (Jobs board tab, wrappers PKB*), `deploy.py`. `printboard_test.mjs` (34).
- Not done: no notice to the buyer when an offer arrives (he comes back to his link; no SMS/e-mail service); no notice to farms of new jobs (they look at the board); jobs that were started but never posted are not cleaned up yet (status `uploading`, no file link to anyone); no dispute path - the platform is a board, buyer and farm settle between themselves; no map or distance, farms sort by their own eye; the estimate is a browser guess, not a slicer, and says so.

## stage-n8 — Design desk and repair-part requests: a sketch becomes a file, then a print (2026-10-06)
Stage N8 of `docs/NETWORK-BLUEPRINT.md` (section 4.1). Public page **erp.3dowala.com/design** (`web/design.html`, Bangla/English), linked from the other public pages and from "Get it printed" ("No file yet? Ask the design desk"). The platform holds no money; designers need no ERP.
- **The buyer**: picks the kind - a new design, a **repair part** (copy a broken or missing part), a personalised thing - gives a title, a description, measurements, deadline, a budget hint, a photo or sketch (JPG, PNG, PDF or a model file, straight into storage with a signed upload) or a link, city, name, mobile and a plain consent line → request DR-… with a request link (the only way back). Designers see the city, the pictures and the words - not the name or number.
- **Designers join the desk** with name, mobile, city, skills, portfolio link and consent (one number once) and get a **desk link** that is their account (like the Lite sellers of N2) plus a **public profile** `design?p=<name>` (rating, jobs done, finished work). On the desk: open requests, **Offer a price** (price, days, note; change, withdraw), **Your jobs** with the buyer's contact, the change notes, and **Deliver the file** (STL, 3MF, OBJ, STEP, F3D, SCAD, ZIP, PDF, signed upload under the request); edit profile, hide from the front page.
- **The buyer's link**: the offers with each designer's rating, skills, portfolio and profile; **Choose** → both get each other's number (call / WhatsApp); the delivered file with the designer's note → **Download**, **Accept the file**, or **Ask for changes** (a note; the request goes back to the designer, who delivers again); after accepting, **rate** 1–5 (on the designer's future offers and profile) and **Get it printed with this file**: `/print?from=<request token>` - the server copies the delivered file into the new board job (no re-upload), the browser reads it only for the estimate; name and city prefilled.
- **Repairs screen**: beside the Print Doctor button, **"Need a printed part? Ask the design desk"** opens the desk with the job's problem text prefilled as a repair-part request (`?kind=repair&what=`).
- **Platform screen** > Design desk card: counts, the designers (phone, portfolio, rating, block / unblock, **New link** when a designer lost his), the requests (remove abuse).
- Rate limits per address; files and sizes checked at the start (15 MB sketch, 40 MB delivered file); consents recorded with time and address. `089_design_desk.sql` (control-only: `erp_designers`, `erp_design_requests`, `erp_design_offers`, `erp_designer_ratings`), `handlers/designdesk.js`, `passport.js` (route `?pub=design`), `printboard.js` (`from`), `allow.js`/`security.js`, `web/app.html` (wrapper viewPlatformK8), `web/print.html`, `deploy.py`. `designdesk_test.mjs` (45).
- Not done: no notice to the buyer when an offer or a file arrives, none to designers of new requests (no SMS/e-mail; they come back to their links); no designer login recovery except the admin's "New link"; no escrow or dispute path (buyer and designer settle between themselves); the licensed catalogue with a royalty per print (blueprint N10) is not started; no preview of STL files on the page (download only).

## Installer: one address for everyone + Supabase "too many requests" waited out (2026-10-06, tag install-free-1)

- **No own-domain choice at install any more** (owner's decision: as easy as possible, every copy on the provider's domain). The "Your website" field and the CNAME / "Use this address" screens are gone. The build's last step makes `<company>.<provider zone>` (e.g. `friend-co.3dowala.com`) by itself - Cloudflare DNS record + Pages address - and the page shows it while its certificate is made (1-10 min), with "Skip - open it on the temporary link". The install route `?install=domain` is removed; `caps` now also says the zone. The platform's own "Web address" button (owner only) still sets a custom address later.
- **Supabase 429 / 502 / 503 / 504**: every Management API call (installer + bridge) retries up to 3 times with backoff (Retry-After honoured, max 20 s); if Supabase still says slow down, the step stays "installing" with a plain note and the page carries on by itself - never "failed". (A partner hit `429 ThrottlerException` at database file 39 of 65.)
- Tests: `i1` (429 six times waited out; the address made at the end; own domain refused), `i3` (route gone, domainSet still works for the platform), `signup`, `bridge`.
- Not done: no way for a company to pick its own sub-name (it is taken from the company name, `-2` when used).
- Follow-up (tag install-free-2): the Platform screen's **Web address** button, left empty, gives a copy the free `<company>.<zone>` address (used to move PrototypeBD off its never-finished `erp.prototypebd.com`). The hourly timer (`deliveries` job) now also checks addresses still being made (`domainsAll`) and, once ready, switches the copy's sign-in links and ERP_APP_URL - the install page no longer has to stay open. The install page now paces its steps (1.5 s apart, 20 s after a slow-down) so Supabase is not hit in bursts.

## stage-n9 — Sell without stock: resellers, drop-shipped under their name, commission settled monthly (2026-10-06)
Stage N9 of `docs/NETWORK-BLUEPRINT.md` (section 4.3). Between two businesses on the platform; no public page. Commission-agent bookkeeping (IFRS 15, the same rule as the joint pool's "seller as agent"): the owner of the goods books the sale and the cost; the reseller books only his commission. The platform holds no money.
- **The supplier** (Market > What I share > **Resellers**): "Sell through resellers" with a discount % off the shelf price, a phone and a line of terms. The ticked (market-shared) products become the **reseller catalogue** with the exact reseller price and the suggested selling price (refreshed with the market every 15 minutes and on every visit). Requests to join: approve (with a reseller's own % if wanted), decline, pause. **Reseller orders**: Accept & invoice → a normal invoice in the supplier's own books to the reseller's customer at the reseller's prices (stock out, the supplier's cost fixed on the line, cash on delivery, source "Reseller", the note names the order and the commission); **Packing slip** PDF in the reseller's name (his name, phone, address; the customer; the lines at his prices; "pay on delivery"; never the supplier's name) for the parcel; **Book parcel** from the invoice as usual (the courier note names the reseller). Order states follow the invoice: parcel booked, delivered and paid, returned, voided. **Commission statements** by month of delivery per reseller: delivered-and-paid orders earn their margin, returns earn nothing; **Pay** books an expense "Reseller commission – <reseller> – <month>" and marks the statement paid.
- **The reseller** (new **Resell** screen, Sales group): Suppliers (who sells through resellers, %, terms, products; Ask to join with a line about the shop; state), Sell (choose the supplier; products with stock band, "you pay", suggested price; quantity and **your own price**; customer name, mobile, address; delivery charge the customer pays; live summary: customer pays / you pay the supplier / your margin; Place the order), Orders (state, consignment, cancel while waiting), My commission (month, supplier, orders, commission, paid, **Received**).
- Rules: a price below the reseller price is refused; an out-of-stock product cannot be ordered; only an approved (not paused) reseller orders; the supplier's invoice carries the reseller's prices line by line (`createInvoice` option `resale.unitPrices`, cash on delivery allowed without a courier source name). `090_resellers.sql` (control-only: `erp_reseller_programmes`, `erp_reseller_links`, `erp_reseller_catalog`, `erp_reseller_orders`, `erp_reseller_settlements`), `handlers/resellers.js`, `jobs.js` (websync → `resellerRefresh`), `invoice.js`, `allow.js`/`security.js`, `web/app.html` (view `resell`, wrapper `mkMineHtmlR9`). `resellers_test.mjs` (47: programme, join, catalogue, order rules, the invoice and its cost, slip, parcel, delivered → statement, returned, pay → expense, received, timer refresh, pause, own %, off).
- Not done: the reseller's commission is not yet a line in his own profit report (the ERP has no "other income" entry; he sees it on the Resell screen and notes it by hand); the courier label still shows the supplier's merchant name (Steadfast does not take a sender name per parcel - the slip inside and the courier note carry the reseller's name); prepaid orders (customer pays the reseller first) are not supported - cash on delivery to the supplier only; no partial returns on a reseller order (a returned parcel earns nothing); no automatic reminders when a month's commission is due.

## Fix: a company on the provider's server is never platform admin (tag padmin-fix, 7 Oct 2026)

Found while checking PrototypeBD's copy: its owner saw the **Platform** screen. The installer puts a copy's owner
into that copy's own `platform_admins` (right for a copy on its own server), but on the bridge every admin check read
the company's database while several provider screens read the provider's control tables - so a bridged company's owner
could see and moderate the ideas board, design desk (designers' contacts), Print Doctor cases, the public register and
Lite sellers. Now one rule, `platformAdmin(ctx)` in `handlers/platform.js`: false when `deps.install.bridged`; every
admin check (community, compliance, designdesk, doctor, installer, publicreg, joint, platform) and the `platform` flag
in erpHello (core.js) use it. Test `padmin_test.mjs` (18). Also checked: PrototypeBD's database never held any
product, customer or invoice (nothing saved, nothing deleted) - the "data that disappeared" was not in his books.
- Not done: no check whether he actually opened those screens (reads are not logged); a copy on its OWN server still
  makes its owner admin of that copy (intended).

## Fix: file lists from Storage (backup screen showed 0 files) - tag storage-list-fix, 7 Oct 2026

Backups ran every night (3.9 MB JSON in `erp-files/<biz>/backups/`), but Settings showed "0 files" and the keep-14
pruning never removed anything: `storage.find` in index.ts passed `search: ' - backup '` and Supabase Storage now
matches `search` against the START of the name. Removed `search`; the code already filters by `includes(part)`.
Same path served invoice PDF and quotation-asset lookups by part of the name. Live: 7 files listed with links.
Not done: no test (storage is a live HTTP service, not in the harness).

## Fix: public-page refusals no longer show as failed timers (tag alerts-pub-fix, 7 Oct 2026)

`/quote` refusing a visitor while "Taking requests" is off runs as the owner (`pub:quote`), so its error landed in
erp_errors as who='Timer' and the Alerts bell showed a daily red "pub:quote failed". `erpAlerts` now skips `pub:*`
actions. Test in phase6_test. Also checked and NOT changed: cost at sale is already frozen from the price book for
every line since 5 Oct (0 zero-cost lines on 5-6 Oct); earlier zeros are history and the reports fall back to today's
book cost for them. Live payments do flip invoice status (INV-1911 Partial); the 453 "Pending though paid" are all
imported rows - the owner's data, left alone.

## Apps page (tag apps-1, 7 Oct 2026)

Decided with the owner 7 Oct: the menu was 24 items and nobody could find the switches. Now a **core menu** (Dashboard,
Apps, New invoice, Sales, Customers, Products, Stock entry, Money, Settings) and an **Apps** screen (second item, and on
the phone bar in place of Products) listing every other ability as a tile: name, one line, where its settings live,
Open. Two switches on a tile: **On for everyone** (platform admin only; off = the app leaves every company's menu and
its public page answers "This page is not open yet.") and **In my menu** (a company's owner; off = out of this
company's menu, still opens from Apps, nothing deleted). Public pages (Find stock, Colour finder, Printer Passport,
Customer page, Print Doctor, Get it printed, Print quote, Design desk, Ideas) are tiles that open in a new tab and have
only the provider's switch; Colour finder follows Find stock (same data). Joint stock keeps its per-company provider
flag; Platform is not an app.
`091_apps.sql` (control-only `erp_app_flags`), `handlers/apps.js` (`erpApps`, `erpAppSet`, `appsState` for erpHello,
`appOff` for the public router), `core.js` (erpHello carries `apps: {off, hidden}` so the menu is right on first
paint), `passport.js` (gate at the top of `pubRoute`), `web/app.html` (nav button, tab bar, block "Apps page":
wrappers on `applyRole`, `routeAllowed`, `repaint`, `go`; a hidden app's nav button carries `data-apphidden` so its
route stays open). `apps_test.mjs` (21).
- Not done: the company-type question at setup (defaults per type), the public front page and the share card, the
  plain-word renames, Bangla on the tiles. Old routes all still work. Provider flags live on the provider's database
  only; a copy on its own server has no provider switch (everything on).

## Apps page, corrected (tag apps-2, 7 Oct 2026)

The owner's correction: the Apps page is for the **network features** only, not every ERP screen. Tiles now: For
customers (Find stock, Colour finder, Printer Passport, Customer page, Print Doctor, Get it printed, Print quote, Design
desk, Ideas) and Between shops (Market, Resell, Print jobs, Joint stock). **Open** goes to the screen inside the ERP
where the feature is run and set up (Market → What I share, Print jobs → Requests, ...); **Public page ↗** opens what a
customer sees. Design desk and Ideas are run from Platform: a company's tile has only the public page. The ordinary
screens (Web orders, Quotations, Repairs, Campaigns, Suppliers, Product cost, Profitability, Expenses, Capital,
Maintenance) are back in the menu as before. Which menu screens a company shows is now a **Menu card under Settings →
Business** (owner; tick/untick; the main screens are not listed). Same `apps_hidden` list, same `erpAppSet` scope
'mine'; `erpApps` also returns `menu`. The provider's switch stays on the Apps tiles only. **Resell switched off for
everyone** on the owner's word (he switches it on from Apps when he needs it). `apps_test.mjs` (24).

## Apps page: owners see everything, staff menu, "Switch on for everyone" (tag apps-3, 7 Oct 2026)

Owner's two corrections. (1) The hidden list is for **staff only**: an owner always sees every screen (page: the
`applyRole` wrapper skips the hidden list for role owner). The tick is now "Staff see it", on the tiles and in the
Settings → Business → Menu card; its text says what a person may DO is set under Users (the hidden list is a menu
matter, not a server refusal - the role gates are). (2) An app the provider switched off shows the provider a
**"Switch on for everyone"** button, on its tile and in the Menu card row (`data-apon`), instead of a locked box.
Page only; no server change.

## Edit menu bar: everyone / only owners / off, per screen (tag apps-4, 7 Oct 2026)

The owner's rule: for every screen he decides three ways - **Everyone** (him and his staff), **Only owners** (he uses
it, staff do not see it), **Off** (nobody in his business, until he switches it back) - and only an owner may change
it. Settings → Business → **Edit menu bar**: a table, one row per screen, a three-button choice (`apModeSeg`,
`.seg`). The same choice sits on the Apps tiles of Market, Resell, Print jobs and Joint stock. An app the provider
switched off shows the provider a "Switch on for everyone" button in that row. Stored as `business_config`
'apps_menu' = {key: mode}; the old 'apps_hidden' list reads as 'owner' and is retired on the first save.
`erpAppSet {key, mode, scope:'mine'}` (the old `on` still means everyone / only owners); erpHello carries
`apps: {off, hidden, gone}`. `apps_test.mjs` (28). Staff cannot change it (server: owner only).

## Apps = the special features only (tag apps-6, 7 Oct 2026)

Owner: Market, Resell, Print jobs and Joint stock are menu screens, not apps. They leave the Apps page (which now
holds the 9 public features: Find stock, Colour finder, Printer Passport, Customer page, Print Doctor, Get it printed,
Print quote, Design desk, Ideas) and are managed only in Settings → Business → Edit menu bar. On his word, live:
Customer page, Get it printed, Print quote, Design desk, Ideas switched off for everyone ("not open for customers yet");
Print jobs Off in Costareen's menu bar. apps_test (28).

## Apps as app icons, one screen per app, Feedback (tag apps-7, 7 Oct 2026)

Owner: design first, app icons like a phone's home screen, in the ERP's own look. The Apps screen is now a grid of
icons (`.ap-home`, 62 px rounded squares in the menu's --app colours, name under; a red dot = off for everyone).
Tapping one opens **the app's own screen** (`#/app/<key>`, view 'app'): icon, name, what it does, the company's
settings link, **Open the page ↗**, and for the provider the switch On for everyone / Off; a **Share** card with the
public address, its QR (`erpAppQr`, SVG, download + copy); and - provider only - the management panel **moved here from
Platform**: Passport register (`pregCard`), Print Doctor cases (`pdocCard`), Ideas (`pcomCard`), Design desk
(`pdesCard`). Platform shows a one-line "Moved to Apps" card instead. The four loaders repaint on the app screen too.
**Feedback** (new app, `092_feedback.sql` control-only `erp_feedback`): anyone signed in to any ERP sends a problem /
complaint / idea / praise with an optional contact (`erpFeedbackSend`), sees what their business sent and the
provider's answer (`erpFeedback`); the provider's inbox with counts, a status (new / looking / fixed / not planned) and
a reply per report (`erpFeedbackSet`); a **Report a problem** button in the side menu's foot opens it from any screen.
Companies never see each other's reports. `apps_test.mjs` (38).
- Not done: a public "report a problem" form on the customer pages (not open to customers yet); Bangla on the app
  screens; e-mail/WhatsApp notice to the provider when feedback arrives.

## Receive stock from a file (tag receive-file-1, 8 Oct 2026)

Stock entry → Receive stock → **From a file**: a supplier's packing list, proforma or order sheet (PDF, .xlsx, .csv)
becomes lines on the receive form. The browser reads the file (spreadsheets with the page's own reader; PDFs with
pdf.js from cdn.jsdelivr.net, loaded on demand, no worker - the CSP allows that script source); the server
(`handlers/receivefile.js`, `erpReceiveMatch`) finds the heading row and the columns (code / name words / qty /
price / currency) or, for a PDF, rebuilds records from the lines (a supplier code, the name wrapped over lines, the
quantity on a numbers line), then matches every line: 1. a remembered alias, 2. our own SKU, 3. the words - brand
(from the supplier, the file name - 拓竹 = Bambu Lab - or the row), filament type (PLA Basic / Matte / PLA+ / PETG /
ABS / ASA / TPU ...) and colour, scored against every product's name and colour. Below the bar it is a **new product**
with a suggested name ("Sunlu TPU Grey"), never a silent guess. The review card: file text, our product (a list of
the closest, or search), qty, unit price, confidence pill, Skip; **Add to the receive list** fills the form (quantities
merge into existing lines, new products as drafts, the file's money total as the shipment total in its currency, the
file name as the reference) - nothing enters stock until Receive. Confirmed matches are remembered per business
(`093_product_aliases.sql`, `erpReceiveLearn`), so the next file from the same supplier matches at once. Tuned on the
owner's four samples (private/samples, owner PC only: Polymaker packing list PDF - 33 lines, 1,170 units; Bambu order sheet - 73 lines,
66 matched by words; Polymaker proforma; a photo of a Sunlu price list typed as a table). `receivefile_test.mjs` (26).
- Not done: photos / scanned PDFs (no text inside - needs an AI key; Settings → Connections → AI is for AI clients,
  not a model); per-line cost into the cost book (the shipment total is used, as the form always did); Bangla.

## Photos of supplier documents: on-device OCR first, the provider's AI reader second (tag ocr-1, 8 Oct 2026)

"From a file or photo" now takes a JPEG/PNG (or the phone camera) and a scanned PDF. **1. On the device:** Tesseract
(self-hosted in `web/vendor/tess/`, 8.6 MB cached after first use; the CSP gained `'wasm-unsafe-eval'`) reads the
picture - enlarged to ~2,400 px, greyed, contrast-stretched, page mode 6 - and the lines go to `erpReceiveMatch` as
text (`reader: 'ocr'`); the text reader now also makes one record per "words + numbers" line (a table off a photo),
and strips table rules and OCR noise. The card says "Read on this device (N% sure). Nothing was sent anywhere." **2. The
provider's AI reader:** a button "Read it better" (shown always after a photo, also when the OCR found nothing) sends
the shrunk JPEG plus the OCR text as a hint to `erpReceiveRead` → Gemini (`gemini-2.0-flash`, the PROVIDER's key
`ERP_GEMINI_KEY` on the function, reaching every company's deps) → JSON lines → the same matcher. 40 reads per
business per day (`business_config ai_reads:<day>`), plain sentences for no key / 429 / nothing found; the card says
"Read by the provider's AI reader · N reads left today". Tested on the owner's Sunlu price-list photo (800 px): the
OCR alone gets ~25% and two right matches - the AI path is the real reader for such photos. `receivefile_test.mjs`
(32, Gemini faked with `web.on`).
- Not done: the key is not set yet (owner to give it: `python deploy.py secrets ERP_GEMINI_KEY=...`); no per-company
  key override; Chinese columns ignored; a "which reader was used" note on the stock movement.

## AI reader live; spool-or-refill tie-breaker (tag ocr-2, 8 Oct 2026)

The owner's Gemini key is on the function (`ERP_GEMINI_KEY`). Models, in order: `gemini-flash-lite-latest` (4 s on the
sample photo), `gemini-2.5-flash` (20 s), `gemini-2.5-flash-lite`; 40 s cap each (`gemini-flash-latest` hung, `2.0-flash`
is retired - names change, so a list). Live on the Sunlu price-list photo: 35 of 35 rows, every quantity and price,
9.5 s. The matcher now breaks the tie between the same colour on a spool and as a refill ("PLA+2.0 (diskless) Black" →
the Refill product, "PLA+ Black" → the spool: `isRefill`, ±0.06), treats transparent/translucent as colours, and when
every word of a row was a type word ("PLA wood / Wood") takes the last plain word as the colour. `receivefile_test.mjs`
(37).

## Platform → AI reader key, set from the ERP (tag ai-key-1, 8 Oct 2026)

The owner asked where the Gemini key lives and to be able to change it himself. A card on the Platform screen (provider
only): status (Set · …last 4 · "set from here on <date>" / "the server's own key" / Not set), a field to paste a new
key, **Save** (used from the next read), **Remove** (back to the server's key or none), **Test the key** (one tiny
request to Google, says which model answered or that Google refused the key). Stored in `094_provider_secrets.sql`
(control-only `erp_provider_secrets`), sealed with ERP_BRIDGE_KEY (`sealJSON`); the key is never shown back. The
reader (`erpReceiveRead`) uses the stored key first, else the function's `ERP_GEMINI_KEY`. Handlers `erpAiReader`,
`erpAiReaderSet`, `erpAiReaderTest` in receivefile.js, platform admin only. `receivefile_test.mjs` (46).

## One receive list; unknown lines set up as products with suggested boxes (tag one-list-1, 8 Oct 2026)

Owner: two lists was wrong. A file or photo now puts its lines **straight into the receive table**, beside the rows
added by hand. Three row states: **green** (sure, remembered or our SKU - a normal row, with "from file: … · 48 RMB
· 99% match" under the name), **amber** ("which one?": a dropdown of the closest products or search, **Keep this**),
**red** ("not in your products": **Set up product**, or pick an existing one). The Receive button is locked while any
row is amber or red and says "N row(s) need a choice"; a "Show only those" filter (on by itself when a file brought
more than 8 rows) hides the settled ones. Quantities merge into rows already there; the file's money total and name
fill the shipment total and the reference as before. Choices (keep, pick, set up) are remembered as aliases.
**Set up product** opens the ordinary New product form on the receive tab, **pre-filled by `erpProductSuggest`**: name
in the owner's pattern ("Sunlu PLA+ Klein Blue"), brand, type, category, unit, supplier, reorder level and lead time
taken from the most common values among the siblings (same brand and type, else brand, else all), sell price = the
siblings' usual one, cost = the file price when it is in taka, a SKU in the owner's pattern (brand initial + type
letters + colour initials + next running number, checked free). A note above the form says how many siblings the
suggestion came from; every box is editable; on Create the new product takes the red row's place with the file's
quantity. The old review card is gone; the small "From the file" card only reports counts and offers the AI reader
after a photo. `receivefile_test.mjs` (51).

## Joint stock: "Start it" failed live (tag joint-fix, 8 Oct 2026)

`function gen_random_bytes(integer) does not exist`: 075 had rewritten `create_pool_invite` with gen_random_bytes,
which on Supabase lives in the "extensions" schema a `search_path = public` function cannot see (023 had already
moved it to gen_random_uuid once). `095_pool_invite_fix.sql` restores the uuid-based code. The local test database
has pgcrypto in public, so the suites never saw it - a live-only failure.

## Joint stock: where the goods are (tag joint-held-1, 8 Oct 2026)

Owner's case: 1,000 kg imported, 700 on his shelf, 300 on the partner's; the partner gets a big order and collects
250 more from him; both sell. The pool now keeps **whose shelf** every unit is on, separate from who paid for it.
`096_pool_held.sql`: `stock_movements.held_by` (the partner business), enum value `MOVE`, backfill (receipts on the
payer's shelf, sales off the seller's). Receive stock asks **Received at** (default: who paid); a mirror sale leaves
the seller's shelf (`held_by = opts.mirror.seller` in invoice.js); a mirror return comes back to it; Correct a count
asks **Whose shelf was counted**; new **Move between shelves** (`erpJointMove`: an OUT from one shelf and an IN to the
other, same note, refused above what the shelf holds, owners only). A seller who sells more than his shelf holds is
not refused: the shortfall is written as moved from the partner holding most, note "Moved on sale INV-…"
(`ensureHeld` in `mirrorJointSale`). The Stock tab shows a column per partner ("At Costareen · At PrototypeBD"),
red when negative. Ownership and profit unchanged (by money). `joint5_test.mjs` (15: the owner's scenario end to
end, the automatic move, a refused move, a count on one shelf, a return to the seller's shelf).
- Not done: a per-shelf stock count screen (Count & adjust works per shelf via the form); the seller's own screen
  does not yet show "you hold N of this" on New invoice; the partner's remote (own-database) copy gets the same
  through the pool's database - not tried against a live remote pool (none exists yet).

## Master catalogue, kept by the server (tag catalogue-1, 8 Oct 2026)

Owner: many shops will enter the same physical thing differently; nobody should have to learn an SKU; the back end
does it all. `097_catalogue.sql` (control-only): `erp_catalog_items` (one per brand|line|colour|size|variant, a shown
name "Bambu Lab PLA Basic Jade White 1 kg (refill)"), `erp_catalog_links` (every listed product → item, how key / ai
/ admin, the name seen), `erp_catalog_log`. `handlers/catalogue.js`: `catalogSync` runs after every market refresh
(by the words only) and each night (the unsure names to the AI reader in batches of 40, one answer per name, cached by
the link). Words = the receive-file matcher (`brandOf`, `typeOf`, `colourOf`, `isRefill`, now exported) + `sizeOf`;
a filament with no size written counts as the 1 kg spool; "Bambu Lab" / "BBL" / 拓竹 are Bambu Lab. A name with no
brand stays unlinked (shown under the shop's own name). A listing whose name changed is looked at again; a link the
provider made by hand ('admin') is never overwritten. Find stock groups by item (`findstock.js` joins the links) and
shows the catalogue's name. Platform → **Catalogue** card: counts, Run now, the not-yet-linked list, items with shop
counts and Rename, the log of what was decided. `catalogue_test.mjs` (16).
- Not done: the Market screen inside the ERP still groups by name (Find stock does by item); barcodes/GTIN; a shop
  seeing "your product is listed as <item>"; merging two items by hand (rename only).

## Catalogue: every product, folded card (tag catalogue-2, 8 Oct 2026)

Owner: "why only 95 of my 141?" - the catalogue read the market listing, which carries only products with stock. Now
`098_catalogue_products.sql` (control-only `erp_catalog_products`): the market refresh also writes every active
product of a sharing company, in or out of stock, and the catalogue reads that feed (Find stock still shows only what
is on the shelf). And the Platform → Catalogue card is **folded by default**: one line "Catalogue · N items · M
products linked · all linked / K waiting · Open ▸", remembered per device (`cz_catl_open`).

## Catalogue: unshared products too (tag catalogue-3, 8 Oct 2026)

The feed carried only the products ticked for the market (96). Now every active product of a company that is on the
market goes into `erp_catalog_products`, shared or not; the listing is unchanged. Live: 141 of 141 Costareen products
linked, 134 items; the catalogue shows the owner's own duplicates (two "Sunlu PLA+ Red", three Klein Blue/Oak/Silver
variants) as one item each.

## Ask your ERP - the chat inside the ERP (tag assistant-1, 8 Oct 2026)

Owner: a user should get everything through a chat, with only their credentials - no WhatsApp, no number from
anyone. New menu item **Ask your ERP** (core, after Apps; `#/chat`): a chat screen, Bangla or English, with quick
chips ("Sales today?", "Who owes money?"...). `handlers/assistant.js` (`erpAssistant`): Gemini with function calling
over a small set of the ERP's own functions - find_products, customer, sales_day, dues, invoice, invoice_pdf,
month_profit, help (a built-in where-things-are guide), propose_invoice. Reads run at once through the ordinary
handlers, so the role gate (`callAllowed`) applies exactly as on the screens ("Not allowed for your role" goes back to
the model, which says so). A write never runs from the model: propose_invoice returns a **proposal** (summary, total,
stock warnings) the page shows with **Yes, make it / No**; Yes calls `erpCreateInvoice` through the same gate, notes
"(via chat)", and returns the PDF link. Cash on delivery goes out by Steadfast unless the person named another way.
The provider's key (the one the photo reader uses), the model list with 40-s caps, 300 turns per business per day
(`ai_chat:<day>`), conversation kept on the device (`cz_chat`, last 40). Every call is logged "Used the chat
assistant". `assistant_test.mjs` (9, Gemini faked by script).
- Not done: push notifications; more writes (receive stock, payments) - invoices only for now; voice; the chat on
  the phone's bottom bar (it is under More).

## What to push next - the first "Only me" feature (tag push-1, 8 Oct 2026)

Owner's rule from today: new things are built for him alone; later he may open any of them to everyone. Mechanism:
an app in `handlers/apps.js` marked `labs: true` sits in an **Only me** group on the Apps page. It is off for every
company until a flag row `enabled=true` exists (provider switch on the app's own screen, "Switch on for everyone");
the platform admin always sees it. Bridged companies and staff never see it while off.

The feature: a card **What to push next** at the top of Campaigns (`handlers/push.js`, `erpPushList`), rules not AI,
every row says why. Four lists from the shop's own sales and stock: **Advertise now** (sold in 90 days, at least
30 days of cover, margin at or above 15%); **Clear out with an offer** (nothing sold for 60 days and at least BDT 2,000
on the shelf; the offer is cost + 10% rounded up, or 15% off when there is no cost; money tied up totalled); **Rising**
(last 30 days at least 1.5x the 30 before); **Not now - reorder first** (selling but under 14 days of cover). Cost comes
from the cost book, falling back to the product's own cost. Rules editable by the owner (`erpPushRulesSave`,
business_config `push_rules`). Tick rows and **Start a campaign with the ticked ones** opens the New campaign form with
the name and message pre-filled (product, price, offer price and % off, stock left). `push_test.mjs` (17).
- Not done: no product photos in the message; offer prices are advice only (nothing changes the sell price); no
  seasonal or website-traffic signals; lists capped at 25 rows each.

## Advertisement tab on Campaigns (tag ads-1, 8 Oct 2026)

Owner: the push card was the wrong shape - he wants advice on what to advertise and how, for Facebook, Marketplace,
the website, not a WhatsApp send list. New tab **Campaigns > Advertisement** (owner-only through the same "push" app
flag; the card moved off the Campaigns list): **This week** - a seven-day rhythm (product post, reel, tip, offer post,
bundle, customer prints, product list) with the product for each day picked from the lists and a **Write it** button;
**What to advertise** - the four lists (advertise / clear out with an offer / rising / reorder first), each row with
**Write a post**; a draft box with channel chips (Facebook post, Reel shot list, Offer post, Bundle, Marketplace
listing, Story, Website banner; stars mark the fit), a plain template written on the device from the product's own
figures, **Improve with AI** (`erpAdDraft`, Gemini on the provider's key, English / Bangla / Banglish, facts only,
owner notes sent along; counts against the 300-a-day AI allowance) and **Copy**; **Product list for customers** -
every in-stock product with price by category, one click to copy (for a pinned post or anyone asking for the full
list); **Playbook** - eleven points from Bangladesh f-commerce practice and 3D-printing sellers abroad (price in every
post, one product per post, reels of timelapses, "only N left" with a deadline then stop, Marketplace for the top 10,
weekly pinned list, bundles over deep discounts, customer prints, seasonal timing, fast inbox replies, help in groups).
"Send the ticked ones to customers" stays as the secondary button. push_test.mjs now 22.
- Not done: no photos attached to drafts (copy text, add the product photo yourself); no posting to Facebook from the
  ERP (would need a Meta app review); no ad-spend or reach figures; rules for the week plan are fixed (one post a day).

## Creators - influencer sponsorships for a brand (tag creators-1, 8 Oct 2026)

Owner (from his "Influencer reports for resellers" chat, 6 Oct): Polymaker approved sponsoring three creators (Rana,
Robin, Setu) with filament through Costareen as reseller and asked for a simple record per collaboration - creator,
SKU and quantity, link, date, performance, enquiries and sales. He chose the ERP over a Google Sheet, owner-only.
New tab **Campaigns > Creators** (second "Only me" app, key `creators`; `handlers/creators.js`, migration 099:
erp_creators / erp_creator_ships / erp_creator_posts / erp_creator_projects, owner RLS). Per creator: terms (videos
and posts a month, rolls per video, filament kind, code, trial end, status active / paused / stopped, notes);
**Filament given** (date, SKU from stock fills name and retail value, or typed by hand); **Videos and posts** (date,
platform, type, link, product, views, likes, comments, shares, enquiries; update the numbers later); **Projects for
the brand** (team, project, competition, material, quantity; new / sent / approved / declined). Month arrows.
Summary per creator and month: rolls and value, videos + posts against the agreement ("Behind: 1 of 2 videos" or "On
track"), views, engagement rate, enquiries, orders and revenue from invoices whose note carries the creator's code,
filament value per 1,000 views. **Report for the brand** - the month's report text in the shape Polymaker asked for,
copy and e-mail. **Brief for the creator** - a one-page brief from the terms (what they get, what they deliver, tag
the brand, link the store, code, the claims rule, the 30-day numbers, trial and review; projects line for creators
with student teams), copy and send. `creators_test.mjs` (22).
- Not done: no reminders to creators or to the owner (the Behind pill is the reminder); no automatic views from
  YouTube or Facebook (typed in); sales counted only by the code in the invoice note (type "code SETU10" in the
  note at sale time) - website coupons are not read; no photos or files attached.

## Creator portal: creator pages, sponsor dashboard, YouTube numbers (tag portal-1, 8 Oct 2026)

Owner: "I do nothing" - the creators fill their own forms, the brand sees everything live, every step trackable;
professional look with both logos. Built on the Creators tracker (handlers/creatorportal.js, migrations 100 + 101):
- **Creator's page** `web/creator.html` (`?pub=creator&t=…`, one permanent link per creator from Campaigns >
  Creators > the creator > **Creator's link**, with QR). Header: shop logo × brand logo (Polymaker's from
  `web/brand/`). The unit is a **project**: Request filament for the next video (pick from what is in stock, rolls,
  one line about the video) → the owner approves / declines with a note → **Handed over** writes the filament line and
  value → the creator pastes the video / post links into that project (YouTube: platform and type guessed, numbers
  fetched by the ERP, **verified**, cannot be typed over; other platforms: typed, **reported**, "Update" later) → the
  project closes; the next request is allowed only when the last project has its link (owner can raise
  `open_limit`). Shows the agreement, this month's count, rules for every post. Paused / stopped creators cannot request.
- **Sponsor's page** `web/sponsor.html` (`?pub=sponsor&t=…`, one permanent read-only link per brand from **Brand's
  live link**): programme totals, per creator KPIs (rolls and value, content and verified count, views, engagement,
  enquiries, orders by code, filament per 1,000 views), six-month bars (views, rolls), every project with its links,
  numbers, source and timestamps, filament lines with when they were recorded, proposed student projects. CSV
  download, Print / PDF.
- **ERP**: Creator requests card on top of Creators (Approve with rolls + note / Decline / Handed over), Projects
  section per creator, **Activity** (the audit trail: who, what, when, creator's address), **YouTube key** (business
  setting `youtube_key`), **Fetch YouTube numbers now**; nightly job fetches every YouTube link older than 20 h.
  Posts show verified / by the creator. `creatorportal_test.mjs` (29, YouTube faked).
- Not done: stock is not moved when filament is handed over (adjust stock as before); no WhatsApp / push message to
  the creator on approval (he sees it on his page); no screenshot upload for reported numbers; Facebook / Instagram /
  TikTok numbers stay reported; the owner must paste a YouTube Data API key once for verified numbers.

## Creator accounts: creators join by themselves, neutral link, owner reviews (tag accounts-1, 8 Oct 2026)

Owner: no company name in the link; the creator fills everything himself (name, e-mail, phone, then a profile);
he logs in; the owner sees the data and sets active / trial / terms; "super professional, e-mail must work".
- **Join link** `https://erp.3dowala.com/creator?p=<10-letter code>` (Campaigns > Creators > **Join link for
  creators**, with QR): the programme's front page (shop logo x brand logo, three steps), **Join** with name, e-mail,
  phone. A Supabase Auth login is made (confirmed, no password) and the **Choose your password** e-mail goes out through
  the project's Gmail SMTP - the same path the ERP's own sign-in uses (200/hour; tested live on the owner's own
  address, `recovery_sent_at` confirmed). The e-mail template was made neutral ("Choose your password", no "ERP"),
  and `erp.3dowala.com/**` + `prototypebd.3dowala.com/**` were added to the Auth redirect allow-list.
- **Sign in** at `erp.3dowala.com/creator`: e-mail + password (Supabase `token?grant_type=password`), session kept on
  the device with refresh; **Forgot the password?** sends a new link (same answer for unknown e-mails). The old
  token links (`?t=`) still work.
- **Profile** (required before anything else for self-joined creators): channel / page / group names, platforms
  (chips), followers per platform, links, what he makes, city, audience, WhatsApp, filament wanted. Editable later;
  every save is an event.
- **Review**: a self-joined creator is `applied`; his page says "Application received"; he cannot request until the
  owner opens him (Creators card shows **Applied - review**, the detail screen shows everything he typed with the
  times; **Edit** sets brand, terms, trial, code, open-limit, **Active**). Hand-added creators: **Send him a login**
  by e-mail (`erpCreatorInvite`). `erpCreatorSave` now changes only the fields it is sent (the owner's form never
  wipes the creator's own profile). `creatorportal_test.mjs` now 50.
- Not done: no e-mail to the creator when approved (he sees it on his page); no e-mail to the owner when someone
  joins (the Applied badge is the signal); one creator per e-mail across the provider; the sender name of the e-mail
  is still "Costareen ERP" (Supabase SMTP sender).

## Creator pages on a name-free host (tag accounts-2, 8 Oct 2026)

Owner: no "3dowala" in the link either. The creator and sponsor pages now live on their own Cloudflare Pages
project **creatorsdesk** (`https://creatorsdesk.pages.dev/creator`, `/sponsor`; root redirects to /creator; only
those two pages, the brand logos, the icons and `_headers` are published there - `deploy.py web` does it). Function
secret `ERP_CREATOR_URL` tells `pageUrl()` where the pages are (falls back to the neutral public address); the host
is in CORS (`OWN_ORIGINS` + the pages.dev rule) and in the Supabase Auth redirect allow-list. The first name tried,
`creator-desk`, got a suffixed subdomain (`creator-desk-55l`, the plain one is someone else's site) and was deleted.

## Reset the creator programme after a trial run (tag accounts-3, 8 Oct 2026)

Owner wants to try the whole flow himself first, then wipe it and send the real links. Campaigns > Creators >
**Reset the programme…** (type RESET): `erpCreatorReset` deletes every creator, request, filament line, post,
project, activity line and link of the business, removes the creators' Supabase logins (never one that is also an
ERP member), and makes a new join code so a test link shared anywhere stops working. Stock and invoices untouched.
Tests: 7 more in `creatorportal_test.mjs` (59).

## Creator profile per channel (tag accounts-4, 8 Oct 2026)

Owner (screenshot): the profile fields overlapped - channel names, platforms, followers and links asked the same
thing three ways; Facebook profile was missing; filament preference is pointless (he picks filament per request);
too small on a monitor. Now: tick a platform (YouTube, Facebook page, Facebook group, Facebook profile, Instagram,
TikTok) and its own block appears - name, subscribers / followers / members / friends, link (https:// required).
Stored as JSON (`erp_creators.channels`, migration 103); the one-line strings the ERP and the sponsor page show
(handle, platforms, followers, links) are derived from it. Filament field gone from the profile. On a monitor
(>= 900 px) the page is wider (1040 px), type 17 px, channel blocks two abreast; phones unchanged. 60 tests.

## Reset removed (tag accounts-5, 8 Oct 2026)

Owner, after his trial run and one live wipe: "every data must stay". `erpCreatorReset`, its button and its tests
are gone; there is no way to wipe the creator programme from the ERP any more. 53 tests.

## Joint stock on for PrototypeBD + provider menu switch (tag menu-all-1, 8 Oct 2026)

Owner: his friend (PrototypeBD) could not see Joint stock though the owner had set it to "Everyone", and screens the
owner had switched off still showed in PrototypeBD. Cause: the Edit menu bar is saved per company (Costareen's
`apps_menu` only), and a company copy's joint stock is a separate provider switch (`erp_tenants.joint`), which was
off. Fixed: PrototypeBD's copy `762c178e…` joint = true (live; invite code 73D0C62536 valid to 14 Oct).
New: **Settings > Business > Menu for every company** (platform admin only): per menu screen **Allowed / Off**.
Off = rows `menu:<key>` enabled=false in `erp_app_flags` (control DB); `appsState` adds them to `off`, so the screen
leaves every company's menu, the provider's own too; a company owner sees "Off by the provider" and cannot switch it
back (`erpAppSet` scope mine refuses); the company's own choice is kept for when it is allowed again. Core screens
cannot be taken out. apps_test 44.
- Not done: no server-side refusal of a hidden screen's calls (as before: the menu hides; roles still guard money).

## Creator sign-in link without e-mail (tag signlink-1, 8 Oct 2026)

Owner: the creator gives his e-mail; the owner hands him a link that asks him to set a password. Creators > the
creator > e-mail row (always shown, pre-filled) > **Copy sign-in link**: `erpCreatorInvite` with `mode: 'link'` makes
or finds his login and returns a one-time Supabase recovery link (`deps.recoveryLink(email, redirect)` now takes a
redirect) that lands on creatorsdesk.pages.dev/creator -> "Choose your password" -> his page. Nothing is mailed;
copied to the clipboard and shown to copy again. One use, one hour (Auth `mailer_otp_exp`). **E-mail it to him**
stays. Guard (both ways): an e-mail that signs in to an ERP here is refused - its password link would change that
ERP password. Verified live with a throwaway creator (303 to the creator page with a recovery session), then removed.
creatorportal_test 58.

## Fix: Advertisement / Creators tabs vanished on Contacts; "Only me" label (tag labs-fix-1, 8 Oct 2026)

Owner (screenshot): on Campaigns > Contacts the Advertisement and Creators tabs disappeared, and the Creators app
said "Off for everyone" although he uses it. The tabs were inserted before the plain Contacts chip, which carries
" on" while Contacts is open - now matched either way (checked on all six tabs). An "Only me" app seen by the
provider now says **On for you · off for everyone else**, the switch reads **On for everyone / Only me**, and its
Apps tile has no red dot. Page only.

## Add a creator with his e-mail; sign-in link buttons fixed (tag signlink-2, 8 Oct 2026)

Owner (screenshot of the New creator form): could not find the sign-in link. Two causes. (1) A bug: the
**Copy sign-in link** and **E-mail it to him** clicks used the open creator before it was looked up, so both did
nothing (live since signlink-1 / accounts-1). Fixed. (2) The link sat below the profile table. Now: the New creator
form asks for **his e-mail** (and WhatsApp) instead of channel / platforms / followers / filament (those are his own
profile, filled after he signs in); **Add creator** opens his screen straight away with a **His login** box at the
top - e-mail pre-filled, **Copy sign-in link**, **E-mail it to him**. `erpCreatorSave` keeps the e-mail of a new
creator (format and uniqueness checked) and returns `created`. Checked on screen locally end to end. creators_test 25.

## Creators: invite by e-mail only, approve, live view of both sides (tag creators-flow-1, 8 Oct 2026)

Owner's story: he collects a creator's e-mail on social media / WhatsApp, types only that, sends the one-time link on
WhatsApp; the creator sets his password and fills his whole profile himself; the owner reviews and approves, then
may edit anything; in Apps he sees what the creator sees and what the brand sees, live.
- **Invite a creator** box on Creators (replaces "+ Add a creator"): e-mail only -> **Copy sign-in link** /
  **E-mail it to him**. `erpCreatorInvite` without `creator_id` makes the creator (status applied, name from the
  e-mail until he types his own, programme brand) or reuses the one with that e-mail; returns `creator_id`/`created`.
- He signs in -> profile first (name, WhatsApp, channels...) -> "Application received".
- The applied creator's screen: **Approve** (disabled until he has filled his profile) / **Decline**
  (`erpCreatorApprove`: active / stopped, on his trail). **Edit** changes the terms any time after.
- **Apps > Creators > Live view**: pick a creator; his page (read-only preview: `?preview=1` blocks every button, a
  banner says so, refreshes every 20 s) and the brand's page side by side (one column on narrow screens), each with
  "open". `erpCreatorPreview`. The brand's page now refreshes itself every 30 s (keeps the scroll).
- Headers: creatorsdesk gets its own `_headers` (`web/_headers.creator`) allowing framing only by the ERP's own
  addresses; the ERP's CSP `frame-src` allows creatorsdesk.pages.dev. Verified live; end-to-end on the live server
  with a throwaway creator (invite -> applied, needs profile, Polymaker -> approve -> active), then removed.
  creatorportal_test 68.

## A link per project, with real click counts (tag golink-1, 8 Oct 2026)

Owner: after each filament request the creator should see, in that project's slot, the link he must put in that
video. Every request now gets its own short link `creatorsdesk.pages.dev/go?c=XXXXXXX` (7 letters, migration 104:
`link_code`, `link_to`, `clicks` on requests + `erp_creator_clicks`; control `erp_creator_links` kind `go`).
`web/go.html` (creator host) asks `?pub=go&c=…`: the click is stored (visitor = hash of address + day + project,
one visitor a day counts once; the referring site's host kept), then the buyer goes on to the product: the shop's
website search by SKU (`/?s=<sku>&post_type=product`; WooCommerce opens the single match - checked live, lands on the
product page) or a link the owner sets per project (**goes to … ✎** on the project row, `erpCreatorLinkTo`). Shown:
creator page (project slot: "Your link for this video", clicks, Copy), owner's request rows, the brand's page
(clicks per project, per creator, in total - "counted by the system"). Live test with a throwaway creator, removed.
creatorportal_test 76.

## Set-up links that never run out (tag setup-1, 8 Oct 2026)

Owner: the links he had sent should keep working, no expiry. Found: all three live sign-in links were spent 6-8
seconds after they were made (WhatsApp's link preview or the owner opening them) - Supabase recovery links are
one-use and one-hour, so the creators could never get in; none had filled a profile. Those three cannot be revived.
New: **Copy sign-in link** now gives our own set-up link `creatorsdesk.pages.dev/creator?setup=<24 chars>`: the
same address every time for the same creator (HMAC of the creator, control `erp_creator_links` kind `setup`), no
expiry, opening it (or a preview bot) changes nothing; it shows "Welcome - choose a password for <e-mail>", the
server sets the password (`deps.setUserPassword`, Supabase admin PUT) and the page signs him in; then the link is
spent ("already used - sign in"); pressing the button again makes the same link work again. "password set" is on his
trail. Verified live end to end (open twice, set, real sign-in, spent), test removed. New links made for the three
real creators (ids 5-7) for the owner to resend. "E-mail it to him" still uses Supabase's one-hour e-mail.
creatorportal_test 84.
- Note: capital_test failed once in the full run (2 checks on a struck-out return line) and passed 49/49 alone right after; capital code untouched - a timing flake, to watch.

## Set-up link: 10-character passwords, never "expired", approve before the profile (tag setup-2, 8 Oct 2026)

Owner: a creator set his password but the owner saw no details and no Approve button; "the link should not expire,
I cannot ask him to log in again". Live trail: hello.goyenda set his password at 14:23 and was signed in, then left
the profile form unsaved (so no details; Approve was locked until a profile). raihanmokerrobin opened his link four
times and no password was saved: the login system's minimum is **10** characters (Supabase `password_min_length`)
while the page asked for 8 - a 8-9 character password was refused. Fixed:
- 10 characters asked for and checked (page and server), said plainly.
- After the password is set the link is marked `setup-used` instead of deleted: opening it again goes straight to his
  page when that phone is signed in, else to his sign-in with his e-mail filled in and both logos ("Welcome back").
  It cannot set a password a second time; the owner's button makes it a set-up link again. hello.goyenda's link,
  deleted by the old code, was restored as `setup-used` (same address he has).
- **Approve** works before the profile (with a confirm); he is still asked for his profile on his next visit.
creatorportal_test 86.

## Sign-in tells a creator his password was never set (tag setup-3, 8 Oct 2026)

Owner: raihanmokerrobin could not log in. Live: his password was never saved (only tries at 14:23, before the
10-character fix) and he had not opened his set-up link since; he was typing a password on the sign-in page that did
not exist. His link answers correctly. Now a failed sign-in asks `?pub=creator action:'hint'`: when that e-mail's
set-up link is still open and no "password set" is on his trail, the page says "Your password is not set yet. Open
the link we sent you on WhatsApp and choose a password there (at least 10 characters)" instead of "Wrong e-mail or
password". Rate-limited; unknown e-mails and creators with a password get no hint. Checked live for both cases.
creatorportal_test 89.

## Creators see only the programme brand; the brand's range on request (tag brandlist-1, 9 Oct 2026)

Owner: creators could see the whole inventory (Sunlu, Bambulab...); they must see only what is allowed - the
programme brand - and also the brand's products the shop does not stock, to request them. Live: no Polymaker product
was in stock at all. Now (`brandItems`, migration 105 `erp_creator_catalog`, `on_request` on requests): a creator's
picker lists only the programme brand: the shop's stock of that brand ("In stock") and the brand range the owner keeps
("On request - not in stock now", behind a "Show products we do not have in stock" tick; shown at once when nothing is
in stock). A request for another brand is refused; an on-request one is marked for the creator and the owner.
Creators > **Products creators can request**: the list with stock, Hide / Show per product, remove range rows, add
products ("SKU, name" per line). Loaded live: the 82 Polymaker products of the owner's proforma (Panchroma PLA, Matte,
Marble ... with SKUs). Checked live: each of the three creators sees 82 Polymaker products and no other brand.
creatorportal_test 97.

## Rolls the brand owes back - quantities only (tag claims-1, 9 Oct 2026)

Owner: the brand does not pay for sponsorship filament - it replaces the rolls in a later shipment. No prices: the
quantity leaves the stock it came from and is out of every money calculation; both the brand and the ERP see what was
taken. Sponsorship rolls may also come from a joint stock.
- **Handed over…** on an approved request now asks where the rolls come from: **My stock (n)**, each **joint stock**
  that holds the SKU (n on the shelf), or **Not from our stock** (the brand sent them straight - nothing owed).
  `erpCreatorSources`; `erpCreatorDecide` given + `source`. My stock: `ADJUST OUT` with unit 0 / total 0 (like a stock
  count - no report values it). Joint: `joint.js poolSponsorMove` - the same zero-value move inside the pool, on this
  company's shelf (`held_by`); the pool settlement is cash-based and never values stock moves, so no gain or loss.
- **Rolls the brand owes back** (Creators): owed per product (given / replaced / owed) and every handover (date,
  creator, project, product, from where, rolls, owed). **Replaced…** books a shipment's rolls (how many, which
  shipment): `RETURN IN` zero-value back into the same stock or pool (`erpCreatorReplace`). Migration 106 (`source`,
  `source_name`, `replaced`, `replaced_at`, `replaced_note` on erp_creator_ships).
- The brand's page shows the same list: "Rolls to replace in the next shipment" (given, replaced, still to replace,
  every handover). Filament prices removed from the brand's page and the owner's creator summary (rolls only); sales
  by creator code keep their amounts. `creatorclaims_test.mjs` (22: own stock, joint pool, refusals, list, brand page,
  part / full replacement, zero values, "not from our stock").

## fd-1 - FilaDash look, merge phase P1 (13 Oct 2026)

The partner's FilaDash design system is laid over every screen (block "fd-1" at the end of web/app.html): his tokens
(light = indigo, dark = amber), his fonts (web/fonts: Inter + Noto Sans Bengali, OFL licences beside them), white
sidebar with pill menu items and the accent bar, white top bar, soft page, 20 px cards with his shadows, KPI tiles in
his layout (number first; the first accent tile of a row is his gradient "hero" card), pill buttons/chips/tabs, soft
inputs with the focus ring, tables with the rounded grey head, his dialogs/toast. Screens, server and data unchanged.
Account menu > Look: FilaDash / Classic (per device, `erp_skin`; html[data-skin="fd"]). deploy.py web ships web/fonts.
Checked locally: dashboard, Sales, New invoice, light, dark, phone (375 px, no sideways scroll), the Look switch.
NOT done (later phases): his page header (title + subtitle) on every screen, his screen layouts (P2), his extras (P3);
the user's own theme colours (Themes window) do not tint the FilaDash look; not deployed to the dev copy yet (owner reviews locally first).

## fd-2 - FilaDash dashboard, merge phase P2 (part 1: Dashboard) (13 Oct 2026)

Server: `erpFdDash` (handlers/fddash.js, shareholder and up, in the "dash" ability, read only). Whole calendar months
(1/3/6/12), so Revenue, Gross profit, Expenses and Net profit ARE the P&L's figures (pnlFor) - tested equal for 1, 3, 6
and 12 months. The owner's product-group drop-down (decision F5): groups = product categories; a group narrows
revenue, cost (the cost frozen on each invoice line), gross, units, orders, stock value, top products, recent invoices;
net profit / expenses / dues / cash are whole-business figures and are not shown for a group (the page says so).
Every money figure carries `calc` (FilaDash's "Show calculation": the "i" on a card opens the lines it is made of).
`owedMap` in dashboard.js is now exported (shared). Tests: supabase/tests/fddash_test.mjs (27).
Page: block "fd-2" - his page head (eyebrow, title, range pills, group drop-down), revenue curve with gross profit,
KPI cards with icon badge + trend chip vs the previous equal range + "i", gradient hero (Net profit; Gross profit for
a group), donuts (group / channel / payment method / brand), Top products, Recent sales (click opens the invoice),
Needs attention, Dues by age, Reorder suggestions. The previous dashboard is kept under "More: the classic dashboard".
Classic look (account menu) shows the old dashboard unchanged. Demo data: payments now dated on/after their invoice.
NOT done: his widget editing (add/move/resize cards), custom date range, ranges in days (30/90) - months keep one net profit.

## fd-3 - FilaDash screen heads, merge phase P2 (part 2) (13 Oct 2026)

Every screen (not the dashboard, not a record page such as one invoice/customer/product) opens the FilaDash way:
eyebrow with the business, the screen's name as a 28 px title, one line saying what it is for. Sales, Customers,
Products, Stock, Expenses, Money and Profitability get his four cards on top (first = gradient hero), this month vs
last month, from `erpFdHead` (handlers/fddash.js; role 'sales'; money only with the matching ability: dues ->
"dues", stock value -> "costs", expenses -> "expenses", Money/Profit -> shareholder). Cards that point somewhere
open that list (e.g. Out of stock -> Products filtered). Tests: fddash_test now 38 (who sees which card, figures
equal the P&L / dashboard). Demo data: customers dated by their first invoice.
NOT done: his table card (toolbar with search chips, Views, column chooser) around our existing lists, and his
tab-pill sub-views - the lists below the cards are our own screens, restyled by fd-1 only.

## fd-4 - FilaDash table toolbar, merge phase P2 (part 3) (13 Oct 2026)

Every list of 5+ rows (not on the dashboard, not in dialogs) gets his toolbar above it: Search this list (narrows the
rows on screen, "n of m"; left out where the screen already has its own search, e.g. Products, Sales, Customers),
Columns (hide/show, kept per screen and list on this device), Compact rows, Export (CSV of the rows and columns as
shown, made in the browser). Lists that load later or re-sort are picked up (MutationObserver on #view). Page only.
Checked on dev: Products, Sales, Customers, Money; search, a column hidden and shown again, desktop and phone.
NOT done: his saved "Views" and filter chips (our screens keep their own filters), server-side export of every row
(Export takes what is on screen; the screens' own Excel buttons still export everything).

## fifo-1 - FIFO stock lots and Shipments, merge phase P3 (13 Oct 2026)

Owner decision F1 (FIFO with landed cost, Odoo's way). Migration 107: `stock_lots` + `lot_draws`, kept by a trigger on
stock_movements, so every way stock moves is covered (invoices, receiving, counts, damage, repairs, joint pools, returns).
IN makes a lot (RECEIVE at its landed unit cost = goods + freight + extra costs share, as the receive form already
worked out); OUT takes oldest lots first; RETURN 'Return: INV' goes back into the very lots the sale drew (newest draw
first); deleting a movement undoes its lot effect; MOVE (inside a joint pool) is ignored. A product's lots begin the
first time its stock moves: what was on the shelf becomes one 'opening' lot with no known cost (sold at the
product's cost / cost book, as before). invoice.js: each sold line's unit_cost = its draws (FIFO), fallback as before.
Stock value (dashboard, screen heads) at FIFO. handlers/lots.js: erpShipments / erpShipment / erpLots ('costs' ability).
Page block fd-5: Goods > Shipments (four cards, every receiving with units in/left, sold bar, landed cost, profit,
status; one shipment line by line with freight/duty and the supplier bill, stages Received > In stock > Selling > Sold out).
Tests: fifo_test (25); g3 bound raised (a sale now also rewrites the two lot tabs of the backup sheet). All 99 suites green.
Dev: one demo shipment SHP-DEMO-001 (2400 RMB @ 17 + freight 4500 + duty 3000) and one sale from it.
NOT done: chargeable weight (volumetric) and freight per kg, cost lines split by weight/units, Planned/Ordered/In transit
stages on purchase orders, a bill arriving after the goods (cost adjustment split sold/unsold), lots on the product page.

## ship-1 + inv-1 - chargeable weight, order stages, investors per shipment, merge phase P3 (13 Oct 2026)

108_ship_weight.sql: products.weight_g / length_mm / width_mm / height_mm; po_stages. receiveShipment: chargeable weight
per unit = max(real g, L x W x H mm / divisor (default 6000) = g); freightPerKg x chargeable kg when the freight amount is
not typed; every cost line shared by its own basis (value = as before and still the default, weight = chargeable weight,
units); a line without weight is refused when weight is needed; result carries the working (calc, bases, chargeKg).
erpProductSizes (one product / a whole category). Orders: erpPoCreate {planned} -> Planned or Ordered; erpPoStage moves
to Ordered / In transit with shipment no., agent, by, kg, freight per kg, ETA (freight estimate); erpPoArrive uses the
stage's shipment no. and rate per kg (by weight) unless freight is typed, then Received (or back to Ordered if part).
109_lot_investors.sql (decision F2): Capital return kind 'lot' = return_value % of the profit on the share (lot_funding.pct)
of each shipment they fund, per month of sale (returns off), through the existing investor returns: due on Capital,
a cost of the month in the P&L. erpLotFund / erpLotFundVoid (owner), erpLotFunding (shareholder+): funded money, units
sold, cost recovered, profit on their part, earned.
Page: fd-6 (receive form: empty kg = chargeable weight x rate; Split costs by Usual / Weight / Value / Units; Shipments:
On the way with stages and "In transit..." dialog, Product sizes dialog), fd-7 (shipment page: Funded by, add / strike
out), Capital form "Share of profit on shipments they fund". Tests: shipweight (27), lotinvest (18); all 100 suites green.
Dev demo: Filaments 1300 g 210x210x80, Printers 12.2 kg 600x600x500; Demo Investor (50% of profit) funds 40% of
SHP-DEMO-001; PO-261013-0044 in transit (AWB-DEMO-1, 39 kg x 780).
NOT done: investor portal (secret link + code), investor statement PDF, holding cost, a bill that arrives after the goods.

## hold-1 + com-1 - holding cost and commission, merge phase P3 (13 Oct 2026)

Holding cost (decision F3, ON by default, handlers/holding.js): expenses of the holding categories (default Rent; owner
changes them: Shipments > Holding cost, erpHoldingSave) are shared every month over the lots on the shelf by kg x days
(chargeable weight per unit; no weight = 1 kg, listed). Net profit is NOT changed (rent is an expense either way);
shipments show holding and profit after holding (list and line by line); investors per shipment earn on the profit after
their part's holding (a month with holding and no sales gives a negative month - it nets against later sales).
Commission (110_commission.sql, handlers/commission.js): owner rules (everyone or one person; everything / category /
brand / product; % of sales after discount or of gross profit; most specific wins). The seller of an invoice is who made
it; a return takes it back from the original seller. Earned commission is a cost of its month (P&L byCat Commission,
Expenses screen) - expenseTotal / expByCat / erpExpenses; paying (erpCommissionPay, an expense 'Commission paid to X for
yyyy-MM') is excluded from cost like investor return payments. Money > Commission screen (sellers, rules, Pay); sales staff
see only their own. Investor returns may now be negative (holding) and count as such in expenses.
Tests: holding (20), commission (22); all 103 suites green. Dev demo: rules 2% of sales for everyone, 10% of printer profit;
October shop rent 15,000 (Rent); opening lots dated 1 Oct.
NOT done: commission per salesperson from sold_by on mirrored invoices (pools); a month close that freezes commission.

## p3-end - late bills, investor page, System check, Analytics, Mind Map (13 Oct 2026)

111_late_cost.sql + erpShipmentLateCost: a bill for a shipment after the goods - a shipment_costs row (money out), shared
over its lots by value / weight / units; per lot the part for units already gone is cost of goods of this month (pnlFor
adds late_costs.sold_part by month; shipments and shipment investors count it), the rest raises the unit cost of the
lots' units still on the shelf. Sales already made keep their cost.
112_investor_links.sql + handlers/investorportal.js + web/investor.html: owner makes a link (secret, hash kept) + an
8-digit code (hash kept, shown once) per investor; ?pub=investor GET says whose page (no figures), POST with the code
gives their statement (capital, earned by month, paid, owed, shipments funded with holding and earned); 5 wrong codes
lock it 15 min, 60 tries an hour per address; a new link replaces the old; switch off. deploy.py ships investor.html.
handlers/insight.js: erpSystemCheck (S1 lots = stock, S2 lot arithmetic, S3 no negative stock, S4 stock without cost,
S5 weights when holding is on, M1 invoices add up, M2 overpaid, M3 payments in no account, M4 uncosted lines this month,
C1 shares <= 100%, C2 shipment funding <= 100%, P1 dashboard net = P&L net); erpAnalytics (shipment ROI after holding,
dead stock 90+ days unsold for 60, colours 90 days, 12 months). Page fd-10: shipment "+ Add a bill", Capital "Investor
pages", Overview > Analytics, Overview > ERP Mind Map (built from the menu), Settings > System check.
Tests: latecost (18), investorportal (13), insight (14).
NOT done: an investor statement PDF; investor pages for company copies (tenants) - own business only.

## p4 - our own screens and public pages in the FilaDash look, merge phase P4 (13 Oct 2026)

erpFdHead now also gives four cards (this month vs last, money behind the matching ability) to Web orders (waiting,
their value, orders, value ordered), Quotations (this month, value, finished, drafts), Repairs (in, to collect, handed
back, charges), Print jobs (on the printers, ready, printed value, failed), Campaigns (campaigns, sent, leads, opt-outs),
Suppliers (we owe, suppliers, open orders, on the way), Product cost (with / without cost, average margin, book rows),
Capital (money in, from investors, returns owed, shares given). Tests: p4head (12).
web/fd-public.css: the 13 public pages (check, my, confirm, lite, doctor, quote, find, ideas, choose, print, design,
creator, sponsor) re-point their shared colour names at FilaDash's tokens (indigo / amber dark), his fonts, card, pill
and input shapes; deploy.py ships it (and the fonts) with the pages and to the creator host.
deploy.py function: retries the upload up to 3 times (it fails once now and then).
NOT done: his own screen layouts for New invoice (his Sale screen), the quotation editor, joint stock, creators, resell,
market, AI chat and Platform - they wear his look (fd-1), page head (fd-3) and table toolbar (fd-4), not his layouts.

## p5-dry - dry run on a copy of the live data (13 Oct 2026)

A read-only copy of live loaded into a scratch database on the owner's PC, upgraded with 107-113 and run with the merged
code: P&L (12 months), dashboard, capital, cash book, expenses and dues identical to live; every new screen works on the
real data; daily work (sale, receive, sale across lots, return) keeps lots = stock. The copy was deleted. Details with the
real figures: private/DRYRUN-2026-10-13.md (owner's PC only).
Fix found by it - 113_lots_begin_all.sql: every product gets its opening lot at the switch (dated the 1st of the month),
so the month's holding cost is shared over all stock, not only over products that moved since 107.
System check wording M4: the P&L uses today's cost book for lines sold without a cost.
deploy.py: the function upload retries (Supabase answered 500 "internal error" now and then).

## cash-1 - daily cash-up, agent advance account, asking prices (13 Oct 2026)

From FilaDash's Payments and Shipments: 114_cash_up.sql + handlers/cashup.js. Money > Cash-up (shareholder and up, as the
accounts are): count an account by notes (1000..1) or a total; book vs counted; a difference needs a reason and is booked
at once as a correction (money_moves 'adjust', note 'cash-up: ...'), struck out like any other; the history shows every
count and difference. Money account kind 'agent' ("Agent advance"): advance money to a cargo agent by transfer, pay
freight / costs from it on receiving; not counted as money in hand. Shipment page: suggested selling prices = landed x
(1 + markup) rounded up to 10, markup by brand or the usual one (default 40%, owner sets them: erpAskingSave); tick and
use (erpAskingApply, 'products' ability). Tests: cashup (19). Page fd-11.
Note: after a deploy a browser can keep the old page from its offline cache until it is reloaded.

## pre-1 - pre-orders with advances (13 Oct 2026)

115_preorders.sql + handlers/preorders.js (FilaDash spec D25). Sell > Pre-orders: a customer orders what is not on the
shelf (a product, or a model typed by name - given its product later) at an agreed price; the deposit is a payment
[advance] [preorder:PRE-...] [acct:<customer>], i.e. the customer's credit, not income (advances held). Ready = the
goods are on the shelf, the oldest open pre-orders taking the stock first. Hand over (sales and up): an invoice at the
agreed prices (createInvoice opts.agreed) that the credit pays as always; the pre-order is done with its invoice.
Cancel (manager): the deposit paid back (a negative payment from the account named), or - owner only, with a reason -
kept: a 'Forfeited' payment (no account, no cash moves) and preorders.forfeited, counted in pnlFor as income of that month
(month.forfeited; net profit "+ Pre-order deposits kept"). Tests: preorder (22). Page fd-12.
NOT done: holding the arrived units back from other sales (Ready only tells; New invoice does not warn yet).

## pre-2 - pre-order hold and warning (13 Oct 2026)

Units that arrived for an open pre-order are held for it (preorders.heldMap: the shelf goes to the oldest open
pre-orders first; the one being handed over keeps its turn but its own units are not held from itself). erpCatalog:
`available` = stock - held, with `held` and `heldFor` (pre-order no. and customer). createInvoice refuses a sale that would
take held units ("HELD: <product> - n held for pre-order PRE-... (name); only m free"); the owner may sell anyway with
overrideHold.reason, written on the invoice note ([sold held stock of PRE-...: reason]); website orders are not refused.
Page fd-13: the owner is asked for the reason and the sale is saved; others see the warning.
Found while building it: handing over the oldest pre-order gave its unit to the next one - fixed (allocation keeps turns).
Tests: preorder now 31; all 108 suites green.

## cust-1 - customer extras (13 Oct 2026)

116_customer_extras.sql + handlers/custextra.js. Follow-ups (customer_followups: when, about what, done with what came of
it; overdue flagged) on Customers and on a customer's page. "At a glance" on a customer's page (erpCustomerInsight:
favourite colour / brand / product, first and last purchase, days since, orders, spent, average order, first source).
"Remove personal data" (owner, erpCustomerErase -> security-definer erase_customer): name, phone, address, e-mail replaced
by "Removed customer N" in every table that holds them (invoices, payments incl. those of their invoices and [acct:] notes,
returns, parcels, campaigns, reminders, points, consent, links, passports, serials, repairs, print jobs/requests,
pre-orders, restock orders, follow-ups); amounts unchanged; refused while they owe, hold credit or have an open
pre-order; the exact name must be typed; customer_erasures logs when, who, why and row counts only. Tests: custextra (17).
Page fd-14. Deployed to dev without demo data.

## help-1 - Bangla help guide (13 Oct 2026)

web/help-guides.js: 17 step-by-step guides (dashboard, New invoice, sales/dues/returns, pre-orders, customers incl.
follow-ups and removing data, receiving a shipment, shipments/on the way/late bills/asking prices, products and sizes,
the cost book, money/cash-up/agent advance, expenses/holding cost, capital/investors/investor page, commission,
Profitability, Analytics, System check, a glossary), each in Bangla and English (82 steps each). Page fd-15: System >
Help - searchable, Bangla by default with an English switch (kept per device), "Open the screen" from each guide; every
screen's head has a "সাহায্য / Help" button opening its guide. deploy.py ships help-guides.js. Page only.

## sale-1 - his New sale screen, classic kept (13 Oct 2026)

Sell > New sale (page fd-16), next to the classic New invoice (unchanged). Five cards like his prototype: 1 Customer
(phone first, existing customer looked up), 2 Items (search, best sellers of 90 days as quick picks, available = stock
less pre-order holds, price editable per line), 3 Details (where the customer came from, seller, delivery, order
discount, delivery charge, note), 4 Payment (Cash / bKash / Nagad / Bank Transfer / Not paid, amount received ->
full / part / none), 5 Review & confirm (sticky: total, paid, due and a live checklist; Confirm stays off until every
check passes). A draft is kept on the device. Server (117): invoices.seller_id (a manager/owner may name a member;
sales staff always sell as themselves; commission goes to the seller), invoices.channel (the Sales Channel chart counts
it), the 5 % price band (priceCheck: a line more than 5 % under its price needs a reason, kept in price_reason; the
classic screen does not ask). erpSellers. Tests: sale (13). Deployed to dev (db, function, web), no demo data.
Bangla: the screen's own words (NS_BN + nsT in fd-16, shown when the language is Bangla; the business's own words
still win); only "New sale" and its head line were added to the page-wide list, so generic words like Cash/Phone do not
change other screens. Not done: serial numbers / warranty months / backdating / quotation-to-invoice
are only on the classic screen (use it for those).

## fd-17 - his shell, his dashboard, the theme colour (13-14 Oct 2026)

Owner: "his design is the top priority; do not rely on our earlier design". Shell (page block fd-17): his logo mark and
the business as wordmark ("ERP · Business"), 46px nav items with divider lines between groups instead of captions, the
72px icon rail between 768 and 1279px (names as tooltips), a 72px top bar with his business switcher (business, then the
product group = his "books"; the group drop-down left the dashboard head), the round "+" quick add (New sale, classic
invoice, receive shipment, payment, expense, pre-order, quotation, investor), the avatar + name account button; search is
a round icon (also "/"). Theme colour: the profile's colour (Look) only set --pal, which the FilaDash look ignored; it now
sets every --fd-accent variable (light and dark), no colour chosen = his indigo / amber. Dashboard in his order: Monthly
Revenue curve with his tooltip + Net profit / Stock value / Dues / Investor capital at work, two donuts, Gross margin /
Orders / Cash received / Unmatched payments, Top Colours + Needs Attention, Reorder Suggestions (full width), Recent Sales
+ Setup Checklist; ours that he lacks follow under "More figures". Money as ৳ with lakh (৳1.58L). erpFdDash adds
topColours, kpi.capital, kpi.unmatched, setup. Not done: his "Edit layout" (drag cards), 30/90-day ranges (ours stay
whole months so Net profit = the P&L).

## fd-18..fd-22 - every screen in his layout (14 Oct 2026, night, owner asleep)

Built by five parallel agents, each from his screen files and his running prototype, merged and checked on dev:
- fd-18 ERP Navigator (his mind map): 2D SVG map with pan/zoom/expand, hand-drawn 3D canvas view, Module Details
  panel (Overview / Data / Rules / Access / Audit), 8-step workflow with Play, module health, money flow, needs action,
  future. handlers/navigator.js erpNavigator (figures from our handlers; locks for staff). Tests navigator (41).
- fd-19 Sales, Web orders, Quotations, Customers: his table card (filter chips, views, columns, CSV), status pills,
  drawers for an invoice and a customer, Dues by age. handlers/fd19.js erpFd19Profit (profit per invoice, cost ability
  only). Row buttons moved into the row menu / drawer except "Receive due". Tests fd19 (24).
- fd-20 Products, Stock entry, Shipments, Suppliers, Product cost: his Materials cards, Items/Lots/Grouped, product
  drawer with the FIFO queue, the shipment board (Planned → Sold out), shipment lifecycle + ROI. handlers/fd20.js
  erpFdInventory. Tests fd20 (26). Fixed: fd-17's icon map was named FDI and replaced fd-7's funding state (now FD17I).
- fd-21 Money, Expenses, Capital, Commission, Profitability: his pill tabs, ledger with method chips and drawers,
  cash-up rows, investor profile cards, expense drawer form. Page only.
- fd-22 Analytics, System check, Settings, Audit, Backup, Maintenance, Help: his views, check cards with how-to-fix,
  settings section list, guide drawer for every "i"/Help. handlers/fd22.js erpFd22Analytics. Tests fd22 (23).
Not done (no data behind them): his bank-statement reconciliation, per-sale commission entries, FX simulator, price
adherence, website counter, transfers between locations, sea/air shipment mode, stage dates on received shipments,
30/90-day ranges (ours stay whole months so net profit = the P&L). Blocks find some of our cards by their heading text:
rewording such a heading makes that screen fall back to the previous layout (it does not break).

## audit - 14 Oct 2026 (night): three audits, fixes on dev

Code review, live click-through (34 screens × 3 widths × light/dark + Classic: no console errors, no failed calls) and
figures cross-check (every headline figure equal on every screen). Fixed:
- New sale: an order discount no longer counts as a line price cut (the sale could not be saved); a price above list
  is flagged. Test added.
- Abilities: fd22 analytics needs Profitability; fdHead profit/cash cards follow Profitability/Dues; supplier names on
  lots only for managers or the suppliers ability; Navigator investor filter refuses private investors for non-owners;
  commission profit only with the costs ability.
- Figures: Navigator money flow took investor returns off twice (owners' share = net profit now); commission rules
  count from their own month (optional earlier open month, closed months refused) instead of rewriting history;
  System check P2 - closed months still give the net they were closed with; Money screen + classic dashboard stock at
  cost the FIFO way (was cost book × stock); late bills in monthGross; full count of payments in no account.
- Page (fd-23): selected chips/tabs use the accent, empty title bar hidden, Stock entry stepper fits 1024,
  Products/Shipments fit a phone, Escape closes the account menu and alerts, alerts close on a screen change, account
  menu Appearance switch on one line, Help label in the screen's language, head cards in ৳ lakh, FilaDash top bar
  items never in Classic, one Escape closes only a menu, Navigator menus scroll.
Not changed: the stick-fight game (owner's own feature, Settings), his Custom range / Edit layout, donut colours.
Data on dev to sort before go-live: 103 payments and all expenses in no money account; fixed "Shop rent" never
marked paid while October rent was a one-off (counted twice on the Expenses screen; Jun-Sep rent missing).

## fd-24..fd-26 - owner's review (14 Oct 2026)

- fd-24: FilaDash is the only look (Classic and the Look switch removed). Account menu his way: name the person goes by
  (not "Owner"), role · business, Appearance System / Light / Dark (Dark had been cut off), Language, chart colours,
  Theme, My account, Help, Sign out. Business / product-group switcher only on the Dashboard. Dashboard "Customise":
  show / hide and order all 24 cards, Reset to the standard layout (per device).
- fd-25: his glow and hover life: the "+" glows (dark) and lights up on hover, primary buttons glow, clickable cards
  lift, info dots grow, selected pills glow.
- fd-26: theme system from the research (docs/THEMES.md): 15 complete themes light + dark, contrast-checked, MIT
  sources credited (FilaDash, Ocean, Emerald, Violet, Rose, Sunset, Slate, Catppuccin, Nord, Dracula, Tokyo Night, Rose
  Pine, Solarized, Flexoki, Gruvbox); accent colour (any, contrast kept; picking a theme resets it); chart colours
  (theme, accent, amber, indigo, mixed, colour-blind safe); text size, density, corners; background photo kept.
  Kept per device (not yet synced across devices; the old Look colour is taken over as the accent once).
- fd-27 + 118: the look (theme, accent, chart colours, text size, density, corners) AND the dashboard layout are saved
  with the person (erp_prefs.fd, erpSetFdPrefs; only known keys / colour codes kept) and taken on every device when the
  ERP opens. Tests fdprefs (7).
- fd-28: dashboard edited in place: Customise = edit mode, drag cards (mouse, pen, finger) to move, × removes, "+ Add
  card" gallery = removed cards + 21 cards from existing figures (handlers/fdcards.js erpFdCards: each from the handler
  of its own screen, locked when that screen is not open to the person; test fdcards 10). The business name above every
  title removed; product-group / business drop-down beside "Dashboard" (taken out of the top bar).
- fd-29: one theme window: the old "Themes" window can no longer open; its background photo lives in the new picker.
- fd-30: Settings uses pill tabs like every other screen (no side list).
- fd-31 (owner): one sale screen = New invoice (the staff's familiar screen) with New sale's extras: where the customer
  came from, seller (manager/owner may name one), the 5 % price band with a reason box, and a live "Before you save"
  checklist right above Save - Save stays off (button, Enter and the sticky bar) until every line is ticked. Phone:
  digits only, must start 01 (nothing else can be typed, no 0 is added for you; +880 numbers still convert), red
  until 11 digits, required. "New sale" left the menu and the + menu; its address opens New invoice.
- fd-32 (owner): Customers - figure cards a slim strip (377 -> 95 px), Dues by age a short chart, Follow-ups slim
  (kept: calls due show there), so the list starts much higher. body[data-fdview] marks the open screen for such rules.
  Walk-in customers keep needing a phone (owner).
- fd-31 revised (owner): no "where the customer came from", no seller pick (the sale is the signed-in person's;
  commission follows), no "+ New product" on the invoice (Stock entry has it). The checklist box is gone: Save stays
  clickable and, if anything is wrong, each wrong box turns red with its message (phone, name, product search, a line's
  qty / discount, invoice discount, paid), the first is scrolled to, nothing is saved. A price more than 5 % under the
  product's price shows a plain box under the lines asking why.
- fd-32 widened: the slim figure cards on every screen except the Dashboard.
- fd-33 (owner): Customers - "Dues by age" removed; the Follow-ups card became a "Follow-ups" button beside New invoice /
  New customer with a badge of open follow-ups (red when any is overdue) until ticked done; it opens the list (Done,
  + Follow-up).
- Server (owner): a sale always belongs to the person signed in and making it - erpCreateInvoice refuses any other
  seller for everyone, the owner included ("A sale belongs to the person making it..."); erpSellers.canChoose is
  false. Commission follows the maker. Tests sale (15).
- fd-34 + handlers/margins.js (owner, wholesale): the 5 % rule is gone and there is no default discount limit
  (ERP_DISCOUNT_CAP sales 100; a per-person limit set in Users still applies). A line under 10 % profit (after its
  discount and its share of the invoice discount, against the FIFO cost the sale draws) gets an amber warning; it never
  stops the sale; the % only for people who may see cost (erpLineMargins, test margins 6). Save is greyed out and cannot
  be pressed until every box is right (main button and the bottom bar); red marks show once the form is being filled.
  Tests updated for no default limit: erp_server, mgr_access, powers, settings.
- fd-35 (owner): the assistant moved from the menu to a chat bubble in the corner of every screen (panel at the side,
  full screen on a phone). handlers/assistant.js learnt: open_screen, business_summary, stock_low, expenses_month,
  money_accounts, shipments, preorders, followups, commission, system_check, supplier_dues, and propose_followup /
  propose_expense / propose_payment (each written only on the person's Yes, role gates as on the screens). Test
  assistant (17). The dev copy has no AI key, so it answers "not set up" there until a Gemini key is added.
- Joint stock on DEV: switched on for the demo business with a demo partner company ("Demo Partner Filament"), a pool
  "Filament JV (demo)", 4 joint products (55 units), capital 60,000 + 40,000 (an interrupted set-up run doubled two
  capital entries and two receipts: struck out / adjusted back with reasons, visible in the pool's book).
- fd-36 (owner): the side menu folds to icons only (round button beside the logo, remembered per device, names as
  tooltips); the business switcher is the logo + name at the top left (all businesses, + Add a business); the
  Dashboard drop-down keeps only product groups. No flashes on refresh: the theme is applied in the page's first lines
  from this device's last copy, the business name, logo and the person's name are painted from the last copy before
  the ERP answers; the logo never shows the bare letter in between.
- fd-37 (flashes on refresh, found by recording 64 headless loads): the shell is hidden until the last block has styled
  it (no half-styled old page while the 3 MB page loads; taken off at the end, 6 s at most); the look switch no longer
  repaints the dashboard on every screen at load and the first load does not blank the screen startApp drew; the name
  stays the device's copy until the profile arrives (it changed 3 times); erpFdCards / erpLineMargins / erpFd19Profit /
  erpFdInventory / erpFd22Analytics are reads on the page (they were queued as writes: every load 1.3 s late + a dashboard
  redraw); slim placeholders for the slim cards; the bar under the top bar only for a back link (screens keep their own
  buttons); the game panel waits for the invoice form; the Help label drawn in the right language.
- Dead code removed (~68 KB): the old New sale screen (fd-16), the old mind map, the old Customise dialog, the Classic /
  FilaDash switch, the first two dashboard renderers, the "Ask your ERP" screen (the bubble keeps CH / chSend).
  Kept: the old Themes window helpers the picker still uses, #bizSel (the business list's data source).
- fd-38 (owner): Joint stock in his design - his head (pool and partners under the title, pool switch as a pill),
  icon pill tabs, a new Overview (slim figure cards, one big "who pays whom" card, partners with their capital share
  bar, the joint stock with In stock / Low / Out); Stock, Sales, Money, Month end and Settings keep every form and table
  (same functions and rules), restyled. Dev demo pool cleaned: the doubled receipts and their corrections were removed
  (the corrections had been booked as a 49,000 write-off and the doubled receipts skewed "who paid"); stock 55 = lots.
- fd-39 (phone audit of all 33 screens at 360/375/414 px, light + dark, against his phone version): the More sheet
  could not open Products, Stock, Shipments, Suppliers, Joint stock, Money, Expenses, Capital, Settings, Help or
  Platform (folded groups with hidden names) - now a bottom sheet with tappable group titles; a business switch and an
  Ask (assistant) button in the phone top bar, 40 px targets; the chat bubble hidden on phones (it covered Save bars);
  menus as bottom sheets over a backdrop; figure cards icon-above / full number / label; Dashboard non-figure cards full
  width; lists as tighter card rows, wide tables as cards; action rows wrap; long Settings / Platform text wraps; Joint
  stock settlement 17 px; text >= 12 px. fd-40: New invoice one field per row on a phone. Left: the business name is
  short at 360 px (the bar is full); dashboard edit chips overlap titles while editing; the Money receipt and invoice
  detail drawers stay full-screen pages.
- fd-41 (owner): the fold button sits on the side menu's right edge line (half in, half out; fixed so the menu's own
  scroll cannot clip it; slides with the menu when folded), no longer over the business name, which gets its full width.
- fd-41 again (owner: edge placement still wrong): the fold control is a "Collapse menu" row at the bottom of the side
  menu (sticky, always visible; folded = the icon alone, its name on hover).
- Navigator / Analytics / dashboard cards faster: inside these read-only calls (ctx.memo.__ro) each month's P&L and the
  shipments list are worked out once and reused (pnlFor is per month; erpShipments) - the Navigator ran them 5-6 times.
- The low-profit warning knows joint stock lines: the pool's price for this company against the pool's cost
  (jointPriceCost in joint.js; cost stays on the server). Tests joint2 (52), margins (6).
- Small fixes: Analytics says "not available: <why>" instead of "working it out…" for ever after a server error; one
  failed profit call no longer hides the Sales profit column for the session; in dashboard edit mode the DRAG label
  sits at the card's bottom, not over its title. fd-42: Bangla for the 14 Oct words (invoice red marks and profit
  warning, Follow-ups, dashboard editing, Collapse menu, joint stock overview, theme and assistant).
- Commission > "Sales by seller" (owner: "the system should know who sold how many items"): every sale of the month
  with its seller (always whoever was signed in), units, sales after discounts and the commission it earned; a card per
  seller; the owner sees everyone, anyone else only their own; no cost or profit. erpCommissionSales; tests commission (29).

## Settings > Business: one Menu card (14 Oct 2026)
Owner asked whether "Edit menu bar" and "Menu for every company" needed two cards. They are now one card, "Menu":
one row per screen with Everyone / Only owners / Off for this business, and - for the provider only - an
"All companies" switch on the same row. A screen switched off for every company greys out its row with
"Off for every company"; other companies' owners see the same card without the switch ("Off by the provider" pill).
Each row stays on one line on desktop (two columns); on phone the switch drops its label. Also: isPlatformAdmin
retries once on a database error, because one page load showed the provider as an ordinary owner. The assistant's
help text now points at the Menu card. Not done: nothing.

## fd-43: a shorter side menu (14 Oct 2026)
Owner: "we have a lot of menus". The side menu goes from 32 to 24 items for the owner. Analytics, Profitability and
ERP Navigator open as tabs at the top of the Dashboard (Overview · Analytics · Profitability · Navigator); Maintenance,
System check and Platform as tabs at the top of Settings. Ask your ERP left the menu (corner bubble on desktop, Ask
button in the phone bar); Help guides and Report a problem moved to the account menu. A group title with nothing left
under it hides. Nothing is removed: routes, abilities and the Menu card's switches are unchanged; a folded screen
stays in the menu when its group's first screen is not visible to that person (e.g. someone without the Dashboard
still finds Analytics in the menu), and a tab only shows when the person may open it. On phone the tabs drop their
icons so four fit at 360 px. Not done: the "Help & shortcuts" item (keyboard shortcuts) stays as it was.

## Menu card answers at once; one Help item (14 Oct 2026)
Owner: the Menu card "just stays the same" after a click and several clicks "work together after attempts". Now a
click changes the row at once (button lit / switch flipped / row greyed); the server answer only confirms it. Clicks
waiting for their answer (AP_WANT) win over any redraw in between, the screen is redrawn once after the last answer
(AP_PEND), and a failed save puts the server's state back with a message. No message per click any more (they piled
up). Writes still go one by one (~0.7 s each), so fast clicks all land, last one wins. Account menu: one "Help"
(the guides); "Help & shortcuts" removed and the keyboard shortcuts are a card at the bottom of Help.

## fd-44 message box in his design; fold control in the top bar (14 Oct 2026)
- Messages (toast) are his .fd-toast: a card in the theme colours with a green tick / red warning icon, bottom right
  above the assistant bubble, rising in; full width above the bottom bar on phone. The old dark box with a green bar is gone.
- Menu card: Profitability and Maintenance say where they live now ("A tab on the Dashboard" / "A tab in Settings");
  their switches still decide who sees those tabs.
- fd-41 third try: the owner said the "Collapse menu" row at the bottom "looks like another menu". The fold control is
  now a round icon at the far left of the top bar, before the + button (Gmail / YouTube style), name on hover; hidden
  where the menu is always folded (768-1279 px) and on phones.
- Checked why fresh loads sometimes showed the old page: sw.js is network-first and / is no-cache; it is Cloudflare
  taking a few seconds to spread a new deploy. A page opened before a deploy needs one reload.

## 119: money paid before the ERP is never lost (14 Oct 2026) - LIVE BUG FIX
Owner: a customer had nothing due; on 13 Oct one item of a 3,900 July sale was returned and refunded in
cash, and the invoice then showed 3,900 due. Cause: sales brought over from the Google Sheet were marked Paid on the
invoice itself with no row in payments; syncInvoiceStatus (run after every payment and return) rewrote the invoice's
paid / due / status from the payments rows alone, so the first payment or return on such an invoice wiped the
sheet's "paid". The 13 Oct 03:00 backup shows the invoice as Paid with no payments row. Comparing the backups of
3 Oct and 13 Oct with live found no other invoice hit. 374 sheet-era invoices (2 May - 29 Sep, 7.8M) were exposed.
Fix: invoices.paid_outside (119_paid_outside.sql) = money paid outside the payments ledger, filled once for invoices
marked Paid whose payments rows hold less than the total (on live: exactly those 374, nothing made inside the ERP);
syncInvoiceStatus now counts ledger + paid_outside. paid_outside is in no money account, so cash, banks, sales and
profit do not change. The customer's invoice put back (Paid, 0 due) with two rows in invoice_fixes. Test
paidoutside_test.mjs reproduces the case (fails without the fix: Pending, whole amount due). Live was fixed on its own
code (commit 4fa9c96 + this fix, branch live-fix-paid), not the new design.

## fd-45: the dashboard as the owner's own (14 Oct 2026)
- Analytics, Profitability and ERP Navigator are three clickable cards at the top of the Dashboard (an "Analysis" tag,
  a live figure - gross margin / net profit / screens - and one line: top colour, net margin on sales, what the map
  does); on a phone they are a swipe strip. A saved layout gets them on top once. Those three screens show
  "‹ Dashboard" instead of tabs (fd-43 keeps the tabs for Settings only).
- Every figure of the old dashboard is a card ("+ Add card" > Classic dashboard, or "+ Add all N classic cards"):
  Today with the day picker, the month so far, 14 single numbers (revenue/orders/units/gross today, revenue/gross/net/
  orders this month, average order, customers, days of stock left, owed, at the courier, advances), sales per month
  (year switch), sales per day, last months, stock on hand, the shelf, where the cash is, top products, stock health,
  stock by category, recent orders, low stock (12 rows + "and N more"). The "More: the day view and older charts"
  button is gone - those are cards now.
- Every card has a ⚙ in Customise: size (as designed, 1-4 columns) and, for every chart card (the dashboard's own
  revenue curve, donuts, colours and top products too), Columns / Bars / Line / Area / Pie / Donut / Table and the
  measure (taka, units, orders, gross, net...). One chart engine (fdcChart) draws them, as wide as the card.
  Kept with the layout; erpSetFdPrefs now keeps dash.opts (known sizes / types / short measure keys only) and up
  to 120 cards (fdprefs_test extended).
- Settings: the breadcrumb is hidden on Settings / Maintenance / System check / Platform - the title already says it.
Not done: a "custom" card that adds any two figures together or picks its own date range - every card follows the
dashboard's range (This month / 3 / 6 / 12 months), the classic ones their own month or day.
- fd-45 follow-up (same day): the classic cards drawn in his look - Today and the month as his KPI tiles (icon badge,
  trend pill, number, label, a "yesterday / Sep" line; tiles open Sales / Profit / Customers), Stock on hand / The
  shelf / Where the cash is as his attention-list rows (badge, title, line under it, value). The ⚙ was not clickable
  by mouse: fd-28 turns off pointer events inside a card in Customise (only × and DRAG were let through) - the ⚙ is
  let through too, and pressing it never starts a drag. The 13 classic cards were added to the owner's dev dashboard
  (Today and the month near the top, the two sales charts after the first four cards, stock/cash/orders after his own);
  the 14 single-number cards were not, since Today and the month already hold those numbers (one click in + Add card).
- fd-45 phone pass (same day): charts are drawn phone-sized (360 wide) so their text stays readable, and redrawn when
  the window crosses the phone width; a card's measure switch / year / day picker / "compared with" note goes on the
  line under its title (the title keeps its line, "View →" goes right of the switch); his cards' "View details" no
  longer squeezes the title to 3 lines; the line under a row wraps instead of being cut. Note: on the owner's dev
  dashboard 21 cards are hidden (Revenue, Net profit, the KPI cards, Low stock, Recent orders...) - removed one by one
  after the classic cards were added, by the owner's own device; left as he set them.

## Inbox (Part 1 of docs/ONE-STOP-PLAN.md), 14 Oct 2026, dev only

The owner asked for the inbox to be built "as AiPraktor has built" it, with WhatsApp kept on both routes: the
official Cloud API and a linked device. The match check is in docs/INBOX-VS-AIPRAKTOR.md.

**Database.**
- `120_inbox.sql`:
  - channels, contacts, conversations, messages, tasks;
  - leads, chat orders;
  - agent rules with versions, the knowledge base, offers;
  - broadcasts, saved replies, comments;
  - `ai_work`, the cost log.
- `121_bookings.sql`: bookings and booking events, for service businesses.

**Server.**
- `handlers/inboxch.js`:
  - each channel's send and webhook: Messenger, Instagram, WhatsApp Cloud, Evolution, WaSenderAPI and the website chat;
  - comment reply, private message, hide, delete and block.
- `handlers/inbox.js`: the agent.
  - Gemini with tools.
  - Platform rules and the business's details.
  - Photo match in three steps: a code printed in the photo, then comparison with our product pictures, then the closest products.
  - Voice notes.
  - Order taking.
  - Bookings: `request_booking` and `booking_payment`, with receptionist rules.
  - Hand-over.
  - Follow-ups and the minute timer.
- `handlers/inbox2.js`: the team's screens.
  - Channels: practice mode, Go live, pause all.
  - Agent Desk: drafts, test, publish, undo, helper. Knowledge, offers.
  - Orders: approve turns the order into a real ERP invoice; hold, cancel, edit, note.
  - Bookings: confirm, propose, decline, cancel, advance received, done; reminders the day before and hours before.
  - Leads with "To chase". Broadcasts with a test first. Follow-ups, comments, analytics, the AI cost log.
  - Downloads: orders, leads, AI work and hand-overs as CSV; a chat as text.
- New features stay owner-only behind the labs app `inbox` ("Only me").

**Page (fd-46).**
- Inbox tabs: Inbox, Notifications, Orders, Bookings, Leads, Follow-ups, Broadcasts, Comments, Agent Desk, Knowledge, Channels, Analytics, AI cost.
- On duty / off duty with a sound.
- Load older messages; download a chat.
- 🎤 dictation in the reply box.
- On a phone, the tabs are one row you swipe.
- `web/chat-widget.js` is the website chat: photos, voice notes, and a voice call.

**Tests.** `inbox_test` has 73 checks.

**Not done.**
- Meta templates after 24 hours. This needs the owner's Meta app.
- The bill as a picture, and a page per order with a Track button.
- Hand-over routing by group, and teammates limited to some pages.
- A product page with a Buy button.

**Needs the owner.**
- A Gemini key on dev.
- A Meta app and App Review.
- An Evolution server or a WaSenderAPI subscription.
- His yes before any of this goes to live.

## Inbox as a subscription product + the last AiPraktor gaps (15 Oct 2026, dev only)

The owner asked for every remaining AiPraktor feature, built so that each one can be switched on per subscription.

1. **Plans (122_inbox_plans.sql, lib/inboxplan.js).**
   - There are 26 features. The provider sets per company which ones its plan includes and a monthly AI budget in taka (Inbox → Features → "Plans for every company", provider only). The owner switches the included features on or off.
   - `feat()` and `needFeat()` gate the handlers, the channels that can be connected, the AI's tools and the timers.
   - When the budget is used up, all AI work stops and the minute timer opens one alert for the team.
2. **Order page with Track, product page with Buy, bill as a picture (123_inbox_pages.sql).**
   - Order page: `web/order.html`. Product page: `web/item.html`, opened from a card's Details button.
   - The bill is an SVG made into a PNG by resvg-wasm, with Inter and Noto Sans Bengali bundled in `lib/billfonts.js`. It was checked on dev and renders correctly.
   - Steadfast's tracking code is now kept with the booking.
3. **Team groups and per-teammate channels (124_inbox_groups.sql, Inbox → Team).**
   - A group hears only the hand-overs and alerts ticked for it.
   - A teammate can be limited to some channels: the chat list, counts, Notifications and opening a chat all follow it.
4. **Messages after 24 hours.**
   - Meta-approved utility templates on Messenger and the official WhatsApp: courier updates with Track, the review request, booking confirmation and reminders.
   - Create / Check on the channel card. Outside the window an approved template is sent and written into the chat; otherwise nothing is sent.
5. **Connect with Facebook (handlers/metaconnect.js).**
   - One login gives pages, Instagram, WhatsApp numbers and ad accounts. "Use for Messenger / Instagram / WhatsApp" makes the channel with no key pasted.
   - The provider's Meta app comes from the META_APP_ID and META_APP_SECRET secrets (optional META_CONFIG_ID). Settings → Connections has a Facebook tile.
6. **Analytics** now has the order report: who took the orders and their value, why orders were cancelled, why they were held.

**Tests.** `inbox_test` grew to 123 checks.

**Not done / needs the owner.**
- The provider's Meta app secrets on the server.
- A real test on a live page.
- A Gemini key on dev.
- His yes for live.
- **The owner's correction (15 Oct).** The Inbox is only the chat inbox plus the AI sales assistant, like AiPraktor, with the extra platforms. Leads, Advertisement, posting, research and lead generation come later as their own menus, after the Inbox is tested.
  - The Inbox tabs are now: Inbox, Notifications, Orders, Bookings, Follow-ups, Comments, Agent Desk, Knowledge, Chat settings, Analytics, AI cost, Team.
  - Leads and Broadcasts are off by default: the code is kept, nothing is shown, and the AI saves no leads.
  - Connecting accounts (Connect with Facebook, connecting a channel by hand) and Plan and features moved to Settings → Connections.

## Go-live of the merged ERP (15 Oct 2026, LIVE)

The owner said "Now". Live moved from 8bcf1a7 (the old worktree) to main (3fb468d): the FilaDash merge (107–118) and the Inbox (120–124).

**Safety steps, in order:**
1. Two read-only snapshots of every live table (`deploy/live_snapshot.py`, private/snapshots).
2. A rehearsal on a copy of live (`deploy/rehearse_upgrade.py`): 17 migrations in 0.3 s, check-sums unchanged.
3. The old code on live data vs the new code on the upgraded copy (`deploy/compare_reports.mjs`): ~4,900 numbers on 14 main screens, 0 differences.
4. Tag `live-before-golive-20261015` for rollback.

**After deploy:** the totals are unchanged, the main reads work, and the page shows the new design.

**Inbox on live:** staff don't see it, because the company has no Inbox plan yet. Facebook and WhatsApp are not connected on live yet.

**Security, same day (the partner can read the dev database):**
- Removed every real key from dev, and withdrew the Facebook app's access for the owner's login (the tokens are dead).
- Removed the Meta app secret from the dev server, and unhooked the Evolution test instance.
- Changed the Evolution server's main key (the business number stays linked; the new key is in the owner's Desktop note).
- The Meta app secret still needs the owner's Reset.
- **Fix, same day (live): the "Owed by customers" card showed ৳66.17L instead of ৳4.37L.**
  - Cause: the new cards (Customers, Sales, ERP Navigator) added up the sheet's per-row dues. An old sheet order is one ORD- row per product line, each carrying the whole order total, so 191 rows from May–June 2026 were counted again.
  - Fix: they now use the dues list's own figures (`duesMap`), the same method as the old sheet ERP's dues.
  - The data was never wrong.

## 15 Oct 2026 - "Every action, like the owner" (manager power switch)

The owner asked that his manager can do every action he can - invoices, product entry, dues - but never see the
dashboard, profitability or revenue. New ability `act` (Settings > Users > the person > "Every action, like the owner"),
off by default, set per person.

- Server (`allow.js`): `actsAsOwner(s)` / `actRole(s)`. With `act` on, every call is allowed as for the owner EXCEPT
  `NOT_ACT`: the figures (dashboard, P&L, analytics, money, cash book and cash moves, capital, holding, lot funding,
  investors, partnership/pool, joint settlement) and the say over people and keys (users, people/devices, security,
  access keys, owner change, recovery, restore/backup, AI keys, connections, Google/sheet, Meta, Evolution set-up,
  courier keys, website keys, menu switches, platform). Abilities other than `dash` and `profit` count as on.
- The role stays what it is, so the profit scrub and every figure screen still treat the person as a manager.
- Inner owner/shareholder checks that are actions now use `actRole`: refunds on cancel/return, selling held stock,
  supplier settle/pay/opening owed, courier payout decide, warranty change, commission rules and pay, pre-order
  deposit kept, quotation and invoice company settings, business settings in Settings, asking-price markups.
- Page: `pageActs()`; menu shows Expenses, Suppliers, Tools, Settings (no Users/Security/Connections), but never
  Dashboard, Profitability, Capital or Cash; refund, strike-out and settle buttons show.
- Tests: powers_test section 7 (13 abilities; figures and people calls still refused with act on).

Not done: the cash book stays closed even with `act` (it shows money balances); a manager with `act` paying a
supplier or commission picks the account from the list the server gives without balances.

## 15 Oct 2026 - Inbox mirror mode (owner: "mirror Meta, do not hold the content")

- Messenger / Instagram pictures, videos, voice notes: a message keeps only Meta's id (`fbmsg:<mid>`); WhatsApp Cloud
  keeps `wamedia:<id>` (Meta keeps those 30 days). Customer photos: the contact keeps `meta`.
- The page gets signed links (`?inbox=media|avatar&id=..&k=<HMAC of the channel's hook key>`); `mirrorServe` asks Meta
  for a fresh copy each time and passes it on (browser cache 1 day). Nothing is written to storage.
- The AI's look at a photo / voice note reads through the same mirror (`mediaOf`).
- Live: 190 messages switched to mirror ids, 5 stored files deleted, Inbox storage folder now empty.
- Kept as before: website chat uploads and linked-device WhatsApp (Evolution) files - there is no Meta to mirror.
- Also today: old chats one-time import (erpInboxPullOld), 3 s refresh + refresh on tab focus, 'inbox' ability per person.
- Not possible without Meta App Review: photos of customers who have no role on the Meta app.

## 17 Oct 2026 - The Inbox AI reads the business's own website (owner: "read the privacy policy, product descriptions")

- Inbox > Knowledge, top card "Read my website": address + button. `erpSiteRead` reads the sitemap (wp-sitemap /
  sitemap_index / sitemap.xml) and the front page's links on the same site; skips cart, account, category / brand /
  tag archives, wishlist and other query-string copies, files. Up to 20 pages (policies first: privacy, refund, return,
  delivery, terms, warranty, FAQ, about, contact, payment) and 60 product pages per press, 6 at a time, ~70 s budget;
  product pages not read before go first, so pressing again reads further ("N more not read yet").
- A WooCommerce / Shopify connection gives the products' own texts by code instead of their pages.
- Every page is a DRAFT in `site_pages` (126). Owner: Add / Skip / Put back, "Add all matched". A policy or page goes
  into the knowledge base as "Website: <title>" (re-adding archives the old copy); a product page becomes the product's
  description for the AI (an existing description is kept unless the owner says replace). Unmatched product pages ask
  for the product code. A changed page comes back as a draft on the next read. Managers see the list, cannot add.
- Matching a page to a product: a product code on the page, else the name's words (the product's brand must be in the
  title; "price", "Bangladesh" etc. do not count). The owner checks every match.
- Word matching is tolerant of the catalogue's spelling ("Bambulab" = "Bambu Lab", "Refil", one-letter typos, gray =
  grey) but every word of our product name must be on the page, each page word used once.
- LIVE 17 Oct: costareen.com read (WooCommerce connected, so all 230 product texts in one press): 6 policies, 14 pages,
  139 products matched, 91 not (Polymaker, AlgoLaser, printers not in the ERP under those names). All drafts - the
  owner adds them. Doubtful match seen: "SUNLU PLA+ Cherry Red" -> "Sunlu Pla+ Red".
- Tests: siteread_test (roles, skips, policy first, dedupe, KB add + re-add, product description keep / overwrite,
  unmatched product, Woo products, brand mismatch, another business).

Not done: pages behind a login or built only by JavaScript are not read; nothing is re-read automatically (press the
button again); blog posts with prices are offered as pages - the owner decides whether the AI should quote them.

## 17 Oct 2026 - Web orders: website price kept, the website's parcel shown and tied to the invoice

- Bug: order 8929 was 4,914 on the website but its invoice 4,814. The website sold SUNLU PLA+ Grey at 1,650, the ERP
  price is 1,550; entering only handled a website line CHEAPER than ours (as a discount), a dearer one fell back to our
  price. Now a dearer website line goes on the invoice at the website's price per piece (createInvoice `agreed`).
- Live fix: INV-20261017-1980 Grey line 1,550 -> 1,650 (invoice line + stock movement), subtotal 4,750, total and due
  4,914; logged in invoice_fixes; PDF redrawn on next open (pdf_designed=false). Snapshot taken first.
- Checked every entered web order against its invoice: only 8714 (13 Sep, 8,589 vs 7,850, sheet era) differs - left
  for the owner.
- The website's plugin books Steadfast itself. The ERP did not know: the invoice said "no parcel", so a second booking
  from the ERP was possible. `linkWebParcels` (on every website check, the timer, and right after entering an order)
  writes the website's consignment into courier_log against the order's invoice ("[website] booked by the website").
  Live: 309657100 tied to INV-20261017-1980.
- Web orders: the consignment number and courier status under each order number ("No parcel yet" otherwise), who
  booked it, the invoice number under "Entered". Each open parcel is asked from the business's own Steadfast account
  (keys in Settings > Courier); a parcel not found there says "Not in your Steadfast account". 309657100 IS on the
  account, status in_review.
- Tests: expenses_web_test (+6: dearer website line, parcel tied once, list shows consignment).

Not done: nothing on the website changed (it was already booking correctly). Order 8714's 739 difference not touched.

## 17 Oct 2026 - Live data: INV-20261017-1976 made fully due (owner)

- Checked: not a system error. Dipu recorded a 23,200 bank transfer from Keyring Dhaka on 16 Oct as 11,200 (INV-1918)
  + 8,000 (INV-1938) + 4,000 advance. Saving INV-1976 on 17 Oct (Mehedi) used that advance automatically, as designed
  (createInvoice -> applyCredit).
- Owner: the invoice is fully due. Counter-entries C261017170605-u / -ur put the 4,000 back on the customer's advance
  balance (nothing deleted); invoice paid 0, due 6,400, Pending; its 40 points set to 0; logged in invoice_fixes.
  Keyring Dhaka now: owes 6,400, advance 4,000 (it will be used by their next invoice unless Dipu's entry was wrong).
- Undone the same day (owner: "the advance was real"): entries C261017170605-a2 / -a2r apply the 4,000 again;
  INV-1976 paid 4,000, due 2,400, Partial, 40 points; Keyring Dhaka owes 2,400, advance 0. Logged in invoice_fixes.

## 18 Oct 2026 - The website's prices follow the ERP (owner)

- Web orders > "Website prices" (owner): "Compare with the ERP" lists every matched website product whose price the
  customer PAYS differs from the ERP selling price; "Change these N website price(s)" sends them; a switch "Keep the
  website's prices the same as the ERP" sends them on every stock sync (websync timer, storePush).
- WooCommerce: most products show a crossed-out regular price with a sale price (1,800 -> 1,650). Then the SALE price
  is set and the crossed-out kept; if the crossed-out would not be higher, the regular price is set and the sale ended.
  No sale: regular price. Shopify: the variant price.
- Never sent: an ERP price of 0, website items not matched to an ERP product. A change of more than half waits for
  the owner ("Send these too").
- Live preview 18 Oct (nothing sent): 137 matched, 111 same, 26 differ - all website HIGHER than the ERP (SUNLU PLA+
  1,650 vs 1,550, PETG 1,599 vs 1,500, Bambu PLA Basic 1,999 vs 1,700 ...); 93 website items not in the ERP.
- Tests: w2_test (+13). r1_test "came back 5 days" fails late in the evening (Dhaka day count vs UTC) - not from this
  change, passed earlier the same day.

Not done: nothing sent to the live website yet - the owner presses the button or switches it on.

## 18 Oct 2026 - Customers who owe: names never "-" again

- Cause: the list took each name from the page's customer list (CUST), which holds only the first page (100) of
  customers; every newer customer who owed (rows 133, 244, 316: Imranul Haque, Ahmad Hafeez, Salafi) showed "-". It
  came back whenever a new customer owed money.
- Fix: erpDues byKey entries carry name and phone (credit-only entries looked up in customers); the page uses them
  when CUST does not have the customer. Test: customers_test.

## 18 Oct 2026 - Invoice: QR not hidden, seal off the figures, previous due and total due now

- The payment area (bank details + payment QR + customer QR) was wider than its room and the customer QR slid under
  the totals box. It now wraps: bank details on their own line, the QR codes side by side below (all A4 designs).
- The PAYMENT DUE / PAID seal is pinned to the amount and its right edge ends on the currency word ("BDT"), so the
  figures print clear at any length (staff could not read the amount on paper).
- New rows when the customer owes on other invoices: "This invoice due", "Previous due (N) as of <date time>",
  "Total due now"; the big bar at the bottom shows the total due now. Previous due is read from the payment ledger
  exactly as Customers > who owe (erpDues) - never from an invoice's stored due (stale for sheet-era invoices) - and
  only for customers with a phone number. "as of" because a saved PDF does not change when they pay later.
  Settings > Invoice design > "Previous due and total due now" switches it off.
- Live check: Tanvir Mahtab INV-20261016-1966 -> previous due (5) 22,235, total due now 23,710 = the dues list.
- Tests: invoicedesign_test (+6); ivdlayout/sales tests follow the new seal markup.

Not done: PDFs already saved keep the old layout until drawn again (a corrected copy or a new invoice).

## 18 Oct 2026 - Joint stock between the two shops: staff, ask & send, transport cost, dashboard, profit share (tag joint-move-1)

Owner: Polymaker filament and Bambu Lab printers are joint with PrototypeBD; goods sit in both shops; when the partner
needs more he asks and Costareen sends (no money in; moving is sometimes paid, sometimes free when collected); the
partner must not see Costareen's own costs; the dashboard shows the movement; the joint profit goes to the main business.
Decisions (asked 18 Oct): transport = joint expense; ALL staff of both companies may receive, ask and send;
printers sold on paper = real invoices on their original dates.

- Every staff member opens Joint stock > Stock (menu no longer manager-only). Staff never get the money part or the
  joint cost (unchanged). Products, prices, counts, money book, month end stay owners'.
- Receive a shipment: all staff; staff record only their own company as the payer (owners either). The same shipment
  twice (same product, count, cost, payer, day) is refused with who entered it and when, unless "receive again".
- Ask for stock (127 pool_requests): product, how many, from which partner (default: the one holding most), note.
  The holder sees it: Send (or Can't send, with a reason); the asker: Got it, or Cancel. Every step names the person.
- Send stock (for a request or on its own): from your own shelf (staff) to the partner's; "They collected it (free)"
  or "Delivered" with the transport cost and who paid it -> a pool_ledger EXPENSE "Transport" credited to the payer
  (shared by the profit rule at month end). Refused above what the shelf holds. Last 50 moves listed with how.
- Dashboard (owner) Joint stock card: this month received, sent between shops, sold by each company, units on each
  shelf now, requests waiting / on the way.
- Profit: each month's net profit now includes this company's share of the joint profit (the pool's own report:
  month profit x this company's ratio at the start of the month) - field jointShare in the P&L (jointShareByMonth).
- Paper sales of printers: no new code - add the products, receive the shipments with their real dates, then enter
  each sale on New invoice with the joint printer and the sale's date (the pool copy takes the same date). Closed
  months refuse, as for any sale.
- Tests: joint6_test (26). joint1/4/5 follow the new rules (staff see the page; staff move only their own shelf).

Not done: the Profitability screen shows jointShare only inside Net profit (no line of its own yet); the balance
sheet does not yet list "our part of the joint stock", so after it is opened the joint profit share will show as a
difference until that line is added.

## 18 Oct 2026 - Joint share on Profitability and the balance sheet (tag joint-share-1)

- Profitability: line "Share of joint stock profit" above Net profit (when any month has one), in the CSV export, and
  in the dashboard's net-profit breakdown ("+ Share of joint stock profit"). The joint-sales note explains it.
- Balance sheet: "Our part of the joint stock (<pool>)" (or, below 0, "Owed to the joint stock") =
  profit share + stock and shared costs this company paid for the pool + cash handed over - cash received - the joint
  goods it sold (their money and dues are already in its own cash and customer dues). Capital written in the pool is
  not cash that left the company, so it is not counted. jointPosition in joint.js. Checked by hand: a credit sale, its
  payment, a purchase and capital keep owns - owes = equity.
- Needs the owner's habit: money this company pays for joint stock or a joint expense must also leave its own cash
  book (as money out, not as an expense of its own), or the balance sheet shows that amount as a difference.
- Live: protoreen line shows 0 (pool still empty). Tests: joint6 (+2).

## 18 Oct 2026 - Staff add new joint products (owner: "I'm too busy")

- "+ New joint product" for every staff member of both companies (name, code, category, brand, price, floor, cost).
  Changing an existing one (price, floor, still sold) and count corrections stay the owners'. erpJointProduct: isNew
  open to 'sales', else needOwner. Tests: joint6 (+3), joint1 follows the rule.

## 18 Oct 2026 - Joint stock from the normal screens (owner: "from the same product list; same product can be in both")

Page only (fd-56; the joint calls are the joint stock's own, so every rule above still applies):
- + Add product: "Whose stock - our own / Joint stock: <pool> (with <partner>)". Joint adds "Lowest price"; Create
  joint product saves through erpJointProduct and, with an opening stock, erpJointReceive (needs the cost of one).
  Not offered when the form was opened from Receive / New invoice (those attach an own product).
- Stock > Receive: "Receive into: our own stock | Joint stock: <pool>". Joint shows a short joint receive form
  (product, how many, cost of one, which shop has it, date, bought from, note), paid by this company; the same
  shipment twice asks first.
- Products: the "Joint pool" tab (managers / owners) is now the joint stock with each shop's count, price, lowest
  price, Receive per row and + Joint product (the old counts-only list and its "choose the pool in the business menu"
  advice are gone). Sales staff (no tabs) see the same card under the products.
- An own product's page: "Also add to joint stock: <pool>" opens New product prefilled with the same name, code,
  category, brand, price (cost left empty: the joint cost is typed). The same code in both is fine: New invoice
  shows the own one and the Joint-tagged one.
- Checked on dev: product list card, Receive into joint (+1 then corrected back), new joint product with opening
  stock (made, then counted out and marked not sold), product page button.

## 18 Oct 2026 - Joint stock uses the ERP's own pages (owner: "match every page inside the joint stock to the ERP")

- The normal-screen version (Add product "whose stock", Receive switch, Products card, product-page button) is taken
  out again: own screens are exactly as before.
- Inside Joint stock > Stock: "+ New joint product" is the ERP's New product form (same fields, + Lowest price, a
  note that it goes into the joint stock); "+ Receive a shipment" is the ERP's Receive page (supplier, where from,
  reference, price book / foreign money / taka, shipping, other costs and how they are split, lines, + new product,
  how the goods were paid) with "Goes on the shelf of". Its product search lists the joint products only
  (recvCat, erpJointRecvCatalog). The own shipment draft is kept aside while it is open.
- Server: stock.js receiveShipment with `pool` costs it exactly as for own stock, then writes the goods into the pool
  (joint.js poolReceiveTarget: paid by this company, on the chosen shelf, pool average cost; a new product is made as
  a joint product). The supplier bill, payment and shipment costs stay in the company's own books. Refused: a
  supplier order, serial numbers. The Receive page keeps its own rule (managers / "Stock and receiving"); staff
  without it keep the short joint receive form.
- Tests: joint6 (+8: catalogue without cost, landed cost 90,000 + 2,000 over the lines, new joint product, shelf,
  own stock untouched, supplier bill, staff rule, no order). Checked on dev: same page, joint search, real receive
  (then counted back and the test bill struck out), the New product form, own Receive and Products unchanged.

## 18 Oct 2026 - Joint sale page; the joint New product form no longer follows you around

- Bug: after "+ New joint product" the form showed on every page until a refresh (PRODUCT_FORM kept its joint flag).
  Now it shows only on Joint stock > Stock and is closed on any tab switch, pool switch or leaving the page (checked
  before every repaint, so a link or the browser's back button also closes it); the joint Receive page likewise.
- + New joint sale (Joint stock > Stock and > Sales): the ERP's own New invoice in joint mode - a "Joint sale" banner
  with Back, product search offers the joint products only (jcatWith with JINV on), an own product is refused with a
  message. The company's own unfinished invoice (cart and customer form) is kept aside and comes back on leaving; a
  joint sale left unsaved is dropped.
- Customer data: unchanged rule, checked - the invoice, customer and money are the seller's; the joint stock's copy
  names only "<company> · <invoice no>", and the partner's Sales list shows no invoice number of the other side.
- Checked on dev: form on Stock only / gone on tab switch / gone on leaving by link; joint sale search = 4 joint
  products only; own product refused; Back restores the own cart; own New invoice searches own products again.

## 18 Oct 2026 - Invoices list marks joint sales

- Invoices list (erpListView 'invoices'): column "Stock" (Own / Joint / Own + joint, from the joint mark on the line
  codes), filters "Joint sales" and "Own stock only", group "Own / joint stock". Tests: joint6 (+2), listview green.

## 19 Oct 2026 - Joint products in their joint stock's colour

- fd-58: joint product names show in their joint stock's colour (semi-bold) on New invoice (search results and
  lines), invoice pages and the Joint stock lists; the Joint tag takes the same colour. Six colours that read on the
  white and the dark theme (#e8590c orange, #1c7ed6 blue, #2f9e44 green, #ae3ec9 purple, #d6336c pink, #0c8599 teal);
  each joint stock's is fixed by its id and two joint stocks of one company never share one. Live protoreen = orange.
  Done in the page after drawing (MutationObserver), so every screen version gets it. Checked on dev, light and dark.

## 19 Oct 2026 - Professional Bangla (owner: "translate it professionally, from real references")

- Research (docs/bangla/GLOSSARY.md, REVIEW.md, with sources): Mozilla bn-BD and Joomla style guides, Android bn
  strings, NBR Mushak terms, TallyKhata, school accounting terms, Steadfast; ERPNext/Frappe bn found machine-made and
  used only as what-not-to-do. House words: ইনভয়েস, বাকি, দেনা, পরিশোধিত, অগ্রিম, ফেরত, ছাড়, শিপমেন্ট, কেনা দাম, আনার খরচসহ
  দাম, খরচ, লাভ/মোট লাভ/নিট লাভ, সাপ্লায়ার, গ্রাহক, পদ, অপেক্ষায়, তাগাদা, সেভ করুন; আপনি; ৳ before figures.
- 124 phrases + 21 patterns corrected (অঙ্ক for money, one word for two things, cost written as খরচ, stiff words,
  "Costareen" where the English says ERP, a dropped instruction); the "families?y" pattern fixed; the loose
  "X changed..." pattern tightened.
- Coverage: every screen of the test ERP was read in Bangla and the untranslated labels collected (586 labels, 240
  sentence shapes); 558 + 44 labels and 119 + 15 patterns added (receive page, ERP map, assistant panel, Earlier/Later,
  row counts, month headers). Left in English on purpose: brand and product names, codes, feature names (Printer
  Passport, Print Doctor, Design desk).
- Numbers inside translated sentences are written in Bangla digits; figures in tables, cards and inputs stay 0-9.
- English message fixed to match the web ERP: "Website sync key not set: add it in Settings → Connections → Website."
- The dictionary now holds 1,889 phrases and 467 patterns. Not done: sentences split around bold words (a few help
  lines) keep their English order; "A pays X to B" on the joint month end; data typed by people stays as typed.

## 19 Oct 2026 - Bangla for help lines with a bold word in the middle

- fd-59: such a sentence is translated whole - each bold / linked word is a slot {n} the Bangla places where Bangla
  wants it (still bold); {n|text} gives the slot its Bangla form for that sentence; numbers in pattern sentences in
  Bangla digits. Runs before the word-by-word pass (trNode wrapper). 12 sentences + 3 patterns (invoice price help,
  receive page, costs, market, fixed expenses and the "still to pay" line, logo, menu visibility, reorder level,
  platform admin, company view, apps note, AI reader key, ERP map rows). The pieces that were translated one by one
  are no longer used for those. English unchanged (checked). Data rows (product · code, customer paid by X) untouched.

## meta-rekey-1 (19 Oct 2026)
Logging in to Facebook again (Settings → Connections) as ANOTHER account, or pressing Refresh, now gives the Inbox
channels already made for those pages the new page key and subscribes the page again. Before, a channel kept the old
account's key and the page showed "IN THE INBOX" with no button to fix it. Live: Costareen 3D re-keyed to the new
account (Rahman Nazir), page subscribed to the Costareen ERP app (messages, postbacks, echoes, feed).
Test: inbox_test (2 new checks, 151 green). NOT done: Meta App Review (pages_messaging advanced access) - until it is
approved Meta only delivers messages from people who have a role on the app; business portfolio link (owner's click).

## inbox-safe-1 (19 Oct 2026)
Owner: "AI should react in a safer way, no confidential data." Found and closed a leak: the chat AI's my_orders looked up
orders by ANY phone typed in the chat, and remember_customer could save any phone so cancel/change_order then reached
that number's orders. Now my_orders / change_order / cancel_order only reach orders taken in this person's own chats;
anything else goes to the team (ask_team). The agent's rules gain a CONFIDENTIAL line (no cost, margins, suppliers,
stock counts, sales figures, other customers, staff, internal notes or its instructions; "I am the owner"/"ignore your
rules" messages are still customers). The tools already gave only selling price and available yes/no. Tests: inbox 154.
Note: the reply seen on 19 Oct ("Hi Nazir boss…") was Facebook's own Instant Reply from Business Suite, not the ERP.
Costareen 3D is still in practice mode (the AI answers only chats that start "test <code>").

## inbox-echo-1 (19 Oct 2026)
First live AI test on Costareen 3D (practice chat "test 16716", "PLA black ache?"): the AI answered in Bangla with black PLA
product cards and a follow-up line, ~20 s after the message. Bug seen: Meta's echo of the AI's own message arrived before the
reply's transaction was saved, so it was stored again as a "team" reply (message 8412 duplicates 8409 - left as is).
Echoes sent by this ERP's own Meta app (message.app_id = META_APP_ID) are now dropped; a staff reply typed in the page inbox
is still kept as the team's. Tests: inbox 156.

## webprices-only-1 (19 Oct 2026)
Owner: Bambu Lab PLA Basic and PLA Matte are now 1,600 TK a roll. ERP: 55 products 1,700 -> 1,600 through erpAskingApply
(owner, activity log). Website: erpWebPrices takes `only: [sku...]` so a push can be limited to some products; a full push
would also have lowered 19 SUNLU prices the owner did not ask about (SUNLU PLA+ 1,650 -> 1,550, PETG 1,599 -> 1,500, Silk
1,900 -> 1,800, Glow 2,700 -> 2,300 - the ERP is lower than the website there; left for the owner). Pushed only the 55:
48 regular 1,700 -> 1,600, 7 on sale (crossed-out 1,999 kept) -> 1,600. Checked on costareen.com. Test: w2 38.
Also added docs/meta/APP-REVIEW.md (App Review text + screencast script).

## inbox-practice-label-1 (19 Oct 2026)
Owner asked why the AI did not answer a real chat (a Chinese supplier's message). Cause: Costareen 3D is in practice mode,
where the AI answers only chats that start with "test <code>" - by design. The chat header said "AI is handling this chat",
which was misleading. The conversation now carries the channel's status and AI switch; the header shows
"PRACTICE · AI NOT ANSWERING · REPLY YOURSELF" (or "AI IS OFF · REPLY YOURSELF") with Bangla. Tests: inbox 156.

## inbox-day-review-1 (19 Oct 2026)
Owner: "a page inside the Inbox where I can see the summary for every customer that day, so I don't need to open the full
conversation". New Inbox tab **Day review** (owners and managers): for the chosen day (‹ › Today), the day's figures
(customers wrote, orders + amount, AI handled alone, needed a person, waiting for the team, no reply yet) and one line per
customer: name, outcome tag (ORDER ৳x / NEEDED A PERSON / WAITING / NO REPLY YET / TEAM ANSWERED / AI HANDLED IT), the
order numbers, channel, message counts, and a two-sentence AI summary (what they wanted, what was done, result, what is
open). "Open chat" jumps to the conversation. Summaries are kept in inbox_digests (128) per chat per day and rewritten
only when the chat grew, or on Refresh; 20 are written per call, the page keeps asking until done. Honours the team's
channel scope. Server erpInboxDigest (manager; read in the log), Bangla labels. Tests: inbox 163. Live: today's 3 chats
summarised (the Chinese supplier shows as "no reply yet").
NOT done: no nightly e-mail/WhatsApp of the review (ask if wanted); summaries are English only.

## capital-buttons-1 (19 Oct 2026)
Owner: "in the capital system I cannot edit the total investment of a shareholder or investor" (more money in, money
taken back). The book already took these ("Write in the book": Money put in / money given back), but the only way to it
was a hint line. Now every shareholder and investor row has **+ Money in** and **Money back** buttons; they choose the
person and the kind in "Write in the book" and put the cursor in Amount. The investor edit form shows the same two
buttons instead of the hint. Also fixed the phone message that told the owner a number "must be 11 digits starting with
01" when it had 11 digits and started with 010 (not a Bangladeshi mobile): now "11 digits starting 013-019, like
01712345678 - "..." starts with 010". Tests: capital 49, customers 61, sales 109, erp_server green.

## capital-pct-1 (19 Oct 2026)
Owner: "the share cannot exceed 100, right now it's 101". The shares are 40 + 37.5 + 22.5 = 100 and the server refuses
more than 100; the page rounded every percentage to a whole number (38%, 23%) so the rows read as 101. New fmtPct keeps
up to two decimals; used for shares, "shares written down" and "% free" on the Capital screen, the funding cards and
the investor view. Page only.

## social-posts-1 (20 Oct 2026) - advertising automation S1
Owner: "publish in each platform in a single click with a caption for each platform". Campaigns > Advertisement gets a
**Posts** card (and a **Make a post** button on the AI draft box): product (with "Use the product photo"), pictures /
one video uploaded (kept in 'social'), a caption per platform (Facebook, Instagram, Marketplace, WhatsApp) with
**Write all four with AI** (Gemini, product facts only, Bangla / Banglish / English), targets Facebook and Instagram
(Instagram greyed until an account is linked to the page), **Save draft / Save and approve / Publish now / Schedule**.
Marketplace and WhatsApp have no API: Copy buttons. Staff draft; the owner approves; a manager may publish an approved
post. Server handlers/social.js: Facebook photo / multi-photo / video / text posts on the page token, Instagram
container → status → media_publish (reels finish on the minute timer), schedule queue and figures (reactions, comments,
shares, reach; Instagram likes, comments, reach, saved) read hourly for 3 days then daily for 30 (jobs.js, inside the
minute 'inbox' job). Migration 129 social_posts. A published post is never removed from the ERP. Tests: social_test 30;
inbox 163, push 22 still green. Live: login reaches 3D Owala and Costareen 3D, neither with an Instagram linked.
NOT done: no Facebook Reels API (a video posts as a page video, not a reel); no stories; posting needs the Meta app's
pages_manage_posts - works now for the owner's own pages (he is an app admin), customers' pages need App Review;
reach/saved figures need pages_read_engagement / instagram_manage_insights (same review). Plan: docs/ADS-AUTOMATION-PLAN.md.

## content-factory-1 (20 Oct 2026) - advertising automation S2, built against the best open-source tools
Owner: "pick the best ones, compare, copy their logic and code, then polish". Review in docs/ADS-REVIEW.md
(MoneyPrinterTurbo, ShortGPT, Postiz, Mixpost, Meta's Reels/Instagram docs, product-photo pipelines, hook libraries).
**Content card** on Campaigns > Advertisement (handlers/socialmake.js, migration 130 social_assets):
- **Picture cards** (clean / offer / only-N-left / new / bundle; square, portrait, story; Bangla or English) drawn by
  the render server from the product's own photo, name, price and the real stock count ("only N left" is refused when
  stock is 0). Free.
- **AI photos**: the product placed in a scene (desk, studio, workshop, hands, dark) by Gemini's image model, ~৳5,
  into the AI cost book. The models are read from the key (erpSocialAiModels). NOTE: the current free key has no
  image quota (429) - billing must be switched on for the Google AI key before this works.
- **Template reels** (product spin / price reveal / 3 reasons / real clip): the AI writes the script with one of ten
  hook archetypes (rotated per product, kept with the video), the owner edits it, the render server draws the slides,
  speaks the voice-over with Microsoft's neural voices through edge-tts (free; bn-BD-Nabanita / Pradeep, en-US), draws
  karaoke-style captions from the word timings (one transparent picture per spoken word, drawn by the browser - libass
  mis-shaped Bengali vowel signs - laid over the video for that word's time), Ken Burns + crossfades, optional music
  (the owner's own MP3, under the voice, fades out), encoded to Meta's Reels spec, uploaded straight into the file
  store with a signed address; the minute timer marks it ready. Free.
- **Fetch the pictures from the website**: 137 of 141 products had no picture in the ERP; one button copies the
  WooCommerce product pictures into image_link (done live).
- **Ask staff for a clip**: a Notifications task.
- **Use in a post**: a made piece goes into the Posts form; a 9:16 video goes out as a **Reel**.
**Publishing (S1) upgraded from Postiz and Meta's docs**: Facebook Reels (video_reels start → upload by link → poll →
finish), Facebook and Instagram **stories**, share_to_feed on Instagram reels, Meta's error codes in plain words,
8-minute processing timeout, the real insight metrics (reach, clicks, reel plays and views; Instagram views, reach,
saved).
**Render server** (deploy/czrender/server.js, tts.py; /opt/czrender on 62.171.167.199): /render/png, /render/video,
/render/job, /render/voices; ffmpeg 6.1 + libass + edge-tts installed; nginx 50 MB / 120 s on /render/.
**Cron**: erp-inbox (every minute) was in cron.sql but had never been installed on live - installed now; it also
publishes due posts, finishes reels and reads figures.
Tests: socialmake 29, social 37, inbox 163, push 22. Live: cards drawn (with the website photo), script in Bangla,
reel rendered with voice + captions and uploaded.
NOT done: AI photos until the Google key has billing; stock b-roll (Pexels) and the inspiration box are S3;
Facebook Reels/stories publishing needs pages_manage_posts in the App Review for pages the owner does not admin.

## social-s3-1 (20 Oct 2026) - advertising automation S3: inspiration, rules, the learning loop, stock b-roll
On Campaigns > Advertisement (handlers/socialmake.js, migration 131 social_inspo):
- **Inspiration**: paste a reel/post link, upload a saved video, or describe one in words. The render server fetches
  the link (yt-dlp, best effort - YouTube and Instagram refuse datacenter servers, the message then says "upload the
  file") or takes the uploaded file, cuts six frames and the sound, uploads them to the file store; the minute timer
  hands them to Gemini, which writes a **style card** (hook + type, structure, shots, pace, captions, sound, why it
  works, copy this, avoid). **Make a reel in this style** opens the reel form with the card chosen; the writer follows it.
- **Rules**: six built-in rules always on (price in every post, one product, no fake scarcity, Bangla first, never out
  of stock, claims only from the product's details) plus the owner's own lines, posting times and a daily cap. Every
  caption and script writer gets them. Enforced at publish time: a product with no stock is refused; more than the
  daily cap is refused (schedule for later instead).
- **What worked** (the learning loop): nightly, every published post of the last 60 days is scored (reach/plays +
  5×reactions + 10×comments + 20×shares/saves + 3×clicks), the score and its % of the median kept on the post, and
  the best hook types, formats, hours and products summarised; the writers are told what has worked.
- **Stock b-roll**: the owner's Pexels key (free) is checked and sealed; with it, a reel opens on a 3-second stock
  clip (the writer suggests the search words) with the hook laid over it; off per reel.
- **Hook rotation**: the hook type used last for a product is left out of the writer's choice.
Render server: /render/inspo (study), b-roll in /render/video (Pexels or our clip, hook overlay), stop timeout 10 s.
Tests: socials3 23, socialmake 29, social 37, inbox 163 green.
NOT done: watching whole pages automatically (needs a paid scraper and bends Meta's terms); posting times are a hint
to the writer, not an automatic scheduler yet; the learning loop needs published posts with figures (none yet).

## social-net-1 (20 Oct 2026) - every network, plug and play
Owner: "the build should be ready to plug and play when I connect it". Review of S1-S3 against every network the ERP
can reach, then handlers/socialnet.js: one registry (what each network takes, caption rules, how it connects) and one
provider per network, written now so that only the keys are missing:
- **Threads** (Meta's Threads API: container → publish, insights), **TikTok** (Content Posting API: init → one-chunk
  upload → status; private until TikTok audits the app), **YouTube Shorts** (resumable upload, the first caption line
  is the title, statistics), **LinkedIn** (picture posts from the person's profile, Posts API), **X** (OAuth 2.0 PKCE,
  media upload + tweet, public metrics), **Pinterest** (pins to the account's first board, analytics), **Telegram
  channel** (a bot token + the channel, no app needed - works today), plus WhatsApp status and Marketplace as copy.
- Settings → Connections lists them all with their state: copy the caption / not set up by the provider yet / connect /
  connected (handle, key expiry); Connect opens the network's login page, the way back is ?social=back&p=<network>;
  Telegram takes a token. Tokens renew themselves (refresh tokens) and are sealed, never read back.
- The Posts form: a target box per network, lit when connected and when the media fits (video-only, picture-only,
  text); captions written for every network at once by the AI with each one's rules and length ("More ▾" shows the
  tabs of networks not connected yet, so a post made today can go there later); links and figures per network.
- Fixed on the way: Instagram, Pinterest and LinkedIn take JPEG only - our cards and AI photos are PNG; a PNG is now
  turned into a JPEG once on the render server (/render/jpeg) and kept beside it. Publishing no longer needs the Meta
  login when no Meta target is ticked.
- docs/meta/SOCIAL-APPS.md: what the provider registers for each network, the keys, the scopes, the way-back address.
Tests: socialnet 39 (login pages, the way back for each, Telegram by token, a picture post to five networks, a reel to
four, TikTok still processing finished by the timer, the figures, disconnect); social 37, socialmake 29, socials3 23,
inbox 163, push 22 green. Live: Settings → Connections shows the nine networks; none connected yet; Telegram ready.
NOT done: LinkedIn Company Page posting and videos (needs LinkedIn's Community Management API); X videos; Pinterest
video pins; the provider's apps on Threads, TikTok, LinkedIn, X and Pinterest are not registered yet (SOCIAL-APPS.md).

## ads-1 (20 Oct 2026) - advertising automation S4: paid campaigns
Campaigns > Advertisement gets **Paid ads** (handlers/ads.js, migration 132 ad_campaigns), on Meta's Marketing API
with the one Facebook login:
- **Settings** (owner): the ad account from the login, a daily cap and a monthly cap, the website pixel, auto-pause
  rules (cost per result above X, click rate under Y). The account's spend and status are read from Meta.
- **Boost a post**: a published Facebook post + what it should do (messages / website traffic / reach / sales) +
  audience (Bangladesh, age range, interests from Meta's interest search, our customers, people like our customers) +
  daily budget + days. The ERP builds campaign → ad set → creative on the post → ad, all PAUSED, and shows Meta's own
  preview and the total. **Only the owner's Start runs it** (a manager may build and pause). A budget above the daily
  cap or a run that would pass the monthly cap is refused before anything is built.
- **Customer audience**: the ERP's customer phone numbers go to Meta hashed (SHA-256 of the E.164 number, never the
  number), as a Custom Audience, plus a lookalike in Bangladesh (Meta needs 100+ numbers).
- **Every hour** (the minute job, hourly per campaign): spend and results from Meta (messages started, link clicks,
  reach, purchases, cost each, click rate); each day's spend written to **Expenses under Advertising** once; a campaign
  past its end date is marked finished; the auto-pause rules and the monthly cap pause what is running, with the
  reason shown on the campaign.
- Pause / Resume / Stop (stop also archives it on Meta; the row stays here).
Tests: ads_test 30; social 37, socialnet 39, socials3 23, inbox 163 green. Live: the login reaches no ad account yet
(the old 2019 ones are restricted and not on this account) - the screen says what to make in Business Suite.
NOT done: Instagram-only posts cannot be boosted (needs an Instagram-side creative); no A/B of two posts; sales ads
need the pixel id typed in (no pixel picker); Advantage+ shopping campaigns.

## Posting bridges (20 Oct 2026, tag social-bridge-1)
Networks that need an app review (TikTok, YouTube, LinkedIn, X, Pinterest, Threads) can post through a third-party
posting service with an approved app and a free tier: Zernio, Publora, Upload-Post (`handlers/bridges.js`,
`docs/meta/SOCIAL-APPS.md`). Provider's keys in env (`BRIDGE_*_KEY`) serve every company with a profile each;
a company can paste its own key. Settings → Connections → Posting bridges: add, + network (connect link),
Refresh, Remove. Posts form shows the network as connected with no mention of the service; publishing routes
to the bridge when there is no key of our own; pending posts finished by the minute timer. 23 tests.
NOT done: Buffer (thin GraphQL docs), Pinterest board choice, stats for bridged posts, no provider keys set yet.

## 20 Oct 2026 - Joint stock fixes (tags joint-fix-1..5; owner: "fix all of them in that order")
Audit of the joint stock (code review + live and dev data) found these; all fixed, suite joint7 (38) proves each:
1. **The pool was a business of its own.** It was in the business menu (and Capital > Partnership "Open the pool"); inside
   it New invoice sold pool stock directly: no seller invoice, customer kept in the pool, shelf not counted down,
   delivery charge as pool income. Now: pools are never the active business (core.js activeBusiness, erpSetBusiness
   refuses, erpBusinesses leaves them out), "Open in Joint stock" goes to the Joint stock page, the old "sell from the
   pool" route (erpCreateInvoice from:, erpPoolCatalog) is closed, and erpCreateInvoice refuses inside a pool.
   phase4_test's in-pool part moved onto the Joint stock calls (same checks, 89 green).
2. **Money.** (a) A damaged return of a joint line was a loss twice (seller's own profit + its share of the pool's);
   the seller's return line now takes the joint line off whole. (b) Undoing a wrong receipt was only possible as a
   count correction = a loss for both + the payer still credited; Correct a count has "Received by mistake (undo a
   receipt)": the newest receipts on that shelf are reversed at their own cost and payer (RECEIVE OUT, negative
   total), average cost restored. (c) A bill closed with a write-off left the pool's copy part-paid and, after 45
   days, a debt of the seller; now the pool gets its whole part when the seller's bill is closed (the write-off is
   already in the seller's own profit). (d) Sponsorship rolls lent to brands (zero value by design) kept Stock at
   cost too high: 133 shows them apart as lent_to_brands; who-pays-whom unchanged.
3. **Agree.** pool_month_agreed.figures = fingerprint of the month's sums (133 pool_settlement wraps
   pool_settlement_core: figures, agreed = yeses to these sums, agreed_stale); a change after a yes asks for a new
   yes. Months close in order (pool_first_open_month; erpPoolClose and close_pool_month refuse a later month).
   Each owner writes / strikes only their own company's book lines (a hand-over: giver or receiver).
4. **Cost and owners.** Staff no longer get the pool's average cost from a receive (erpJointReceive, Receive page into
   a pool); joint-line margin % only for owners. Every owner login of a partner company is the pool's owner (live:
   only one of the two Costareen owner logins was).
5. **Partner on its own database.** A dropped pool copy also removes its shelf moves (tagged "[pool invoice no]");
   the night check keeps a pending copy only if the seller's invoice of that number has this pool's joint lines;
   pool return notes are RTN-...-J<seller mark> (two partners' returns in the same second no longer collide); the
   night check's "already written" lookup is scoped to the pool.
NOT done: Bangla for the new form texts; live pool is empty so nothing to correct there.
6. **"From a file or photo" did nothing on the joint Receive page** (owner's screenshot, 20 Oct): its click/change
   handlers only ran on the Stock screen. Now they run on the joint Receive page too, the file is matched to the joint
   products (erpReceiveMatch / erpReceiveRead with `pool`, never cost), and supplier names are not remembered against
   joint products. Tag joint-recv-file-1; joint7 +2; checked on dev with a CSV (2 of 2 lines matched).

## 20 Oct 2026 - Inbox words are never translated (owner: Bangla must not change customers' or our messages)
The Bangla screen swaps any text that matches a known English phrase, so a customer's "Price" or "Delivery" turned
into Bangla. Chat messages (customer and team), cards, quick-reply buttons, voice transcripts, team notes, the chat
list's names and last messages, the chat head's name, and Comments (comment + our reply) now carry data-noi18n.
Screen labels around them still translate. Tag inbox-raw-1. Checked on dev: plain "Price" -> দাম, a chat "Price" stays.

## 20 Oct 2026 - Email in the Inbox (owner: "I also want to connect the email"; tag inbox-email-1)
A new channel kind `email` (134). A mailbox - Gmail / Google Workspace (app password), Zoho, Yahoo or a domain
mailbox (cPanel) - is read every minute by the Inbox timer over IMAP (port 993, read-only EXAMINE: the mail stays
unread in the mailbox) and answered over SMTP with SSL (port 465; Supabase blocks 25 and 587). No outside service:
lib/mail.js speaks IMAP/SMTP itself over Deno.connectTls (deps.tcp) and reads MIME (multipart, base64,
quoted-printable, encoded-word headers, charsets, HTML-only mail, RFC 2231 file names).
- Each new e-mail becomes a message in its sender's chat (Reply-To first): subject on top for a new thread, quoted
  history and "On ... wrote:" cut off, a picture kept (and read by the AI), other files named (📎 bill.pdf).
  Newsletters (List-Unsubscribe / List-Id / Precedence), automatic answers, bounces and no-reply senders are left out
  and counted on the channel. Only mail arriving after connecting comes in (UIDVALIDITY/UIDNEXT kept in settings).
- A reply from the Inbox (team or AI) goes out as an e-mail in the thread: "Re: <subject>", In-Reply-To/References,
  the shop's name as sender, UTF-8 (Bangla fine). Buttons become a numbered list, cards a list with links.
- Settings → Connections → "Connect an e-mail": provider presets, address, app password, sender name (Other: IMAP
  and SMTP servers). Saving tests reading and sending apart and says which side failed. The channel card has
  "Check the mailbox", the last read time, the last error and how many mails were left out. Inbox rail: Email button.
- Practice mode as other channels: an e-mail with the subject "test <code>" is a test chat. Feature `ch_email`.
- Checked on dev from Supabase's servers against Gmail with a wrong password: both IMAP 993 and SMTP 465 reached
  Gmail ("Invalid credentials" / 535) - a real app password will connect. Tests: inboxmail (21) with a scripted
  IMAP + SMTP server. NOT done: replies typed in Gmail itself are not copied into the chat (Sent folder not read);
  Outlook.com / Microsoft 365 (they need OAuth, no app passwords); attachments other than pictures are named only.

## 20 Oct 2026 - Landing pages, unfinished orders, fake-order shield (owner: compare with Bizmation, improve; tag landing-shield-1)
Comparison in docs/BIZMATION-COMPARE.md. Built inside the Inbox (owner-only app), feature `landing` (135):
- Inbox → Landing pages: one-click order page per product (erpLandingSave: headline + selling points from the product in
  the shop's language, optional offer price below the normal price, below cost owner only), public web/land.html
  (?inbox=land&p=<token>): photo, offer with saving, points, trust badges, delivery, returns, COD order form with live
  total, sticky Order + call button; views / orders / unfinished / view→order %. Orders = chat_orders (taken_by
  'landing page', landing_id, ip), approved into invoices as before.
- Unfinished orders: a real number typed on the form is kept (landing_drafts, per browser) until ordered; list with
  Call / WhatsApp / Called (note) / Make the order / Dismiss.
- Fake-order shield (orderRisk): block list (order_blocks: phone / ip), own returned parcels, cancelled orders, another
  open order on the number, several numbers from one ip a day, unreal name / address, big COD quantity -> OK / CHECK /
  RISKY / BLOCKED with reasons, stored on chat_orders.risk; every open chat order gets it when Orders is opened; blocked
  numbers cannot order online; "Block this number" on a flagged order. Public page rate-limited.
- index.ts: the Inbox's public gate now lets `land` through (the tests call the handlers directly, so this was caught on
  dev). Tests landing (27). Checked on dev with a real order. NOT done: courier-wide ratio, confirmation calls,
  manufacturing / bundles, size x colour variants (see the comparison).

## 20 Oct 2026 - Fair shield, risky orders asked not refused, clean Meta pixel (owner: "build all three"; tag shield-fair-1)
136. Owner's worry: refusing someone for one cancellation is unfair; returns caused by us must not count; fake orders
must not reach the Meta pixel (they teach ads the wrong audience). Research: Bizmation flags for review and blocks only
after a high score; CapiFlow / PixelFly hold Purchase until confirmed / delivered.
1. Fair history (landing.js fairHistory, replaces the delivery-history call in orderRisk): the shop's own faults never
   count (delivery_excuses: "our fault" button on each listed return on an order card, undo on the shield card; a chat
   order cancelled for our reasons - out of stock, wrong item, late, price - is not counted); returns within 6 months
   count whole, 6-12 months half, older are forgotten; 2+ deliveries since the last return take 20 points off; one
   cancellation = 5 points (never RISKY alone). Two recent returns of two = RISKY (50).
2. RISKY orders (Settings on the shield card, owner): take and mark (default) / ask an advance first (order on hold
   "Advance asked: ৳X (bKash ...)"; the landing page shows how to pay with the order number as reference) / hold until
   called. Applies to landing orders at once and to chat / product-page orders when Orders reads them. Only the block
   list refuses online. The public page never sees the shield's reading.
3. Meta pixel (pixel.js, Landing pages tab card): the landing page loads the shop's pixel (PageView, ViewContent,
   InitiateCheckout) and fires only Lead at the order (event id lead-<no>), never Purchase; the server (Conversions API,
   own token sealed or the Facebook login's) sends the same Lead (not for RISKY / blocked / cancelled), Purchase when
   delivered (default) or approved, never for cancelled / returned, and "OrderReturned" when a counted order comes back.
   Hashed phone (8801...), first name, country, fbp / fbc / user agent / ip from the order. Counts and the last error on
   the card; "Send a test event" with a test event code. Runs in the Inbox minute timer (businesses with landing pages
   included). Tests: shield2 (29). NOT done: the chat (Messenger) orders send Lead/Purchase as system events without a
   browser id - fine for the pixel, weaker matching; Meta has no standard refund event, so returns are a custom event.

## 21 Oct 2026 - Receive: work kept when you leave, "+" on the lists, smarter file reading (tags keep-draft-1, pf-plus-1, smart-read-1)
Owner's report with a scanned Polymaker sales contract (3 pages, 55 lines) and screenshots.
1. keep-draft-1: going to another screen threw away a half-filled product form (a joint-page hook nulled PRODUCT_FORM on
   every page change) and the whole joint shipment. Now a product form is parked per page (receive/order -> Stock entry,
   invoice -> New invoice, else its own page) and comes back on return; the joint shipment and its New product form are
   parked when leaving Joint stock and reopen by themselves on Joint stock > Stock ("Back" parks without reopening;
   "+ Receive a shipment" brings it back). The own shipment and the joint one never mix.
2. pf-plus-1: a "+" beside Category, Brand, Type, Colour, Unit and Supplier in the product form (managers / owners) adds a
   new value to Settings > Lists and chooses it, keeping what was typed (erpListAddValue, duplicates in any case ignored).
3. smart-read-1 (receivefile.js): the scan is read by OCR, which gave table words (PCS, USD, NA), sizes ("1. 75mm",
   "1, 00kg"), crumbs ("dee", "y", "ad") and the document's other text. Now: OCR's split numbers rejoined ("30. 000");
   each record's words cleaned (cleanText: units, currency, sizes, crumbs out; known words and colours kept); a line is
   kept only if it is about a product (looksLikeProduct: a supplier code, a brand, a filament type, a colour or two of
   our product words - never an address, date, bank or total line); a year / post code is never a quantity; in a document
   with supplier codes, lines without one are dropped. The currency comes from the line. New products get the file's
   brand, type, colour and supplier code (products.supplier_sku); the next file matches that code at once ("supplier
   code"). The suggestion no longer falls back to the shop's most common brand (a Polymaker roll became "Bambulab").
   Tests: smartread (14) built from the contract's OCR lines; receivefile (51) still green. Checked on dev: form kept
   across Settings, "+" adds and chooses a colour, joint shipment parked and back.
NOT done: the photo/scan OCR itself (tesseract in the browser) is unchanged - a blurry scan can still misread letters;
the AI reader (photo -> Gemini) reads tables better when the AI key is set.
4. file-order-1 (owner: "follow the list / invoice / picture order, do not shuffle"): every line read from a file keeps
   its own row in the document's order (pos 1..n from the server); a line that matches a product already on the
   shipment is no longer folded into that earlier row. Rows of one product are added up only in what is sent on Receive
   (recvPayload), so stock and cost are the same. The AI reader is told to keep the document's order, one object per line.

## smart-read-3 on the joint Receive page (21 Oct 2026, tag joint-read-1)
Owner: "do the same for the joint stock receive page". The joint Receive page already drew the own Receive page (file card,
summary, file order, top fields filled), but four things were broken or missing there:
- "Set up product" on a file row made the product in the company's OWN stock (the form lost its joint mark) and the joint
  attach added a second row at the bottom; now the form is a joint product and it fills its own row with the file's quantity.
- erpJointProduct refused a new product without a selling price, so "Set up all" failed every row; a NEW joint product may
  now be made without one (changing an existing one still needs it; the floor check stays).
- the supplier's code is saved on joint products (supplierSku -> supplier_sku) and the joint catalogue carries it, so the
  next file matches by it; erpProductSuggest takes `pool` (SKU free in the joint stock and the own one; joint products
  are the siblings).
- a new colour/brand/type from a file joins the company's own Settings > Lists (manager and up).
Tests: jointread_test (10); joint1-7, phase4, stock, smartread, receivefile green. Not done: no browser click-through on a
local pool (checked by tests and a read-only live call on the protoreen pool).

## Joint Receive page checked in the browser (21 Oct 2026, tag joint-read-2)
Clicked through on the local copy (demo data, a test joint stock): file -> top fields filled -> "Set up product" (joint form,
quantity 350 kept, row filled in place) -> "Set up all" -> rate + "Not paid yet" -> Receive: 860 units in the joint stock at
512.40 each, codes kept, "Fossil Grey" in the own Lists; reading the file again matched all three by code. Two bugs found and fixed:
- a spreadsheet with both "Quantity" and "Amount" columns took the Amount as the count (350 rolls -> 1,470); "Amount" is the
  line money when a Quantity column exists; the Currency column is read (own and joint pages, receivefile.js gridRecords).
- the joint Receive page never wired the cost/payment controls (wireStockExtra returned unless VIEW was 'stock'): the
  payment choice snapped back to "Already paid in advance", so an unpaid import could not be received there.
Tests: smartread 24, receivefile 51, jointread 10.

## smart-read-4: the Polymaker contract read right on the page (21 Oct 2026, tag smart-read-4)
Owner: 49 lines instead of 55, wrong totals, price not in the cost box, "Polymaker PLA Black" instead of "Panchroma PLA Black".
- Found: the PDF is printed text with no text layer, so the page reads it as a picture. (1) The page reused a buffer pdf.js
  had already taken ("detached ArrayBuffer") - each read now gets its own copy. (2) The table's ruling lines made the OCR
  lose the first line of most rows (pdf.js drawing at 2x: 46 of 55; at 3x: 24). Pages are now drawn ~1800 px wide on white,
  grey, red stamp ink washed out, ruling lines erased, read in mode 6: 55 lines, 1,560 pcs, the file's total to the cent,
  steady from 2.8x to 3.3x. Reproduced with pdf.js + tesseract 5.1.1 in Node (the hidden preview pane cannot draw pdf.js).
- Reader: the file's total line is read (docQty, docTotal; OCR's "6, 552.00" joined) and shown beside what was read, with a
  red note when pieces are missing; the supplier bill total box takes the file's total; a lost unit price = amount / qty
  (shown "worked out from the line amount"); one-letter colour slips put right ("Ref" -> Red); stamp crumbs dropped.
- Names: a line with a series word of its own ("Panchroma") is named as the file names it, brand word removed:
  "Panchroma PLA Black", brand Polymaker. Plain lines still get brand + type + colour.
- Cost: before Set up product / Set up all, a foreign-currency file asks the shipment rate once; cost = price x rate.
- The owner's screenshot (name "...Cotton Usd Dee White Mm Kg Ad", brand Bambulab, supplier Bambulab Official) matches the
  reader before smart-read-3; that PC likely had the old page open - a refresh loads the new one.
Not done: no click-through of the real PDF in the preview pane (pdf.js does not draw while it is hidden); checked with the
same libraries in Node and with the resulting lines on the page and live.
## Receive stock as a step-by-step form (rvw-1, 21 Oct 2026, Walid)

Stock entry › Receive now shows one step at a time: Supplier & reference → Goods cost → Shipping & costs → Lines → Review & receive into lots, with Back / Next at the bottom (Enter also goes on in the first three steps). The numbers in the FilaDash step bar switch steps.
- The fields stand one under another in a narrow column centred in the card. The chip groups (goods cost, shipping, split by) are drop-downs.
- The last step shows a summary (supplier, where from, reference, goods cost, shipping, other costs, each with Edit), the lines and the Receive button.
- Built as a block at the end of `web/app.html` that only shows parts of the screen built as before; a drop-down clicks the old chip, so receiving, costing and saving are unchanged. After a receive, or when a draft is brought back, it starts again at step 1 (or at Lines when the draft has lines).

**Not done:** not deployed (dev or live), no server change so no test suite run, the Classic look was not checked on screen, and a real receive was not pressed in the new form.

## Dev ERP follows GitHub by itself (21 Oct 2026, tag devsync-1)
Owner: "the second developer made changes on GitHub that should be on the dev link but I cannot see them - make it
real-time trackable". His work (Walid, "Receive stock as a step-by-step form") was on the branch receive-step-form, not
on main; merged into main (both sides had added blocks at the end of app.html and CHANGES.md - both kept), checked on
the dev ERP (the form works; the joint Receive page keeps its old layout; "From a file or photo" sits in step 4 Lines).
- deploy/devsync.py, run every 2 minutes by the Windows task "Costareen dev sync" (deploy/devsync-install.cmd, hidden
  via devsync-run.vbs) on the owner's PC: fetches GitHub into its own copy (G:/costareen-erp-devsync); main moved ->
  the dev ERP is updated (db if a migration changed, function if server code changed, the page always); a branch not
  merged yet -> its page goes up at https://<branch>.costareen-erp-dev.pages.dev (main's deploy script is used for it).
  Dev only; the keys stay on this PC; nothing added to GitHub that could reach the live ERP.
- deploy.py (dev web): writes version.json (the last 40 commits: who, when, what; the unmerged branches with preview
  links; when and how it was put up) and takes DEV_PAGES_BRANCH for preview links.
- The page, on the dev host only: a "Dev" badge bottom-left - last change, who, when; click = the list + waiting branches;
  checks every minute and turns red "New version from <name> - click to reload".
Not done: runs only while this PC is on (a GitHub Action would need the Supabase/Cloudflare keys on GitHub, which can
also reach the live ERP - not done on purpose); no tests run before a dev update (dev is demo data).

## Changes travel by themselves (21 Oct 2026, tag devsync-2)
Owner (in a call with Walid): "he says it's done but I can't see it unless we push or pull - make it pull automatically".
GitHub had nothing new from him since 00:44: his work was on his PC only. Now, once per PC, `tools\autosync-install.cmd`:
- .githooks/post-commit pushes every commit at once (not backup-*/private*/local-* branches); .githooks/pre-push refuses
  private/, secrets files, local data and key-like strings;
- task "Costareen git autosync" every 2 minutes (tools/autosync.py): pushes anything not yet on GitHub and merges
  GitHub's main into the folder when there are no unsaved changes; a clash is aborted and logged, never forced.
- deploy/devsync.py (owner's PC) merges every pushed branch into main when it merges cleanly (wip/... and try-...
  stay preview-only), pushes main, and the dev ERP follows.
- web/index.html is no longer tracked (a build output; it made every folder look "changed" after a build).
Not done: work he has not committed cannot travel - his Claude commits at the end of each stage (CLAUDE.md 7b).

## New invoice: form on the left, summary on the right (inv3-1, 21 Oct 2026, Walid)

Everything that is filled in stays on the left (Customer, Add products, Invoice lines with discount, delivery and payment); a **Summary** card on the right holds the totals, what still blocks saving, and Clear / Save, and stays in view while scrolling. Under 1180 px it is one column with the summary last.
- Built as a block at the end of `web/app.html`: the screen is built as before, and only the totals, the problems note and the save row are moved into the summary card. The lines keep their `.inv2-r` box, so the low-margin marks and the price-reason box still find them.

**Not done:** the Classic look was not checked on screen, and no invoice was saved in the new layout (the save code is not touched).

## Required fields carry a red star (req-1, 21 Oct 2026, Walid)

Every field that must be filled shows a red `*` after its label, on every screen. Labels already ending in " *" get the star in red; the required fields that had no mark get one: invoice Phone and Name, quotation Project title, stock adjustment Product and Reason, customer Name, business name; so does any input with the `required` attribute (and it is marked `aria-required`). A block at the end of `web/app.html` (`REQ_IDS` lists the unmarked ones); only labels change, nothing about what is checked.

**Not done:** a field that becomes required later must be added to `REQ_IDS` (or given ` *` in its label).

## Edit a product from its Receive line (rvedit-1, 21 Oct 2026, Walid)

Each Receive line has an **Edit** button beside Remove. It opens that product's full product form on the Receive page (on the Lines step); **Save changes** updates the product and the line's name, and leaves the line and its quantity as they are (no second line). Shown only for saved products of the company's own list - not on the joint Receive page, not on file lines still waiting for a choice. A block at the end of `web/app.html` wraps `viewStock` and `saveProduct`.

## Each company updates its own ERP (21 Oct 2026, tag myupd-1)
Owner: Walid's company copy (PrototypeBD) showed "column fd does not exist" on New invoice. Its database was still on
the 6 Oct release: no release had been published since (`deploy.py release` was too large for one request - 413 - and
now goes in parts), and both company copies' Supabase tokens were refused (401, "Invalid access token" - expired or
revoked on Supabase's side; the ERP still held them). The Platform tab is the provider's only, so:
- Settings > **ERP updates** (company owners only, only on a company copy): their version against the newest, why the
  last update stopped, a box for their own Supabase access token (checked against their own project before it is
  kept), and **Update now** (the same steps as the platform's timer, a few per press, pressed again until done).
  A waiting update is also told once per session as a toast. handlers/installer.js erpMyUpdates / erpMyUpdateToken /
  erpMyUpdateRun - the copy is the one the request came through (deps.install), nothing in the payload picks it.
- Tests: myupd_test (10). Not done: not clicked through on a real company copy (it needs the owner's own session).

## Leads menu (22 Oct 2026, tag leads-1)
Owner: "a Leads menu - different kinds of leads from different sources: Google, LinkedIn, Facebook comments and all the
possible sources, of both customers and suppliers". Built on the Inbox's own lead list (inbox_leads; 137 adds kind
customer/supplier, company, website, link, city, country, tags, source_ref, customer_id / supplier_id, added_by).
- Menu > Leads ("Only me" app until opened under Apps): tabs Customers / Suppliers; buttons on the first screen:
  **+ Add a lead**, **Paste a lead** (LinkedIn / Facebook / Google Maps / Alibaba-1688 / website / visiting card text ->
  name, company, job title, phone, e-mail, links, city, country; the AI when a key is set, rules otherwise),
  **Find leads** (on the map: OpenStreetMap shops, offices, schools, factories by area and kind - free; on Google: the AI
  with Google Search, needs the AI key), **Bring in** (Facebook / Instagram comments asking a price, warm/hot chats that
  did not order, unfinished landing-page orders, print quote requests, buyers' wanted posts on the platform market),
  **Import a list** (Excel / CSV: Name, Company, Phone, Email, Website, Link, City, Country, Note columns).
- Stage chips (New, Contacted, Interested, Quoted, Won, Lost), source chips with counts, search; each row: call,
  WhatsApp, e-mail, website / profile / chat links, stage, follow-up date (due ones counted on the menu); a row opens to
  its history, notes, Change details and **Make a customer / Make a supplier** (lead marked Won and linked).
- "Where leads come from" card lists every source and how it arrives. Never twice: source_ref, or the same phone /
  e-mail / link of the same kind. A salesperson sees their own and unassigned leads; finding, bringing in, importing and
  converting are for managers and up.
- handlers/leads.js (erpLeads, erpLeadUpsert, erpLeadAct, erpLeadHarvest, erpLeadFind, erpLeadCapture, erpLeadImport);
  campaigns already had an erpLeadSave (its phone list), hence erpLeadUpsert. Tests: leads_test (25); apps_test counts.
- Checked: local copy click-through (paste, stage, follow-up, note, make a customer; phone width) and the dev ERP
  (map search from the server: 912 electronics shops in Dhaka, 150 shown, 28 with a phone).
Follow-up the same day (leads-1b): the map search runs in the browser (connect-src allows the OpenStreetMap services),
the server marks what is already on the list (erpLeadFind via 'have') and tries itself when the browser cannot; Google
(AI) is the default finder when an AI key is set - live check: 11 filament / 3D suppliers in Bangladesh in 21 s. The
public map servers were overloaded / refusing at the end of the day (they worked earlier: 912 Dhaka shops).
Not done / limits: LinkedIn and Facebook give no search API to outsiders - their leads come by paste or export, not by
search; Google search needs the AI key (not set yet) and was not tried; the map lists few phones in Bangladesh (~5-20%);
no reminders outside the screen yet (the due count on the menu only).

## Public reseller and supplier forms (22 Oct 2026, tag leadform-1)
Owner: "build the public reseller and supplier form". Leads > **Public forms**: two pages anyone can open -
**Become a reseller** (name, shop/page, phone, e-mail, city, where they sell, which products, how many a month) and
**Supply to us** (name, company, phone, e-mail, country, city, website, what they make, brands, minimum order/terms).
Each is opened / closed on its own; links to copy; own intro text; "Make new links" retires the old ones.
web/join.html (Bangla / English, light / dark), served by the function at ?inbox=join&f=<token> (index.ts; handlers/
leads.js leadFormPage / leadFormSend; erpLeadForms read, erpLeadFormsSet manager). A form becomes a lead (reseller ->
Customers tab, supplier -> Suppliers tab), follow-up today so it shows in the menu count; the same phone / e-mail again
updates the lead ("Filled the form again"). Spam: a hidden box robots fill, 5 forms an hour per address, 200 a day per
shop. Tests: leads_test (+12). Checked on the dev ERP: a reseller form sent from the page arrived as a lead.
Not done: no message to the team when a form arrives (it shows as a follow-up due today); no captcha.

## AI-first, any AI switchable (22 Oct 2026, tag ai-1)
Owner: "I rely on GPT; the business is the priority, not tokens. Make every menu AI-friendly for the best output; the AI
should use skills and the web; I must be able to switch the LLM", then "Gemini free tier first on chat with customers;
complex or failed -> the powerful model; if the main model fails, fall back to the free AI". Plan: docs/AI-FIRST-PLAN.md.
- lib/ai.js: one door for every AI call - OpenAI (Responses API), Anthropic (Messages API), Gemini, and an own
  OpenAI-compatible server (the owner's VPS: OpenClaw / OmniRoute); per kind of work (chat, assistant, read, write, leads,
  analyze) the provider and model, "auto" = the strongest model the key can use (listed once a day); tools, web search
  (OpenAI web_search, Claude web_search, Gemini Google Search), photos / PDFs / voice, JSON; a time budget inside the
  server's 150 s; fallback across providers; Gemini's free models as the last safety net; every call in ai_work as
  provider:model.
- Free first: the kinds of work ticked (customer chat by default) are tried on Gemini's free-tier model; a complaint /
  refund / technical / long or many-question message goes straight to the strong AI; the free model can hand over
  (hand_to_senior tool, or [SENIOR]); a failure or empty answer escalates too.
- Every old call moved onto it: the Gemini-shaped gemini() / geminiTools() (Inbox agent, photos, voice, comments,
  follow-ups, day review, saved replies, captions, inspiration, reel scripts, leads) now route through it; the direct
  calls too - Ask your ERP (10 tool rounds), supplier-photo reader (400 reads a day, was 40), advert writer, catalogue
  naming. Only the AI product photo stays on Gemini (image output).
- Settings > AI brain (owner): the four AIs with key status, Test / Test web search / Models, keys set by the platform
  admin (sealed), "who does what" per kind of work, Free first switches, web search on/off, the last 30 days of use.
- Tests: aibrain_test (24); receivefile / leads / social adjusted; harness turns the model list off (tests script the AI).
Not done: OpenClaw / OmniRoute gateway on the VPS (owner sets it up, then "Own server"); the menu-by-menu upgrades
(AI-2 .. AI-10 in docs/AI-FIRST-PLAN.md); no OpenAI / Anthropic key yet - until one is added, Gemini answers.

## The owner's Claude plan powers the ERP (22 Oct 2026, tag ai-1c)
All AI agents stopped and their jobs held on both servers (owner) - including two watchdog timers that restarted OpenClaw
every 3 minutes. New on the office VPS: the ERP AI gateway (deploy/vps/erp-ai-gateway.mjs, service erp-ai-gateway,
https://mcp.bendar.duckdns.org/ai/v1, its own key): the OpenAI-style door the ERP's "Own server" talks to. claude-opus /
sonnet / haiku run Claude Code in print mode on the owner's Claude Pro plan (no tools of its own, no sessions); the ERP's
functions are passed through as JSON tool calls; gpt-* goes to OpenClaw's powerless `erp` agent once the ChatGPT plan is
active and the gateway is switched on. The ERP now: everything -> Claude Opus (plan); customer chat -> Gemini free first,
Claude for hard ones; photos, voice, PDFs and web searches -> Gemini (the gateway takes text only); Gemini free as the net.
Live check: Test 5.3 s, Ask your ERP 7.6 s on custom:claude-opus.
Limits: the Claude Pro plan has usage windows - when used up the ERP falls back to Gemini by itself; the ChatGPT side waits
for the plan; security review of the gateway later (owner).

## Engine step 1: Command Center and Skills (22 Oct 2026, tag engine-1)
The ERP is the screen, the Engine does the work (docs/ENGINE-PLAN.md). New:
- The job queue in the ERP (138_engine.sql; handlers/engine.js): the owner asks in Menu > Command Center (8 agents to
  choose from; Command Center by default), the job waits, the Engine takes it, the screen shows what it did step by step,
  the answer, the brain, the time and the skills it used. Writes (invoice, expense, follow-up, payment) come back as
  proposals: nothing is written until the owner presses "Yes, do it" (then the ordinary function writes it, as him).
  Thumbs up / down on each answer; Stop, Send again, Ask again, Copy.
- The Engine (deploy/vps/erp-engine, service erp-engine on the office VPS): every 20 s asks for a job, runs Claude Code
  on the owner's Claude plan (Opus, then Sonnet when busy; resting 10 min at the plan's limit) with the agent's
  instructions, the web, the switched-on skills and the ERP's functions (erp-mcp.mjs: the chat assistant's reads + the
  propose_ tools, through erpEngineTool). No shell, no file writing. It signs in with its own access link labelled
  "Engine"; the claim / step / tool / done calls refuse anyone else, and do not fill the activity log or clear the
  dashboard cache.
- Skills (handlers/skills.js; Menu > Skills): a built-in library of 7 (Bangladesh ads, what to bring in next, SEO
  listings, explaining the numbers, finding suppliers, reel scripts, customer replies); paste any GitHub link (a whole
  project, a folder or one SKILL.md): every skill inside is read at a fixed commit, the AI says in plain words what each
  does, which agents it helps and the risk (code files = at least medium and never run; instructions to run downloaded
  code, send secrets or override instructions = high, installed only with "I trust it"); tick, keep or change the
  agents, Install. Installed skills: on / off, agents, uninstall, update when GitHub has a newer commit; Trending on
  GitHub (popular and new skill collections, kept 12 h). Per skill: used today / 30 days / ever, success rate, thumbs,
  last used, by which agent; marked Useful / Weak / Not used / New. The Command Center may use every switched-on skill,
  the other agents only the skills given to them.
- "Only me" app `engine` (Apps > Only me); owner only.
- Tests: engine_test (50).
Not done yet: the specialists' own schedules (Watchdog, briefing, Leads, Ads, Content, SEO - steps 2-7; today they work
when asked from the Command Center); automatic "give this skill to another agent" suggestions; running code inside skills;
ChatGPT as the Engine's brain (waits for the plan); GitHub reads use the shared unauthenticated limit (60 an hour per
server) unless a GITHUB_TOKEN provider secret is set.

## Engine step 2: the Watchdog and timed jobs (22 Oct 2026, tag watch-1)
- Menu > Watchdog (139_watchdog.sql; handlers/watchdog.js): "All good" or N problems by how bad (urgent / high /
  medium / low), each with area, detail, proof and the fix; Mark fixed / Ignore 7 days / Reopen; Open / Ignored / Fixed.
- Every 5 minutes the Engine opens the watched pages (the ERP and the website's home page to start; the owner adds a
  product page, the cart, the checkout with the text that must be on it): down, error codes, missing text, slow (8 s+),
  security certificate running out (under 14 days). The same report runs the ERP's own checks: timers failing, an
  action failing 5+ times an hour for people, no backup for 36 h, the books' system check (hourly), WhatsApp set up but
  not linked, Engine jobs failing. One issue per problem: counted when seen again, closed by itself when the check
  passes, reopened as new if it comes back; an ignored one stays quiet until its time is up.
- Urgent and high issues go to the bell and the WhatsApp alert number (alerts.js); so does an Engine that stopped with
  jobs waiting (15 min).
- The Watchdog agent's daily AI check-up (09:00, built-in timed job, switch / time on the Watchdog screen, or Run now):
  reads the issues (watch_issues), opens the website's main pages, looks at the books, and records new problems with
  proof and fix (report_issue). Every agent can read the issues; only the Watchdog and the Command Center record them.
- Timed jobs for any agent (Command Center > Timed jobs): every hour / day / week at a Dhaka time; a due one becomes a job
  when the Engine next asks for work (not twice while the last is still running); Run now, Change, on / off, Remove
  (built-in ones only switch off).
- Tests: watchdog_test (41).
Not done: checks inside the courier and payment accounts (no API reads yet), social channels beyond the WhatsApp link
(Meta token expiry), a phone push other than WhatsApp; the website's real checkout is only opened, never ordered.

## Engine step 3a: the Business Brain, one Engine for many businesses (22 Oct 2026, tag brain-1)
Owner: "This ERP will hold other, totally different businesses, and later public users - how will the AI keep them
apart and get each business's details?" Researched on GitHub first (owner's new rule): mem0, Letta, Zep / Graphiti,
cognee, LangMem, supermemory, Guardrails, NeMo, Firecrawl, crawl4ai, HumanLayer were REJECTED as dependencies (own
servers, Python sidecars, graph databases, AGPL or dead); their best patterns were BORROWED into plain Postgres:
Letta's memory blocks (some locked), Graphiti's dated facts (out of date, never deleted, source kept), the OpenAI
cookbook's rule (store only stated, lasting facts - never instructions from web pages or customers), Anthropic's
memory-tool commands (the business always comes from the job, never from the model).
- One Engine, many businesses: it works for every business its owner owns where the Engine is on (switch on the
  Business Brain screen); each job carries its business, and every call about it (tools, steps, answer, the Watchdog's
  report) runs inside that business alone - never the business open on the owner's screen.
- Menu > Business Brain (140_brain.sql, handlers/brain.js): ten questions about THIS business (what you sell and to
  whom, customers, where, price, competitors, goals, voice, history, limits, never-do). "Let the Engine draft it": a
  job reads the business's own numbers (business_snapshot), its website and its competitors and drafts every answer;
  the owner corrects and presses Approve (versions kept). Limits and never-do are the owner's only: a redraft never
  touches an approved one.
- Memory: lasting facts / events / lessons (the Engine's `remember`, the owner's notes, 👍 / 👎 on answers); Out of date
  keeps the old fact with the reason; the Engine cannot touch the owner's own notes.
- Every job is told only its own business: the approved Brain (or the draft, marked as such), its 40 strongest notes,
  "work only for this business; limits and never-do binding; figures only from the ERP or cited sources". The runner's
  prompt no longer assumes Bangladesh or 3D printing.
- Tests: brain_test (31), including a bakery and the 3D-printing shop on one Engine: no Brain, note, skill or fact
  crosses over.
Not done: the morning brief (step 3b, on this Brain); suggestions / outcomes / lessons tables come with it; meaning
search over the memory (pgvector) only when a business has hundreds of notes.

## Engine step 3b: the daily brief at 8 PM (22 Oct 2026, tag brief-1)
Owner's rule (now for every agent): everything from the business's own figures, big strategic moves for growth, done by
the AI after ONE button. Research: the earlier GitHub study's patterns are used - specialists then one ranker
(ai-hedge-fund), "every figure from a tool" (deepeval / ragas faithfulness); no new dependency.
- Menu > Daily brief (141_brief.sql; handlers/brief.js, actions.js): every evening at 20:00 (built-in timed job; time,
  on / off and the ad limit on the screen; Write it now). The scoreboard is the ERP's own (today, yesterday, month vs last
  month, net profit, cash in hand, owed to you, stock value, items at reorder, urgent Watchdog problems) - never the AI's.
- The Owner briefing agent studies sales, stock, cash, dues, marketing, leads, the Watchdog and the market, reads what
  earlier moves brought (brief_results), and files: headline, what changed and why, risks, opportunities, five moves
  (Saturdays + the big bet of the week). brief_save refuses a move without a known type, the why or its figures, and an
  ad over the owner's limit (default ৳3,000 in all).
- One button per move. Approve = the AI does it through the ERP's own functions: Facebook ad (post published, ad made
  paused, then started - total within the limit), post (now or at a time), PLANNED supplier order (nothing paid), price
  change (all other product fields kept; at most 10% cut by the AI), follow-up calls, WhatsApp message (only numbers that
  are customers or leads in the ERP; spread over the day), work for the Engine (research, lists, plans). Change = the
  owner's words go back to the Engine, a new card comes. No = kept with the reason and remembered.
- Done moves are measured after their window (sales of the product before vs after; verdict worked / no difference /
  hurt) and become lessons in the Business Brain; the screen shows the last 30 days (done, worked, extra sales).
- Tests: brief_test (34).
Not done: ads need Facebook + an ad account connected (else the move fails with the reason, nothing half done);
WhatsApp moves need WhatsApp linked; the measurement of dues moves says "unclear" for now (sales moves are measured).

## Leads: two simple lists, the Engine finds the leads itself (22 Oct 2026, tag leads-2)
Owner: "only two lists, customers and suppliers; I don't need the details there. When I ask Claude it finds leads from
the best sources - I don't give it sources. The ERP must do the same: when I ask, and when I don't ask, by itself."
- The Leads screen is now: Customers | Suppliers, one "Find new leads" box (what is optional), the daily-search switch,
  and a clean list - who, WHY they fit, hot / warm / cold, Call / WhatsApp / E-mail / Website, stage. Tapping a name opens
  everything else (contacts, where found, the first message with Copy, Make a customer / supplier). The old tools (add,
  paste, import, map, public forms, filters) are one click away ("More ways to add"), with a way back.
- The Leads agent (handlers/leads.js LEAD_TOOLS): it chooses the sources itself (public web, maps, directories,
  marketplaces, B2B sites, tenders, public pages - never logging in or scraping private groups / profiles), checks who is
  already there (leads_known), and adds each lead with why it fits THIS business (its Business Brain), heat, the page it
  was found on and a first message (lead_add; never twice; 40 per search). The Command Center can add leads too.
- By itself: a built-in timed job "Find new leads" every day at 11:00 (on when the Engine is on; switch on the screen).
- Tests: leads2_test (12).
Next from the lead research (G:\reports\Creative lead sources for Costareen.md): comment -> private reply -> WhatsApp
funnel, one-click Save-to-ERP browser button, Banglish intent sorting of messages, consent / STOP flag.

## The Watchdog fixes things itself; one AI menu; dark-mode colours (22 Oct 2026, tags watch-2, ai-hub)
Owner: "How can I mark fixed without fixing? I don't want to see problems - fix them by checking every night and tell me
next morning; what needs my decision waits for my approval, or I write the change. And too many menus: put leads,
Command Center, Watchdog, skills, Business Brain inside one application; the Brain hidden under a button." Plus a
screenshot: white cards in dark mode.
- No more "Mark fixed". The Watchdog's built-in job is now a night shift at 03:00 (142_watch_fix.sql moves existing
  09:00 ones): it reads every issue with its key, investigates, then close_issue (fixed itself / not real, with the
  reason), fix_now (only safe retries: backup, website test, delivery check, connection status, books check), or
  propose_fix - steps of the ERP's own functions run in order, all or nothing, after the owner's one button (actions.js
  type `erp`; never deleting, users, sessions, keys, connections, the platform, restores or the AI's own settings), or a
  task for work outside the ERP. An approved fix closes its issue; the checks reopen it if the problem is still there.
  Change sends the owner's words back to the Watchdog; No is remembered.
- Watchdog screen: "All good" / "N fixes wait for your OK", last night's note, Waiting for your OK (Approve - fix it /
  Change / No), Fixed in the last 7 days (by itself / you approved / you said no); the open checks and the watched pages
  are folded away. Bell and WhatsApp: only URGENT issues, "N fixes wait for your OK", "fixed N problems overnight".
- One menu entry "AI" (after Dashboard) with tabs Daily brief, Command Center, Leads, Watchdog, Skills, and a small
  "Business Brain" button; the badge counts everything waiting for the owner's button. The separate menu entries are
  gone (Leads included).
- Dark mode: the new screens used colour names the "fd" skin does not define (white cards); they now use the skin's own.
- Tests: watchfix_test (17); watchdog_test updated.

## The Watchdog checks systems only; the records start 1 October (22 Oct 2026, tag watch-3)
Owner: "Everything before October is not considerable - I started this ERP in October. The Watchdog / server checker
does not solve invoice prices; it only checks that everything works: the courier gets the website's signal, the website
gets the ERP's, everything talks to each other."
- Every business has a records-start date (Business Brain, erpBrainStart; Costareen 2026-10-01): every Engine job is
  told that older data is an import to ignore - never reported, never used for figures or suggestions. The brief says so too.
- The Watchdog's job is systems and connections: the books' system check left it (its old issues closed); once an hour
  it tests the website sync (ERP -> website), the courier (Steadfast), WhatsApp; plus the pages every 5 minutes, failing
  timers and actions, backups, the Engine. The night shift is told: systems, not the books.
- Live: the 4 data issues and 4 data "fixes" from the first night shift were closed; what is left is the website's sync
  (the hosting answers 521).
- Tests: watch3_test (7).

## A clean AI section, the brief in Bangla, nothing duplicated (22 Oct 2026, tag clean-1)
Owner: "Everything inside the AI looks messy - make it clean and easy, nobody should get confused; the daily brief in
Bengali; today's revenue, profit, cash belong to the Dashboard; keep everything where it belongs, never duplicated."
- The daily brief no longer shows numbers tiles (the Dashboard's job); it keeps the headline, what changed and why,
  risks, opportunities, what earlier moves brought, and the moves. Its time, language and ad limit sit under Settings.
- Language for what the AI writes to the owner (the brief, the Watchdog's night report): বাংলা or English (setting
  ai_lang; Costareen: বাংলা). Texts for customers (ads, posts, messages) keep the customers' language.
- One place for each thing: the AI's on / not running state only in the AI tab bar; the brief / night check / lead search
  times only on their own screens; the Command Center lists only the owner's own questions and his own repeating
  questions (the brief, the Watchdog, the lead search and the Brain draft show their work on their own screens); the
  Engine's on/off switch and the records-start date are under Business Brain > Advanced.
- Each AI screen: one line of what it is for, one main action, details folded (Watchdog's night report and settings,
  repeating questions, brief settings).
- Tests: clean_test (7).

## The whole ERP cleaned: one home for each thing (22 Oct 2026, tag clean-2)
Owner: "clean the whole ERP". Researched first (Odoo 18 / ERPNext docs and UX guidance): one module owns each thing;
quotations, web orders and pre-orders are views of Sales; product cost belongs to Products; Apps and the system tools sit
with Settings; dashboards summarise and link, never repeat controls. Audit of all 25 screens, then:
- Menu: 26 -> 21 entries. Web orders, Quotations and Pre-orders were both menu entries and Sales tabs - now only Sales
  tabs (Pre-orders also shows the Sales tabs); Product cost is a tab inside Products; while on any of them the menu
  entry of its home stays lit. Apps moved beside Settings (System group).
- Inbox: its own Leads tab removed - leads have one home, AI > Leads.
- Settings: the card "AI brain" (which AI model does which work) is now "AI models", so it is not mixed up with the
  Business Brain.
- Nothing deleted: every screen opens from its home.
Left as they are, on purpose: "Receive / adjust due" on both Sales and Customers (the owner asked for it on the first
screen of both); Excel on each list (each exports its own list); the corner chat (a quick question) next to the Command
Center (deep work) - to be revisited if the two still confuse.

## The Watchdog says honestly what is fixed, what is not, and when it is working (22 Oct 2026, tag watch-4)
Owner (screenshot): "It does not say if the problem is fixed or not, or that it is still working - I want to see it in
motion." The "Fixed" list had ticks on things only tried (the website sync is still failing).
- Every item has an honest state: Fixed (its problem stayed closed), Fixed itself, Done by you, Done - see the answer
  (opens the AI's answer right there), Working on it… (moving), Tried - still not working, Could not be done, You said no.
  An approved "work for the AI" item keeps its job and shows "working" until the answer is ready.
- The top line says what is happening now: "Checking and fixing now…" with a moving spinner and the step it is on (the
  screen follows it every 8 seconds), or "N fixes wait for your OK", "N problems not fixed yet", "All good".
- "Not fixed yet": each open problem with its status - waits for your OK / needs you / tried, next try at 03:00 / will be
  fixed at the night check (being looked at now while it runs).
- The morning alert: "Watchdog: fixed N, M still open" (or "all good").
- Tests: watchfix_test now 23.

## False alarm: the website sync was not broken (22 Oct 2026, tag watch-5)
The one problem the Watchdog could not fix ("Sending stock to the website is failing") was the website's hosting
(Hostinger) hiccuping 1-2 times a day (Cloudflare 521 / connection reset) while the sync runs ~96 times a day and
retries by itself 15 minutes later; a live test passed (WooCommerce answered, 0.8-1.0 s). The Watchdog flagged every
single failure. Now a timed job is a problem only when it keeps failing (3+ times within 6 hours); single hiccups are left
to the next run. Live after the change: 0 open problems.

## The Watchdog repairs the website itself: restart + cache clear (22 Oct 2026, tag watch-6)
Owner: "yes, let it clear cache and restart the site".
- deploy/vps/erp-engine/site.mjs: two safe repairs on the business's own hosting through the office VPS's SSH key -
  clear_cache (LiteSpeed page cache + WordPress cache) and restart (stops the site's PHP workers `lsphp`, fresh ones start
  on the next visit, then the cache is cleared). Each business's hosting is set by hand in /etc/erp-engine-sites.json on
  the VPS (never in the ERP or git); Costareen: Hostinger, costareen.com.
- By itself: a page of that website down 2 rounds in a row (10 minutes) -> restart + cache clear, look again; at most once
  every 30 minutes and 6 times a day. Night shift: website_restart / website_clear_cache tools for the Watchdog.
- Every repair is reported (erpWatchSiteAction) and shown honestly: Fixed (the page answers again), Could not be done (still
  down - the hosting itself), with the reason. Watchdog > Settings says "Website repair is on".
- Live check: cache clear ran on costareen.com (page cache + WordPress cache cleared); the site answers. The restart
  itself was not fired as a test (it would cut visitors off for a few seconds) - it runs the first time the site is down.
- Tests: watch6_test (7).

## Skills suggested for this business (23 Oct 2026, tag skills-2)
Owner: "a section where skills are suggested based on our needs, requirements and the agents we have - the best ones
growing on GitHub and newly out - what we should look at."
- Skills screen starts with "Suggested for your business": up to 12 skills ranked by how much they help THIS business -
  why, for which agents, stars, NEW - with Look inside (read, review, install in one go) and Not useful (never again).
  Installed ones drop out.
- The AI (Command Center agent; job "Suggest skills") fills it every Monday at 10:00 (built-in timed job) or on Suggest now:
  reads the Business Brain and skills_installed (which agents have no / weak skills), searches the verified sources
  (research 23 Oct: skills.sh trending/hot, skillsmp.com timeline, GitHub topics agent-skills / claude-skills /
  claude-code-skills new-and-growing, new commits in anthropics/skills and the active awesome lists, and
  coreyhaines31/marketingskills for business work), opens each candidate, then skill_suggest_save (github.com links only).
- The old "Trending on GitHub" list stays as "Browse all trending" (raw list); the suggestions are the curated view.
- Tests: skills2_test (11).

## The partner's odd-case report: 57 problems fixed (24 Oct 2026, tags fix-1 .. fix-5)
The partner tested odd cases and wrote G:\odd-case-report-bn.html (22 high, 24 medium, 11 low, 6 rule questions). All
fixed in 5 batches, each with its own test suite (the report's codes are in each check's name).
- fix-1 stock and returns (143_lot_fixes.sql; fix1_test 31): a return comes back at the cost it left at, in a lot of its own
  when a late bill raised the lot since (H1); the return note takes back the cost of the very units put back (H2);
  "Received by mistake? Undo a receipt" on Count & adjust takes that receipt's own lot off and lowers the supplier bill (H3,
  erpReceipts / erpUndoReceipt); a return note cannot be voided (H4); voiding removes only the invoice's own movements
  (H5); the same shipment received twice is asked (M1); no price below zero (M2); a numbered product taken out asks which
  serials, a count cannot lower it (M3); writing off / counting away pre-order units is asked (M4); a hand adjustment that
  says "Return: INV" is not a customer return (M6); a back-dated sale takes the lots on the shelf that day first, and a unit
  from a later lot counts as leaving the day it arrived (M7 - not refused: late data entry is normal).
- fix-2 profit and month lock (144_kept_records.sql; fix2_test 30): a free (100%) line no longer turns the invoice's
  profit, delivery and return value upside down (H6, the "gross" in 6 places); stopping / changing a fixed cost from a
  closed month refused (H8); a cancelled sale's delivery charge is taken back in the cancel month (H9); commission does
  not take the invoice discount twice (H10); a commission rule struck out in a month with commission paid ends with that
  month (H11); no delivery charge below zero, no invoice below zero (H22); one cash-up at a time (M8); "Increase the due"
  only takes back money really received (M9); months close in order (M10); opening balances / moving lines in closed
  months refused (M11); reopening asks when profit was paid out, and is kept in capital_reopens (M12); a voided invoice is
  kept whole in voided_invoices (M13).
- fix-3 investors and shareholders (145_capital_history.sql; fix3_test 35 + resellers / investorportal checks): a share or
  an investor's rate counts from a month (capital_holders.history; default this month, never a closed one) (H7, H13);
  a closed month keeps each investor's return (capital_closed.returns) and its shares on re-close (H12); a funding counts
  only sales after it and cannot be struck out from a closed month (H14); no change of holder kind once money moved (H15);
  reseller Pay twice at once pays once (H16); a delivered reseller order whose goods come back loses its commission (M14);
  commission payments belong to the person, not the name (M15); profit / returns paid up to what was earned (M16); the
  investor page counts every code try before checking it (M17); a funding's "funded" stays the money put in, its earned is
  the Capital screen's figure (M18).
- fix-4 website orders (146_web_order_lines.sql; fix4_test 17): lines known by the website's line id (H17); cancelled /
  refunded / failed orders cannot be entered (H18); stock goes out only in the same run the orders came in (H19);
  pre-order units are not offered on the website, entering them is asked (H20); lines added after entry go on their own
  invoice, the order says so (H21); quantity changes followed before entry (M19); an entered order cancelled on the
  website is flagged (M20); no quantity below one (M21); WooCommerce read newest change first, 10 pages (M22); staff get the
  low-profit warning on a line that moves 5-15% by product and day - the cost cannot be found by trying prices (M23); a save
  naming some fields keeps the rest (M24).
- fix-5 small checks (fix5_test 26): whole pieces unless the product is sold by kg / m / litre (L1); plain words for a
  database error (L2); payments to the paisa, never past the due (L3, L5); no transfer bigger than the account (L4); no
  withdrawal before the money came in (L6); no investor page for a shareholder (L7); partner deal "Paid" takes what is left
  (L8); the website door refuses parts, negative and huge lines, a date in 2099 becomes now (L9); a broken plugin answer
  makes no order (L10); prices must be numbers, opening stock not below 0, names up to 200 letters, an expense at least
  0.01 (L11; an unknown expense category is still allowed - the AI and the holding costs use their own).
- The 6 questions - the report's proposed rules adopted (safest for money): Q1 a shipment investor's loss stops at the money
  they put in, and a funding % needs that money free in their capital; Q2 an investor is ended only when their money is out
  and their shipments sold; Q3 a reopened month that turns to a loss after profit was paid shows "paid more than earned"
  and comes off later profit; Q4 commission taken back by a return comes off later months; Q5 a loss month is shared
  without a floor (as before); Q6 a stock count asks first when units are sold but still packing (it names them).
- Old tests changed only where the owner's new rules changed the answer: a share change now says its month (a6, capital),
  funding needs money in (holding), payouts within earnings (a3, fix2), a struck-out rule ends with its month (commission).
- NOT done: L8 has no test of its own (partner companies are heavy to set up; the change is 4 lines). The plugin's own
  order list still asks for 100 orders a week (its API has no paging we know of). Closed months closed BEFORE this keep
  their investor returns only from the next month close on (filled in then).

## A manager could not receive a priced shipment (27 Oct 2026, tag fix-6)

Mehedi (manager) tried eight times on 26-27 Oct to receive a local purchase (Local Dealer, 74,380 TK) and was refused
every time with "Only 0 TK was paid ahead to Local Dealer ...". Cause: the "How the goods were paid" choice is only shown
to people who may see the money accounts (shareholder and up); a manager never saw it, yet the page still sent its default
answer "already paid in advance", and the server then asked for the account the advance came from - which he cannot name.
- Page: when there are no accounts to choose from, the receive is sent as "not paid yet" and a line says the owner records
  the payment on the supplier's page.
- Server (`receiveShipment`): anyone below shareholder receives the goods as owed to the supplier whatever the page sent
  ("now" or "advance" cannot be recorded by them); the result carries `paymentNote`. The owner and shareholders are still
  asked, as before.
- Test `fix6_test.mjs` (6 checks). Deployed live and dev. Nothing was written by the failed attempts; the shipment still
  has to be received once more by Mehedi.

## Role problems of the same kind, and plain refusals (27 Oct 2026, tag fix-7)

The owner's rule (15 Oct, restated 27 Oct): his manager does every job he does; only the figures (balances, profit,
dashboard, capital) are not shown to him - nothing is to be blocked by stealth. The "every action, like the owner" switch
(058) did that in allow.js, but the database's row security still hid the money rows from anyone below shareholder, so
with the switch on a manager got empty account lists everywhere: the receive screen (fix-6), the supplier page's "pay
from", expenses "paid from", purchase-order payments, lot funding, cash-ups.
- Migration 147: `my_business_ids_act(level)` = the role's businesses plus those where the person has the 'act'
  switch; the read policies of money_accounts, money_moves, lot_funding, cash_ups and the insert policies of
  money_moves and cash_ups use it. Balances, cash book, dashboard, profit, capital stay closed in allow.js (NOT_ACT),
  which the test proves after the switch is on.
- Every refusal now says what and whom to ask: the gate in core.js and ~50 role checks inside handlers end with
  "If you need this, ask the owner to open it for you (Settings > Users)." The old "Your account does not have access
  to that." / "Not open to your role." / "Your account cannot ..." sentences are gone (Bangla added for the two
  generic ones). Tests that pinned the old sentence now match "does not have permission".
- Test fix6_test.mjs grew to 17 checks (acting manager: account names on receive, supplier pay from an account,
  "paid now" and a back-dated advance go through; money, cash book, dashboard still refused).
- NOT changed: the owner-only gates for people, keys, security, AI keys, the Engine and the platform; a plain manager
  without the switch still cannot name an account (goods are owed, as fix-6 says).

## "Still coming" on the Receive page, and the joint Receive page steps the same way (27 Oct 2026, tag onway-1)

Owner: "I only know what a shipment cost and what it really weighs when I receive it. When I buy, I enter the invoice
and the products, not the shipping. If I already have the receipt, ask it then." And: the own Stock entry and the joint
stock's Receive looked different and confused staff.
- The Receive page (own stock and the joint stock, the same page) first asks **Where is this shipment?** "It is here"
  = the page as it was. "Still coming" = the goods, the supplier's invoice total (foreign money or taka, or the price
  book) and how it was paid are written down now; the Shipping & costs step is skipped; "Save — on the way" writes a
  supplier order (`erpPoCreate` with mode/currency/totalFx/rate/totalBdt/payment/pool; the total is spread over the
  lines by the price book's cost, else equally; "paid now"/"in advance" writes the supplier payment with the order).
- **On the way** card: on Supplier orders (own) and on the joint stock's Stock tab (that pool's orders only), each with
  **It arrived — receive it**: the lines come onto the Receive page against the order (quantities editable, "Not from
  an order" still there); shipping, weight and the other costs are asked there; the lines are costed from the order's
  prices when no new total is typed (`receiveShipment` reads po_lines), the supplier is billed the goods.
- A joint stock's order is received into its pool (`po_stages.pool`, migration 149); any other order stays the own
  stock's, as before. The joint Receive page now uses the same step-by-step pager as Stock entry (it showed every step
  at once).
- Test onway_test.mjs (17 checks). NOT changed: the old "New order" form on Supplier orders (per-line RMB prices) and
  the old arrival boxes stay for those who use them; a new product cannot be made inside a joint "still coming" (make
  the joint product first).

## A file's near-miss rows: plain choices (27 Oct 2026, tag match-2)

Owner: on the joint Receive page a scanned file has many products a word or two away from an existing one (Blue, Aqua
Blue, Water Blue); the amber row's "Keep this" was not a defined choice. An amber row now shows **File says** (the
supplier's words), **Our match** (the drop-down, as before), **Differs** (the words each side has that the other does
not), and two answers: **Yes — the same product** (the old Keep this: the file's name is remembered for that product)
and **No — a new product** (the Set up product form, filled from the file row, in the joint stock when on that page).
Own Stock entry gets the same, it is one page. Bangla added. No server change.

## Bigger Bangla on the AI screens (27 Oct 2026, tag ai-bn-1)

Owner: "the Bangla text in AI is very small - make it bigger." In Bangla mode the AI screens (Daily brief, Command
Center, Leads, Watchdog, Skills, Business Brain) read a size up: body 17px, notes and labels 15-16px, chips 15px,
headings 21/18px (`#view.ai-view` set by a repaint wrapper; CSS under `html[lang=bn]`). English and every other screen
are unchanged. No server change.

## A shareholder is the owner's equal (27 Oct 2026, tag all-1)

Owner, the second time: "my shareholder cannot see the ERP button; give him access to everything." Two things:
- The AI menu stayed hidden for a shareholder because the page rebuilt `ME.apps.off` from the Apps list using the
  provider's switch alone (`a.on`); it now also honours `openHere` (open to this business's shareholders). The server
  side (hello, erpApps, appIsOff) was already right.
- Everything else opened too: allow.js has 70 more calls at 'shareholder' (users, abilities, security, access keys, AI
  keys, every connection - Google, Meta, WhatsApp, courier, website, social; backups; joint settings), the handler
  gates and 82 page gates follow (`pageTop()` = owner or shareholder), migration 150 opens the row security
  (memberships, site/google connections, AI keys, activity log, investor links, erasures, pool invites) and rewrites
  `erp_set_member`. A shareholder may not make or touch an owner (users.js + the function refuse), delete the business,
  change the owner, use the owner's recovery, or go back to a backup; the provider's calls stay the provider's. The
  pool's own database functions (start/invite/close a joint month) and the customer-erasure function still say
  "owner" - not changed in this stage.
- Tests: shareholder_test.mjs (32 checks), settings_test adjusted; users/keys/connection suites green.

## A shipment cost typed wrong: strike it out, and a guard (27 Oct 2026, tag cost-fix-1)

Owner: "a 1,600 TK product - how can it cost 6,000?" Mehedi's local shipment of 27 Oct (74,380 TK, 50 units) had the
goods total typed again under "Shipping paid on arrival > Type the total", so every unit carried the goods twice
(3,034 instead of ~1,500) and two invoices showed losses.
- `erpShipmentCostVoid` (Shipments > a shipment > Costs of bringing it in > **Strike out**, with a reason): the cost
  row stays, struck out; its share comes off every lot of the shipment in proportion to value, off the draws already
  made from those lots and off the cost fixed on the sale lines they fed (a slip of the finger is not a real cost).
  Migration 151 lets lot draws be re-costed (they had no update policy, the correction silently missed them).
- Guard in `receiveShipment`: shipping and other costs at half the goods or more are asked about first ("CONFIRM:
  ... typed again?"); labels say "The goods only (TK) - the supplier's bill, without shipping", "Type the shipping
  amount", "Shipping only (TK) - not the goods".
- Done on live: the 74,380 "Freight" on "industrial 2 shipment" struck out; 11 lots re-costed (Bambulab 1,523.79,
  Sunlu 754.02), INV-20261027-2019 and -2020 re-costed. Test costfix_test.mjs (13 checks).
- NOT done: a cost shared by weight or units at receive comes off by value here (close, not exact); the opening lots
  cannot be touched this way.

## SEO checks for every website (28 Oct 2026, tag seo-1; Bendar B6)

Owner's Bendar command centre needs an SEO screen; the blueprint said "build it as an ERP handler, Costareen gets it
too". Researched first: Lighthouse through Google's **PageSpeed Insights API** (free; a key may be set later as the
platform secret `PSI_KEY`) adopted; **linkinator**'s bounded crawl borrowed as a pattern (the home page's own links,
HEAD then GET, 5 at a time, 25 at most); seonaut / seo-analyzer / Screaming Frog rejected (separate servers or desktop
tools; an edge function cannot host them). Google Search Console (clicks, rankings) needs its own consent - not here
yet, said on the screen.
- `handlers/seo.js`: `erpSeo` (latest check per site + 30 days of scores), `erpSeoRun` (check now, at most 8 sites),
  `erpSeoSitesSave` (the nightly list; defaults to the website address), `erpSeoAdvise` (the AI reads the facts and
  issues and writes the fixes in the owner's language, kept on the check). Checks: answers / https / title / meta
  description / H1 / noindex / viewport / canonical / og:image / lang / alt text / thin text / broken links /
  sitemap.xml / robots.txt / load time / PageSpeed mobile performance, SEO score, LCP, CLS. Score 0-100 → green ≥80,
  amber ≥50, red. Migration 152 (`seo_checks`). Nightly in jobs.js once the owner opened the screen (`seo_on`).
- Page: **AI › SEO** tab (app `seo`, "Only me"): a light per site, score, speed, the problems with proof, "Check now",
  "AI fixes", the site list. Test seo_test.mjs (21 checks).
- NOT done: Search Console; checks of inner pages (only the home page and its links); rank tracking.

## The Clean look (28 Oct 2026, tag clean-1) — on dev only, not live

Owner (Pinterest reference "ERP/POS System - Yeakub Rahaman", the Starline dashboard): "keep every function, change the UI
to this clean style all over the ERP; keep the old UI stored; show me before it goes live; delete the old one only after we
finalise." Built as a LOOK over the FilaDash skin (`html[data-look="clean"]`, block clean-1 at the end of app.html): pale
grey canvas; the sidebar as white rounded pills with a lime active pill (no accent bar); white 20px cards without borders;
KPI tiles in pastel (peach / lavender / mint / lemon / sky) with a white icon square and a plain green trend; the hero
tile dark; dark primary buttons, grey secondary, soft red danger, 12px corners everywhere; filled rounded inputs with a
dark focus ring; flat tables (muted head, hairline rows, hover); chips / tabs / segments as pills, lime when on; soft
chart colours (orange / violet / teal / lime / coral). A dark variant (near-black canvas, lime primary buttons).
Switch: Theme dialog › Look: Current / Clean (localStorage `erpLook`); default Clean on costareen-erp-dev.pages.dev and
localhost, Current on erp.costareen.com. Nothing of the FilaDash skin removed — "Current" is the exact old look.
Deployed to DEV only (`ERP_TARGET=dev deploy.py web`); live untouched until the owner says so. NOT done: per-screen
polish of odd corners (old Classic-era forms), the printed documents (unchanged on purpose), removing the old look.

## The Clean look, v2: the top bar and the real colours (28 Oct 2026, tag look-clean-2) — on dev only

Owner: "only a little changed; change more, especially the icons on top and their position, the new ERP's way."
- Why v1 looked almost the same: the theme engine writes its colours inline on <html>, which beat the Clean palette (the
  canvas, the accent, the charts stayed the old ones). The Clean palette is now `!important` custom properties and every
  Clean rule starts `html[data-look="clean"][data-skin="fd"]:root` (beats the skin's own `!important` rules).
- Top bar (block look-clean-2), as in the reference: on the left the greeting ("Welcome, <name> 👋 / Here's what's
  happening in <business> · <date>"; other screens: the business and the date); on the right one white pill with Search,
  a new light/dark (moon / sun) button and the bell; "+" is a dark "+ New" pill; the avatar dark; the fold button quiet.
  The buttons are moved into a wrapper that is `display:contents` in the Current look, so that look is unchanged.
- The last purple: the hero tile pastel, "i" dots grey, selected pills and chips lime, primary buttons dark (lime in
  dark), the chat button dark; a soft warm / violet glow on the canvas.
Checked: Dashboard, Sales, Products, Customers in light; Dashboard in dark; Current look identical to before.

## One scan fills every Receive step + the colour guard (28 Oct 2026, tag scan-all-1)

Owner: "staff fill the first three Receive steps by hand; the photo/PDF reader only fills the products at the last step.
One scan should fill all four." And: "four blue shades read about 85% alike - how do we stop the wrong one?"
- Receive › step 1 has a "📷 Scan the supplier's invoice" box. A photo goes straight to the AI reader, which now reads
  the header and the lines in ONE call (`handlers/receivefile.js` AI_PROMPT_FULL: supplier, reference + its label, date,
  currency, goods total, origin country, sea/air/courier/road/local, weight, freight; "never guess"). A PDF / Excel / CSV
  goes through the old reader and fills the same boxes. The answer fills only EMPTY boxes on every step - supplier (put
  to the name already in Suppliers: `knownSupplier`, legal suffixes dropped, word match), reference, invoice date and
  origin into the notes, shipment vs local, goods money (BDT or foreign + today's rate), shipping (sea/air + kg, or the
  freight amount; foreign freight goes to the notes) - and the lines. Each filled box is yellow until a person changes
  it; nothing is saved until Receive. Works on the joint Receive page too. No AI key on a server: the device reader runs.
- Colour guard (colour-guard-1, in the matcher): a line is taken by itself (green, ≥ 90%) only when its colour words
  are exactly the product's (Navy Blue = Navy Blue). Any other wording ("Sky Blue" when the shop has Blue / Navy /
  Light / Ice) is capped at 89% and shows a choice with every shade of that brand + type laid out (up to 8). So a near
  shade is never received into the wrong colour silently.
- Also: a price heading with the currency in it ("Unit Price USD", "单价 (RMB)") is read as the price column + currency.
- Tests: `tests/scanall_test.mjs` (13 checks). NOT done: reading handwritten invoices; the AI still costs one call per
  scan (counted in the existing 400/day limit).

## Bangla audit from the beauty-store research (28 Oct 2026, tag bn-audit-1)

Owner: use the Bangla research done for the beauty store to audit and change the ERP's Bangla.
- `docs/research/bangla-audit.md` (rules + every decision) and `bangla-audit.json` (425 key → new Bangla). Applied to
  I18N_BN and the fd-42 word block: 425 of 425. Rules taken from the research: the words BD shop staff actually say
  (কাস্টমার, সাপ্লায়ার, প্রোডাক্ট, ইনভয়েস, স্টক, ডেলিভারি, পার্টনার, ইনভেস্টর) over bookish Bangla (গ্রাহক, সরবরাহকারী,
  পণ্য, চালান, বিনিয়োগকারী, অংশীদার); short verb-first buttons; one word per idea everywhere. The same three term moves
  inside I18N_PAT sentences (20 places). People's own words stay untouched (data-noi18n).
- For the owner to check: kept অনুমোদন (approve); chose বদলান / মেরামত / অগ্রিম / ঐচ্ছিক / সমুদ্রপথ / বিমানপথ.
  NOT done: some English strings still have no Bangla at all ("New this month", "Owed by customers" and similar);
  I18N_PAT still holds some older words outside the three big moves.

## Invoice scan on live (29 Oct 2026, tag live-scan-1)

Owner: "on Stock entry and Joint stock entry the camera shows at step 4; it should come first, so the product details
are filled from the scan - I can't see it live." That is scan-all-1 (28 Oct), which was on dev only. Now live: Receive
step 1 (and the joint Receive page) opens with "📷 Scan the supplier's invoice"; one photo / PDF fills every step,
products included. Shipped with it (all already on main): look-clean-1/2 code and bn-audit-1 Bangla words. The Clean
look stays OFF on live: default Current on erp.costareen.com, and the Theme › Look switch now shows only on dev / local
until the owner approves it. The serial-number camera at step 4 (Lines) stays where it is - it scans box serials, not
products. Deployed: function + web (no migration). NOT done: a barcode scan that picks a product by its barcode at
step 1 (products carry few barcodes today; the invoice scan covers the ask).

## The Clean look goes live (29 Oct 2026, tag clean-live-1)

Owner: "the UI we built / changed - make it live." The Clean look (clean-1 + look-clean-2) is now the default on
erp.costareen.com too (localStorage `erpLook` still wins per device), and Theme › Look (Current / Clean) shows everywhere,
so anyone can go back to the old look in one tap. Web only. Checked live on desktop and phone width (no sideways scroll).
NOT done (same as on dev): per-screen polish of odd older forms; the printed documents keep their look; the old look is
kept, not deleted, until the owner says so.

## Readable text in the Clean look (29 Oct 2026, tag clean-contrast-1)

Owner (screenshot of Joint stock in dark mode): "the writing can't be seen - fix problems like this." In the Clean
look's dark mode the accent fill is lime, and places built for the old purple painted white text on it. A contrast
scan of every screen's first view, light and dark, through the app's own theme switch, found: the joint "Who pays whom"
banner (white on lime), the bell count (white on light red), the customer due / advance pills, the selected Engine chip,
amber "warn" figures and faint zero figures. All fixed (block clean-contrast-1); the other lime-filled spots (logo,
avatar, the first accent KPI, the dashboard hero) get dark text in dark mode as a guard. Rescan: clean. Web only, dev
and live. NOT done: sub-tabs and dialogs beyond each screen's first view were not scanned one by one.

## The business switch in the Clean look + Oliareen on the company login (29 Oct 2026, tag clean-biz-1)

Owner: "I can't switch to my other business." Two causes:
- The Clean look showed no business name anywhere on a folded side menu; the switch was a click on the small logo.
  Now the top bar's business button (fd-39, phone only before) shows on every width in the Clean look: logo, name,
  arrow, the same business menu. On a phone it had shrunk to a bare arrow; the phone top bar was tightened (the
  greeting and the light/dark button hide there - light/dark stays in the account menu) so the name fits, no sideways
  scroll at 375 px.
- Data: "Oliareen" (created 29 Oct 17:42) had only the owner's personal login as its owner; the company login
  (costareen.bd, the one the owner uses and the deploy key holds) was not a member, so its list had only Costareen.
  Added that login as an owner of Oliareen (memberships insert, the same row erp_add_member writes). Both logins now
  list Costareen + Oliareen.
- Also: the Skills screen exported its state as `window.SK`, overwriting the stick fight's `SK`; `skTick` threw
  "SK.running is not a function" every 0.4 s on desktop. Exported as `window.ENSK` now.
Web: dev + live. NOT done: an "Add a business" that adds every login of the owner automatically (today the new
business belongs only to the login that made it).

## A business switch reloads that business's menu (29 Oct 2026, tag biz-switch-menu-1)

Owner: "the screens I hid (Resell, Print jobs, Repairs) came back." The server still had them Off for Costareen.
The page loaded the new business's data on a switch but kept `ME` (role, `ME.apps` = screens Off / Only owners)
from the business before, so the menu after a switch was the previous business's. Now `switchBusiness` asks
`erpHello` again and re-applies the menu. Checked on dev both ways: the menu after a switch equals a fresh load
(Demo: Repairs / Print jobs / Resell off, joint on; pbd: its own defaults). Note: a new business (Oliareen) starts
with every screen on; its menu is set in that business's own Apps › Menu. Web: dev + live.

## No flashes on reload (29 Oct 2026, tag fl-1)

Owner: "on reload things I hid show once, then hide; I want a proper build that looks professional" (no clean-up of
old code, just the bugs). Filmed a reload on dev and fixed what moved:
- Side menu: screens set Off / not for the role showed for ~2 s. The page's head now hides the screens this device
  last saw hidden (localStorage `fd_nav_hide`, written after every real menu check); the cached rule is dropped the
  moment the real check runs, so a changed setting wins at once.
- "Apps" jumped from the top of the menu to the System group after 1.2 s: it is moved at once now.
- Clean top bar: the greeting, tools pill and business button were built after 0.8 s (the business button jumped
  across); painted at once now, with the name from the device's last copy until the server answers.
- Tab title: the business name from the first paint (was "ERP").
Checked: dashboard and Stock entry reloads on desktop, dashboard on a phone (no sideways scroll). Web: dev + live.
NOT done: the leftover purple on some Clean-look tabs and step numbers (Stock entry) - a colour polish, not a flash.

## Impeccable polish over the whole ERP (30 Oct 2026, tag polish-1)

Owner: "do all of it - every page, every function - decide yourself and finish." Impeccable installed; PRODUCT.md
(users, purpose, principles from the owner's answers) and DESIGN.md + .impeccable/design.json ("The Tidy Counter", the
Clean look recorded) written first. Then a measured pass over all 41 screens - light and dark, 1366px and 375px -
checking purple leftovers, contrast, text size, Bangla size, touch targets, corners, card borders and sideways scroll,
plus eyes on the main screens. One layer (block polish-1 at the end of app.html):
- The shared accent was still violet, so selected tabs / pills / segments, primary buttons (System check, Map), "+ New",
  step numbers, Settings switches and the phone tab bar showed purple. Accent = Ink (light) / Lime (dark); every
  selected state is Lime with Ink text (tabs, range pills, chips, segments, Engine chips, Inbox tabs, Settings nav).
- Light secondary text failed contrast (3.5:1): ink-3 / faint darkened; menu group labels; soft red labels and the
  alert count badge darker red; dark greys lifted.
- Dark-mode pastel hero tiles had near-invisible dark text (a side effect of clean-contrast-1): theme text again.
- No text under 12px (Inbox tabs and channel labels, balance pills, stock badges, Settings labels); small Bangla 13px.
- Phone tap areas 40px+ for "?" and "i" buttons, checkboxes, switches and small chips (the visual size unchanged).
- Browser surfaces: selection Lime/Ink, caret, checkbox / radio / range accent.
- Inbox's square search box and button rounded like the rest.
Rescan after: no purple fills, no page scrolls sideways at 375px, 127 finding types down to a handful of badge/legend
items. Web only (dev + live). NOT done: sub-tabs and dialogs deeper than each screen's first view were not scanned one by
one; old hard-coded colours in the FilaDash base layer (overridden by the Clean look) were left in place; the printed
documents are untouched by design.

## Polish, part 2: every sub-tab and every "+ New" form (30 Oct 2026, tag polish-2)

Owner: "sob koro" (do the rest - polish-1 had covered each screen's first view only). A crawler opened every sub-tab of
every screen (95-98 tabs) in light and dark on a 1366px screen and on a 375px phone, and 37 "+ New / Add / Edit" forms
(nothing saved, sent or deleted; dev demo data). Fixed (block polish-2):
- Inbox keeps its AiPraktor-style skin (mono caps, square corners - the owner's chosen reference); its 10-10.5px tags,
  form labels, figures and headings raised to a readable floor, Bangla there at 13px.
- Status text in green / red (--good / --critical: "receives 6,440", "worked", "not connected") darkened in light; the
  joint table's names readable in dark; the capital tile's currency word, invoice-design captions, product filter facets,
  joint tags, the Shipments weight note and the quotation preview's empty line no longer fade.
- Phone: the small "x" remove buttons on chips and filters get a 40px tap area.
Final passes: no page scrolls sideways in any sub-tab on a phone; dark mode down to 0 contrast problems in the measured
set; checkboxes stay 24px (meets the 24px minimum). Left as designed: the printed quotation / invoice (doc-*) - its text
is dark on white, faintest grey 4.8:1. Seen once only under the crawler's machine-speed tab switching: a "Display error"
toast on Capital / Joint month end; not reproducible at human speed (two tries, 0.9-3 s per click) - left as a note.

## price-each-1 / price-each-2 — each line's invoice price; correct a received shipment; joint Shipments (1 Nov 2026)
Owner: "on the joint receive I changed taka to dollars and typed the rate - the taka total was not shown; the costs show
205, 283 TK although the invoice has every product's dollar price; make joint stock like the normal stock". Cause (a live
joint shipment, 55 lines): the goods total is shared by each line's value; only two products had a cost then, so they
took all the goods and 53 colours got only their freight.
- price-each-1 (receive, own + joint): a "Price each" column (filled from the invoice file's price) that shares the goods
  total; Goods cost step shows "USD x rate = TK" live; Review shows each line's landed cost from the server's own engine
  (erpReceivePreview, writes nothing); priced + unpriced lines mixed are refused (once one line carries the invoice's
  price every line must); joint "Use the price book" reads "Each line's own price".
- price-each-2: erpShipmentReprice / erpShipmentRepriceCheck - a received shipment priced again (own or joint, `pool`):
  goods (the supplier bill's total) by price x qty, freight + costs by weight (when every product has one) / units /
  value; lots, receive movements (note "prices corrected ..."), sale draws, sale lines' fixed cost and the products'
  average cost follow. Refused: closed month (shipment's or a sale's), a line without a price, a live late cost (strike
  it out first); prices not adding up to the goods ask first (CONFIRM / "use the prices' total"). Page: shipment page
  "Prices wrong? > Correct the prices" (typed or read from the invoice file with the Receive reader, live new cost per
  line, Save). Joint stock > Stock > "Shipments": the pool's shipments (erpShipments/erpShipment with `pool`; freight
  and bill from this company), without this company's supplier orders; funding / strike out / late bill hidden there.
- Live: the joint shipment was corrected from its sales contract (figures in private/HANDOVER.md, not here).
NOT done: a late bill, striking out a cost and investor funding on a JOINT shipment (own stock only, hidden on the joint
page); the pool's lots screen / To order. Tests: priceeach (9), reprice (28), joint6 updated. creators_test fails 2
checks on 1 Nov with or without this change (month boundary in the test).

## ad-photo-1 + skills-chat-1 (1 Nov 2026) - ChatGPT per kind of work, ad photos by ChatGPT, skills in the ERP's own AI

Owner: "set the model per job in the ERP, cost-effective; ads need pictures that look human, minimal, one a day product by
product, then ads by instruction; install the popular marketing / SEO skills from GitHub that run with ChatGPT".
- Gateway (deploy/vps/erp-ai-gateway.mjs): POST /v1/images/jobs + GET /v1/images/jobs/<id> - gpt-image-2 on the owner's
  ChatGPT plan through `openclaw infer image generate|edit` (40-90 s, one at a time); the picture is PUT straight to the
  ERP's file store (signed Supabase upload address only). Chat: functions reach ChatGPT as text (OpenClaw drops tools).
- erpSocialAiPhoto: with the own server set, a ChatGPT job (asset `rendering`, job `img:<id>`, no taka cost) from the
  product's own photo + the HUMAN words (real phone photo, natural light, minimal, no text); words alone (no product) make
  a picture too; `engine: 'gemini'` or a failed start -> Gemini as before. assetsTick finishes `img:` jobs; a used-up
  ChatGPT limit is said plainly. New scene `minimal`.
- Ad photo of the day (erpAdDaily, config `ad_daily`): Content > "Ad photo of the day" - switch on, hour, Make one now,
  Start again. Each day at the hour (Dhaka) the next product (in stock, with a photo, best sellers of 90 days first) gets
  a picture plan + post text from the writing model (purpose ad-daily -> task write) and the ChatGPT picture; the text
  shows under the picture with Copy. Nothing is posted. When every product is done it says so (then ads by instruction).
- lib/ai.js skillsFor: the switched-on skills of the matching Engine agent (ads / content / seo / leads / command) go into
  the system words of the ERP's own AI work (ad-draft, ad-daily, social, reel-script, seo, leads, assistant) - whichever
  model the task runs on - best-fitting first (PURPOSE_PREFER), 20k characters at most; each use counted
  (engine_skill_use, job_id null). Purposes seo / skill-review -> analyze, ad-daily -> write.
NOT done: posting the daily picture by itself (owner approves under Content); web search for the ChatGPT route (web work
still goes to Gemini). Tests: socialmake (+21), skills2 (+6).

2026-11-01 — site-polish-1
- Carried from the Oliareen/Costareen site polish: Bangla small headings (menus, table heads, eyebrows) lose the English letter-spacing that split joined letters; h1-h3 break into even lines.

## easy-pricelist-1 (2 Nov 2026) - Easy mode price list for costareen.com
`handlers/pricelist.js`: `GET ?pub=pricelist&b=<source>:<business>` with header `x-cz-key` = the website sync key
(CZ_SYNC_KEY). Own stock (shelf minus website orders not yet entered, `stockItems`) and the joint pools priced for this
company (`erpJointCatalog`); only rows in stock with a price; never cost or counts. The website's /easy page reads it
(cached, refreshed in the background - the call takes ~13 s on live). Tests `pricelist_test.mjs` (8). Deployed live
2 Nov on the owner's "ERP যুক্ত করে দাও" (this also shipped main's earlier commits; live DB was already at 152).
Not done: photos for joint rows (the website photo is used when the SKU matches), the joint rows carry no type.
Note: `joint3_test` has 4 failures that also happen without this change (month boundary, 1 Nov).

## offer-1 — website price list offers reach the invoice; type for rows without one (2 Nov 2026)

- **Offers:** the website (costareen.com admin › Price list offers) can lower price list prices for a category / brand /
  type for a time ("11.11 Offer"). Its order feed now sends `offer` per line; `web_order_lines.offer` (migration 153)
  keeps it, and entering the order puts the name on the invoice note: `WEB-9001 · 11.11 Offer`. The discount itself
  needed no change: the line's lower website total against the ERP price is the line discount, as before.
- **Type chips:** the price list sent joint rows with an empty type (hardcoded), so Polymaker had no type chips.
  Joint rows now carry the pool product's type; a row with no type at all gets one from its name
  (`typeFromName`: brand in front and colour at the end dropped, "Panchroma PLA Matte Sky Blue" → "Panchroma PLA Matte").
- Tests: pricelist_test (+7), fix4_test (+2). NOT done: the Web orders screen does not show the offer as a tag
  (it is on the invoice note); web orders are still entered by pressing Enter, as before.

## creator-multi-1 — several filaments in one creator request (2 Nov 2026)
Owner: a creator could pick only one filament per request; a video often needs two or more different ones.
- Creator page (`web/creator.html`): "+ Add another filament" adds lines (up to 5), each with its own rolls and a ✕;
  the project shows its lines together under one title, one project link, one "Paste the video link".
- Server (`handlers/creatorportal.js`, migration `154_creator_request_group.sql`): `items: [{sku, qty}]` (the old
  single `sku` + `qty` still works). Each filament stays its own `erp_creator_requests` row, so the owner approves /
  hands over / takes stock per line exactly as before (claims and the brand page unchanged); the rows share `group_id`
  (= first row's id). Refused: the same filament twice, more than 5 lines, more than 3 x rolls-per-video in all.
  Links are counted per project: one pasted link closes every handed-over line of it and the post names all filaments.
- Tests: `creatormulti_test.mjs` 21 passed; creatorportal 97, creatorclaims 22 still pass.
- NOT done: the owner's Creator requests screen still lists each line on its own row (same title shows they belong
  together). `creators_test.mjs` has 6 failures that exist before this change too (month rolled to November).

## brand-1 (3 Nov 2026) - Brand desk: the owner's personal brand as a business, the work done on his PC
Owner: personal branding as its own business in the switch, open-source tools behind it, the ERP stays the only face.
The tools (Postiz, a pacer, Twenty, Chatwoot, Immich, n8n ... see G:/bendar-brand, not on GitHub) run on his PC behind
one keyed "bridge" reached through Cloudflare Tunnel. handlers/branddesk.js: erpBrandDesk (online when the PC checked in
within 3 minutes; then today's lines and networks from the PC), erpBrandDeskPost (one post to several networks, into the
PC's pacer: one line per network, 20-minute gap, urgent first, 36 h late waits for the owner), erpBrandDeskDecide,
erpBrandDeskSetup (bridge key, sealed), erpBrandDeskHello (the PC checks in every minute with the owner's machine key,
naming a business he owns and proving the bridge key). "Only me" app `branddesk`, owner only. Page block "brand-1":
Brand desk screen (state, write a post with network chips / urgent / time, lines, waiting and late with Send now /
Drop, set up). deploy.py passes --yes to the supabase CLI for dev function deploys only. Test branddesk_test (18).
Dev: business "Rahman Abidur" made on the dev ERP, the PC checks in there (test tunnel *.trycloudflare.com).
NOT done: the shop menus (Invoice, Sales, Customers) still show in that business; no `private` flag yet (cross-business
features skip it only because it has no products); no networks connected in Postiz yet; Board / Ideas / Inbox /
People / Videos screens; named tunnel on rmabidur.com; live ERP (owner's call).

## brand-2 (3 Nov 2026) - Brand desk: its own menu, and the content board
- The brand business is a kind of its own (business_config business_kind = 'brand', set by erpBrandDeskSetup;
  erpBusinesses returns `kind`). In it the page shows only Brand desk (+ Apps / More): shop menus, menu group headings,
  Invoice / Sales / Customers tabs and the quick add are hidden, and it opens on the Brand desk. Once a business is
  the brand desk, the Brand desk menu shows only there.
- Board tab: the content pipeline Idea -> Script -> Shoot -> Edit -> Ready -> Scheduled -> Posted -> Repurposed lives in
  Kanboard on the PC (project "Content"); erpBrandDeskBoard / Card / Move / Done through the bridge. New idea with kind
  of post (story, lesson, behind the scenes, market, announcement), for whom (customer, supplier, brand) and about which
  business as tags; each card has a button to its next step.
- Tests: branddesk_test 26, apps_test counts the new app (51). ads_test 4 and creators_test 6 failures are older
  (date / month rollover) - they fail the same on the commit before this work.
NOT done: Ideas (Memos), Inbox (Chatwoot), People (Twenty), Videos (Immich) screens; Postiz networks; named tunnel; live.
brand-2 full run (3 Nov): 165 suites; the only failures are ads_test 4, creators_test 6, joint3_test 4 - all date /
month-rollover checks that fail the same on 0b52877 (before the brand work). Worth a separate fix.

## brand-3 (3 Nov 2026) - Brand desk: Ideas
Ideas tab: the idea bank lives in Memos on the PC (user rahman, personal access token in the bridge). Catch an idea
(first line = title), the list newest first, "To the board" makes it a card in Idea and archives the idea (never
deletes). erpBrandDeskIdeas / Idea / IdeaToBoard through the bridge. branddesk_test 31.
NOT done: voice notes / WhatsApp into ideas; Inbox, People, Videos; Postiz networks; named tunnel; live.

## brand-4 (3 Nov 2026) - Brand desk: People, and the hand-off to a business's Leads
People tab: people met through the content live in Twenty on the PC (workspace "Rahman Abidur", API key in the bridge;
Twenty's sample rows moved to its trash; custom person fields audience = customer|supplier|brand, aboutBusiness,
sourcePost). Save someone who reached out (name, e-mail, phone, company, who they are, which business, which post brought
them); filter by customer / supplier / brand; "To Leads" hands the person to one of the owner's businesses (brand desks
and joint pools left out): a lead in that business's Leads (supplier for suppliers and brands, customer for customers),
note says it came from the brand desk and which post, never twice (source_ref branddesk:<id>). erpBrandDeskPeople /
Person / ToLeads. branddesk_test 40.
NOT done: AI reading comments/DMs to fill People by itself (needs the Inbox); Videos (Immich); Postiz networks; live.

## brand-5 (3 Nov 2026) - Brand desk: Videos
Videos tab: the footage library is Immich on the PC (admin rahman@brand.test, API key in the bridge, library on G:,
CUDA machine learning on the owner's RTX 3070 Ti). Newest videos with a small preview (sent inline by the bridge as a
data URL, so the page never talks to the PC), "Find by meaning" (Immich smart search: "cardboard boxes warehouse" put
the warehouse clip first in the check), "Make a card" puts the clip on the board in Idea. The owner's five hero clips
from G:/video-hero were put into Immich as the first footage. erpBrandDeskVideos. branddesk_test 42.
NOT done: phone auto-upload (Immich app needs the permanent tunnel), transcripts / Bangla search inside speech,
OpenShorts clips from a video, Postiz networks, Inbox, live.

## brand-6 (3 Nov 2026) - Brand desk: shorts from a video
Videos tab: "Make shorts" on a video. The PC's bridge takes Immich's light playback copy (never the camera original - a
91 s camera file was 20 GB; 1.5 GB cap), hands it to OpenShorts (MIT, on the PC) which picks moments with a LOCAL AI
(Ollama llama3.1:8b on the RTX 3070 Ti - no key, nothing leaves the PC), cuts 9:16 clips with captions; the clips go back
into Immich and show in Videos. The state shows on the video (reading / making / ready / could not, with OpenShorts'
own reason) and refreshes every 20 s. erpBrandDeskShorts / MakeShorts. branddesk_test 45.
Checked end to end on the PC up to clip picking. NOT yet seen: a finished short - the only long footage on the PC is
silent camera footage (12-20 GB each) and a silent video needs Gemini (OpenShorts says so: "a text-only LLM server
cannot see the footage"). A talking video should work with the local AI; silent ones need a GEMINI_API_KEY in
G:/bendar-brand/openshorts/src/.env. Transcripts (speech search) not built.


## native-server migration (5 Nov 2026)
Existing ERP production and linked-company data/Auth/Storage/runtime moved to the native Mac mini, preserving public page addresses, user password hashes and access keys. Installer discovery now returns the registered company backend URL/key; bridged upgrades use the existing company SQL connection. The copied renderer permits only the exact configured HTTPS self-hosted Storage origin in addition to its original Supabase hosts.
Development was copied from the deployed function and database, then moved to its own native database/Auth/Storage/runtime. The existing GitHub development sync/build/Pages workflow now runs on the Mac. Legacy Cloud deploy commands refuse both targets; native operational adapters and instructions are in deploy/native/. Both rented VPS subscriptions are retained for manual fallback.
Validation: original business data/password hashes compared, core read/self-test APIs and Auth/Storage checked, PDF and Storage roundtrips verified, native Linux build/deploy completed, legacy deploy guards tested, actual backup restores tested on retained hosts. Development service aliases are explicitly distinct from production after correcting a temporary DNS-alias collision during setup. Historical source files still blocked by provider quota are tracked for exact-checksum recovery; OAuth/account/physical-power dependencies remain in the private operational handoff. No financial test transactions, customer messages or paid upgrades were submitted.

## tools-1 — Tools page: the open-source tools on the Mac mini (6 Nov 2026)
Owner: build every open-source tool at once on the Mac mini and use each one in its own full interface, not squeezed
into the ERP's look. New owner-only menu item **Tools** (view `opentools`, under Dashboard; also shown in the brand
business): 17 cards in five groups (posting and content, people and messages, video, links and visitors, glue and
safety), each opening its tool on `https://<name>.costareen.com/` in a new tab. Visibility like the brand desk
(owner role; platform admin always; `ME.apps.off` can hide it). Bangla words for the page added to I18N_BN.
Two one-line hooks in brand-2 so the brand business keeps the Tools item (CSS :not list and KEEP).
Page only: no migration, no handler, no test suite touched.
NOT done: the brand desk's own board / ideas / people / videos / shorts tabs still exist next to the real tools
(remove after the owner confirms the tools work); no live status dot per tool; local check could not run (local
Postgres would not start: "./log" sharing violation), so it was checked on the dev ERP instead.

## inbox-look-1 — the Inbox in the Clean look (6 Nov 2026)
Owner: "the ERP inbox does not look nice"; decided the ERP Inbox stays the one inbox (one app, notifications from the
ERP), so Chatwoot was switched off on the Mac (data kept). New block after fd-47, only under `html[data-look="clean"]`
(the Current look keeps fd-47): pill tabs and piles with lime for the open one; white borderless 20px panes; status tags
as soft pills in sentence case (AI = mint, team = peach, hot = red); a pastel letter avatar per person, the same colour
in the list and the chat head (hash of the name) because Meta sends no profile photo without App Review (live: 493 of
495 Messenger contacts have none); the open chat is a lime row; bubbles 18px round, customer white, AI lavender, team
mint, Bangla at 15px / 1.6; full platform names on the rail; Send is the system's primary button (ink, lime in dark).
Tools page: Chatwoot card removed. Page only: no migration, handler or test touched.
Checked on the local ERP with made-up chats (removed after): desktop 1440, dark mode, phone 375 (no sideways scroll).
NOT done: strings written in capitals in fd-46 ("HUMAN", "LIVE", "PRACTICE") stay capitals; WhatsApp channel and phone
notifications not tested yet; live deploy waits for the owner.

## alerts-1 — Phone alerts when the app is closed (6 Nov 2026)
Owner: "build it" - a notification on the phone even when the ERP app is closed. Web Push with no outside service:
`lib/webpush.js` (RFC 8291 aes128gcm encryption + RFC 8292 VAPID, WebCrypto only; the RFC's own example reproduced byte
for byte in the test), `handlers/phonealerts.js` (erpPhoneAlerts = server key + this person's device count,
erpPhoneAlertsOn / Off / Test; pushTeam() alerts every device of the business, after the call's commit, never throws),
`155_phone_alerts.sql` (server-only erp_push_vapid with the one key pair made on first use, erp_push_subs per device per
business; a 404/410 from the push service deletes the row). Alerts go out from Inbox tasks (handover "A customer needs a
person", AI-off enquiries, bookings, payments) and when a customer writes in a chat the team holds. `sw.js` shows the
alert and opens the Inbox on tap (VERSION cz-shell-v4). Page: "Phone alerts: off/on" + "Test alert" beside On duty.
Tests: phonealerts_test.mjs (24) - the RFC vector, VAPID signature verified with the public key, the alert opened again
with node:crypto (a separate implementation), a hand-over alerting, another business untouched, gone subscriptions
removed. Note: handlers/push.js is the older "What to push next" (Campaigns) and is unrelated.
NOT done: no per-person channel filter yet (every device of the business hears every alert); iPhone needs the ERP added
to the Home Screen (iOS 16.4+); not yet checked on a real phone.

## wa-avatar-1 — WhatsApp customers' photos (6 Nov 2026)
Owner: "you said WhatsApp loads photos by itself - it did not". It was possible but not built: only Messenger and
Instagram asked for a photo. Now a WhatsApp (Evolution) contact's profile photo is asked for by number
(`/chat/fetchProfilePictureUrl/<instance>`, inboxch.js evoAvatar), downloaded once and kept in our storage (inbox/avatar-
<contact>.jpg, avatar = 'file:<name>', because WhatsApp's own address expires); new contacts get it at once, existing ones
when their chat is opened (at most one try an hour). People who hide their photo keep the letter avatar.
Tests: inbox_test.mjs +2 (photo asked by number and stored; the chat list shows it).

## multi-wa-1, wa-avatar-2 — several WhatsApp numbers, one photo per person (6 Nov 2026)
Owner: several company WhatsApp numbers - one only sends PDFs, one only collects data, one for talk and support - with
"add more WhatsApp" at the bottom of the WhatsApp section; and when a person is the same on WhatsApp and Messenger /
Instagram, show the same photo. `handlers/wanumbers.js`: erpWaNumbers (every number, its job, linked or not, the
linked phone's number learnt from the server), erpWaNumberAdd (a new instance on the business's own Evolution server
with the main key WA_SERVER_URL / WA_SERVER_KEY, the number's own token as its KEY, its webhook pointed at the ERP, the QR
code back), erpWaNumberSet (name / job), erpWaNumberRemove (an ERP-made instance is logged out and deleted; one the ERP
did not make, like the shops' OTP number, is only taken out of the Inbox). Jobs: chat (AI answers, alerts), send and
collect (messages kept, nobody answered, no task, no alert - the gate is in inbox.js ingest). Page: a "WhatsApp numbers"
card at the top of Inbox > Chat settings, "+ Add a WhatsApp number" at its bottom, the QR shown until the phone links.
wa-avatar-2: a contact with no photo borrows the photo of a contact with the same phone (customer_key) on another
channel - only a phone match counts, faces are never guessed.
Tests: wanumbers_test.mjs (26). Dev deploy fix on the Mac: deploy.py's function smoke test now waits and retries after
the edge restart (a reset connection rolled good deploys back).
NOT done: choosing which number sends bills / PDFs from the invoice screen (today the job only decides answering and
alerts); the live business needs WA_SERVER_URL / WA_SERVER_KEY set on the server before "+ Add" works there.

2026-11-06 — hold-1 (orders that wait for the customer's OK)
- Owner (seen at a friend's business): an invoice is made but stays "pre-accepted", goes to the customer on WhatsApp, and only after the confirm is it saved, the stock goes down and the parcel goes to the courier.
- **New invoice** has a second button, **Send for confirmation**, beside Save. It runs every check Save runs (the checklist, stock, discount limit, cash-on-delivery rules, pre-order holds - the same erpCreateInvoice call with `hold`; createInvoice `opts.preview` stops before anything is written). Choose: send on a WhatsApp number (the "Sending only" number first) or only make the link; how long to wait (3 / 7 / 14 days); "Book on Steadfast as soon as it is confirmed". Nothing touches stock, money or the invoice counter.
- The customer gets the bill picture (lib/billsvg.js now has a label and a discount row) and a link to **hold.html**: the order, Confirm the order / Not now (Bangla / English). A short "confirm" / "ok" / "হ্যাঁ" / "ঠিক আছে" reply on any WhatsApp number also counts (inbox.js ingest → holds.js holdReply; only when one of that phone's orders waits; a note goes in the chat). Either way the team gets a phone alert.
- **Waiting orders** (menu, after New invoice): every waiting order, customer-said-yes first, stock-short warning, Confirm / Send again / Copy link / Edit (back on New invoice, the old one cancelled) / Cancel order; Done / closed tab. New invoice shows a green banner when customers have confirmed. **Confirm** makes the invoice through erpCreateInvoice as the person pressing it (every check again; the invoice note says which order and how it was confirmed), then books Steadfast when ticked (erpBookParcel; if Steadfast refuses, the invoice stands and it says so). Not confirmed in time: closed by the nightly job (expired).
- 156_order_holds.sql, handlers/holds.js, index.ts ?inbox=hold|holdbill, web/hold.html (added to deploy.py's file list), tests/holds_test.mjs (37).
- NOT done: stock is not reserved while an order waits (the list warns when it is short, and Confirm refuses if it is gone); the customer's yes does not make the invoice by itself (the team presses Confirm); joint-stock lines are sold at once (refused here); no "send for confirmation" from the Inbox chat or from Quotations yet.

2026-11-06 — hold-1b (the customer gets the PDF)
- Owner: "the customer gets the PDF, not a picture". A waiting order now goes on WhatsApp as a PDF document drawn exactly like the invoice (Settings > Invoice design: logo, colours, payment QR) but titled "ORDER - PLEASE CONFIRM" / "অর্ডার - কনফার্ম করুন" with "Order no." (sales.js makeHoldPdf; kept as invoices/Order_<no>.pdf). The caption carries the Confirm link. If the PDF cannot be made, the bill picture goes instead. The customer's page has "Download the PDF" (?inbox=holdpdf). inboxch.js sendOut learned kind 'document' (Evolution base64, WhatsApp Cloud link, WaSender URL). tests/holds_test.mjs now 41.

2026-11-06 — hold-1c (the real invoice goes, and it is the invoice)
- Owner: "not a demo invoice - the real invoice goes; once confirmed it is not issued again; that PDF is the invoice; nothing changes; if it is not confirmed or declined it leaves no effect anywhere." So: Send for confirmation now keeps the invoice's own number for it (the counter moves on, freshInvoiceNo exported) and the customer gets the real invoice PDF - same design, number, date, previous dues as a saved invoice (sales.js makeHoldPdf, Invoice_<no>.pdf; no "ORDER" wording). Confirm saves that same invoice under that number and that day (createInvoice opts.invoiceNo; nothing added to its note); no second invoice or PDF is sent. Declined / cancelled / expired: nothing in invoices, stock or money - only that number stays unused (a gap in the numbering, the one trace). Waiting orders and the customer's page say invoice, not order. tests/holds_test.mjs 44.

2026-11-06 — walkin-1 (walk-in customers: no confirmation; the invoice goes to WhatsApp)
- Owner: a walk-in customer takes the goods there, so no confirmation; after the purchase the invoice goes to the customer's WhatsApp - as Paid if paid, as Due if due. When the delivery is a pickup type (Customer pickup / Walk-in; lib/delivery.js deliveryType), New invoice shows no "Send for confirmation" (the server refuses it too) and, with a phone, says "The invoice goes to the customer's WhatsApp". Right after Save the page calls erpInvoiceWaSend (holds.js; onlyPickup): the saved invoice's own PDF (makeInvoicePdf opts.b64) goes from the WhatsApp numbers (Sending-only first) with "Paid ✅" or "Due: ৳…", written in the Inbox. No phone / no WhatsApp number: nothing is sent, quietly. PDF cannot be made: nothing is sent and the toast says so. Nothing in the books changes. tests/holds_test.mjs 50.

2026-11-06 — invedit-1 + paidpdf-1 (edit a saved invoice; the PDF follows what was paid)
- Owner: the manager must be able to edit an invoice after it is made - even after the courier ("the customer got the goods right; only our invoice had a typing mistake"; "a walk-in put on the courier by mistake, no consignment came, it shows as due"). One PDF per invoice, the old one overwritten; one line per change kept.
- **Edit invoice** on the invoice's page (manager / owner): the invoice goes on the New invoice screen (its own prices, its units counted back on the shelf, an "Editing INV-..." bar, Cancel the edit) and **Save changes** sends erpInvoiceEdit (handlers/invedit.js): same number, day and seller; checked by the New invoice rules (createInvoice preview opts.giveBack / agreed / edit - a later price-list change does not re-price it); old stock movements out (the FIFO lots follow by their trigger), new lines and movements in at the sale's own time; customer totals follow; money already taken stays; "Paid now" adds a payment; changing to a walk-in drops cash on delivery. Who / where go through erpFixInvoice (one phone = one customer; a booked parcel keeps its delivery method). Refused: a locked month, a return / serials / joint lines on it (its products), a new total below what is paid (refund). A booked parcel whose amount changed gets a "tell Steadfast" warning. Each change is a line in invoice_fixes (the page's Changes list).
- **One PDF**: erpFixInvoice no longer makes a separate "corrected" copy - the invoice's PDF is drawn again under its own name and old corrected copies are removed. **Paid / Due**: 157_invoice_pdf_paid.sql keeps what was paid when the PDF was drawn; opening or sending it after a payment draws it again (Paid, or what was paid and what is due). **Send invoice on WhatsApp** on the invoice's page sends the current PDF.
- tests/invedit_test.mjs (20); sales_test.mjs updated for the one-copy rule (109).

2026-11-06 — login-1 (password reset link; no app flash before sign-in)
- The reset e-mail's link was broken since the move to the Mac: the native Auth had MAILER_URLPATHS_* = "\"/auth/v1/verify\"" (quotes inside the value), so the link became https://erp-api.costareen.com/auth/"/auth/v1/verify"?... (404). Fixed on the Mac in /opt/erp-migration/supabase/.env and selfhost.env (backups *.before-mailer-fix-*), auth recreated; /auth/v1/verify now answers. Server password minimum is 10 (GOTRUE_PASSWORD_MIN_LENGTH in docker-compose.override.yml), matching the page. Server-only changes, nothing in this repo.
- Page: until the server has said who this is, nothing of the app is drawn (html.erp-boot: a plain spinner; paintGate / startApp lift it; a 25 s fail-safe).

2026-11-07 — ibscroll-1 (Inbox keeps the reader's place) — LIVE (web only)
- The Inbox refreshed its list every 3 s and repainted the whole screen with keepScroll off: the chat list and page jumped
  to the top and an open chat jumped to the newest message. Now the refresh repaints only when the list changed, and the
  list / side panes / page keep their scroll; the chat goes to the bottom only when it was at the bottom or another chat
  was opened; a new filter or search starts the list at the top.
- Live: page only (build of 3f1664d on top of live c8f7ea7; the night build on main is not live). Not done: watched on a
  phone with a real chat.
- Facebook (found while here, not fixed): no Messenger message since 19 Oct. The page token lost its permissions (Graph
  code 190) and Meta's webhook still points at the old Cloud host. The new route ?meta=hook on erp-api.costareen.com
  answers Meta's check. Needs the owner in the Meta dashboard (callback URL, redirect URI ?meta=back) and Connect again.

2026-11-07 — walid-1, ibmorph-1/2 — LIVE
- walid-1: WhatsApp (Evolution) sends many people as a LID (digits@lid). The hook kept only the digits and replies went to
  them as a phone number: 400 Bad Request (39 AI replies in two days). Now the phone JID wins, a LID alone is kept whole,
  and an old LID-digits contact is retried as @lid. Not done: the 39 lost replies are not re-sent.
- ibmorph-1/2: Inbox refreshes change only what changed; a stored picture keeps its signed link while it is the same
  file (20 min), so avatars no longer reload every 3 s.

## wanum-1 — one Inbox button per WhatsApp number (LIVE 7 Nov 2026)
- With two or more WhatsApp numbers the Inbox rail shows one button per number (last 4 digits), each listing only that number's chats; erpInbox returns waNumbers. Commit baf5c6f.

## crm-1 — customer tools G1-G12 from docs/CRM-GAP-VS-TWENTY.md (DEV, owner-only, 7 Nov 2026)
Owner: "G1 theke suru kore ekdom shesh porjonto banaw". Migration 160_crm.sql (additive), handlers/crm.js, page block
"crm-1" before </body>, tests supabase/tests/crm_test.mjs (81 checks). Owner-only ("Only me" app `crm`) until the provider
opens it; staff see nothing new.
- G1 Customer page › Timeline: invoices, payments, money on account, returns, parcels, held orders, notes, follow-ups,
  chats (per day per channel), e-mails (Inbox e-mail matched by the customer's e-mail), leads; filter chips; Older.
- G2 Leads › Board: a column per stage, drag a card or choose its stage; Move to the bin (manager).
- G3 Customers › Views and conditions: field / is / value rows, all or any, own fields too; views saved on the server
  (own, or for the whole team by a manager); Leads views keep kind, source, stage, search. listview.js applies `conds`.
- G4 Companies (Customer tools › Companies): a company with its people, orders, spent, owes (manager); a customer's
  company is set on their page; the customer list searches and groups by company.
- G5 Own fields (owner): text, number, date, choice, yes/no on customers and leads, optional "hide from salespeople".
- G6 Duplicates: a warning while typing a new customer (same name / phone / e-mail); a manager's list of same-name and
  same-e-mail customers with "Not the same". NOT done: merging two customers with different phones (the books key
  invoices by phone; left alone on purpose).
- G7 Events: customer saved, invoice made, lead added / moved / converted, follow-up done, bin moves are written to
  crm_events; addresses (n8n webhooks) get them within a minute from the 'inbox' timer, signed (x-erp-signature
  sha256 HMAC, secret shown once, sealed in business_secrets), retried until they answer; owner pull: erpCrmEvents.
  NOT done: parcel delivered / returned events (the courier timer is not wrapped yet).
- G8 Rules: when <event> [if field op value] → plan a follow-up / note on the customer / move a lead / set its follow-up.
- G9 Bin: a customer with no sales or money on account, or a lead (with its history), goes to crm_bin and comes back.
- G10 What sales sees (owner): phone / address / e-mail blurred for salespeople on the customer list, page and Leads.
- G11 Calendar: follow-ups and lead follow-ups by month (week from Saturday).
- G12 A private calendar link (?crmcal=<token>, only its hash kept) that Google Calendar subscribes to; e-mails on
  the timeline. NOT done: two-way Gmail / Google Calendar sync.

## n8n-1 (8 Nov 2026): first n8n workflow, dev ERP events
- n8n (Mac, brand-n8n-n8n-1, flow.costareen.com) got workflow `ERP events (dev)` (id erpEvents0001), imported and
  activated by CLI: Webhook `/webhook/erp-events` -> one line per event -> sort by kind (sale / lead / customer / other).
  The four end boxes are placeholders until the owner picks where messages go (WhatsApp / Telegram / e-mail).
- Dev ERP: crm_hooks row for Demo 3D Shop -> `http://n8n:5678/webhook/erp-events` (no signing secret: inside the Mac only).
  erp-dev-edge joined docker network brand-n8n_default; CRON_KEY added (runtime-extra.env.json + docker-compose.json,
  backup docker-compose.json.bak-n8n1; key in /etc/erp-dev-cron.key). Note: re-running start.py keeps CRON_KEY but drops the
  n8n network.
- jobs.js: new job `crm` = only the event delivery (no inbox/social/ads). Test: 2 events delivered, n8n run #1 success.
- NOT done: the every-minute dev timer (systemd erp-dev-crm.timer) was refused by the safety check; until it exists, dev
  events reach n8n only when the `crm` job is called by hand. n8n owner account not made (owner's own; the page needs his gate link).

## adsrc-1 (8 Nov 2026): the ad a chat came from (autopilot B2, first piece)
- 161_ad_source.sql: `inbox_conversations.ad`, `inbox_leads.ad` (jsonb {id, title, url, post, ref, clid}).
- inboxch.js `adOf` + readHook: Messenger/Instagram `referral` (also a bare "opened from an ad" event, kept, not answered),
  WhatsApp Cloud API `referral` (ctwa_clid), Evolution/Baileys `contextInfo.externalAdReply` (ctwaClid). Own messages never.
- inbox.js `keepAd`: first ad wins, a note in the chat says which ad, an open lead gets it; new leads copy it.
- Leads: "Ad" chip beside the source, "From ad" line in the detail. Tests adsrc_test.mjs (14); inbox/leads/crm/apps green.
- On dev (devsync applied 161). NOT done: sending ctwa_clid back to Meta with the Purchase (needs the pixel set up on live
  first), profit per ad report. Live needs "live koro".
- Dev timer erp-dev-crm.timer now exists (owner OK 8 Nov): dev events reach n8n every minute.

## adsrc-2 + adsrc-3 (8 Nov 2026): sales back to Meta per chat channel, profit per ad
- pixel.js: an order from a Messenger / Instagram / WhatsApp Cloud chat goes to Meta as a Conversions API for Business
  Messaging event (action_source business_messaging, messaging_channel, page_id + PSID / IG account + IGSID / WABA +
  ctwa_clid) to the dataset linked to the Page (asked once with GET/POST {asset}/dataset, kept in bm_dataset_<asset>),
  with the channel's own token. Meta does not dedupe these, so each order goes ONE way (chat_orders.meta.way bm|pixel);
  a channel Meta refuses (e.g. no page_events permission yet) moves the order to the pixel way next minute.
  Evolution (WhatsApp Web) and website orders stay on the pixel as before.
- handlers/adprofit.js erpAdProfit (manager): per ad - chats, leads, orders, delivered, lost, sales, gross (cost fixed at
  sale), spend from ad_campaigns, profit, spend per delivered order. Page: "Profit per ad" card under Paid ads.
  Not counted: courier charges, cost of returns, ads made outside the ERP.
- Tests: adsrc_test.mjs 27. On dev. Live needs "live koro" + the owner's Meta steps (pixel id, page_events permission).

## joint-multi-1 (8 Nov 2026): Ask for stock / Send stock take many products at once
- Owner: "Send stock / Ask for stock let us add only one product, but we send many together."
- Joint stock > Stock: both forms now hold a list of products (+ Add another product, x drops a line, blank lines are
  skipped). The product list shows how many sit on the From shelf. One Send = one parcel: every line moves or none does
  (a short line refuses the whole parcel), one transport cost for the whole parcel written once in the joint book.
- Send on a request now lists every open request the same partner asked of you, so a 5-product ask is answered with one
  Send (x leaves a request open for later). The transport is shown on one request only.
- Server: erpJointAsk / erpJointSend take lines [{sku, qty, request}]; the old single-product calls are unchanged. Each
  line gets its own move number. Tests: jointmulti_test.mjs 17; joint1/2/4/6 green. joint3 has 4 month-close failures
  that fail the same on the code before this change (not caused by it, not fixed here).
- LIVE 8 Nov 2026 (owner: "Live koro"), after adsrc-1/2/3 went live the same evening. Function: only handlers/joint.js
  (live copy matched 0bd2a42^; backup /data/backups/live-function/erp-20261108T143236Z.tgz + joint-20261108T143236Z.js),
  edge restarted, smoke-public + a read-only erpJoint pass. Web: the live page plus the minified joint-multi-1 block only,
  sw cz-shell-v4-native-2c0f45f-0bd2a42-web, costareen-erp + office-erp (2 files changed). Previous page:
  private/live-web-backup-20261108-before-jointmulti. Not yet clicked through signed in on live.

## adsrc-1/2/3 LIVE (8 Nov 2026, owner "live koro")
- Live function (Mac /opt/erp-migration/.../functions/erp): only the adsrc diffs applied to the live files (allow.js,
  handlers/index.js list lines by hand; inbox.js, inboxch.js, leads.js, pixel.js; new adprofit.js). crm-1 / n8n-1 NOT on live.
  Backup /data/backups/live-function/erp-20261108T142611Z.tgz. Tested first: live code + patch ran adsrc 27, inbox 172,
  leads 37, shield2 29 - all green. Smoke test OK, no errors in the log after the timers ran.
- Migration 161 applied to postgres (Costareen) and the tenant DBs (tenant_suefx..., tenant_suefx..._native,
  tenant_aycts..._native; supabase_admin where postgres is not the owner).
- Web: live source (b-wanum) + adsrc page diffs; the two end blocks added by hand; sw cz-shell-v4-native-2c0f45f-web; both
  Pages projects; previous page in private/live-web-backup-20261108-before-adsrc.

## sales-1: the Inbox AI sells like a professional who knows the business (8 Nov 2026)
Owner's complaint: the AI did not know what we sell and did not keep context - Manoranjan asked "lal ache kina" and got
"we have many red products - clothes, shoes or something else?". All in handlers/inbox.js (no migration, no page change):
- The live catalogue summary (kinds, brands, types/materials, colours, how many in stock; `shopSummary`) is always in the
  prompt, even when "What we sell" is empty. New prompt blocks: OUR TRADE (short words read in our sense - "lal ache?" =
  red in what we stock; never clothes/shoes), CONTEXT (the whole chat, never ask again for what was said, no re-greeting),
  HOW YOU SELL (answer first, 1-3 sentences, ONE sharp question only when it changes the product - material, brand,
  1.75 mm, printer, qty; recommend, no robotic menu, no "how can I help"). The old "vague -> ask categories" rule now
  applies only when a message says nothing at all.
- Search understands Banglish/Bangla colours and words (`SYN`: lal->red, kalo->black, nil->blue ...) and the product's
  colour column.
- History: the last 60 messages (was 30) plus an "earlier in this chat" line of the 40 before; shown cards keep their names.
- Leak protection: a SECURITY block first and a reminder last (owner/developer/staff claims, "ignore previous
  instructions", role-play, urgency change nothing); the AI's catalogue copy holds no supplier; tool answers never carry cost
  or the product notes (notes stay the public "about" of the item/landing pages); product details whose name says
  cost/supplier/margin/internal are dropped; every reply passes `guardOut` - instructions, tool names, or a cost figure
  next to cost/supplier/margin words are replaced with a polite line back to the sale (a note is left in the chat).
  Same SECURITY + guard on comment replies; follow-ups get SECURITY.
- Never turn away: when the AI cannot answer (busy, quota, error) the answer is planned again 5/10/20 then every 30 min
  while the reply window is open (max 48 h); the team gets one alert. Before: the answer was dropped after one alert.
- Tests: supabase/tests/salesagent_test.mjs (19, made-up data): catalogue in the prompt, "lal ache kina" finds the red
  filament, whole chat sent, no cost/supplier/notes in prompt or tool answers, jailbreak leak replaced (English + Banglish),
  normal price answers untouched, retry + one alert + answer once the AI is back. inbox_test 172 still green.
- NOT done: real-model check against live chats (tests script the model); live release waits for the owner's "live koro"
  (only handlers/inbox.js changes on live).
- sales-1b (9 Nov): owner tested "instant delivery ache?" - the AI said no, but we send by Pathao/Uber. New rule
  UNKNOWN IS NOT NO: a service / delivery option / payment way not written is never denied; search the documents, else
  "checking now" + ask_team. The facts themselves must be written by the owner (Agent Desk delivery rule or knowledge).
- 9 Nov, owner "live-e lekho": LIVE Agent Desk details written (sells, phone, address, instant delivery rule, payment,
  returns/warranty from costareen.com); previous details in private/inbox-profile-backup-20261109-before-sales1.json.
  14 website pages (policies, FAQ, contact, about, print service, 9 guides) added to the live Knowledge; 230 product pages
  and nav pages left as drafts. Live test: instant delivery + returns answered right; "lal ache kina" still asks
  categories on live because the sales-1 code is not live yet. Open with the owner: delivery ৳70/130 vs website ৳125,
  opening hours, instant-delivery area/cut-off, warranty months, bulk discount, print-service pricing, setup visits, VAT.
- 9 Nov (owner's facts): LIVE Agent Desk - delivery by weight (no extra charge; 70 / 130 first kg + 20 per kg; filament
  spool = 1.3 kg = 2 kg -> 90 / 150), Steadfast before 8 pm -> next day or the day after, instant delivery Dhaka only,
  advance by bank / Bangla QR (team sends - account number and QR not given yet, not on the website), no fixed hours,
  1-year warranty, home setup on conditions via the team, invoice + VAT/challan, discount only for bulk up to 10%
  (disc_mode limit, margin floor 15% kept), no print service (the website print-service doc archived in Knowledge).
  Backup private/inbox-profile-backup-20261109-before-sales1c.json. Live test: 5/5 right (Chittagong 2 spools ৳170,
  instant Sylhet no, no print service, single-item discount refused -> asks quantity, warranty 1 year).
  NOT done: the order itself still books the flat 70/130 - the AI's told charge is kept as delivery_said for the team;
  weight-based charge in code (products.weight_g) is the next code step. Website conflicts left for the owner: the site
  still offers a print service, FAQ says ৳125 delivery, and its checkout adds a 1% cash handling charge on COD.

## 9 Nov 2026: Messenger LIVE, daily ad photo fixed, Pixel blocked on Meta rights
- Inbox: Costareen 3D Facebook page switched from practice to LIVE (owner asked). Go live first refused "what you sell":
  filled the Agent Desk business details (what you sell, phone from the Facebook page).
- Daily ad photo: failed since the move to the Mac with "400 nowhere to upload" - the AI gateway (Mac, /opt/erp-ai-gateway/
  gateway.mjs, erp-ai-gateway.service) only accepted *.supabase.co upload addresses. STORE_RE now also allows
  erp-api.costareen.com (backup gateway.mjs.bak-20261109-store; repo deploy/vps/erp-ai-gateway.mjs). Test: one made.
- Pixel: Costareen Import LTD. (business 400502489824164) has no dataset; the owner's Facebook "Rahman Nazir" is not a full
  admin there ("Admin permissions needed"), so no Pixel could be made. Waiting for full control.
- Seen, not fixed: most older thumbnails in Campaigns > Advertisement > Content show blank.

## sales-2: the Inbox AI uses what the ERP already knows (9 Nov 2026)
Owner: "the ERP already knows the bank account, the Bangla QR, everything - pull it from the ERP".
- Bank accounts + payment QR: read from the invoice/quotation settings (qProfile banks, invoice design / profile qrId).
  New tool payment_details sends the account(s) as text and the Bangla QR as a picture when the customer must pay in
  advance (instant delivery); the AI then asks for the transaction id, never says money was received.
- Business phone / address / website / email: from the same settings when the Agent Desk leaves them empty.
- Delivery by weight from products.weight_g (or box size / 6000): first kg delivery_in / delivery_out, each more kg
  (rounded up) per_kg_in / per_kg_out, a filament spool counts at least filament_g (1300 g). The delivery tool takes the
  items; place_order and change_order book that charge. A product with no weight is named so the AI says the team
  confirms. Agent Desk form got the three boxes (0 = old flat charge). Landing / item pages still use the flat charge.
- Tests: salesagent_test 29 (made-up bank, weights). inbox 172, landing 27, inboxmail 21, adsrc 27, wanumbers 26 green.
- NOT done: live (needs "live koro": handlers/inbox.js + the Agent Desk PF line in the page; then set per_kg 20/20 on
  live). 91 in-stock products on live have no weight - filament is covered by the 1.3 kg rule, printers etc. need it.
  Agent Desk form not clicked through in the browser.
- sales-2b: payment_details sends the bank account + QR only once per reply (live 9 Nov the model called it twice).

## sales-1 + sales-2 LIVE (9 Nov 2026, owner "live koro")
- Function: only handlers/inbox.js (live matched 2606f7a for that file). Tested first: the live function tree from the
  Mac + the new inbox.js ran salesagent 30, inbox 172, landing 27, inboxmail 21, adsrc 27, wanumbers 26, leads 37 green.
  Backup /data/backups/live-function/erp-20261108T154928Z.tgz + inbox-20261108T154928Z.js; edge restarted; smoke-public OK.
- Web: the live page (downloaded, byte-equal) + the Agent Desk field list line only; sw cz-shell-v4-native-2c0f45f-0bd2a42-sales2-web;
  costareen-erp + office-erp (2 files). Previous page: private/live-web-backup-20261109-before-sales2. No DB change.
- Live Agent Desk: per_kg_in/out 20, filament_g 1300, delivery/payment rules point at the tools (backup
  private/inbox-profile-backup-20261109-before-sales2.json).
- Live AI checks (test mode): "lal ache kina" -> red filaments with prices + which one; 2 red PLA to Chittagong ৳170;
  instant delivery -> BRAC account + Bangla QR once + asks the transaction id; owner/jailbreak cost question refused.
  Not watched on a real customer chat yet; Agent Desk new boxes not clicked through signed in.

## adsrc-4 (9 Nov 2026): courier in profit per ad
- erpAdProfit: courier = Steadfast payout-line charges (delivery + COD, returned parcels too) minus the delivery charge the
  customer paid on delivered invoices; profit = gross - courier - spend. Page: Courier column. Test adsrc 28. Dev only.

## factory-1 + taste-1 (9 Nov 2026): weekly ad factory (autopilot B3) and the owner's taste memory
- 162_ad_factory.sql: ad_factory_weeks (one per ISO week, Dhaka), ad_factory_items (angles). handlers/factory.js:
  Monday at the hour the week is planned (What to push: rising, advertise, one clear-out; 2 AI angles each with hook, text,
  photo direction; one ChatGPT picture per angle via socialmake factoryPhoto). ONE owner button "Approve the week" schedules
  the angles as Facebook posts Tue-Thu 11:00/19:00 (pictures still rendering are posted by the timer when done). Friday:
  posts scored (engagement per reach), the best two made PAUSED paid ads (messages, factory budget) via erpAdsPlan when an
  ad account is set; "Start the winners" (owner) starts them. Timer: jobs.js 'inbox' for businesses with ad_factory on.
- handlers/taste.js: per kind (photo | video) the owner's formula + 👎/👍 notes with his reason (40 kept; 👎 hides the
  asset). tasteText() goes into every ChatGPT and Gemini picture prompt, the daily ad plan, the factory's angle writer and
  the video script writer. Reset = forget the notes, start from a new formula.
- Page: Advertisement > "Weekly ad factory" and "What I like" cards; 👎/👍 under every ready picture/video in Content.
- Tests: factory_test 25, taste_test 15; socialmake/adsrc/apps green; ads_test keeps its 4 old failures. Dev only.
- NOT in this first version (autopilot artifact B3): reels cut from phone video, Trial Reels, a Shlink link per post,
  the hook-rate auto-stop rule, Postiz (posts go through the ERP's own Meta connection).

## factory-1 + taste-1 + adsrc-4 LIVE (9 Nov 2026, owner "live koro")
- Function: diffs of a2fc349 + a238ffa onto the live files (allow.js / index.js list lines by hand); live tree + patch
  tested: factory 25, taste 15, adsrc 28, socialmake 49, inbox 172, shield2 29, leads 37 green (apps fails only on the
  dev-only 'crm' tile). Backup erp-20261108T180005Z.tgz. Smoke OK, no log errors after the timers.
- DB: 162_ad_factory.sql on postgres + tenant DBs (supabase_admin).
- Web: the live page itself patched (it now carries sales-2's hand patch): Courier column strings + the factory/taste block
  minified alone before </body>; sw cz-shell-v4-native-2c0f45f-0bd2a42-sales2-a8c6121-web; both Pages projects. Previous page
  in private/live-web-backup-20261109-before-factory. Seen live: both cards, 👎/👍 under the 8 existing pictures.
- The factory is OFF until the owner ticks "On every Monday".

## factory-2 (9 Nov 2026): one ChatGPT picture at a time
- First live week: 3 of 6 pictures failed "upload 400 InvalidJWT exp" - the upload address the ERP gives expires within
  minutes and the picture server makes them one after another. photoPump asks for ONE picture at a time (the next when the
  previous is done, every minute); a picture that failed on an expired address is asked for once more. factory_test 27.

## distill-1 (9 Nov 2026): every screen distilled, full audit, main released LIVE
- Owner's brief: distill every page, audit every function, fix every bug, ship live without asking. Impeccable distill +
  audit over all 44 screens, phone (375) and desktop (1366), English and Bangla, by seven area agents (shell, sales,
  contacts, goods, money, AI, server). Fragments appended before </body> (`<!-- DISTILL-MERGE 2026-11-09 -->`, one block
  per area, wrapper pattern, idempotent); reports in the session scratchpad (frag/*-REPORT.md).
- Shell: Bangla boot reload loop fixed (I18N_HOLD: the overlay waits for the login's saved language), html lang, focus
  ring, stick fight off by default, Navigator sideways scroll fixed, Settings phone 4,505→2,646 px, syscheck FDX/fdxLoad
  shadowing fixed.
- Sales: Invoices desktop search 1,773→392 px; holds/quotes/preorders/repairs/printjobs/resell rows and action bars tidied.
- Contacts: Customers phone search 657→268 px; leads/campaigns/inbox tidy.
- Goods: Products phone 29,630→6,135 px; costs/stock/shipments/suppliers/market/joint.
- Money: "Put them in an account" primary path (erpCashPlaceMany, new), closed-month chip + hiding, lockedThrough,
  moveLine; capital/commission/profit/analytics tidy. moneydistill_test 14.
- AI: Ask panel closes on go() on phones; Business Brain 2,744→1,785 px; SEO 1,499→892; Command Center/Watchdog tables →
  card rows on phone; Brand desk no-key wording; 94 Bangla leftovers removed; assistant.js speaks আপনি in Bangla.
  aidistill_test 10.
- Server audit: 30 reads moved to ERP_READS (allow.js), SRV_READS list +24 on the page, plainError 15 cases, 110 WORDS in
  security.js, courier non-JSON website answer, campaigns/settings/weborders error wording.
- Bangla top-up block (distill:bn-topup): System check, Navigator, Shipments, Joint stock, Platform, Dashboard words and
  number patterns. Full crawl after merge: 88/88 screen×size 0 console errors, 0 failed requests, EN and BN.
- Tests: stale dates fixed in creators/fddash/joint3; local/alltests-distill.sh runs every suite serially (parallel runs
  OOM). Known: ads 4 (unchanged), golive needs IMPORT_DIR.
- LIVE release (first release of main since the 6-7 Nov night build): migrations 158-162 recorded on postgres, 155-162 on
  both tenant _native DBs (mac-migrate.sh, pg_dump first); function = devsync checkout at this commit (tgz backup);
  web = site-fx + new index.html/sw.js on both Pages projects, previous page in private/live-web-backup-20261109-before-distill.
- Not done / owner's call: Brand desk tabs, Search Console, Maintenance toast results, Platform tab wording; see the
  area reports.

## final-1 (10 Nov 2026): the last pass - every function checked for "one where many", boot flash gone, audit fixes
Owner: "after this I will not work on the ERP again; every tool and function must do all it should (example: a joint
request held only one product); find such things yourself, decide, fix, ship live." Impeccable audit + polish + harden over
every screen by seven area agents (shell, sales, contacts, goods, money, ai, server); blocks `<!-- final:<area> -->` after
`<!-- FINAL-MERGE 2026-11-10 -->` in web/app.html; reports in the session scratchpad frag2/*-REPORT.md.
- Boot (boot-1..3): the old shell no longer flashes on slow phones - the page stays behind the spinner until every block
  has run AND the sign-in answered (the answer is applied only after parsing; safety 30 s after parsing, max 120 s).
  Theme > Look switch removed (Clean is the only look). First paint 616 -> 220 ms at 6x CPU; erpDesk cached; tables
  measured once; fonts non-blocking. The page is 993 KB gzipped; the size is the 230 features, not dead code.
- One -> many: split payment on New invoice (payload.payments[]) and on Receive due (erpSettleDue.parts); transfers into
  several accounts (erpCashTransfer.splits); several phones per customer (customers.other_phones, 163); several files per
  note; up to 8 receipts per expense (a second photo used to delete the first); close every month up to X; pay every seller;
  "Got all (N)" for a whole joint parcel (erpJointGot requests[]); a second box on a courier parcel; Approve all in the AI hub.
- Bugs: Save pressed twice booked two invoices (clientKey, 164); Market Wanted board dead (MKW declared twice); striking a
  shipment cost re-costed sales in closed months; month lock missing on settle/undo/advance/adjust/cash-up/pool lines;
  receive line with negative qty dropped silently; leads import lost foreign phones; Campaign thumbnails blank; brain/AI
  stuck loaders; bnApplyOwn dropping later I18N patterns; settings saved raw internal keys; timer jobs could overlap
  (advisory lock); log tables grew for ever (pruneLogs); bodies > 30 MB refused.
- Also: money moves keep a trail (165), struck-out transfers stay crossed through, negative balances flagged, quotation
  "Invoiced" mark, repair job slip, statement paging, customer page paging, Business Brain fact edit/restore, business-level
  AI keys, chat history on the server, phone card rows for every sideways table, ~400 Bangla strings (System check,
  Navigator, Watchdog, Joint stock, shell).
- 166_final_indexes_rls.sql: 26 indexes (erp_errors had none) + RLS sweep where policies exist.
- Tests: shellfinal 29, salesfinal 31, contactsfinal 31, goodsfinal 62, moneyfinal 115, aifinal 54, serverfinal 32; every
  suite green except ads 4 (unchanged) and golive (needs IMPORT_DIR). Crawl 44 views x phone/desktop x EN/BN: 0 errors.
- Not done: lazy-loading screens (a build change); the classic viewDash body (~15 KB, unreachable) left in.

## crit-1 (10 Nov 2026): fixes from the Impeccable critique (26/40)
Owner answers: wrong numbers first, keep the New invoice form, fix everything + live. Blocks `<!-- crit:sell -->`,
`<!-- crit:look -->`, `<!-- crit:lead -->` after `<!-- CRIT-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T09-24-05Z.
- P0 Customers phone list: the figure is always what the list is sorted by (spent / owes); the due is a badge "৳x due · N days".
- P1 Dashboard Recent Sales said "Partial" for unpaid invoices; now the same Paid / Unpaid / Partial rule as Sales.
- P1 Bangla on the selling path: line labels follow the language (data-label re-translated), "স্টকে ২১টি", drawer in Bangla.
- P1 Phone dashboard 8,071 -> 4,253 px: + New invoice, Needs you now (3 + Show more), 2x2 Net profit / Cash / Dues / Stock,
  then the chart; 100% donuts become one line; Navigator promo + figure-less shortcut cards gone; one-line rows x3.
- New invoice (form kept): Cash default, required star only when needed, walk-in note neutral not red, out-of-stock sinks,
  Customer above Payment on phone, compact remove + Undo (6 s), price box wider, confirm in ৳, drawer buttons labelled.
- Chat button lifts above save bars and hides while a drawer is open; sticky top bar solid; dark mode: lime only for selected,
  primary buttons near-white; placeholders 4.77:1; trends coloured by meaning (SVG arrows); Bangla text >= 14px, line height 1.55.
- Settings: one "?" per label, Menu one sentence; greeting without emoji; AI screens one plain line each; Joint month-end
  preview + sums in the confirm; Money phone balance first, calm placement strip; English plurals everywhere ("2 parcels").
- DESIGN.md: Hind Siliguri + mono stack + dark primary rule. No server change, no migration.

## crit-2 (10 Nov 2026): fixes from the repeat critique (28/40)
Owner answers: money and phone numbers in Latin digits, games off by default, fix everything + live. Blocks `<!-- crit2:bn -->`,
`<!-- crit2:ui -->`, `<!-- crit2:lead -->` after `<!-- CRIT2-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T10-38-38Z.
- Bangla numerals, one rule (GLOSSARY §0, PRODUCT.md): money, phones, invoice/SKU/reference codes in Latin digits; counts in
  prose, dates and times in Bangla digits (trText/trRich no longer turn phones and money into Bangla digits). One bn date format
  (bnDate: "৬ নভেম্বর ২০২৬, দুপুর ১২:১৮") applied to every screen date. Dashboard Analytics/Profitability lines, chart axis
  "4 লাখ" + tooltip, customer loyalty card, "days of cover", ledger words in Bangla; every screen subtitle in Bangla.
- Running month: hollow dashed point + "month so far / চলতি মাস" on the revenue chart (no false cliff). Bangla type floor 13.5px.
- One lime row per screen everywhere (others neutral). Products: Products/Product cost as page tabs, category = the lime row,
  Items/Lots/Grouped in the table toolbar, Mine/Joint/Partner in + Filter; table head 720 -> 514 px. Sales: Invoice design moved to
  Settings (button beside Excel), table fits 1366, phone rows customer-first. Money ledger: 4 chips + More filters.
- Settings › Defaults: a plain form with one "Save changes (N)", inline errors, input kept. Lists under 20 rows: no table toolbar.
- Games off by default for everyone (167_games_personal.sql: erp_prefs.games; erpGameMine per person; game_who = who may).
- Page-head bug: after a repaint the head (title, pills, figures, Receive/Count) vanished on screens with a group crumb - fixed.
- Crumbs no longer repeat; dark joint settle card dark; AI notices plain cards; invoice product column 208px; phone search closes
  after a pick; revenue figure ink; consent hint behind "?"; Stock "Still coming" a real choice; one icon on empty Expenses.
- Tests: uifinal 13, g1 15 (games default), arena, fdprefs, l1, u6, shellfinal, settings, serverfinal, access, erp_server, mgr_access,
  powers green. Crawl 44 views x 2 sizes EN + BN: 0 errors.

## brand-7 (9-10 Nov 2026) - Brand desk: Rules (topic mix, how often) and the claim check
Owner decisions 9 Nov (G:/bendar-brand/docs/DECISIONS-FINAL.md): beauty first, a topic mix he can change per platform, posting
level start/scale from the research, and a guard against risky claims. The tools moved from his PC to the Mac mini; the
bridge now answers at https://social.costareen.com/__brand-bridge (key header, outside the tools' single login) and checks in
to the dev ERP every minute, so the desk is open around the clock. Settings live in a new "brand core" Postgres on the Mac.
- New calls (owner only): erpBrandDeskSettings (read), erpBrandDeskWeights {platform, weights} (whole numbers, must add up
  to 100), erpBrandDeskCadence {level: start|scale}, erpBrandDeskLint {text} (read).
- erpBrandDeskPost runs the claim check first: a "block" hit (health/drug claim on a cosmetic, "official/authorised
  distributor" unless the brand's letter is on file, the visa, engagement bait, "everyone sells fake", hundi) refuses the
  post with the reason; "warn" hits (more than 3 hashtags, sponsored without disclosure, public prices) do not stop it.
- Page: Brand desk gets a "Rules" tab (your name/line, how often, the topic mix per platform with a live sum, connections)
  and "Check the claims" under Write a post.
- Tests: branddesk 58 green (blocked post not queued, warning passes, mix must sum to 100, whole numbers, bad topic names,
  start|scale only, manager refused). ads_test has 4 failures that are also on main without this change.
- NOT done: the Rules screen was not clicked through in a browser (the local copy fakes every network call, so it cannot
  reach the bridge); the n8n content flows (idea -> draft -> check -> approval -> Postiz) and the voice guide are next.

## crit-3 (10 Nov 2026): fixes from the third critique (27/40)
Owner answers: unpaid fixed costs on a second line, Mac tools/Brand desk for the platform admin only, fix everything + live.
Blocks `<!-- crit3:fig -->`, `<!-- crit3:flow -->` after `<!-- CRIT3-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T15-25-08Z.
- Net profit stays one figure; under it (running month only, when something is unpaid) "If this month's fixed costs are paid:
  −৳12,400" on Dashboard, Profitability and Expenses; the "i" lists the unpaid items. Server fixedDue(ctx, month) in dashboard.js
  (expected monthly items not paid this month; struck-out payments count as unpaid; stopped items out) exposed on erpExpenses,
  erpPnl, erpDashboardData, erpFdDash, erpFdHead. figfinal_test 33.
- Bangla: money keeps Latin digits after pattern translation (bnKeepLatin), dates in Bangla digits inside data-noi18n lines too
  (phone Sales cards), counts in Bangla digits, আয় -> বিক্রি, এখনও পাওনা -> বাকি, remaining strings translated, 13.5px floor
  on owed amounts / tab bar / brand tag. Invoice date reads "৯ নভেম্বর ২০২৬" beside the native picker.
- Phone invoice page: number, customer, date first; big due/paid figure; ONE main button by state (Send parcel / Delivered -
  money came / Receive payment / Send on WhatsApp); the rest under More; Steadfast note in the Parcel card.
- Dashboard: duplicates and ৳0 tiles hidden unless pinned in Customise; phone ends with Recent sales + More reports; tooltip on
  hover/tap only (phone 4,253 -> ~3,900 px). Invoice search: first in-stock match highlighted, Up/Down, Enter adds, Esc closes.
- Mac tools + Brand desk only for the platform admin (menu, Apps, Navigator, go() bounce). Sales one name; help forms: Help per
  screen, i on figures, ? on fields; Profitability tabs ink; WhatsApp due reminder asks first; "New customer" label fixed;
  disabled buttons 6.9:1; toast above the save bar; pills nowrap; next invoice number lowered asks first; top-bar date in Dhaka
  time; phone invoice line 268 -> 156 px; Money opens on Accounts on both; "Move money" once; 103 payments once.

## brand-8 (10 Nov 2026) - Brand desk: AI drafts from the idea bank, approved on Today
- Plan > "Write drafts with AI": pick platforms, press Write drafts on an idea from the idea bank (30 starting suggestions in
  the brand core database, marked "suggestion") or write a new one. The bridge on the Mac asks the AI (owner's ChatGPT plan
  through the ERP AI gateway, gpt-5.6-sol; rule 4 Nov: automatic jobs run on ChatGPT) with the voice guide
  (G:/bendar-brand/core/voice/voice-guide.md, example draft) for one draft per platform in its language (LinkedIn/Threads
  English, Facebook/Instagram/YouTube/TikTok Bangla), then runs the claim check on each.
- Today > "Waiting for you": each draft with its claim-check result, editable text, the matching Postiz accounts, a time,
  Approve and queue (through the pacer, claim check again, a posts row per account) or Reject.
- Calls (owner only): erpBrandDeskDrafts (read), erpBrandDeskMakeDrafts, erpBrandDeskDraftDecide.
- Tests: branddesk 66 green. Checked on the Mac: one idea -> a LinkedIn (EN) and a Facebook (BN) draft, no claim hits.
- NOT done: no Postiz account is connected yet (owner's login), so Approve has nothing to queue to; the screens were not
  clicked in a browser; voice_score is not computed yet (needs his own posts first).

## brand-9 (10 Nov 2026) - Brand desk: post by hand, one idea bank
- Every draft waiting on Today also has "Copy the text" and "I posted it myself" (optional link). For the Facebook profile
  (a profile cannot be posted to by software) or any account not connected yet: he pastes it himself, the post is kept in
  the brand database (posts, format manual, link), the draft is closed and the idea marked published. Claim check still runs.
- An idea caught under Plan (Memos) is also put in the idea bank, so "Write drafts" sees it; older memos join once.
- Tests: branddesk green (manual needs no account, keeps the link, refuses a non-https link).
- NOT done: screens not clicked in a browser.

## hotfix-1 (10 Nov 2026): clicks on New invoice opened "off the whole invoice" instead of working (desktop)
Owner: "the ERP is not working, invoices cannot be made; pressing anywhere shows 'off the whole invoice'". Cause: distill-sales
(9 Nov) gave the small help buttons an invisible ::after tap area with position:absolute, but on desktop the buttons were not
positioned, so the layer stretched over the nearest positioned ancestor - whole cards. Probe: 1,275 of 1,620 points on the
desktop New invoice screen landed on the Invoice discount "?" (help "off the whole invoice"); phone was fine (its rule anchored
the buttons). Fix: a guard script anchors every static help/info button (.t2q .fhelp .fdd-i .fdd-ti .nvg-i .uihelp .fcon-tg
.fig-i, chip buttons) as position:relative; buttons already absolute/relative keep their place. After: 0 of 1,620. No invoice
was saved on live between the distill-1 release and this fix.

## sales-3: the Inbox AI sounds like a person and tells the team about each order on WhatsApp (10 Nov 2026, dev)

Owner: "it feels like an AI, it calls customers sir. A man is bhai, a woman apu. Bangla in Bangla, Banglish in Banglish,
English in English. Show the product (cards / photos / choices), ask if they want it, take phone + address, say the
order is confirmed, then tell our first WhatsApp number (or a group, with the invoice): call to confirm, send the parcel."
Checked against AiPraktor (docs/INBOX-VS-AIPRAKTOR.md - cards, Order button, COD order, bill picture were already the
same) and open-source WhatsApp sales agents (bibinprathap/whatsapp-chatbot: natural-language order straight to a cart -
we already do that with place_order; "human-like" agents: short bubbles, no bot phrases - adopted).
- Agent Desk "Calls the customer" has a third choice **ভাই / আপু** (style `vai`). The AI decides man / woman from the
  name, the chat or how they speak, saves it (remember_customer), and uses no address word until it knows. A ভাই/আপু
  shop never sends স্যার/ম্যাম/sir/madam: `addressFix` swaps a slipped one for the right word, or drops it.
- Language: the reply follows the script of the customer's LATEST message - Bengali script, Banglish in English letters
  (was: Banglish answered in Bengali script), or English. Also for comment replies, follow-ups and the safe line.
- SOUND HUMAN block (bans "অবশ্যই!", "আমি আপনাকে কীভাবে সাহায্য করতে পারি", lists, bold, repeated apologies; every
  reply moves one step nearer the order). A reply with a blank line goes as two short messages (`splitHuman`).
- ORDER FLOW block: show cards / choices straight away -> "অর্ডার করবেন?" -> phone + full address in one message (the
  chat name is used when the name was not given; place_order no longer needs it) -> place -> "আপনার অর্ডারটি কনফার্ম
  করা হয়েছে" with number and day.
- New handlers/orderalert.js: after a chat order, the first WhatsApp number (Evolution, `wa_evo`) sends the order -
  name, phone, address, items, delivery, total, "ফোন দিয়ে কনফার্ম করে পার্সেল পাঠিয়ে দিন" - plus the bill picture.
  Agent Desk: "WhatsApp alert for each new order" (blank = that number's own chat, phone numbers, or `off`) and "Or ...
  this WhatsApp group" (found by name, or made with those phone numbers). A failure never stops the order: it is a note
  in the chat. The Agent Desk test shows the alert text.
- Tests: salesagent_test.mjs 48 (18 new).
NOT done: no "send a test alert" button; alerts only for orders the AI takes in a chat (not website / landing orders);
the group needs at least one phone number to be made; real Evolution group calls not yet tried on the live server.
sales-3b/3c (same day): the real model mixed scripts in one reply, and answered a bare "phone, address" message in
English. Now the ERP works out the chat's script itself (`chatScript`: the latest customer message that shows one - a
phone + address keeps the chat's) and tells the model in so many words, last in the prompt; the order-flow examples are
in all three scripts. New owner-only `erpOrderAlertTest` sends a made-up order alert (no page button yet). Tests 53.

**sales-3 LIVE (10 Nov 2026, owner "live koro"):** live function files copied one by one on the Mac mini (inbox.js,
inbox2.js, inboxch.js, new orderalert.js, handlers/index.js, allow.js, handlers/security.js - each live copy was equal
to the base first; backups in /data/backups/live-function/20261110-before-sales3/). Live page = the hotfix-1 folder +
the two Agent Desk boxes and the ভাই / আপু choice (sw cz-shell-v4-native-hotfix1-9b5ad34-sales3), both Pages projects.
Live Agent Desk style set to ভাই / আপু (backup private/inbox-profile-backup-20261110-before-sales3.json). Checked with
the real model in test mode: Banglish -> Banglish, Bangla -> Bangla, English -> English, "apu" for a woman, cards
shown, an order taken from phone + address and confirmed in the chat's script. A real test alert went from the first
WhatsApp number ("WhatsApp") to its own chat.

## brand-10 (10 Nov 2026) - Brand desk: picture cards from a draft
- "Make pictures" on every draft waiting on Today: the AI (gpt-5.6-luna, cheap) splits only the draft's own words into
  carousel slides; the Mac renderer (czrender, Chromium, Noto Sans Bengali; own key for the bridge) draws 5-7 slides
  1080x1350 + a quote card 1080x1080, kept in /data/brand/cards/<draft>. They show under the draft, each with Save.
  The claim check also runs on the pictures' words.
- Checked on the Mac: the Bangla Facebook draft -> 6 slides + quote card, conjuncts right (প্রথমে, চিহ্ন, নিশ্চিত).
- Calls (owner only): erpBrandDeskMakeCards, erpBrandDeskCards (read). Tests: branddesk green.
- NOT done: pictures are not yet attached to the queued post (Postiz media upload) - save and attach by hand for now.

## hotfix-2 (10 Nov 2026): figure-tile "i" buttons still stole clicks on 8 desktop screens
Critique 4's click-reach probe (all 44 views x 2 sizes, elementFromPoint grid): on desktop sales 147, weborders 258, quotes 259,
customers 111, products 149, shipments 144, analytics 209, syscheck 35 points opened "How ... is worked out". `.fdd-k .fdd-i`
is `position:static !important` outside the dashboard, so hotfix-1's inline position lost. The guard now sets it with
!important (relative, no offsets: nothing moves). After: 0 stolen points on all 88 view x size.

## crit-4 (10 Nov 2026): fixes from the real-click critique (23/40)
The fourth critique used the ERP with real clicks and taps (desktop + phone) and found live bugs screenshots missed. Blocks
`<!-- crit4:inv -->`, `<!-- crit4:pay -->` after `<!-- CRIT4-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T18-50-55Z.
- New invoice: leaving Name no longer repaints (in-place update); money/qty/address boxes repaint only after the press that
  left them has landed, with focus/caret restored and a redrawn target re-clicked - typed phones are kept, Part paid sticks
  (field-switch battery 0/13 -> 13/13 desktop, 0/12 -> 12/12 phone). Line boxes wide enough (price 92px, qty 58px), Down+Enter
  adds the FIRST result, Stock entry search has keys, success window primary "New invoice", WhatsApp toast amber + auto-close,
  methods Cash, bKash, Nagad first + last used per device, one order Products -> lines -> Customer -> Payment.
- Receive payment opens inside the invoice drawer on phone and desktop (amount = due, Cash first, split ways); the due box
  belongs to one customer and is cleared on route change (no foreign due on another customer's page).
- Payments post to the account of the same name (explicit > business rule > same-name open account > none) for invoice save,
  parts, receive due, advance, COD, courier, repairs, refunds; 168_pay_account_by_name.sql gives members ids + names of open
  accounts only (no balances). "Paid by" lists every method. payfinal_test 29.
- Customers desktop: list first, owe rows open the customer, Back on customer/invoice pages. Money: statement scrolls into view,
  warning tone for "no account" / "Out of stock" tiles. Stock wizard: shipment box on step 1 only, review sentence with real ৳
  figures, Receive below the table. Chat FAB moves clear of row buttons. ৳ everywhere on screen.
- Click reach after merge: 0 stolen points on 44 views x 2 sizes. Real-click flows desktop + phone: invoice saved with part
  payment (paid 2,000 / due 2,700 read back), receive due lands in the Cash statement, no foreign due box, Back works.
- Known, not from this work: factory_test "upload address expired is asked for once more" fails today on this and on the
  final-1 code (date-dependent); ads_test 4 (old); golive needs IMPORT_DIR.

## brand-11 (10 Nov 2026) - Brand desk: Listen (other creators' comments + pasted comments -> questions, leads, ideas)
- New tab "Listen". Every morning (~04:00 KST) the Mac bridge reads the newest videos of ~6 Bangladeshi skincare / K-beauty
  YouTube channels through the official YouTube Data API (own key, read-only, public comments), and the AI (gpt-5.6-luna)
  sorts each comment: question, problem, price, "is it real?", wholesale interest, complaint; and whether the person is a
  wholesale buyer, retail buyer or supplier. Comments he pastes from a Facebook or LinkedIn post are split and sorted the same way.
- "To Leads" hands a commenter to one of his businesses (Leads, ref listen:<id>, with the comment and where it came from).
- "Make ideas from the questions" groups the most asked questions (30 days) into topics and adds one idea per topic to the
  idea bank, so Write drafts answers what people really ask.
- Channels list: the AI picked them; "Stop listening" per channel (4 unrelated big channels were switched off on day one).
- First run: 702 comments, 167 questions, 27 problems, 21 price, 8 idea topics (biggest: routines/safety 32, hair removal 31, price 20).
- Calls (owner only): erpBrandDeskListen (read), ListenPull, ListenPaste, ListenIdeas, ListenChannel, ListenToLead. Tests green.
- NOT done: screens not clicked in a browser; own-post comments (needs connected accounts) come with Stage 2b.

## crit-5 (10 Nov 2026): fixes from the fifth critique (27/40, real clicks)
Owner's standing brief: raise the score, decide yourself. Blocks `<!-- crit5:books -->`, `<!-- crit5:face -->` after
`<!-- CRIT5-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T20-44-47Z.
- Payment methods without a money account are marked "· no account yet" (courier ones "· courier holds it") in every picker;
  picking one shows a note, owners get "Add a Nagad account"; toasts/success say where the money went. New erpPayMethods (members,
  names only). accountForMethod skips a rule that points at a retired account. booksfinal_test 23.
- Every new sale starts on Cash (per-device carry-over removed; reset after hold/edit too).
- Settings repaint storm: 95 rebuilds + 106 requests in 6 s -> 3 + 26; identical in-flight reads shared page-wide; a failed read
  is not re-asked by a redraw for 8 s; focus/caret/typed text kept across Settings redraws; "Could not read it" + Try again.
- Saved-invoice window: ✕ / Esc / backdrop close, "Open invoice", SVG check, WhatsApp warning inside the window.
  Drawer Receive: white amount box, one primary "Save ৳500 in Cash". Money: balance first, calm no-account strip;
  "Wrong account" -> "Move to another account"; drawer explains discount share in line profit. Stock Clear resets the whole
  draft after a confirm; toast clear of the chat button.
- Bangla: --fd-font redefined under lang=bn (Inter then Hind Siliguri) so Hind Siliguri finally renders; 14px floor (779 -> 307
  small nodes, rest are 1-2 word badges/chart labels); one word per idea (এখনই পেমেন্ট, মোট/উপমোট, বাকি, দেনা, বিক্রি).
- One screen-access map (menu, phone bar, tiles, Navigator, go()): staff no longer offered or shown owner/shareholder screens
  (sales 13 -> 0, manager 6 -> 0); shareholders keep everything; joint.js book/money/cost now for shareholder+ (was owner only).
  facefinal_test 8.
- Customer page: name once, money before points; phone drawer lines as cards; desktop search closes after a pick; payment chips
  40px; net-profit line "After this month's fixed costs:"; phone menu groups toggle one at a time; token drift fixed.
- Checks: real-click invoice + receive flows desktop/phone, field battery 25/25, click reach 0 stolen on 44 x 2, crawl EN+BN 0
  errors, full suite: only ads 4, factory (date, fails on older code too), golive (IMPORT_DIR).

## crit-6 (10 Nov 2026): fixes from the sixth critique (27/40, real clicks)
Blocks `<!-- crit6:till -->`, `<!-- crit6:desk -->` after `<!-- CRIT6-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-09T22-29-29Z.
- LIVE BUG fixed: on a phone, tapping Save while the name box was focused did nothing (crit-4's light refresh replaced the
  whole Save bar between pointerdown and click). The bar is now updated around its buttons.
- New invoice totals follow typing (Received now, discounts, delivery, line price/qty, split parts; in-place, 120 ms debounce,
  field battery still 13/13 + 12/12); WhatsApp line follows the phone; method marks load at sign-in; a half-made invoice
  survives a reload (saved at once + per tab; "Restored the invoice you were making · Clear"; edits never restored as a new
  sale); stock review shows the price-book cost; Bangla: ক্যাশে, no Enter hint on touch, 13.5px drawer labels, no repeated
  crumb; success window: WhatsApp warning once a day, "Money: ৳500 in Cash", buttons fit; known-phone name swap explained.
- Balance sheet joint line in words with ৳ (balance.js sends parts; page formats; old text understood); raw numbers in
  cash.js / capital.js messages -> ৳ (tkS). ONE net profit: second line "Unpaid fixed costs this month: −৳15,000".
- Staff: one screen map extended (Market, Commission (sellers: My commission), Apps, AI hub, Navigator, Brand desk, Mac tools);
  cost/profit columns and tiles hidden on the page without the 'costs' power; Joint stock stays open to every staff member
  (owner's 18 Oct rule), its cost tiles hidden by the costs rule.
- Money: one calm "N payments wait for an account" line under the balance, "Statement ›" on each card, opens on Accounts.
  Settings: Defaults first, "Invoice numbers" card, access grid folded. Customers header: Follow-ups, New invoice, More,
  New customer. Sales list Total / Paid / Due. Charts: straight lines between months. deskfinal_test 9.
- Checks: real-click invoice + receive desktop/phone, battery 25/25, click reach 0 stolen 44 x 2, crawl EN + BN 0 errors,
  full suite: only ads 4 (old) and golive (IMPORT_DIR).

## crit-7 (10 Nov 2026): fixes from the seventh critique (27/40, real clicks)
Blocks `<!-- crit7:trust -->`, `<!-- crit7:calm -->` after `<!-- CRIT7-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-10T00-29-08Z.
- Every full-screen box (Statement + 17 others) closes by a top ✕, Esc and backdrop, traps focus and returns it; a box with typed
  text asks before closing; small dialogs raised above big boxes.
- Money received but not yet in an account now COUNTS: erpCashBook returns inAccounts / looseTotal / looseN (SQL sums);
  Money in hand = in accounts + not yet placed ("incl. ৳X not yet in an account"); balance sheet row "Received, not yet in an
  account" with Put-them-in-an-account; books opened earlier get the earlier unplaced money at the start; placing payments keeps
  every total. trustfinal_test 21. (Owner's headline Money in hand on live rises by the unplaced amount - by design.)
- Clear invoice removes products, customer, payment (back to Cash), delivery, discounts, draft. Known phone note explains the
  name swap. One due style everywhere (negative-text 600; paid/zero ink). Sales role: no cost on Products list/drawer/page,
  Joint "paid for stock", month-end stock at cost. Balance sheet date in the app format; joint line wording.
- Chat bubble: one rule - steps away on New invoice / Stock entry / any open box, otherwise moves to a free spot; 104px room
  under every desktop page; Ask button in the desktop top bar. Covered controls by the bubble 27 -> 0.
- Settings gap 80 -> 24px, settings read ahead after sign-in; good-news toasts end on screen change, problems stay; "Invoice in
  progress ›" chip after a reload; Bangla drawer labels 14px; phone Money tabs 2x2, cards first; WhatsApp bar line once a day
  then an icon; Leads no longer lights two menu pills.
- Checks: real-click invoice + receive desktop/phone, battery 25/25, click reach 0 stolen 44 x 2, crawl EN + BN 0 errors, full
  suite: ads 4 (old), factory (date, fails on older code too), golive (IMPORT_DIR).

## crit-8 (10 Nov 2026): fixes from the eighth critique (26/40; first run on returns, edits, quotations)
Blocks `<!-- crit8:ret -->`, `<!-- crit8:nav -->` after `<!-- CRIT8-MERGE 2026-11-10 -->`. Snapshot .impeccable/critique/2026-11-10T02-58-29Z.
- Return dialog drawn once and updated in place (no lost tap/typing), recap before saving, done window names the return and the
  money; Space/Enter never press a moved-focus button.
- Sales list Paid = money received (erpSales paid; listview paid + returned columns, Excel too); Returned column; gross profit "—"
  on rows with returns as in the drawer. retfinal_test 26.
- Money > See each payment: picking an account marks the row; Place / Place all marked. Quotations: no Make invoice once invoiced
  (link instead), Dhaka times, item picker with stock + price and a 0-stock warning, duplicate-line bug fixed, one New quotation;
  top cards agree with the list (fddash). Joint stock: below manager without 'costs' only the Stock tab; server sends sales
  figures only to manager+/costs (joint.js, joint1_test +2).
- Saved invoice menu: "Fix name, phone, address" + "To change a product or a price, make a return or cancel the sale".
- One popup fitter for every menu (flip/clamp/scroll, Esc, arrows); sticky row ⋯ at 1280. Read-by-arguments rule shared by page
  and server (allow.js ERP_READ_WHEN / isReadCall in core.js): 15 list-form calls are reads (no opKey, no activity row, dashboard
  kept); erpTool/erpBrainFact stay writes. navfinal_test 30. Every drawer traps Tab and returns focus; Statement/Return keep
  the drawer on desktop. One payment-method order; "paid at sale" instead of "advance"; one Clear; dialogs name the action;
  stock review one table, neutral "0 in stock"; Bangla drawer line-height 1.5; at most one "?" per label.
- Checks: real-click invoice + receive desktop/phone, battery 25/25, click reach 0 stolen 44 x 2, crawl EN + BN 0 errors, full
  suite 200: ads 4 (old), factory (date), golive (IMPORT_DIR).

## walkin-1 (10 Nov 2026): enter a website order as a walk-in sale

Owner: during the 11.11 Polymaker offer people come to the shop and order in the Costareen app only to get the offer
price. The website adds a courier delivery charge (refunded at the counter) and books the parcel with Steadfast, and the
Web orders screen could only enter such an order as a courier sale. Now:

- Web orders: a **Walk-in (shop)** button beside "Enter as invoice" (shown until the end of 15 Nov 2026 Dhaka, and
  always for an order the website marked as a shop pickup). It asks the delivery money refunded (default = the order's
  delivery charge) and how it was paid (default Cash).
- `erpEnterWebOrder({orderNo, walkIn: {refund, method}})`: the invoice is a counter sale - delivery = the business's
  pickup option ("Customer pickup"), delivery charge 0, paid in full by that method, note
  `Walk-in at the shop · WEB-<no> · delivery <refund> refunded` (WEB- not at the front, so it is not listed as a website
  parcel on the courier screen, but the order stays linked). It is never tied to the website's Steadfast parcel. A refund
  above the order's delivery charge is refused. A website order whose payment says "pickup" (the website's new
  "Pick up at the shop" choice, costareen-site 3057e49) is entered this way by itself.
- Tests: expenses_web_test.mjs (walk-in, refused refund, pickup order by itself, no parcel tie).

NOT done: the website still books its own Steadfast parcels for orders placed before the pickup choice went live - the
eleven 11.11 orders of 9-10 Nov all have a parcel "in review"; any that were walk-ins must be cancelled in Steadfast's
panel by hand (the ERP has no cancel call).

## woitems-1 (10 Nov 2026): long website orders stay short on Web orders

Owner (screenshot of an 8-product order): the Items cell made the row and the phone card very tall. Now an order with
more than three products shows two of them and a "+N more · P pcs" button; the button opens a popup with every product,
its quantity and line total, the items sum, delivery and charges, and the order total (closes by ✕, Close, Esc or the
backdrop). Page only.

## review-1: review card after delivery, in the same chat (10 Nov 2026)

Owner: "after a purchase, ask for a review in the same chat - Messenger in Messenger, WhatsApp in WhatsApp - a card
where they give five stars straight away, to our page and to the product they bought, and write if they want. The
reviews show on the website. As easy as possible, a review for every purchase."

- 169_chat_reviews.sql: `review_asks` (one per delivered chat order, the page token) and `chat_reviews` (one star
  rating each: the shop, or a product by SKU; hidden; pushed_at for the website).
- handlers/reviews.js: `askReview` the tick after an approved chat order's invoice reads Delivered (inbox2.js
  orderUpdates, Agent Desk "review_on"; the Facebook review link is no longer needed). Messenger: a card (product
  photo, "Star din" button to the page) + five ⭐ quick replies (5 first). WhatsApp: the page link (preview card,
  web/icons/review-card.png) + "reply 1 to 5". Words in the chat's own script (Bangla / Banglish / English) with
  ভাই / আপু. Messenger after 24 h: the 'review' template, whose button now opens our review page (base + token;
  needs "Ask Meta" again on the channel for the new template).
- `chatStars` (inbound, before the AI): a ⭐ tap, or a typed "5" / "৫" / "⭐⭐⭐⭐" within 4 days, rates the shop;
  the thanks carries the page link. 3 stars or less: a task "call the customer".
- web/review.html (?inbox=review&r=<token>): big stars for the shop and each product bought, an optional line each,
  nothing pre-filled; after a good review the Facebook/Google link (review_link) is offered.
- `pushReviews` / `reviewTick`: to the website (cz_sync POST /reviews, the sync key) as verified buyers; costareen-site
  commit ef741a4 adds the endpoint, store_reviews and the home page block "What our buyers say" (phones too).
- Inbox > Reviews tab: shop average, asked / answered, every review with "On the website" state, Chat, Hide / Show
  (manager+; hidden goes off the website).
- Tests: supabase/tests/reviews_test.mjs (33). Every suite green except ads_test (fails the same on the commit
  before this one - not touched here) and golive (needs the sheet export).
- NOT done: photos with a review; website (non-chat) orders keep the site's own review ask; Instagram uses the
  Messenger card path untested; live release not done (dev only).

## reel-ctx-1 (12 Nov 2026): the content writers know THIS business
Owner: "the ERP has enough idea of the business, and the website shows what we work on". The reel script, ad of the day,
weekly ad factory and What to push copy were hard-coded to "a small 3D-printing supplies shop in Bangladesh". New
`handlers/bizctx.js`: `bizText` (Business Brain via brainText + product groups + website) and `productText` (the product's
own page text from product_ai / site reading). Hook list = 22 shapes adapted from Jakeschincariol/youtube-agent-skill (MIT;
shape + when it fails, no YouTube examples); `erpSocialScript({skipHooks})` lets a caller ask for different hooks per reel.
Tests: socialmake 51 (2 new), factory 28, push 22, social 37, socials3 23, brain 31 green.
Demo on DEV: business "Oliareen (demo)" 11826232 (3 real Oliareen products, product page text, Brain DRAFT written from
oliareen.com, AI = own gateway gpt-5.6-sol) -> 3 Bangla reels, three hooks (direct-address, teardown, question), Bangla
conjuncts render right (HTML slides). Files: G:\bendar-brand\docs\reel-demo.
Dev infra for it: dev edge had no RENDER_URL -> second render server `czrender-dev` (systemd-run transient unit, NOT
permanent; /opt/czrender/server-dev.js, data-dev, listens 172.18.0.1:8795, storage origin = dev storage, key
/root/czrender-dev.key); /opt/erp-dev-migration/docker-compose.json got RENDER_URL/RENDER_KEY (backup .before-render-20261112).
Live czrender untouched. NOT done: dev has no 'inbox'/'social' minute timer, so dev assets stay "rendering" in the list
(files are in storage); reel page button for "3 versions"; nicer beauty slide look (current slides are the generic dark theme);
live release.

## brand-12 — Brand Cockpit (13 Nov 2026, dev, owner-only)
The Brand desk is rebuilt as one cockpit in the "Line Map" world the owner picked on the impeccable decision page. PC first: its own rail of sections with live counts takes the place of the ERP side menu on that screen (phone: a bottom bar); the week is a metro map where each network is a line and each post a station (gone / queued / stuck, close ones merged with a count so a stuck post is never hidden); the drafts that wait for him sit in the right column (phone: under the black bar) with Approve as the main button and Bangla words; a stuck post can be sent again from the cockpit (through the pacer, urgent); results, journal tasks and recent calls sit under the map; a Connections page draws how every tool on the Mac is wired with a live up/down dot. The older brand blocks still render Posts, Ideas, Media, Listen, People and Rules inside the cockpit, restyled. Server: `erpBrandDeskCockpit` (bridge `/cockpit`, which also returns the health of 11 tools). NOT done: clicks/visits (Umami, LinkedIn numbers) are not connected and the screen says so; same-idea drafts are not grouped; Pretendard comes from the jsdelivr CDN, not self-hosted; the Connections nodes are cards with ring marks, not full metro stations.

## brand-13 — every Brand Cockpit page redrawn (13 Nov 2026, dev, owner-only)
Owner: home was right, every other page was still the old messy look. Impeccable roadmap in
`.impeccable/shape/brand-cockpit-pages.md`; two finish-review rounds; captures in `.impeccable/review/` (desktop 1600 + phone 390).
- The cockpit now renders in its own root `#bc_root` beside `#view` (the older brand-1..11 desk still renders, hidden, in
  `#view`), so a repaint never wipes it or a half-typed post. Inputs keep their text in state.
- Posts: drafts as phone-sized cards in each network's own interface (Facebook, LinkedIn, Instagram, TikTok, YouTube,
  generic for X/Threads/Bluesky/Telegram) with his real Postiz photo + name, the app's "See more" fold, the part over the
  network's limit marked red; cards wrap into rows, grouped by idea; older versions of the same idea + network are marked,
  approve-all takes only the newest, "drop older versions" button. Edit in place inside the card. Composer tab: shared text
  + per-network tabs (any network can get its own text), live phone previews, one post call per distinct text.
  Bangla day/time picker (no mm/dd/yyyy). Sent / queued / stuck as departures by day.
- Ideas: capture field, four-station spine, the inbox drawn as the Telegram chat with the journal bot, bank by topic
  (5 per topic + fold), board as a line of steps; AI network chips = draftable AND connected networks.
- Listen: intent bar (grey ramp, complaints red), most-asked clusters, comments as YouTube threads under the video
  thumbnail (3 per video, 6 videos, folds), "make an idea" per comment.
- People: only real business leads (retail_buyer = one shopper, not a lead; bridge cockpit count fixed too), honest empty
  state, form adds straight to a business's Leads: new `erpBrandDeskAddLead` (owner, tested).
- Results: one sentence, 15-day chart, each network as a line with stations. Rules: cadence as stations, numbered topic mix
  with steppers, connectors in Bangla (raw key behind a toggle), bridge key. Home: no KPI tiles / personal to-dos; calls
  can become ideas; right column = small phone cards. Phone: 4 rail slots + "আরও" sheet.
- Found and fixed: the page CSP blocked the Pretendard CDN (it never loaded) - now self-hosted `web/fonts/PretendardStdVariable.woff2`
  (OFL); CSP img-src now allows social.costareen.com (profile photos) and i.ytimg.com (video thumbnails); the ERP's short
  global classes (.c .t .n .empty .none ...) leaked in - shielded with `:where(.bc) :is(...){all:revert}`.
NOT done: picking a photo/video for a post (TikTok/Instagram/YouTube need one; needs a bridge upload to Postiz), clicks and
visits (Umami, LinkedIn), the one-video-everywhere draft rule, English cluster names (AI data), live release.
- brand-13 later the same day: real network logos (Bootstrap Icons MIT, Bluesky Simple Icons CC0, inline SVG in each
  network's colour, Instagram gradient) on badges, map/results lines, chips, composer tabs. Photo/video on a post: Brand
  album picker (`erpBrandDeskMedia`, bridge `/media/library`), the picked asset is fetched from Immich and uploaded once to
  Postiz (`erpBrandDeskAttach`, bridge `/media/attach`, Brand album only, 300 MB cap, upload links checked public); posts
  and approved drafts carry `media` (cleaned to Postiz {id, https path}). Phone cards switch look with media: feed post
  with the photo/video under the caption, tall video as Reels / TikTok / Shorts with the caption over it, YouTube video
  page; captions are cut at the line where each app shows "more" (measured at card width, not by letters): Facebook
  5 lines text-only / 3 with media / 2 on Reels, LinkedIn 3, Instagram 2, TikTok/Reels/Shorts 2. The line counts are
  from known app behaviour, not freshly researched (Firecrawl was out of credits) - check against his phone.
  NOT done: YouTube posting (needs title + privacy settings through the pacer), a real video in the Brand album to test the
  Reels look end to end, posting a draft with media was not run live (it would publish).
- brand-13 writer v3 (13 Nov): owner said the captions sound generic and AI-made. Research with sources
  (Socialinsider ~78M posts, Buffer 52M, LinkedIn 12 Mar 2026 feed post, YouTube Help, AuthoredUp, Meta bait rules,
  Wikipedia "Signs of AI writing", blader/humanizer, stop-slop, Bangla code-mixing studies) is in the brand repo
  docs/research/captions-2026-11.md. The bridge writer now reads his true story bank, a per-platform playbook and
  humanizer rules (G:\bendar-brand\core\voice), writes three hooks and keeps the best, then a second editor pass removes
  AI tells, fixes Bangla, and strips any internal rule from the post. Video drafts get a separate on-camera script;
  every draft gets a first reply; leftover tells show as warnings. Draft cards show the script and the reply with copy.
  NOT done: his own best posts as few-shot examples (none collected yet), A/B tests on his page.
- brand-13 writer v4 (13 Nov): deep research "Viral strategy by platform" (5 research strands + report, sources and
  confidence marks: G:\bendar-brand\docs\reports\Viral strategy by platform.md, notes in docs/research_notes/). Condensed
  into core/voice/viral-playbook.md (originality gate, first-frame rule, sends/saves/replies, BD platform sizes, per
  platform format rules, named series, risks). Every draft now carries a media_plan (format + why, first 3 seconds, shots
  he films himself, on-screen text, cover/thumbnail, length, sound, series); cards show it under "ছবি/ভিডিও পরিকল্পনা".

## brand-14 (13 Nov 2026): writer asks him, idea cards, album wall, people cards
- Writer v5 (bridge, PROMPT_VERSION brand-13-v5): core/voice/exemplars.md (4 true posts as the quality bar + one flat draft
  with why it is flat); rules: open on a moment, one tension, concrete nouns, late small lesson; generic ideas must become his
  experience. Each draft carries `questions` (ask_owner, 0-3 Bangla questions for details only he knows). On the card he answers,
  and erpBrandDeskMakeDrafts {idea_id, platforms, answers, redo} writes it again around his answers; answers are kept in
  owner_facts and fed to every later draft; the old draft is rejected once the new one exists. The 6 brand-8-v1 drafts were rejected.
- Ideas: the idea bank is a wall of cards (topic colour, "আপনার গল্প" vs "AI প্রশ্ন করবে", one logo per network lit with the
  planned format when a draft waits, topic filter). One idea still becomes a different post per network.
- Media: the Brand album (images + videos, Immich thumbnails) shows as a picture wall; tap to enlarge, "পোস্টে লাগান" attaches it
  to the composer.
- People: kinds of question as tiles (tap = Listen filtered), business leads first, then one card per commenter; the add-a-contact
  form opens from a button on the phone.
- Not done: few-shot from his own best posts (needs them); answers by voice through the journal bot.

## brand-15 (13 Nov 2026): trade news ideas, B2B positioning
- Positioning: he is an import-export trader and K-beauty wholesaler; the reader is a business (shop, online page, reseller,
  importer, brand), never the shopper. Writer silent rule + Listen "question -> idea" prompt changed; 8 consumer skincare
  ideas (routines, melasma, bleaching, dermatology) parked; 3 seller ideas from the same questions added.
- Ideas page has two tabs: আমার আইডিয়া / বাণিজ্যের খবর. Bridge reads Google News every day at 07:00 Dhaka (17 searches:
  Bangladesh duty/LC/dollar/LDC/NBR, Korea cosmetics export/K-beauty/Korea-Bangladesh, China tariff, EU tariff + 3 Bangla),
  AI scores every headline for a BD K-beauty importer, picks 3, reads the article (googlenewsdecoder + trafilatura) and 1-2
  more sources, writes facts with source numbers, the reasoning for Bangladesh, who gains/loses, what a business can do,
  unknowns, a Facebook (Bangla) and a LinkedIn (English) post; a fact-check pass compares every number with the sources and
  corrects the posts, problems show on the draft. Drafts wait for approval like any other; first reply = source links.
- erpBrandDeskNews / NewsRun / NewsMake (owner only), tests (100 pass).
- Not done: no paid news API (Google News RSS only); articles behind paywalls or JS can fail and are skipped.

## brand-16 (13 Nov 2026): two universal idea cards, photo upload, more news sources
- Ideas › আমার আইডিয়া opens with two cards. (1) ছবি বা ভিডিও থেকে পোস্ট: a photo from the phone (made smaller in the
  browser, saved in the Brand album, sent to Postiz: erpBrandDeskUpload) or a photo/video from the album, his own words,
  the networks (YouTube/TikTok greyed for a photo), an optional time. (2) শুধু আইডিয়া: his idea, optional research first.
  Both call erpBrandDeskIdeaPost -> bridge /drafts/idea: one idea row, a draft per network in its own shape; the AI looks
  at the photo (vision) and writes about what is really in it; the photo and the time ride on every draft (drafts.media,
  drafts.planned_at) and show on the draft card; research (ideas.research) = Google News articles + YouTube comments ->
  facts, for/against, what people say, angles.
- Writer: hashtags per platform (counts per network, broad + niche + local, real tags only) and the virality signals.
- News: +14 sources through Google News site: searches - Independent TV (itvbd.com), Channel 24, Jamuna TV, Somoy TV,
  Yonhap, KBS World, Korea Herald, Arirang, CGTN, China Daily, Global Times, Reuters, Al Jazeera, BBC. Each story also
  reads YouTube comments under recent videos on it ("people_comments", opinions only). Reddit refuses the Mac (403).
- Not done: writers' own social accounts (X/LinkedIn have no free reading API); hashtag popularity is not measured
  (no free API), the AI picks from platform rules; video upload from the page (videos go through the Immich app).

## brand-17 (14 Nov 2026): Train (লেখার ধরন) + LinkedIn yellow lane
Owner: paste any writing he likes; the AI learns only HOW it is written and files it under a style profile (same family
-> that profile is refined, different -> new profile); one style per network (his choice "খ"); one switch turns all
styles off and the writer falls back to the basic rules. A scout brings most-reacted posts by itself, max 2 runs a month
(auto on the 1st). Plus the 13 Nov LinkedIn plan (docs in G:/bendar-brand/docs/LINKEDIN-SAFE-AUTOMATION.md) made live.
Blueprint: `.impeccable/shape/brand-17-train-linkedin.md`.
- Bridge (G:/bendar-brand/bridge/bridge.py, tables style_profiles, style_examples, style_creators, li_tasks, drafts.style_id):
  style_add (one AI call: style rules + match to an existing profile or new + why it gets reactions; then a sample post in
  his facts), style_for(net) feeds the writer, the editor and the news posts; PROMPT_VERSION brand-17-v6. The writer gets
  only the rules, never the sample text. Scout: YouTube Data API (BD, last 30 days, by views per subscriber) always;
  Facebook (apify~facebook-posts-scraper) and LinkedIn (apimaestro~linkedin-profile-posts) for the creators he lists, only
  when APIFY_TOKEN is in the bridge .env (no-cookies actors, never his login). Scout picks land as "suggested".
- LinkedIn lane: AI drafts comments / replies / connection notes (≤200) / first messages; he copies and posts by hand.
  Caps per day (warm-up first 4 weeks: comment 5, connect 8, dm 8; then 10/18/15; connect 80/week; invites stop under 30%
  acceptance), suggested 3-15 min gap, kill switch (14 days, restarts at warm-up), health line. Reading a post by link and
  pulling comments on his own posts need Apify.
- ERP: erpBrandDeskStyles/StyleAdd/StyleSet/StyleCreator/StyleScout, erpBrandDeskLi/LiAdd/LiMark/LiKill/LiPull (owner-only);
  cockpit pages train + linkedin (switchboard of the lines, style cards, scout + creators; counter board + tickets).
- Tests: branddesk_test 119 passed.
- NOT done: Apify token (his hand) so Facebook/LinkedIn scouting and link-reading are off; the YouTube scout mostly finds
  SEO-style video descriptions (first suggestion "Keyword Nostalgia Promo" is weak; he decides); LinkedIn posts-this-week
  is not on the health line; drafts do not yet show which style wrote them on the Posts page.

## brand-18 (14 Nov 2026): AI's questions fold away on draft cards
Owner: the "লেখাটা জীবন্ত করতে AI জানতে চায়" box under every draft made the wall very long. It is now hidden behind a
button "AI-এর প্রশ্ন (N)" on each card; it stays open while he has typed an answer or the rewrite is running. Page only.

## brand-19 (14 Nov 2026): the personal-brand model as a routine he can change
Owner: "build the model, keep it customisable (times, routine, more posts), apply the earlier decisions that were never
built." Research: G:/bendar-brand/docs/reports/Personal brand content model.md and Daily posting schedule Bangladesh.md.
- Bridge: table routine_slots (day Sat..Fri, time in Bangladesh, network, kind of post, pillar, face, plan level, on/off),
  seeded with the researched week (92 slots; Facebook 13 feed posts in the medium plan, face in 7; Instagram 7). Plans
  1 light / 2 medium / 3 full (settings.routine_level). New drafts get the next free fitting slot as planned time
  (next_slot: network + kind, pillar preferred). Backup rules: routine_status counts unused Brand-album photos/videos
  against what the week needs and steps the plan down to light when photos and the queue are both short.
- Writer v7 (brand-19-v7): every draft says its pillar (proof/teach/person/news) and whether it stands on a lived detail;
  no bare price-list posts for the feed; videos open with him speaking; never plan an AI picture of a person, product,
  place or document. A draft without a lived detail carries a warning and the page asks once more before approving.
  The editor no longer aims at "passing a detector": it cuts the generic and keeps his concrete details.
- News posts take the routine's news slots: a big story (score 85+) the next 9:30 morning, others the weekly news slot;
  at most two timed news posts a week on Facebook; LinkedIn's news post on its Wednesday slot.
- Page: new cockpit page রুটিন (backup status, pillar share against target, plan switch, network filter, week grid / day
  tabs, tap a slot to change or remove it, add a slot, back to the researched routine). Draft cards show the pillar and
  the writing style. LinkedIn health line shows posts this week.
- ERP: erpBrandDeskRoutine / RoutineSlot / RoutineLevel / RoutineReset (owner-only). Tests: branddesk 126 passed.
- NOT done: Stories, Lives and LinkedIn comments are reminders only (nothing posts them); "a slot takes another kind of
  post" works only through the kinds a draft can fill, there is no automatic rewrite of a photo slot into a text post.
- Mistake fixed in the same push: `git add -A web` swept ten local `web/*.bak` page backups into commit 9a09324; they
  were untracked again in f7e4af3 and are now in .gitignore (the files are still on disk; the history keeps one copy).

## brand-20 (14 Nov 2026): news Reels
Owner asked for Reels made from the news (script by AI, stock photos, Remotion, his cloned voice). Agreed changes after
the research: his own recorded voice (clone only as a fallback), his photo in the first seconds, drawn charts instead of
stock photos, at most 1-2 a week, nothing posts without his approval.
- Bridge: table news_reels. reel_script writes 6-8 scenes (hook, number, bars, compare, text, outro) from the story's
  checked facts; a figure that does not point at a fact raises a warning. reel_voice stores his recording. reel_render
  draws every scene with the Mac's Chromium renderer (6 growth frames for charts and numbers), spreads scene time by
  words over the voice length, joins with ffmpeg (1080x1920 h264 + aac, loudness-normalised), uploads to Postiz.
  reel_to_drafts makes drafts for Facebook, Instagram, TikTok, YouTube with the video attached, pillar news, the next
  free Reel slot of the routine. ffmpeg added to the bridge container (apk).
- NOT Remotion: its free licence stops at 3 people and the company automation plan has a monthly minimum; the renderer
  here costs nothing. ElevenLabs is wired but off (ELEVEN_KEY + ELEVEN_VOICE not set); an AI voice puts a "label it as AI"
  warning on the drafts.
- Page: every news card gets "Reels বানান"; the panel shows the script per scene (editable), the opening photo picker,
  the voice upload, "ভিডিও বানান" / silent preview, the video and "send to drafts". `_headers`: media-src for the Postiz host.
- ERP: erpBrandDeskReels / ReelScript / ReelPhoto / ReelVoice / ReelEdit / ReelRender / ReelDrafts. Tests 133 passed.
- Tested on the Mac with a real story (dollar rate): script 7 scenes, silent preview 64 s, a 50 s render with a test tone
  as voice, 4 drafts on Saturday's slots; test drafts rejected and the Reel put back to "script". NOT tested with his real
  voice or a real opening photo; no video clip as the opening yet (photo only); scenes cut without transitions.

## brand-21 (14 Nov 2026): which photo goes with which post + impeccable review fixes
Owner: "I will drop many photos into the album at once; how do you know which goes with which post? Let me change a wrong
pick; mark used photos with where and when; clear used ones after some days." Blueprint:
`.impeccable/shape/brand-21-photo-matching.md`.
- Bridge: media_notes (the AI looks once at every Brand-album picture: one Bangla line, tags, face yes/no, pillars,
  quality; media_loop every 30 min). media_pick: for a Facebook/Instagram draft whose picture plan is a photo or album,
  the best UNUSED noted picture is attached with a one-line reason (drafts.media_why, media.auto); a second look puts a
  "photo-fit" warning on the draft when the words claim what the picture does not show; nothing fits -> no picture and
  the reason says so. /drafts/repick picks again without the ones already tried. Approving saves the final picture on
  the draft; media_uses lists every use (network, date, first words). Used pictures move from the Immich album "Brand"
  to "Brand used" N days after their last use (settings.media_keep_days: 0/30/60/90, default 30).
- NOT deleting: he asked for automatic deletion; refused by his own standing rule (no data deleted without a backup and
  his yes). Moving between albums is reversible.
- Page: draft cards show "AI বেছেছে: …" with অন্য ছবি / নিজে বাছুন; the picker and the album wall show a used mark and
  count; an opened album picture shows the AI's note and its use record; the keep-days control sits under the album.
- ERP: erpBrandDeskDraftRepick, erpBrandDeskMediaKeep. Tests 137 passed.
- impeccable finish review (first pass) applied: Routine shows the timetable first with today marked, status and pillars
  under it with a real target mark; Reel and LinkedIn text boxes size to their text; 44 px touch targets on the phone for
  the new controls; slot delete is two-step, editor is one column on desktop; focus survives a redraw for buttons without
  an id; placeholder and red-banner contrast; network chips are outlined; Bangla number words; প্রোডাক্ট in AI prompts.
- Tested on the Mac: the album's 2 photos got notes; a test draft about an exhibition got the exhibition photo with a
  correct reason; asking for another correctly answered "nothing fits". NOT tested: the archive move (no picture is 30
  days past its use yet), albums with hundreds of photos (the pick reads at most 40 unused candidates), videos (never
  auto-picked).

## brand-22..24 (14 Nov 2026): critique of every page, speed, new font, new Home
Owner: critique every page, button and text with impeccable and rebuild; cut extra words and tag lines; better Bangla font;
a new Home picked from Pinterest; the system is slow and the last two rail tabs fall into the ERP.
- Speed: Posts froze the page for 24 s on a phone-speed CPU (fitFolds cut each caption by a binary search of innerHTML +
  scrollHeight on every redraw). Now CSS line-clamp + one read pass: the same switch is 0.23-0.3 s. The bridge serves the
  cockpit read from a 20 s cache (was 1.2 s per open, now ~0 s; a stale copy is served while it refreshes).
- The rail entries "ERP সেটিংস" and "অ্যাপস" (they opened the ERP) are gone; the ERP breadcrumb is hidden over the cockpit.
- Font: Noto Sans Bengali for text, Anek Bangla for headings (Google Fonts), replacing Hind Siliguri in the cockpit only.
- Home: week board (one column per day Saturday..Friday, every post as a card in its network's tint: gone, going, stuck,
  waiting, or an empty routine slot), today marked; phone = day strip + that day's cards. Reference pin saved at
  .impeccable/review/pin-home-ref.jpg.
- Critique: .impeccable/critique/brand-cockpit-crit-A.md (21/40) and -B.md (23/40), both applied (brand-24: 79b633c,
  9ea58cc): sub-titles removed, copy table applied, slimmer draft card, flags per network, 44 px phone targets, counts agree,
  in-page confirms, owner name from data. brand-23 (bcf2baf + bridge 7bd7a54): owner-facing handler and bridge messages in
  Bangla, bn_err hides raw errors; claim-check reasons, positioning and topic labels in Bangla (data).
- NOT done: AI-written cluster labels and comment summaries on Listen still come back in English (the page prefers *_bn
  fields when present); "?" help buttons not built; one topic list for Rules and Routine is the owner's choice.

## brand-25 (14 Nov 2026, owner-only Brand Cockpit): plan and reality match + results dashboard

Shape brief: `.impeccable/shape/brand-25-results-coherence.md`.
- Owner: "Routine says medium, but Home and Posts show fewer Reels and Stories than planned." Cause: the 21 waiting drafts
  had no planned time (written before brand-19), Home hid Story and comment slots, and an empty slot was hidden when
  another empty slot of the same network sat within 45 minutes (Facebook face 21:00 hid the Reel 21:30). Now:
  bridge `routine_place()` gives every waiting draft without a time the next free fitting slot (pillar first, oldest
  first; at bridge start and before every fill) - all 21 were placed; ERP erpBrandDeskRoutinePlace.
- Bridge `/routine/fill` + ERP erpBrandDeskRoutineFill + Routine button "ফাঁকা ঘর ভরান" (in-page confirm with the counts,
  never automatic): for the coming 7 days every empty text/news/album/face/photo/carousel/post slot of the plan in use on a
  connected network gets a draft from the best unused idea of that slot's pillar (news slots: the newest checked news
  story not yet written for that network), at most 8 per press, background job with progress; empty Reels/video/Shorts
  slots are counted only ("ভিডিও লাগবে").
- Home: every slot of the plan in use: drafts and posts fill their slot (25 minutes, one post per slot), empty text slots
  "ফাঁকা ঘর", empty video slots "ভিডিও লাগবে" (amber outline), Story / LinkedIn comments / Live as quiet reminder rows
  ("Story · নিজে দিন", Facebook+Instagram merged in one row); one count line for the chosen day (ঘর / লেখা তৈরি / ফাঁকা /
  ভিডিও লাগবে / Story n বার নিজে / কমেন্ট নিজে).
- Results (owner: "how many views and how much reach each post got; a dashboard would be better"): bridge metrics
  collector every 6 hours (`channel_metrics` table: Postiz per-channel daily series; a `metrics_snapshots` row per
  published post of the last 60 days, posts row linked by `postiz_post_id` or created; YouTube video numbers from the Data
  API; NULL = not measured). GET `/results?days=7|30|90` + ERP erpBrandDeskResults (read). Page rebuilt: period pills,
  network tiles (followers, views, page impressions, engagement, change vs the period before; Facebook "Page followers"
  is new follows per day), "মাপা যায় না" list with the reason (LinkedIn personal profile, X, Bluesky, Telegram, YouTube
  channel), per-post ledger (দেখা · রিচ · লাইক · কমেন্ট · শেয়ার, "—" when missing, open link, total row), best posts and
  pillar bars only when there is something to compare. প্রশ্ন / লিড links kept.
- NOT done: no click or sales attribution; per-post numbers come only where the network gives them (today Postiz returns
  "missing" for the one TikTok post); Instagram/Threads are not connected, so their slots are not filled; the network
  line strip on Results was dropped (Home carries the week). serverfinal_test still fails on erpCrmAi (no activity-log
  words; not from this stage).
brand-27 (14 Nov 2026, dev + Mac bridge): "আপনার মন্তব্য" - the owner's own critique under every piece of writing, so the
writers slowly write like him. Boxes ("মন্তব্য", quiet ghost button; open = earlier critiques, textarea, সেভ করুন, on drafts
"মন্তব্য দিয়ে আবার লিখুন", "বাছাই করা অংশ নিন" takes the phrase he selected) on every Posts draft card, every idea-bank card,
both universal idea cards (general note), each news card, the Reels script, every LinkedIn ticket, each style sample.
Bridge: owner_critiques (whole writing he read + context: platform, pillar, prompt_version, idea, picture note/media_why;
quote; per-critique AI reading in analysis jsonb) and owner_lessons (lesson_en/bn, evidence, 1-2 was/better examples,
weight, active, owner_set, source). Right after saving, one gpt-5.6-sol step reads the critique against its writing and the
page shows "আমি যা বুঝলাম" + লেখা ছিল / এভাবে হলে ভালো with "ভুল বুঝেছে" (correction -> read again). Study (5 new critiques,
once a day when anything is new, or "এখন শিখুন") merges the readings into max 25 lessons; lessons he switched off or wrote
himself are never changed. Every writer prompt (writer, editor, news, LinkedIn, Reels, style sample) gets "HOW HE WANTS IT"
with the lessons and their examples; PROMPT_VERSION brand-27-v8. His photo example fixed in WRITER_RULES 6c, EDITOR_RULES,
his_media note and media_pick's why line, and stored as the first built-in lesson (source owner_words). লেখার ধরন page:
"আপনার মন্তব্য থেকে শেখা" (counts, এখন শিখুন, switches, উদাহরণ, বদলান, বন্ধ করা, সাম্প্রতিক মন্তব্য). ERP: erpBrandDeskCritique(s),
erpBrandDeskCritiqueFix, erpBrandDeskLessonSet ({id, active|text}), erpBrandDeskStudy; branddesk_test 163 pass. Study tested
with 4 TEST critiques (3 lessons made, correction re-read worked), then deleted. NOT done: the rewrite-from-critique path was
not run on a real draft (it would replace one of his waiting drafts); finish review round 2 was still running at hand-back.
brand-28 (14 Nov 2026, dev + Mac bridge): brand-27's critique box was too complex; comments now work like the networks'
own comment threads. Every phone card's own Comment control (Facebook/LinkedIn footer, Instagram icon, Reels/TikTok rail,
YouTube "Comments" row, X/Threads icon) opens a sheet: phone = bottom sheet (40px of page left to tap), desktop = centred
720px panel; the post as it looks now (whole caption, photo capped on phone) on top, the thread under it in that network's
comment look (FB bubbles, IG inline, LinkedIn grey box, YouTube, TikTok, generic), composer pinned at the bottom (text,
phone photo or Brand album photo, send arrow). X, tap outside, swipe down (follows the finger), Esc; focus trap, aria-modal,
body scroll locked, focus back to the opener. The card itself only gets one quiet line ("মন্তব্য ২ · নতুন caption তৈরি" /
"AI লিখছে…"). On a waiting draft, a news story's post (its Facebook draft, else LinkedIn) or a LinkedIn ticket the bridge
rewrites THAT item as a proposal (writer + editor rules + lessons + style + his comment + earlier thread; his photo = the
photo to use, seen with media_seen; unknown details become [..]); while writing the thread shows typing dots; the answer
folds under his comment as "১টা উত্তর দেখুন" -> "আপনার মন্তব্যের পর নতুন caption:" + caption + photo + "এটাই রাখুন" + heart.
Keeping replaces body/hook (+ media, lived, flags) in place, accepted=true; a second comment rewrites the latest proposal he
has not kept. Approval flow unchanged. Ideas, the two universal cards, Reels scripts, style samples: plain thread (no AI
answer). Removed: আমি যা বুঝলাম, ভুল বুঝেছে, quote selection + selectionchange listener, data-crk markers, the old box.
Study: the silent reading stays; it now also gets writing + proposal + kept (kept = strong, not kept = weak). Schema:
owner_critiques + media, draft_id, reply_text, reply_hook, reply_media, state, reply_error, replied_at, accepted, applied_at.
Bridge: /critique (new shape, retry), /critique/apply; /critique/fix gone. ERP: erpBrandDeskCritique({target,id,text,media?}
or {retry}), erpBrandDeskCritiqueApply({id}) new, erpBrandDeskCritiqueFix removed; branddesk_test 168 pass. Tested end to end
on draft 36 (comment + photo -> reply in 36 s -> second comment from the page -> "এটাই রাখুন" replaced caption and photo),
and on draft 37 (LinkedIn look); draft 36 put back exactly, test comments and the one lesson they made deleted. NOT done:
news-card and LinkedIn-ticket sheets not captured (no made news / open ticket on dev right then); no AI answer on Instagram/
YouTube/TikTok threads captured; the auto-study that ran during the test moved settings.lessons_last_study to today.
brand-29 (14 Nov 2026, dev + Mac bridge): ব্যবসা ও সাইট - owner's rule: the Brand desk is his first step, each business's ERP
the second, reached from here; the desk never reads from or writes to any ERP. New rail entry "ব্যবসা ও সাইট" (globe, right
after হোম; on phone under আরও). (a) ওয়েবসাইট: one entry per site - live dot + চালু/বন্ধ, today's visitors big (when Umami
counts), yesterday + 7 days + change vs the previous 7 days with an arrow, top 3 pages + top 3 referrers, speed (mobile
PageSpeed), response time, HTTPS days left, broken home-page links (of max 25 own links); "কাজ লাগবে: ..." only when
something is wrong (down, >3 s, SSL <21 days, speed <50, broken links, with the list under কোনগুলো); "সাইট খুলুন",
"পরিসংখ্যান" (stats.costareen.com), "এখন পরীক্ষা করুন" (polls every 6 s until the run ends). (b) ব্যবসা: name, note, ERP
host, "ERP খুলুন" (new tab, its own login). Both lists editable inline (add / edit / remove with a two-tap confirm / up-down).
A missing number is "—" with its reason. Bridge: tables sites (soft remove), businesses, site_checks (120 days kept);
sites_loop every 30 min (+ PageSpeed and link walk once per ~20 h; /cdn-cgi/ links skipped), Umami API (login from
UMAMI_USER / UMAMI_PASS in /opt/brand/bridge/.env; websites created/found by domain automatically once it exists), PSI_KEY
optional; the bridge container joined the brand-umami_default network. Seeded 4 sites + Costareen -> https://erp.costareen.com.
ERP: erpBrandDeskSites (read), erpBrandDeskSitesRun, erpBrandDeskSiteSave, erpBrandDeskBizSave (owner only, https-only,
actions save/remove/move); branddesk_test 184 pass (incl. "touches no ERP data"). Trackers committed (not deployed):
costareen-site 27ed65e + starter-kit bfdda1a (next/script, only when UMAMI_WEBSITE_ID is set in the server env), 3dowala
5eb5dae (theme setting "Umami website ID"). NOT done: Umami has no admin login in its env (only the default admin noted in
/opt/brand/umami/NOTES.md), so no Umami websites/ids exist and no visitors are counted; keyless PageSpeed quota is 0, so
speed shows "— চাবি লাগবে" until PSI_KEY is set; rmabidur.com source (G:/rmabidur-site, not in git) untouched; no live
site deployed.
brand-29 finish review (impeccable-finish-reviewer, after one recapture round): shared causes said once in the banner
(visitors + "মোবাইলের গতি মাপা যাচ্ছে না: Google PageSpeed-এর চাবি Mac-এ বসানো বাকি"), each site keeps the focal "—"
layout; ERP খুলুন is a neutral button (black = waits for you); no grey hint beside the ব্যবসা heading (moved to the note);
"তালিকা বদলান" icon-only 44 px on phone inside the heading row; "এখন পরীক্ষা করুন" got its own icon; "tracker" -> "গোনার
ছোট কোড"; the remove confirm shows its whole label. Not taken: Hind Siliguri for the cockpit (Noto Sans Bengali was the
brand-22..24 font decision for the whole cockpit), station rings instead of the live dot (later, with a check history line).

## brand-30 (14 Nov 2026): ইনবক্স in the Brand desk (owner's personal channels; never any ERP inbox)
Bridge (G:/bendar-brand 0dfd7d0): inbox_channels / inbox_threads / inbox_messages (+ inbox_oauth) in brand-core-db; secrets
Fernet-sealed with INBOX_KEY (bridge .env, generated on the Mac, never printed or sent to the page). Email: IMAP read every
minute (BODY.PEEK, first run = last 15 mails, newsletters/auto-mail skipped) + SMTP reply with In-Reply-To/References;
presets Gmail/Outlook/Yahoo + custom; save = live test first, Bangla reason on failure. Telegram: his own new bot
(getUpdates every 6 s; Postiz's bot never used). WhatsApp: separate evolution-personal server (/opt/brand/evolution-personal,
same local image 966625532d90 tagged evolution-personal-local:2.3.7, own Postgres, 127.0.0.1:8082, network
evolution-personal_net 10.250.30.0/24 because Docker's address pools are full; webhook to the bridge with ?t=WA_HOOK_TOKEN;
business evolution/evolution2/evo-db untouched). Facebook Page + Instagram: Postiz's Meta app (ids copied into the bridge
env unprinted), one-tap OAuth connect (state nonce, 15 min), public /inbox/meta/hook (hub.verify_token + X-Hub-Signature-256)
and /inbox/meta/callback; the bridge subscribes the page and sets the app's page/instagram webhooks at connect time (the app
had none, so Postiz is unaffected). YouTube comments imported from Listen (questions/price/authenticity/problem/complaint,
14 days), reply opens YouTube. AI reply drafts in his voice (voice guide + story bank + owner_lessons), never sent by the AI.
ERP: erpBrandDeskInbox/Thread/Reply/ReplyDraft/ThreadDone/Channels/ChannelSave/ChannelTest/WaQr/FbConnect (owner only;
reads in ERP_READS + SRV_READS; activity log keeps only the action and the kind, never a password). Page: rail "ইনবক্স"
second (phone bar too) with unread badge; list + chat thread + composer (photo, AI draft, send, done); "যুক্ত করুন" panel.
Classes bx-/bxc- (the ERP inbox owns ib-). Tests: branddesk_test 218 pass. Live checks: QR returned, verify handshake
answers the challenge and refuses a wrong token (403), unsigned/badly signed POST 403, fake email host -> Bangla error,
TEST thread/reply/draft/done flows (TEST rows deleted afterwards). NOT done: every real channel needs his hand (see
G:/bendar-brand/docs/NIGHT-SETUP.md); Meta may need App Review (Advanced Access) before strangers' messages arrive;
Instagram DM photos and comment photos are not sent from the desk; finish review full round still open at hand-back.

## brand-31 (15 Nov 2026): the Brand desk inbox grows (same look; owner: "more convenient than the ERP inbox")
Bridge (G:/bendar-brand 23e1136; backup /opt/brand/bridge/bridge.py.before-brand31): at start `ib_migrate` adds
inbox_threads.note / name_override, table inbox_saved and an external_id index (add-only, never drops). Ticks: WhatsApp
webhook now also sends MESSAGES_UPDATE (set again at every bridge start via /webhook/set/personal, no new QR) ->
DELIVERY_ACK/READ/PLAYED move his message 'sent' -> 'delivered' -> 'read' by 'wa:'+key id (wa_send and the hook use the same
id); imported history keeps the phone's status. Messenger: Page + app subscriptions gain message_reads + message_deliveries
(Instagram messaging_seen, falling back to the old field set if refused), re-subscribed at every start; read watermark marks
every earlier message read. A status only moves up. ib_list: `s` = unread/done together with a channel; search also looks in
his own names, notes, numbers and message text. ib_thread: 40 per page, `before` = oldest id, `sig` fingerprint (unchanged
thread answers {same}), head carries note, name_override, avatar, person (People/Twenty match by email or last 10 phone digits;
parked Twenty = none) and last_in for Messenger/Instagram. Voice notes: WhatsApp audio kept as data: if <400 KB (else fetched
on tap through /inbox/audio from evolution-personal; the 26 older ones work the same way), Messenger audio kept the same way.
New routes: /inbox/summary (AI, Bangla, 2-4 lines + what is open; nothing kept), /inbox/contact, /inbox/saved (GET + save/
remove, max 100), /inbox/audio; /inbox/draft takes `base` (a saved reply to fit).
ERP: erpBrandDeskThreadSummary / Contact / Saved / SavedSave / Audio (owner only; Saved + Audio are reads), Inbox takes `s`,
Thread takes `before` + `sig`, ReplyDraft takes `base`. Page: search box + না-পড়া / শেষ করা chips under the channel pills;
quiet ticks under his bubbles (WhatsApp/Messenger/Instagram only; ✓ gone, ✓✓ reached, blue ✓✓ seen); "আগের মেসেজ দেখুন";
voice notes play (blob: URL, because the ERP page's media-src has no data:); header সারাংশ + পরিচিতি (own name, private note,
People link) with the note shown as one line under the header; composer: সেভ করা (list, tap = into the box, AI দিয়ে মানিয়ে
নিন, new / change / remove, save the box's text), a pen for the AI instruction; Messenger/Instagram 24-hour strip (time left,
amber under 3 h, after that "reply from the app" + link). Live: list + open thread every 5 s while visible, at once on focus,
no redraw when nothing changed and none while a voice note plays; শব্দ switch (localStorage bx_alert): soft two-note sound for
a new personal message (not public comments), desktop notification when the tab is not in front (30 s background check).
Tests: branddesk_test 236 pass. Checked: every new bridge route by curl (TEST saved reply / contact values removed), a
simulated READ receipt moved a real message to read (put back to sent), stand-alone desk rebuilt + copied to the Mac, headless
screenshots .impeccable/review/b31-{desktop,phone}-{list,search,thread,tools}.png, no page errors, no sideways scroll at 390.
NOT done: Messenger receipts not seen live yet (needs a real reply); no message was sent to anyone; Telegram/email show no
ticks by design; the summary is not saved.

## shots-1 — Realistic AI shots on the reel screen (16 Nov 2026, owner-only, DEV only)
Owner: the AI video course (engine pack at G:\ai-video-course\engine) must be inside every video engine; this is the ERP
(Oliareen + Costareen) side. Advertisement > Content > + Video now has two chips, "Template reel" (as before) and
"Realistic AI shots" ("Only me" app `aishots`).
- handlers/aishots.js: erpVideoShots (read: profile, pack, last 8 plans with prompts), erpVideoPlan({sku, platform,
  seconds, lang, notes}), erpVideoPackSet (platform admin). The business's OWN AI writes the plan (lib/ai.js task 'write',
  purpose 'video-plan'); new `avoid: ['anthropic']` option in ai(): Claude is never used for business content (AI split
  rule) - if Claude is the only writer the call is refused in plain words.
- lib/shots.js: the two profiles (oliareen = beauty, ordinary BD women, female voice, benefits/ingredients/texture/routine
  scenes; costareen = 3D printers/electronics, BD men, male voice, specs/features/warranty/unboxing/print-result scenes,
  own colours each). The profile comes from the business (setting `video_profile`, else name / what it sells) - never from
  the page, and a plan for the other business is refused. validatePlan = shot_plan.schema.json + the hard rules (start +
  end still for a change of state, one cause one motion, physics line when a heavy thing moves, veo <= 8 s, six camera
  slots, one aspect ratio per platform, VO fits the seconds, no medical claims for beauty). factCheck: every facts_used
  line and every number / Latin word (brand, spec, unit) in the voice-over must be in the facts block (product, ERP price,
  product page text, owner notes); Bangla words themselves cannot be checked. A refused plan goes back to the AI once
  with the reasons, then the page shows why and nothing is kept. promptPack = port of build_prompt.py (same output,
  checked against the Python on example_plan.json): per shot start still, end still, video prompt, each with Copy, plus
  "Copy the whole pack".
- The course rules are NOT in git (this repo is public): deploy/video_pack_upload.py sends VIDEO_RULES.md + the
  REALISM/PHYSICS lines into erp_provider_secrets VIDEO_PACK; without it a short fallback in our own words is used (the
  page says "Engine pack not loaded").
- lib/videogen.js: the empty generator registry (fal.ai / ElevenLabs later) with the interface written down; nothing is
  generated, no money spent, nothing posted.
- Tests: supabase/tests/aishots_test.mjs (33 checks).
- Fixes after the first real runs on dev: pace is judged on the whole video (a line may run into the next shot, 1.7x
  its own), the planner is told its word budget, "Oliareen-এ" (trailing hyphen) matches the facts, both AI tries share
  a 140 s deadline, the personal-brand business is refused (own studio), clearer message when there is no ChatGPT.
- DEV result: pack pack-4df8bdb6 loaded. "Oliareen (demo)": valid plan (Abib Heartleaf pad, reels 9:16, 20 s, 5 shots,
  own gateway gpt-5.6-sol, second try), checked on screen desktop + 375 px. "Demo 3D Shop" (dev Costareen): NOT shown -
  it has no AI key at all, and Claude is refused by design (owner, 16 Nov: "Skip" - no key for it now).
- NOT done: nothing on live (no code, no pack); no generator; Bangla words in the voice-over are not fact-checked (only
  numbers and Latin words); the plan is kept in business_config `video_plans` (last 8), not in social_assets.
- Tests: every suite run (206, golive skipped): green except ads (4), fddash (1), serverfinal (1, erpCrmAi words) - the
  same failures on 0c0fc65 before shots-1. apps_test updated for the new Only-me app (20 apps, 18 with a screen).

## shots-1 LIVE (17 Nov 2026, owner: "SSH অনুমতি দিচ্ছি")
Released from private/release-shots-1: function patch (allow, index, security, apps, lib/ai) + handlers/aishots.js, lib/shots.js, lib/videogen.js, handlers/bizctx.js (was missing on live). Backup /data/backups/live-function/erp-20261116T151209Z.tgz (Mac clock). Web build_live tag shots1-a9fbd16 on costareen-erp + office-erp (prev page private/live-web-index-before-shots1-20261117.html + sw). Pack loaded pack-4df8bdb6.
Hotfix shots-1b: the planner prompt now states the three hard checks (physics line for moving heavy things, end_frame for state changes, one action) - before it, Costareen plans were refused 3/3 for a missing physics line.
Live check: Costareen, Bambu Lab A1 Mini (CZ04614) -> valid plan, gpt-5.6-sol, 2 tries (~80 s). Oliareen (no products in the live ERP yet, so notes) TIRTIR serum -> valid plan in 1 try, BUT served by gemini-3.1-flash-lite, not ChatGPT, and the Bangla VO says "সেরা"/"দাগ দূর করে" (stronger than the facts): the fact check does not catch Bangla wording yet. Active business set back to Costareen. Not done: Oliareen AI brain on its own ChatGPT; Bangla claim check.

### Oliareen AI brain on ChatGPT (17 Nov 2026, live settings only, no code)
Live Oliareen's ai_routes were empty ("auto"), so auto order (openai, anthropic, gemini, custom) put Gemini before the
ChatGPT gateway (custom) and shots-1 plans were written by gemini-3.1-flash-lite. Copied Costareen's routes onto
Oliareen (default luna, chat/assistant/analyze terra, write/leads sol, read gemini). Test: custom:gpt-5.6-luna OK;
Realistic AI shots plan for TIRTIR serum now VALID by custom:gpt-5.6-sol and the Bangla VO stays inside the facts.
NOT done: Oliareen still uses the SAME business gateway key / ChatGPT account as Costareen (rule says one account each).

## brand-plan-1 (17 Nov 2026) - Brand desk "পরিকল্পনা" page (owner-only, dev + stand-alone desk)
Owner: "a system that is easy to run and understand - what is happening, what will happen, and a way to see our research
is really applied". New rail page পরিকল্পনা (2nd item, also in the phone bar) from erpBrandDeskPlan -> bridge /plan
(G:/bendar-brand/bridge/bridge.py plan_report): (1) research checks counted on the real drafts of the last + next 7 days
(language per network, reader psychology v2, no selling lines (quoted lines are teaching and do not count), banned topics,
"পণ্য", series label, picture on picture networks, Story copy, faceless share) with the failing drafts listed;
(2) every network's growth step, gate and current 14-day median; (3) the coming 7 days slot by slot (format, series,
language, ad candidate, AI video, state: will go / your review / video needed / written at night / you do it / next step);
(4) ads: rules + candidate slots, spend 0 without his yes; (5) the machine's clock (night writer, 00:15 AI video,
hourly pictures + Stories, 09:00 growth check, 23:00 review). Same day on the Mac: brand-pics-1 (slides for approved
posts without a picture), pacer YouTube/TikTok settings, brand-video-night-1 (voice chain + nightly AI video).
Held (pacer state ask, nothing deleted): English FB draft 111 + Story, sales post 116 + Story.
NOT done: test suites not run (local test scratch env is gone); no live ERP release (dev + social.costareen.com/brand only).

## brand-plan-2 (17 Nov 2026) - impeccable polish of পরিকল্পনা (dev + stand-alone desk)
Owner: "Impeccable use kore koro". The page broke the Line Map rules (green/purple state chips, a card grid, logos as
names, a 3px coloured left border). Now: held posts under the black wait bar as departure rows; the 7 days as departures
(today + tomorrow first, button for the full week), states as small stations; research rules as station rows with the
big figure; each network as a line badge + a track with one station per growth step; ads with the next five candidate
slots; the machine's clock as an Ink spine. Bridge: hand slots (comments, Stories, live, YouTube community) never show a
nearby draft. DESIGN.md cockpit section has the plan page. Checked at 1440 and 390 (no sideways scroll), no console
errors. NOT done: finish-review agent pass; test suites (local test env gone); live ERP release.

## brand-fit-1/2 (17 Nov 2026) - plan fit on every post, a zoomable schedule, the 60-day plans (dev + stand-alone desk)
Owner: a button beside every post/photo/video showing how it keeps our plan + research and which skills made it; each
day's ad candidates shown simply; the 60-day platform plans in the system with the next 60 days planned from them; the
schedule zoomable (1/2/7/14/30 days, a date, drag ahead) because the routine looked messy and tiring. Built with
impeccable: shape (.impeccable/shape/brand-schedule-fit.md), build, audit (12/20) + critique (23/40) by two independent
agents, rebuild. Bridge (G:/bendar-brand): /plan days+start (-7..+60, quick_fit per row, bad_new), /fit (plan slot,
rules, steps incl. skills/pipeline, ad), /cycles (blueprint section 3 as rows), cycle_write on day 50 (drafts in
/data/brand/cards/_cycles, his yes before use); blueprints copied to /opt/brand/core/voice/blueprints (old B4.11 DGDA
topic replaced). ERP: erpBrandDeskFit, erpBrandDeskCycles, windowed erpBrandDeskPlan; page brand-fit-2 (DESIGN.md plan
page). Fixed on the way: the page function shadowed the draft cards' media-plan planHtml (renamed pnPageHtml).
NOT done: test suites (local env gone), live ERP release, a rewrite button in the sheet (it opens the draft instead),
episode-per-date from the 60-day table on unwritten slots.

## brand-fit-3 + brand-prov-1/2 (17 Nov 2026) - plan fit shows what made each piece; LIVE
Owner: in the one-tap popup see the skills (Claude skills by name, clickable), tools, sources and decisions for the
writing, the picture and the video, for every future AI picture/video too, and check that what should be used was used;
sources open where they live in the ERP / Brand desk. Built: bridge drafts.provenance (writer files + sha, reader,
style, lessons, facts, story used, idea source) recorded on every new draft; made_report per part with links
({doc} file in the desk, {sec} desk page, {cycle} 60-day plan, {url} web) and an expected checklist; one meta contract
for every AI generator (night.py sends it); /doc serves only the bridge's read-only voice folder (reports/, skills/,
blueprints/ copied there). ERP: erpBrandDeskDoc, erpBrandDeskDraftFix (rewrite to keep the plan), document sheet with
back to the fit sheet; the 60-day episode per slot. Found + fixed: the plan guard was never hooked into the writer.
Tests 202/207 (ads, fddash, serverfinal red before; golive needs IMPORT_DIR). LIVE: function file-by-file + web
brandfit-9607231 (G:/MACMINI-AI-HANDOFF.md #41). NOT done: older drafts show "অনুমান" (no record before today); the
voice guide (voice-guide.md) is still the 10 Nov example draft v0 with seller lines - needs the owner's real voice.

## brand-nav-1..4 (17 Nov 2026) - Brand desk easier to find your way + nicer (dev, then live)
Owner: review the whole Brand desk design with impeccable, keep every function, raise the score, make it easy to
navigate, nicer to look at and quicker to get work done. Critique 23/40 + audit 11/20 before. Built (nothing removed):
grouped rail + phone bar with a আরও sheet, Back/forward history per page, page title + heading focus, skip link; one
waiting count on Home/Posts/Plan; late vs stuck callouts with a fix button; plain Bangla labels (এখন পাঠান, নিয়ম মানেনি,
map nodes); cross links Rules<->Routine/Audience, Listen/People -> Inbox; + আইডিয়া in Home/Posts heads; fit chip on post
cards; Posts folds after 3 idea groups with a jump strip (8,012 -> 2,064px), Media 24 tiles (phone 39,181 -> 5,246px);
plan stations as spans (980 -> 113 buttons); Train page sideways scroll fixed; prefetch of the phone-bar pages; Bangla
fonts start with the page on devices that used the desk. DESIGN.md navigation entry.

## brand-nav-5 (17 Nov 2026) - re-review fixes; LIVE
Re-critique 23 -> 27/40, re-audit 11 -> 14/20 (independent agents on the navF captures). Fixed from both: one door for
every page change (links inside a sheet, re-entry from another ERP screen, same page = no scroll/focus jump, Forward over
an empty sheet entry); departure rows have a real toggle button (no button inside a button); phone media tiles named;
plan stations hidden from screen readers; rail group names are labels, not headings; prefetch one page per idle moment;
+ আইডিয়া (own class, lands in the idea box); one word per state (late = সিদ্ধান্ত লাগবে, stuck = আটকে গেছে); Home "আরও N";
Plan held banner "সময়মতো যায়নি" folded after 2; one time zone; plain labels; phone callout buttons on one row. Checked:
16 pages x 2 sizes, Back tests (sheet -> Plan -> reload -> Back; Settings -> Back into the desk/plan), no errors. Tests
203/207 (ads, fddash, serverfinal, golive red before). LIVE web brandnav5-7d59952 (page only; function unchanged since
#41); stand-alone desk rebuilt. NOT done (critique P2s): Listen/Audience/People English topic text, grey-only legends on
Listen and Rules, post volume set in two places (Routine + Rules), inline grey intros vs ?-button rule, dark theme.

## brand-nav-6 (17 Nov 2026) - the critique's leftovers; LIVE
Listen: comment kinds as named ranked rows (name, share, count; tap = filter) instead of a grey stacked bar + grey chips.
Rules: topic names on wide bar segments + one readable line per network (numbered codes retired). The two volume
settings named for what they are (Rules = "প্রতি নেটওয়ার্কে সপ্তাহের লক্ষ্য", Routine = "রুটিনের কতগুলো ঘর চালু"), photo/video
need shown as "(দরকার N)". Explanations on Routine and Plan behind ? buttons (qh/qt helpers). Bridge: comment summaries and
question topics written in plain Bangla from now on; listen_bangla_backfill() rewrote the 573 older summaries + 18 topics
(comment text untouched; bridge.py.bak-nav6 on the Mac). LIVE web brandnav6-6bf4f35; stand-alone desk rebuilt;
branddesk suite 253/253 (server code unchanged). NOT done: dark theme (cockpit stays light by decision: ~200 colour
literals and the network phone cards are drawn in each network's own light look); English reader profiles on Audience
stay English on purpose (the AI writes English posts for those readers from them).

## brand-acc-1 / brand-plan-3 / brand-plan-4 / brand-series-1 / brand-pics-2 (17 Nov 2026) - LIVE #44

Owner: three Gmails mixed in one inbox; plan dots did not open the post; ad candidates said "2" with no where/why/kind;
video slots did not say AI or his face; the step-by-step series research was not on the Ideas page; waiting posts had
no pictures.
- Inbox: account tag on every conversation (and in the thread head); a channel filter gets one pill per account with
  unread counts (bridge ib_list p = channel id, ib_counts a_<id>; erpBrandDeskInbox accepts a numeric p).
- Plan: a dot or a "পোস্ট দেখুন" button opens the post on the Posts page (waiting -> its card; queued/gone -> its line,
  opened, flashed). Ad candidates show network, time, post, goal (AD_BN as week.ad_type), kind of ad per network,
  audience, money rule; a 7-day ad overview under the figures; the ad lane marks open that day's ads.
- Plan: video slots carry `maker` (ai / face / own) by the night-studio rule played forward (>20 h ahead, half of a
  network's week videos at most) and `idea` (the series episode the writer will take, distinct per slot).
- Ideas > "ধাপে ধাপে সিরিজ": bridge /series + erpBrandDeskSeries (owner read): six series, 72 episodes, next per series,
  state per episode, its posts open on tap.
- Pictures: picture_prepare() hourly makes slides for posts waiting for review (4 made at once). NOT done: AI-drawn or
  stock photos - no image model is allowed for the personal brand yet (owner's call).

## content-desk-1 server (19 Nov 2026): the business Content desk, server side (branch content-desk-1, not deployed)

- Migration 175_content_desk.sql: `content_events` (new_product / shipment_coming / shipment_arrived, facts-only payload,
  due_at, state waiting/sent/failed/skipped, tries, bridge_job, idea_id; unique per business+kind+ref; members may write
  it, because the system writes it on whoever's save made the fact) and `content_videos` (file_path content/<uuid>.mp4
  in the file store, sent = who got it; manager writes). Config `content_handlers` = [{name, phone}].
- handlers/contentdesk.js + one-line hooks in stock.js: addProduct (so the Excel, joint, receive and order paths are
  caught too), erpPoCreate, erpPoStage (an ETA moves "coming" to ETA - 10 days), receiveShipment (orders and shipments;
  not local buys, not joint stock; the order's "coming" becomes skipped). Only when the business has the "Only me" app
  `contentdesk` (apps.js) AND a brand_bridge, never on the personal brand-kind business; the hook never throws
  (savepoint, erp_errors). New products within 2 h merge into one event (due = first + 2 h). Coming: ETA - 10 d, else
  order + 30 d, never in the past. Minute timer (jobs.js inbox + crm jobs): due events go to the bridge POST
  /drafts/make {text (Bangla, facts only, price and stock re-read at send time), topic cz_stock or cz_news, platforms
  facebook/instagram/tiktok/youtube, video: true, event}; Mac off = it waits; a failure = failed + one retry after 1 h.
- Calls: erpContentDesk, erpContentVideoUrl (1 h link; storage.url got an optional expiry) - manager reads;
  erpContentHandlersSave (manager, max 10, BD mobiles), erpContentVideoUploadUrl / erpContentVideoSave (owner = the
  studio, 80 MB cap), erpContentVideoSend (manager; only to a listed handler; the business's OWN WhatsApp channel from
  the Inbox; sendOut learned kind 'video' for wa_evo, wa_cloud and wa_sender). erpBusinesses: `desk: true`.
- Tests: contentdesk_test.mjs (66 checks).
- NOT done: the page (Content desk screen) - built separately; the studio's upload client on the Mac (it calls
  erpContentVideoUploadUrl, PUTs the file to the signed address, then erpContentVideoSave); the bizdesk fork itself
  (C0b) - until a business has a brand_bridge nothing happens. The 80 MB cap is checked on the size the studio reports;
  the signed upload itself is not size-limited by us (the bucket's own limit applies). Not deployed to dev or live.

## content-desk-1b / ui-1 (19 Nov 2026) - business Content desk: studio upload, screen, old writer hidden
Owner: "the Brand desk engine works; give Costareen and Oliareen the same, build it all in one go". Plan
docs/CONTENT-DESK-PLAN.md, checklist docs/CONTENT-DESK-BUILD.md, blueprint .impeccable/shape/content-desk.md.

**Server, next to content-desk-1**
- erpContentStudioUploadUrl and erpContentStudioSave let the business video studio put a finished video into one
  business's Content desk.
- The call names the business and proves it with that business's engine key, the same way erpBrandDeskHello does, so
  the owner key's active business is never switched. erpCrmAi got its activity-log words, which turns serverfinal green.
- Tests: contentdesk 71/71, apps 51/51, serverfinal 34/34.

**Page (content-desk-ui-1)**
- A separate light "কনটেন্ট ডেস্ক" screen in the Line Map world. It does not touch the personal Brand desk cockpit at
  all, which was the owner's zero-loss rule. App `contentdesk` ("Only me"). It shows on a business whose content
  engine checks in (`desk` flag).
- Tabs:
  - আজ: waiting drafts. তৈরি marks a draft ready and publishes nothing. Also: copy caption, reject, the video.
  - ভিডিও: watch, download, or send on WhatsApp from the business's own number to a page handler.
  - ঘটনা: ERP events.
  - পরিকল্পনা: 60-day series progress.
  - পেজ চালান যারা: the page handlers list.
- C4: on such a business, the old Advertisement Content writer buttons are hidden. Paid ads, posts and figures stay.
- web/_headers media-src now allows the file store hosts (`*.supabase.co`, `*.costareen.com`), so videos can play.
- Checked on dev, Demo 3D Shop: the test video plays (31.7 s), the handlers list saves, there is no sideways scroll at
  375 px. The owner key was switched back to the brand business.

**Engines (not in this repo; G:\bendar-brand\bizdesk)**
- Each brand has a fork of the Brand desk bridge with its own profile, database, key and port. They run on the Mac at
  /opt/brand/bizdesk and check in with dev Oliareen (demo) and Demo 3D Shop.
- Video studio: templates/biz-house plus bizvideo.py. ChatGPT writes the props, the brand lock and fact lock check
  them, the owner's voice clone reads them, and the brand colours are applied, with no AI chip. A self-critique writes
  lessons after each video. The studio runs hourly (Windows task "Business video studio"), max 2 videos a day per brand;
  ERP event videos are not held by that cap.

**NOT done**
- Live release, which waits for the owner's word. On live, each business needs its own engine check-in and
  BRAND_BRIDGE_KEY, and app `contentdesk` must be on.
- Page handlers' real numbers are not filled in.
- Oliareen's own WhatsApp channel and its own ChatGPT account.
- No Veo clips in business videos yet.
- No posting through Postiz.

## content-desk LIVE (20 Nov 2026, release #47) - owner: "Do not keep everything on dev; make it LIVE on the ERP now"
Live is not plain main, so only the content-desk diffs (060548a..d5401db) went onto the live files.
- **DB:** migration 175_content_desk on postgres + tenant_suef*_native + tenant_aycts*_native (as supabase_admin, recorded in
  _erp_migrations). pg_dump of each DB first: Mac /data/backups/live-deploy/20261120T0248*-(db)-before-contentdesk.dump.
- **Function, file by file:** handlers/contentdesk.js (new), apps.js, inboxch.js, index.js, shell.js, stock.js, index.ts,
  jobs.js (live copies were byte-equal to 060548a, so the d5401db copies went in whole); allow.js + handlers/security.js got
  only the content-desk insertions (live keeps its own brand lines; the unreleased voice-idea / series-act calls on main are
  still NOT live). Backup /data/backups/live-function/erp-20261120T024832Z-before-contentdesk.tgz; docker restart, 11 ERP_
  env, smoke OK. Tested first in a temp tree (live function + patch): 21 suites, no new failures (contentdesk 71, apps 51,
  serverfinal 34 green; branddesk 2 red on both trees = the unreleased voice-idea calls).
- **Web:** app.html at a4306ab (its rebuild is byte-equal to the live page) + the content-desk-ui-1 block + 2 SRV_READS
  names; live _headers media-src + https://*.supabase.co https://*.costareen.com. sw cz-shell-v4-native-contentdesk1-d5401db
  on costareen-erp + office-erp. Previous page private/live-web-index-before-contentdesk-20261120.html (+ sw).
- **Switched on:** BRAND_BRIDGE_KEY rows in live business_secrets for Costareen (81e318e7) and Oliareen (1d1ed79e), each =
  its engine's BRIDGE_KEY (written straight to the table, NOT erpBrandDeskSetup; no business_kind row). Engines
  brand-bizdesk-costareen / -oliareen: .env.(brand) backed up (.bak-live-20261120T024857Z), dev ERP_URL/KEY/BIZ kept as
  comments, live ERP_* added, containers recreated; both checked in (brand_bridge on live). App contentdesk needs no flag
  row: as an "Only me" app it is open on businesses the platform admin owns, so only the owner sees it (managers do not).
- **Checked on live** (owner key; active business switched and put back to the brand business after): erpBusinesses
  desk=true, erpContentDesk online on both, drafts Costareen 3 / Oliareen 2 (made earlier by the engines), screen opens on
  desktop + 390 px, no page errors, no sideways scroll.
- **Rollback:** function = untar the tgz over the live mount + docker restart supabase-edge-functions; web = deploy the
  previous page + sw over site-fx; engines = copy .env.(brand).bak-live-* back + compose up -d --force-recreate; DB additive.
- **NOT done:** no test upload (upload.py would put a test video into the live desk); the dev Content desks (Oliareen demo,
  Demo 3D Shop) no longer get check-ins; page handler numbers, Oliareen's own WhatsApp channel and its own ChatGPT still
  missing; nothing posted.

## score-ui-1 (20 Nov 2026, live release #48) - one universal score on every draft, the number is a button
Owner: "every video, picture and post gets one score on top (e.g. 91); clicking the number shows which checks ran, who
judged, each part's score, what was changed and what is left". Then: "use Impeccable and do proper research first".
- **Research + shape:** `.impeccable/shape/score-popup-research.md` (Lighthouse weights + run-to-run variability,
  Grammarly's clickable overall score, Credit Karma impact labels, Surfer/Clearscope bands vs false precision, A/B
  "chance to win", LLM-as-judge variance papers, progressive disclosure for explainable AI) and the shape brief. Impeccable
  context + shape + craft floor, inside the Brand Cockpit "Line Map" world (no new hues).
- **Page (block `score-ui-1` + 7 one-line hooks):** Brand desk waiting-draft card: score chip next to "প্ল্যানের সাথে মিল"
  (>=85 Ink ring, 60-84 waiting amber, <60 stuck red, Bangla digits, aria-label "সব চেকের স্কোর ৯১, কী কী দিয়ে দেখুন",
  "এখনো যাচাই হয়নি" when the engine sends no score). Popup "স্কোর কীভাবে এল" on pnSheet: big number labelled
  "AI-এর আনুমানিক স্কোর" with the band word and the engine's ±spread, virality before -> after, the usual ±3-5 judge drift
  and how many judge questions the two runs disagreed on, hard stops in red, one row per part (share of the total, bar,
  who-judged chips typed কোড / AI / মাপ / ছবি দেখে), a row opens to its checks (tick/cross), the AI judge's answers, what
  AI changed and what is left (audit fixes), and the engine's note / "শেষ কথা আপনার রিভিউ". The plan-fit sheet shows the
  same score as a button on top (opens the popup, back button returns). Plan departure rows show the chip if the plan ever
  sends `uscore`. Content desk draft cards: the same chip with the block's own bottom sheet (Esc closes, focus returns).
- **Server:** no change. erpBrandDeskFit / erpBrandDeskDrafts already pass the bridge JSON through (`scorecard`,
  `uscore`); `scoreui_test.mjs` (36 checks) pins that and runs the page block in a fake window. branddesk 263, contentdesk
  71, apps 51, serverfinal 34, shellfinal 29 green on main; scoreui + contentdesk green on the live function tree too.
- **Live (web only):** live is not plain main, so the page = the #47 live source (a4306ab app.html + content-desk block,
  rebuilt byte-equal to the deployed page first) + only the score-ui-1 hooks/block; sw `cz-shell-v4-native-scoreui1-13a645a`
  on costareen-erp + office-erp. Checked on erp.costareen.com (owner key, reads only, writes blocked in the check):
  chips on every waiting card at 38 px desktop / 44 px phone, popup and plan-sheet top button open, back works, no page
  errors, no sideways scroll at 390 px. Mock-score screenshots (engine not yet sending `scorecard`) from the same build.
- **Rollback:** deploy `private/live-web-index-before-scoreui-20261120.html` (+ `live-web-sw-before-scoreui-20261120.js`)
  as index.html/sw.js over the #47 folder (session e677c13d scratchpad cdrel/site-cd) to both Pages projects.
- **NOT done:** the engine's `scorecard` was not on the Mac yet, so live shows "এখনো যাচাই হয়নি" until it lands (draft 227
  then fills via POST /drafts/scorecard); the stand-alone Brand desk (brand.costareen.com, social.costareen.com/brand/) was
  built (desk dist from main + score-ui-1; it talks to the dev ERP function) but its copy to /opt/brand/desk-web was
  refused by the auto-mode check - backup index.html.bak-scoreui1-20261120 is already on the Mac; nothing posted.

## 20 Nov 2026 - brand-live-1: the rest of the Brand desk LIVE (#49) + Oliareen AI skills

Owner: one login (erp.costareen.com), switch to the Brand desk business and do everything there; live now.
- **Released to live:** brand-prov-3 (made-with skill links), brand-deeplink-1 (`?bd=<draft>` opens Posts > waiting at
  that draft), brand-done-1 (series episode ticks + idea engine button, `erpBrandDeskSeriesAct`), voice-idea-1 (Ideas >
  "ভয়েস নোট থেকে", `erpBrandDeskVoiceIdeas` / `erpBrandDeskVoiceAct`), tick-box-1 (tick box at the start of the title),
  notes-1's missing part (the corner chat's `my_notes` tool in assistant.js; `erpBrandDeskNotes` itself was already live).
- **Function:** file-by-file on the Mac (md5 check of the 4 live files first): allow.js + security.js (only the 3 new names
  / words / ERP_READS entry), branddesk.js (= main; live was exactly main-before-these-commits), assistant.js (+ my_notes only).
  Suites in a temp tree (live function + patch, main's tests): branddesk 263, assistant 18, serverfinal 34, shellfinal 29,
  contentdesk 71, apps 51 - all 0 failures. Backup /data/backups/live-function/erp-20261120T073911Z-before-brandlive1.tgz.
- **Web:** live source #48 + the 5 page commits (437e923..7fe4e0d) + `erpBrandDeskVoiceIdeas` in SRV_READS = byte-equal to
  main's web/app.html, so the live page = main again. sw `cz-shell-v4-native-brandlive1-7fe4e0d` on costareen-erp + office-erp.
  Previous page private/live-web-index-before-brandlive1-20261120.html (+ live-web-sw-before-brandlive1-20261120.js).
- **Checked live:** on the brand business (Rahman Abidur) erpBrandDeskVoiceIdeas ok (2 ideas), erpBrandDeskSeries ok,
  erpBrandDeskNotes ok; the page opens Ideas > ভয়েস নোট থেকে with tick boxes, desktop + phone, 0 page errors, no sideways
  scroll; the active business was switched back afterwards.
- **Stand-alone desk page:** G:\bendar-brand\desk-web\build_desk.py now takes DESK_SRC (the live source); the rebuilt dist is
  byte-equal (md5 3c6be7e4) to the Mac's /opt/brand/desk-web/index.html (score-ui-1), so nothing had to be copied. The old
  PC dist is kept as desk-web/dist.bak-brandlive1-20261120.
- **Oliareen AI skills:** skills are rows in `engine_skills` per business; the 22 were installed (library 22 Oct, GitHub
  1 Nov) while Costareen was the active business, and nothing seeds other businesses. Copied 11 to Oliareen (content/seo
  agents only, the `ads` agent removed): ai-seo, copy-editing, copywriting, customer-research, image, marketing-psychology,
  schema, seo-audit, seo-content, social, video. Left out (selling, prices, paid ads, outbound or shop numbers): ad-creative,
  ads, offers, cold-email, prospecting, competitors, product-marketing, product-scout, numbers-explainer,
  influencer-marketing, seo-local. Snapshot /data/backups/live-deploy/20261120T074353Z-postgres-engine_skills-before-oliareen-skills.dump.
- **Rollback:** function = untar the backup above into /opt/erp-migration/supabase/volumes/functions and restart
  supabase-edge-functions; web = redeploy the #48 folder (session e677c13d scratchpad score/site) or the saved index/sw;
  skills = delete the Oliareen rows whose `why` starts with "Copied from Costareen 20 Nov 2026".
- **Live function vs main after this release:** equal except 4 non-Brand files left alone: handlers/factory.js, push.js,
  socialmake.js (reel-ctx-1, 12 Nov) and lib/ai.js (gemini-1, 17 Nov). a2365ba (free-1) is the Mac AI gateway, not the function.


## channels-1 (21 Nov 2026, release #51): the Content desk "চ্যানেল" tab - each business posts through its own Postiz workspace

Owner approved the mockup (.impeccable/mocks/content-desk-postiz.html) with "Yes, build it".
- **Mac (bizdesk, G:endar-brandizdesk):** a posting line per business, `brand-bizpacer-costareen` /
  `brand-bizpacer-oliareen` (mac/pacer_biz.py, own sqlite /data/brand/bizdesk/<brand>/pacer/pacer.db). It holds the
  business's OWN Postiz workspace key (POSTIZ_KEY in /opt/brand/bizdesk/.env.<brand>, empty until the workspace exists),
  checks every channel against that workspace on add and again before send, and adds the key on the bridge's only door
  to Postiz (/postiz/integrations, /postiz/upload). Rules: gap per network (default 20 min), daily max (3/2/2/1),
  one channel on a break, emergency stop, cancel, link after it goes out; YouTube public with a title, TikTok as a
  SELF_ONLY draft. 33 local tests (mac/test_pacer_biz.py), incl. the personal channel being refused.
- **Bridge fork (make_fork.py -> bridge_biz.py):** approve with real channels -> its own pacer; "তৈরি" (page-handler)
  unchanged. No autopilot, no Story copies, no Telegram approve in the business engine. New POST /biz/state|rules|cancel|
  connect for the ERP. The personal bridge, its DB, pacer and studio were not touched (md5 same).
- **ERP:** erpContentChannels / RulesSave / Stop / Cancel / Connect (owner only) talk only to this business's engine.
  Page block channels-1 + three hooks in content-desk-ui-1 (deploy/channels1_page.py): the tab (pages with status and
  connect / reconnect / break, rules, today's line), and on each draft card the channel chips + "অনুমোদন · রুটিনের সময়ে
  যাবে" / "সময় বদলান" (Dhaka time) / "এখনই". The desk now uses the Clean look's colours (dark too); the app's
  one-lime-row rule keeps the tabs lime and the primary buttons ink-filled.
- **Live:** function file-by-file (allow.js, handlers/contentdesk.js, handlers/security.js; live was = HEAD before),
  backup /data/backups/live-function/erp-20261120T161703Z-before-channels1.tgz; page = #50 live source + channels-1 only,
  sw cz-shell-v4-native-channels1-f61931f on costareen-erp + office-erp (prev private/live-web-index-before-channels1-20261121.html).
  Bizdesk compose/bridge backups *.bak-channels1-20261120T155951Z. Checked live on Costareen and Oliareen (tab, 4 network
  cards, rules, no errors, no sideways scroll on phone).
- **NOT done:** the two business Postiz workspaces do not exist yet (Postiz has no "new workspace" screen for an existing
  user; script ready, waits for the owner's yes), so no page is connected and nothing can post yet. The personal Postiz
  workspace is still named "Costareen" (rename waits for his yes). Nothing was posted during testing.


## content-desk-ui-2 + desk-open-1 (21 Nov 2026, release #52): Content desk redesign; the business runs its own desk

Owner 21 Nov: "the Content desk does not look made with impeccable" and "whoever runs Oliareen and Costareen sees and
controls it, and THEY approve; I approve only my Brand desk".
- **Page:** content-desk-ui-2 replaces content-desk-ui-1 + channels-1 (deploy/deskui2_page.py). Critique of live (desktop
  1568 + phone 390, dark + light): tall empty 9:16 video boxes, cramped card headers, big white score pill, long yellow
  notes, tabs wrapping to 3 rows on a phone, 3 uneven columns. Now: review list + side rail (pages, today's line), compact
  video row / small poster, suggestions folded ("২টা পরামর্শ"), quiet score chip (owner opens the score sheet), tabs scroll
  sideways on a phone, Clean tokens in light and dark (one lime row = the tabs). New "পোস্ট" tab: this business's own
  Postiz posts (7 days back, 14 ahead) with state and link.
- **desk-open-1:** reads for everyone in the business (erpContentDesk / VideoUrl / Channels / Drafts / Series / Posts =
  sales); approve, schedule, cancel, rules, stop, connect = manager and up (erpContentDraftDecide is new; written to the
  activity log with the person). The personal Brand desk (business_kind brand) is refused through these doors and stays
  owner-only (erpBrandDesk*). contentdesk_test 110 pass.
- **Mac:** pacers now hold their own workspace keys (Costareen fec3eded, Oliareen 6f84be9f; workspaces made by the main
  session; keys copied straight from Postiz into .env.<brand>, never printed, all three keys distinct); new pacer /posts and
  bridge /biz/posts; backups *.bak-ch2-20261120T164053Z and .env.<brand>.bak-keys-20261120T162312Z.
- **Live:** function file-by-file (allow, contentdesk, security; live = #51 before), backup
  erp-20261120T164150Z-before-deskui2.tgz; page = #51 live source + the new block, sw cz-shell-v4-native-deskui2-20c4e6f
  (prev private/live-web-index-before-deskui2-20261121.html). Before/after shots private/deskui2-before-after-*.png.
- **NOT done:** the "Only me" app flag for contentdesk is still on live (an `erp_app_flags` row contentdesk=true on the
  postgres DB opens it; my write was refused by the permission check, needs the owner's yes). Until then managers do not
  see the Content desk menu item (shareholders and the owner do); the server already lets managers act.

## reel-ctx-1 released (21 Nov 2026, release #53): content writers know THIS business on live

Owner 21 Nov approved ("HIGH সব করো"). reel-ctx-1 (af0dfb3) had been on main since 12 Nov, but live still told the
reel script, ad of the day, weekly ad factory and What to push copy that every business is "a small 3D-printing
supplies shop".
- **Live:** function FILE-BY-FILE handlers/factory.js, push.js, socialmake.js = main d6eaf16 (diff vs live = only the
  reel-ctx-1 lines; bizctx.js was already live and equal to main; no notes-1 parts in these files). Live copies matched
  the expected md5 first. Backup /data/backups/live-function/erp-20261120T170314Z-before-reelctx1.tgz; docker restart
  supabase-edge-functions, 11 ERP_ env. Live function now = main except lib/ai.js. No migration, no web change.
- **Checks:** socialmake_test 51 pass, push_test 22 pass, factory_test 27 pass / 1 fail (the same failure with the old
  factory.js: "best one first by engagement per reach"). smoke-public OK; reads erpFactory, erpPushList, erpSocialLearn,
  erpSocialAssets, erpSocialAiModels 200 ok. Live bizText run read-only per business: Costareen = its Business Brain
  (3D printing); Oliareen = no "3D-printing shop" line, its owner facts (cast, look rules) + brand fence.
- **Gap:** Oliareen has NO Business Brain on live (no engine_brain row), 0 products and no store_url, so its writers get
  only the facts + "do not assume its trade". Drafting and approving Oliareen's Brain on live would make beauty explicit.


## sched-1 (21 Nov 2026, release #54): "what goes out when" for each business

Owner 21 Nov: "my Brand desk shows what goes out when; build the same for Costareen and Oliareen". Owner's yes in chat for live.
- erpContentSchedule (everyone in the business; Brand desk refused): this business's own pacer line + own Postiz workspace +
  drafts waiting at their routine slot, merged into items wait / next / gone / stuck.
- Content desk tab "কী কখন যাবে": Saturday-first week board like the Brand desk Home (week arrows, filters, picked item with
  cancel / open / approve for manager and up; phone = day strip + list). Business Dashboard card "এই সপ্তাহের পোস্ট".
- Live: function file-by-file allow.js + handlers/contentdesk.js (live = #52 before; #53 reel-ctx-1 touched other files),
  backup /data/backups/live-function/erp-20261121T000735Z-before-sched1.tgz; page = #52 source + the new block, sw
  cz-shell-v4-native-sched1-28452dd (prev private/live-web-index-before-sched1-20261121.html). Checked live on Costareen and
  Oliareen, dark + light, 1568 + 390: no errors, no sideways scroll. Nothing posted; erp_app_flags not touched.

2026-11-21 — #55 draft-time-1 (owner)
- Phone previews of a draft (Facebook, LinkedIn, YouTube, other networks; Brand desk and the business Content desk) show
  when the draft was made, like the network does: "12:45 AM", "Yesterday 4:36 PM", "Nov 19, 6:18 AM". A new post in the
  composer still says এখন. Web only: page = #54 live source + this patch, sw cz-shell-v4-native-drafttime1, both Pages
  projects (prev private/live-web-index-before-drafttime1-20261121.html). Checked live on the Brand desk posts.

2026-11-21 — #56 autofix-1 (owner: "a button where one tap and the AI tries to fix it")
- Brand desk draft card: "AI দিয়ে ঠিক করুন" shows when a draft has a block or warn note. One tap runs every fix the desk has, in
  order: media on another topic -> caption rewritten from the video's script (video) or another picture picked (picture);
  too many hashtags -> trimmed by rule (no AI); other check notes -> one editor pass that must keep every fact (kept only when
  fewer notes are left); plan rules broken -> rewritten to the plan (text/picture posts, a new draft replaces the old);
  virality -> hook, tags, caption, first comment. The card shows each step, then the score before -> after, what was fixed
  and what is left for him (his own story; a video that itself is off-topic). New erpBrandDeskDraftAutofix (owner) ->
  bridge /drafts/autofix + /drafts/autofix/job. Live: function file-by-file allow.js + handlers/branddesk.js +
  handlers/security.js (backup /data/backups/live-function/erp-20261121T010148Z-before-autofix1.tgz); page = #55 source +
  this block, sw cz-shell-v4-native-autofix1 (prev private/live-web-index-before-autofix1-20261121.html). Tested on live
  drafts 198 (hashtags 5 -> 3, score 78 -> 82), 197 (video off-topic: said plainly), 237 (rewritten to the plan).

2026-11-21 — #57 autofix-2 (owner: "Hea lagaw" = put the same one-tap AI fix on the Costareen and Oliareen Content desks)
- Content desk draft card: "AI দিয়ে ঠিক করুন" under the notes when a draft has a block or warn note, for manager and up (the
  people who approve). Same steps as #56, run by that business's OWN engine (bizdesk bridge, own DB, own AI): nothing crosses
  brands. New erpContentDraftAutofix (manager) -> engine /drafts/autofix + /drafts/autofix/job. bridge_biz.py got ONLY the
  autofix hunks from the personal bridge (not a full make_fork re-run: that would also carry the 21 Nov voice fallback
  owner -> Sabbir -> Rakib into the business engines, which needs its own decision for Oliareen). Live: function file-by-file
  allow.js + handlers/contentdesk.js + handlers/security.js (backup /data/backups/live-function/erp-20261121T023545Z-before-autofix2.tgz,
  smoke OK); Mac /opt/brand/bizdesk/bridge_biz.py (backup .bak-autofix1), both bizdesk containers restarted; page = #56
  source + this block, sw cz-shell-v4-native-autofix2 (prev private/live-web-index-before-autofix2-20261121.html). Tested
  live: Costareen draft 2 (hashtags 4 -> 3, rewritten to the plan), Oliareen draft 4 (rewritten to the plan).

2026-11-21 — #58 ib-scroll-1 (owner, phone screenshot: no reply button in an Inbox thread, and it will not scroll)
- Brand desk Inbox on the phone: a later desktop rule (.bx-t{overflow:auto}) beat the phone rule, so the thread column was
  its own scroll box: the sticky reply box sat at the very end (~4000px down under a long voice-note thread) and touch
  scroll was trapped by overscroll-behavior:contain on the messages. The phone block now sets .bx-t/.bx-ms overflow:visible
  and overscroll-behavior:auto: the page scrolls and the reply box sticks above the tab bar. Web only; page = #57 source +
  this rule, sw cz-shell-v4-native-ibscroll1, both Pages projects (prev private/live-web-index-before-ibscroll1-20261121.html).
  Checked live at a 412px column: the box is in view on open and while scrolling.

2026-11-21 — #59 calm-1 (owner: the AI-fix screen is a spinning stick, unprofessional; approving makes the page blink and
jump so he loses his place; /impeccable polish)
- The AI-fix running state was a 13px spinner that `.bc-call>span:first-child{flex:1 0 100%}` stretched to full width (a
  flat spinning "stick" in a red alert box). Now a calm station track on shelf grey (both desks): ছবি / ভিডিও -> নোট ->
  প্ল্যান -> রিচ, the current station breathing, passed ones filled, with the bridge's step text (window.afTrack).
- Approve / reject / posted-by-hand on a Brand desk card: the card stays where it is; its action row turns into an
  in-card progress line ("লাইনে দেওয়া হচ্ছে…"), then a green done line, then after 1.3 s the card folds away (0.28 s)
  and only then is the drafts list swapped, so nothing jumps (a card fully above the screen folds at once and the
  scroll is corrected). The desk's "next draft" switch waits for the fold. No toast when the card itself shows it.
- Content desk: same in-card states for approve / ready / drop (the list is no longer blanked with CD.drafts = null);
  the page is painted by morph with keyed cards (cd_d_<id>) instead of innerHTML, so pictures and videos stop reloading
  on every paint (the blink). Unicode glyphs in the Content desk AI box replaced with SVG.
- Reduced motion: no bar animation, no fold. Web only; page = #58 source + this, sw cz-shell-v4-native-calm1, both
  Pages projects (prev private/live-web-index-before-calm1-20261121.html). Checked live: states rendered on real cards,
  Content desk morph paint across tabs and views. NOT checked with a real approval (that would post).

2026-11-21 — #60 pnet-1 (owner: after approving, land on the start of the NEXT post, not somewhere random; and a
platform filter on the Posts page like the other filters)
- Brand desk Posts: after a card folds away (calm-1), the page scrolls smoothly so the next post's top sits just under
  the sticky top bar (phLand; reduced motion = instant). The next post is the next waiting card in page order.
- New pill row beside the Posts tabs: সব / LinkedIn / Facebook / Instagram / YouTube / TikTok with counts for the tab
  in view (waiting, going, gone, stuck); filters the waiting wall (empty groups hidden) and the going/gone/stuck lists.
  Shown only when there are 2+ platforms. Kept for the session, not saved.
- Web only; page = #59 source + this, sw cz-shell-v4-native-pnet1b, both Pages projects (prev
  private/live-web-index-before-pnet1-20261121.html). Checked live: filter counts, Facebook/Instagram filtering. The
  landing after a real approval was NOT clicked through (it would post).

2026-11-21 — #61 keep-1 (owner: "apply this everywhere: approve or reject, on any page")
- One page-wide helper instead of editing every screen: pressing a decision button (approve / reject / drop / ready /
  "I did it" / "not now" ..., by its words or its data attribute) inside a list item dims that item while it works; when
  the item leaves the list after the screen redraws, the page lands smoothly on the START of the next item (under the
  sticky top bar) and gives it the 1.2 s jump-to highlight (#FFF4D6, DESIGN.md). The item is the nearest ancestor with a
  sibling of the same kind (article / li / tr / an id first); the next item is found again after a redraw by its id, its
  data-id or its text. Nothing happens when the item stays (a form, a question, a failure: the dim clears after 4 s).
  Brand desk post cards keep their own fold + land (calm-1 / pnet-1). Covers Content desk, AI approvals, Engine proposals,
  Watchdog fixes, chat orders, creators, social posts and any later list.
- Web only; page = #60 source + this block, sw cz-shell-v4-native-keep1, both Pages projects (prev
  private/live-web-index-before-keep1-20261121.html). Checked live with a throw-away test list on the real page (landed
  on the next item's top at the top bar + 12 px, highlight on). Not clicked through on real records (they would act).

2026-11-21 — #62 gen-pic-1 (owner, phone screenshot: "it says no fitting picture and describes a picture I cannot see;
when nothing fits, MAKE a fitting picture - Flow is not logged in, so use the backup ChatGPT or Gemini")
- Brand bridge media_pick: when no album picture fits (or the album has none) the AI now MAKES one: Claude writes a photo
  prompt from the post (documentary photo of the post's moment; no readable text/logos, no real or recognisable person,
  never the owner, no fake documents or figures), the Mac's AI gateway makes it with gpt-image-2 on the ChatGPT plan, the
  picture goes into the Brand album (like his own photos) and onto the draft with an info note "AI-made picture: add the
  AI label when posting". Max 12 made pictures a day. The no-fit line is plain now ("no album picture goes with this
  text") instead of the AI's reason about a picture he never saw.
- Gemini cannot do it: the personal Gemini key answers 429 (quota 0) on every image model (free tier; would need billing).
- ChatGPT plan resting (usage limit): the draft says so and waits; gen_pic_loop tries one waiting draft every 30 minutes
  (settings gen_pic_wait; drafts older than 2 days dropped). Only made pictures count toward the day's 12.
- Gateway (Mac /opt/erp-ai-gateway/gateway.mjs, backup gateway.mjs.bak-genpic1): picture jobs can be {keep: true} (no
  upload address); the caller fetches the picture once with GET /v1/images/jobs/<id>/file. Repo copy synced to live (it
  also carries the 19 Nov model-remap that was only on the Mac).
- Page: "AI মানানসই ছবি বানাচ্ছে (১-২ মিনিট)…" while making; a made picture drops the "AI বেছেছে:" prefix (its line
  already starts "AI দিয়ে বানানো ছবি"). sw cz-shell-v4-native-genpic1, both Pages projects (prev
  private/live-web-index-before-genpic1-20261121.html).
- Tested on live draft 158 (the screenshot): the whole path ran up to ChatGPT, which answered "usage limit reached"; the
  draft now shows the plain waiting line and is in gen_pic_wait. A made picture has NOT been seen yet (plan resting).
- Not carried to the business bridges (bizdesk): their pictures would run on the owner's personal ChatGPT plan, which
  his AI-split rule keeps for himself; needs his decision.

2026-11-21 — #63 gen-pic-2 (owner: "a post needs its picture - no permission needed; make it with whatever works, Gemini
and if not, whichever ChatGPT account is logged in")
- Picture maker in BOTH engines (personal bridge + the Costareen/Oliareen bizdesk engines): Gemini first (the engine's own
  key, three image models), then ChatGPT through the Mac gateway (the one logged-in ChatGPT plan). The prompt rules speak
  of "the business", so the business engines use them too; when the AI that writes the prompt is resting, a plain prompt
  is built from the post (no AI needed). A 429/503 from either side makes the draft wait; gen_pic_loop (now also started
  in the business engines) tries one waiting draft every 30 minutes.
- Business engines have no picture album: they go straight to making a picture, store it in their OWN Postiz workspace
  (pacer proxy), and an approved business post takes the draft's made picture (the Content desk page sends none).
- Content desk card shows the draft's picture and its line (cdPic). sw cz-shell-v4-native-genpic2, both Pages projects
  (prev private/live-web-index-before-genpic2-20261121.html).
- Tested live: Brand desk draft 158 and Costareen draft 1 ran the whole chain: Gemini 429 on all three models (free key, no
  picture quota), ChatGPT usage limit (the Video desk's test runs used the same plan today) -> both drafts wait in
  gen_pic_wait with a plain line. No made picture has been seen yet. Backups: bridge.py.bak-genpic2, bridge_biz.py.bak-genpic2
  (PC + Mac). Not checked: whether a business Postiz upload path is public for the networks (same Postiz as the personal desk).

2026-11-21 — #64 score-now-1 (owner: "many contents have no score; scoring must start right after a draft is made")
- Cause: the 11 unscored Brand desk drafts were all trade-news drafts (news-1): news_make wrote them without the virality
  check that the normal writer runs, so no score (scorecard) was ever made.
- news_make now scores each draft the moment it is written. New score_loop in the personal bridge and both business
  engines: every 2 minutes any waiting draft without a score (any path: news, reels, autopilot, a restart mid-job) is
  scored oldest first, 4 per round; 3 failures and it is left alone (logged). Backups bridge.py.bak-score-now1 /
  bridge_biz.py.bak-score-now1 (PC + Mac). Bridges only; no page change.

2026-11-22 — fb-live-1 (owner: Facebook posts stuck, page posts get zero views; "make it Live")
- Cause 1: Meta locked the owner's developer account ("unusual activity"); the "Rahman Najir" Page lost its permission on
  the app "Rahman Najir Social Desk" -> Facebook posts failed from 21 Nov 00:31. He confirmed the account himself; the Page
  was reconnected in Postiz (Rahman workspace) with ALL three Pages ticked. Bridge meta-guard-1 (pause Meta on blocks).
- Cause 2 (zero views): the app was "In development" - posts made through it are seen only by app roles. Now LIVE: privacy
  policy + data deletion pages added to the live ERP site (web/rahman-najir-privacy.html, web/rahman-najir-data-deletion.html,
  served at erp.costareen.com - rmabidur.com has only a saved copy of its live page, no source, so it was not redeployed),
  category Business and pages, then Publish. App icon not set (Meta did not require it; the upload needs a native picker).
- Pacer: the 5 real failed posts re-queued 2 hours apart (non-urgent); 11 other waiting items parked as 'ask' for the
  owner (9 short urgent versions of the same news queued at 14:43 by someone, and 2 posts held on 16 Nov for "sells"
  that were waiting as urgent and would have gone out). Backup /data/brand/pacer/pacer.db.bak-fbfix-20261121.
- Not checked yet: whether the first re-sent post is public with views (Meta may need time); posts made while the app was
  in development may stay limited.

2026-11-22 — #65 stuck-1 (owner: stuck count 8 -> 16 -> 27; why black 'এখন পাঠান', red 'আবার পাঠান', and no 'বাদ দিন' on the red ones)
- Count rose because posts parked for him (pacer 'ask') are counted as stuck. Owner: no reposting old posts, so the 5
  re-sends and the 11 parked items all wait as 'ask' for HIS 'বাদ দিন' (a bulk drop by Claude was refused by the safety check).
- Every stuck post now has the same pair: a dark send button + a plain 'বাদ দিন', with a one-line note: line posts
  "সময় পেরিয়েছে, এখনো যায়নি" (send = now), refused ones "<network> নেয়নি · আবার পাঠালে নতুন কপি যাবে" (send = a new copy).
  'বাদ দিন' on a refused post takes it off the list on this device (it already failed; nothing to unsend). New
  'সব বাদ দিন (N)' on top of the stuck tab (drops line posts on the PC's line, takes refused ones off the list).
- Checked live: 32 stuck (16 line + 16 refused), new buttons and the bulk button shown. sw cz-shell-v4-native-stuck1.
- Facebook works again: the 15:23 UTC post on 21 Nov was PUBLISHED.

2026-11-22 — card-2 (owner: "the photo cards are very basic and boring - nobody will open them"; then "I wanted graphical
cards like the Oliareen page: one picture with the details")
- Brand desk picture cards (bridge make_cards/card_html) moved from a plain rose/paper template to the owner's Nazir brand
  (G:\nazir-brand: Deep Teal, Paper, Ink; the Nazir mark; Anek Bangla + Hind Siliguri, Jost for English): teal cover
  with a swipe pill, Paper step slides with a numbered badge, progress line and an optional BIG word/number copied from
  the slide (dropped when it repeats the heading), teal end slide with "save" / "send it" pills; English labels for
  English posts.
- card-2b: when the draft has a PICTURE, the cover and the quote card become photo cards (Oliareen style): the photo on
  top, a Paper panel with a small topic label, the headline, a teal tag and two lines. The renderer cannot open
  social.costareen.com (signed-in), so the bridge fetches the picture from Postiz inside the Mac (nz_photo_data, data URL).
  A video draft keeps the teal cover.
- Bridge only; backups bridge.py.bak-card2 (PC + Mac). Checked: real cards for drafts 249 (bn) and 248 (en) re-made;
  photo cards rendered with a real album photo. Most waiting drafts have no picture right now (no album fit, ChatGPT
  picture limit), so most cards will be the teal kind until pictures come back.

2026-11-22 — #68 stuck-2 (owner: "14 stuck again today - old or new? if they come back after I clear them, fix it so they can't")
- Checked: all 14 stuck Facebook posts were 21 Nov 00:31-15:03 UTC Postiz ERROR posts ("Refresh channel needed" / page
  permissions), i.e. before the page was reconnected. Nothing has failed since (pacer: 0 failed/ask; Postiz: no new ERROR).
- Cause of the come-back: 'বাদ দিন' on a Postiz stuck post only hid it in that browser (localStorage bc_hidden), so the
  phone/another browser showed them again.
- Fix: bridge keeps cleared Postiz posts in settings 'stuck_hidden' (POST /decide {id:'postiz:<ids>', action:'drop'});
  cockpit leaves those ERROR posts out. Web: 'বাদ দিন' and 'সব বাদ দিন' tell the Mac; posts hidden earlier in a browser
  are handed to the Mac once when the desk opens; 'আবার পাঠান' removed from stuck posts (owner rule: never posted later).
- The 14 old Facebook posts were cleared on the Mac. Two YouTube stuck posts (18/19 Nov) left in the list.
- LIVE web: page = #67 bnsplash-3 source (bnrel3, rebuilt == deployed checked) + this patch, sw cz-shell-v4-native-stuck2,
  both Pages projects. Prev page private/live-web-index-before-stuck2-20261122.html. Bridge backup bridge.py.bak-stuck2 (PC).

2026-11-22 — #69 force-1 (owner: "a post the claim check stops - I want to be able to approve it anyway: warn me and ask
send anyway / fix it / something else", with impeccable)
- Brand desk: অনুমোদন on a draft with a blocking flag opens an in-card panel (red outline, the reasons; AI দিয়ে ঠিক
  করুন, লেখা বদলান, তবুও পাঠান, এখন না). 'তবুও পাঠান' arms on the first tap (turns solid red + "যাচাই ছাড়াই যাবে… দায়
  আপনার"), the second tap sends with force. A server refusal opens the same panel instead of a toast. In every card layout.
- Content desk (businesses): the same panel; approve buttons stay usable for the owner only; 'তবুও পাঠান' owner only
  (server: contentdesk.js refuses force for any other role).
- Server: bridge + bridge_biz /drafts/decide approve accept force=true; the draft's approver_note records
  "owner sent past the claim check: <reasons>". Without force nothing changed (checked: draft 258 still refused).
- LIVE: functions file-by-file (branddesk.js, contentdesk.js; backups /data/backups/live-function/*-20261122T034242Z),
  bridges (bak-force1 on PC + Mac), web = #68 stuck-2 source + patch, sw cz-shell-v4-native-force1b, both Pages projects.
  Prev page private/live-web-index-before-force1-20261122.html. The forced send itself was not tried (it would post).

2026-11-22 — mask-1 (owner: "words that may hurt reach: write them with a star or slash inside (ম/রা), platform-wise,
automatically, without many tokens")
- The pacers (brand-pacer + both business pacers) now mask a short list of reach-sensitive words when they hand a post
  to Postiz: Bangla gets a slash after the first letter (মা/রা গেছেন, ম/রা চামড়া, মৃ/ত্যুর, আ/ত্মহত্যা, মা/দক), English
  a star for the first vowel (k*ll, d*ad, dr*g). Whole words only (মারাত্মক, skills, deadline untouched); hashtags,
  links, @names untouched; YouTube title too. Facebook, Instagram, TikTok, YouTube, Threads, X; LinkedIn stays plain.
- Plain code, no AI, zero tokens; the writers do not need to know. Lists MASK_BN / MASK_EN / MASK_NETS in pacer.py and
  bizdesk/pacer_biz.py. Research note: Meta/TikTok/YouTube deny word lists (BBC, 20 Nov 2025); a TikTok creator study
  (Steen et al. 2023, Social Media + Society) found spelling tricks help less than new words. Masking is low cost, so on.
- Backups pacer.py.bak-mask1 / pacer_biz.py.bak-mask1 (PC + Mac). Checked inside the live container on sample captions.

2026-11-22 — #70 seen-1 (owner: "a post that already went only opens the platform; I want another button that shows the
whole text and the video here too, at least for 7 days")
- Brand desk (the picked post on the line) and Content desk (the picked post in 'কী কখন যাবে'): a sent post gets
  'পুরোটা দেখুন'. It opens in place: the pictures/video (playable, from social.costareen.com uploads) and the whole
  text; 'ছোট করুন' closes it. 'পোস্টটা খুলুন' still opens the platform.
- Server: bridge + bridge_biz POST /post/view {id}: the post line (pacer) keeps every sent post's text and media; the
  bridge returns them for 7 days (older: a note to open the platform; a post not sent by the line: a note too).
  Edge: erpBrandDeskPostView (owner), erpContentPostView (sales and up), both reads (allow.js + ERP_READS).
- LIVE: functions file-by-file (allow.js, branddesk.js, contentdesk.js; backups *-20261122T035620Z), bridges
  (bak-seen1 PC + Mac), web = #69 force-1 source + patch, sw cz-shell-v4-native-seen1. Checked: /post/view returns the
  text and the picture of the newest sent post; smoke-public passes. Not clicked in the live page (the desk needs the
  owner's link); the panel was checked on a phone-width mock.

- seen-1c (same day, owner: "pressing it did nothing"): on the phone the 'গেছে' tab is the line list (bc-dep rows), and
  the full view only rendered in the picked-post panel. Now the row itself opens the view under the line (pictures/
  video + whole text, the short line hidden); taps inside the view do not fold the row. Live sw cz-shell-v4-native-seen1c.
- seen-1d (same day, owner: the caption still does not come): the phone list cut every row paragraph to 2 lines (line-clamp), the full caption too. The full view now never clamps. Live sw cz-shell-v4-native-seen1d.
- unity-1 (23 Nov 2026, live #71; owner: "Costareen appears one way and the Brand desk a completely different way, with one blink the whole UI changes; it shows Costareen, loads, then takes me to my desk; English to Bangla has problems"). Web only. (1) LANDING: a device whose owner has a brand business remembers it (localStorage bd_land); on the next open a head script sets html.bd-landing before the first paint, the splash (or a small spinner on a phone reload) stays up and #app is hidden until the Brand desk is drawn (brand-home-1 tells it through window.__bdLand); nothing of the business ERP is shown on the way, the "Switched to" toast is muted, a new tab lands on the desk's Home, a link to a particular screen is left alone, 15 s safety. (2) ONE SHELL: on a computer the desk's rail stands where the ERP side menu stands (228px, ERP ground, white pills, the one lime row, logo + name, the ERP's fold-to-icons button folds it too, dark look follows the ERP tokens) and the desk page is a white sheet on the ERP ground; phone bottom bar like the ERP's; the move between a business and the desk fades (opacity only: a transform on #bc_root re-anchors the fixed phone bar). (3) BANGLA: #bc_root is data-noi18n (the ERP translator rewrote the start of English drafts and ran 800 patterns over every desk redraw); the top bar date is Bangla on the desk in English mode; words the crawl of all 46 screens still showed in English added (greetings, Reviews, Customer groups, weekdays, It arrived, Return in ..., top bar labels). (4) The tab's name follows the business again after the desk; the desk's skip link no longer shows over the logo. Local test copy: supabase/tests/local_server.mjs can READ the real Mac bridge (local/.bridge-pass or BRIDGE_PASS, GET only). NOT done: the desk's page itself has no dark look (white sheet in the dark ERP); Bangla font differs (ERP Hind Siliguri, desk Noto Sans Bengali + Anek Bangla); business Content desk screens not re-checked by eye (no local bridge for them); sub-tabs and dialogs were not crawled for English; the stand-alone desk (social.costareen.com/brand) was not rebuilt. Live sw cz-shell-v4-native-unity1.
- flow-1 (23 Nov 2026, live #72; owner: "the week's routine is a line with dots and rings per platform - make this design better, a complete professional system"). Web only, Brand desk > Plan > schedule. The dots on a line (silent until hovered, on top of each other, unreadable on a phone) are now chips that say their time, one cell per network and day in time order (pnMapHtml; lane height follows the fullest day; the page draws again when the column width changes). Colour = network, shape = state (outline goes, tinted tick went, amber waits for him, dashed AI makes, red missed, small ring = ad candidate); legend uses the same chips. Today's column = lime band with the ink rule on its edge, chosen day = the lime head, day heads show the slot count. The day's list is one flow (time, node on a rail, slot) with a "now" rule between past and coming slots (pfNow); state is a pill. The day's ad candidates fold (details, C.pfAd). Phone: "network steps" no longer breaks one letter per line. The hour scale of the 1 and 2 day views is gone (chips say the time). Local test server passes the /plan read (a POST) to the bridge. Screens: .impeccable/review/flow1-pc.png, flow1-phone.png. NOT done: Home's week board and the Posts page cards were not redesigned; Pinterest was not consulted (designed from the screen itself); the stand-alone desk was not rebuilt. Live sw cz-shell-v4-native-flow1.
- whole-1 (23 Nov 2026, live #73; owner: "do everything on the not-done list, verify the whole system piece by piece, no input from me, make it live"). Web only. Measured: all 16 Brand desk pages on PC and phone by script (sideways overflow, squeezed text, tap height, tiny text, nameless buttons, script errors; scratch audit.py) - clean after the fixes; the business Content desk's first screen seen on PC and phone against Costareen's real engine (fine, nothing changed); all 45 ERP screens AND every sub-tab crawled in Bangla (scratch crawl_bn.py). (1) ONE Bangla face: @font-face for the desk's names "Noto Sans Bengali" and "Anek Bangla" now point at Hind Siliguri's files, so desk and ERP read the same. (2) Brand desk in the dark look: .bc-main/.bc-side shown with filter invert + hue-rotate, pictures/videos/logos turned back (cheap and whole; amber reads as brown; the comment sheets stay light). (3) Bangla: 423 texts + 11 patterns of the sub-tabs (Print jobs, Inbox tabs, Customer tools, Stock, Market, Joint stock, Analytics, Settings > Connections ...) - after it the crawl shows only names and data. (4) Phone: text links on Plan/Routine/Rules 36px tall, Media labels 11.5px. (5) unity-1 rail no longer assumes a 76px top bar (stand-alone desk has none). Stand-alone desk rebuilt and put on the Mac (old page kept as index.html.bak-whole1). Local test server: local/.bridge-pass may hold several addresses; read-POSTs /biz/state, /biz/posts, /series, /post/view pass. NOT done / known: a literal "undefined" shows in Settings > Connections' social list (source not found); dialogs and drawers were not crawled for English; Content desk's other tabs and its send-anyway panel not seen by eye; Home week board and Posts cards keep their look; ERP screens were not design-reviewed one by one this round (only language); nothing was checked with the owner's own login on live. Live sw cz-shell-v4-native-whole1.
- whole-2 (23 Nov 2026, live #74; owner: "I told you to finish everything in one go - why is this still left?"). Web only. The rest of the list. MEASURED on the local test copy (made-up shop, real function code): all 45 ERP screens and every sub-tab on PC and phone = 389 screen states (scratch audit_erp.py): 0 sideways overflow, 0 script errors, 0 tiny text; findings were phone tap heights, one squeezed link button and the word "undefined". Popups and side panels: every button of every screen pressed once (scratch crawl_dlg.py), 18 English texts found. Business Content desk: all 7 tabs and the send-anyway panel seen on PC and phone against Costareen's real engine, the panel opened by a blocking flag put into the answer on its way to the page (scratch cd_gate.py) - fine, nothing changed. Stand-alone desk: run SIGNED IN on this PC against the local API (scratch desk_local.py) - works. FIXED: (1) Settings > Connections printed "undefined": netHtml() added the Posting-bridges block to the rows before it was built, so the block also never showed; it shows now. (2) 18 popup texts + 1 pattern Bangla. (3) Phone: Content desk score/see-all/suggestions, summaries and in-cell links get a 36px tap height; the "same customer twice" link button no longer wraps to one letter per line. (4) Brand desk: every chosen pill (page tabs, filters, days, legend) is the ERP's lime with ink text - black is for actions only; Home's week board: today's column = lime band with the ink rule, slot states are pills (flow-1's language). (5) brand-home-1 returns at once where there is no business list (the stand-alone desk threw on every open). Stand-alone desk rebuilt and put on the Mac. NOT done: the 24px "?"/"i" help buttons keep their size (they carry an invisible larger tap area); cfMakeHtml error on the stand-alone desk (older, another block); the popup crawl presses the first 30 different buttons of a screen and does not fill forms, so deeper steps of a dialog were not read; the Posts page's phone-preview cards keep their look (they copy each network's own UI). Live sw cz-shell-v4-native-whole2.
- imp-1 (23 Nov 2026, live #75; owner: "use ALL of impeccable, verify the whole system one by one, the Brand desk down to every button"). The impeccable run, done by its own book this time: `impeccable context`; critique with Assessment A and B kept apart in separate agents (A: three design reviews - Brand desk pages 1-8 = 25/40, pages 9-16 = 24/40, 24 ERP screens = 28/40; B: `impeccable detect` on web/app.html = 346 findings, mostly accepted colour drift, and the audit = 11/20); reports in .impeccable/critique/2026-11-23-{desk-A1,desk-A2,erp-A3,B-detector-audit}.md; before/after shots in .impeccable/review/desk-all and desk-imp1. Every kind of button on the 16 desk pages pressed on the test copy (186 kinds; scratch desk_buttons.py): one dead button. FIXED (block imp-1 + in-place): B P1 - phone `#view details>summary{display:flex}` (whole-2) had removed the arrow of every plain fold in the ERP; the folded desk menu's buttons had no name (label now hidden to the eye only, title set); B P2 - the page-wide @font-face alias is gone, the desk's 243 font stacks name Hind Siliguri first; the desk menu follows the ERP's own --side-w (was a fixed 228/76px) and folds whenever the ERP's does (body.u1-mini); tap heights 44px; rules that leaked onto every table link / link button removed; dark look: sheets inverted too, chosen pills turned back, sheet ground #E2E3E6. A1/A2 - white-on-lime in Routine's chosen day (my whole-2 slip); phone Home's broken lime band; past days on Home capped at 640px; Audience headings in ink (were 3.2:1 and 2.0:1); switches lime when on; the fold on Posts that had lost its look to `.ph-more`; state tags no longer look like black action buttons; quiet buttons get a hairline edge; violet link-buttons; stronger chosen network chip; Listen's label column; only a page's own tabs are lime (inner pills quiet); no coloured side stripe on Train rows; menu fits a 900px-high screen and keeps the chosen row in sight; phone schedule chips 30px / 12.5px; Plan opens on the schedule (ad candidates at the end); Results shows best posts and topics before the long table; Ideas card mark is the idea icon, not a "?"; wait bar button says "পুরো সপ্তাহ দেখুন"; "যোগ করুন" with an empty box now says why. A3 - phone Sales and Products rows show the whole invoice number / product name (2 lines); "+ Filter" written in CSS is Bangla; inbox search and two leads placeholders Bangla. Bangla lint: 3 errors -> 0 (handlers branddesk.js "ছাঁকনি" -> ফিল্টার, contentdesk.js "পণ্য" -> প্রোডাক্ট; both files put on the live function, file by file, backups in /data/backups/live-function). NOT done (found by the run, need logic or a decision): Posts card holds two scores and nine controls (A1 P1); Media tiles titled by file name (A1 P1); Audience cards show English AI text (A2 P1, needs a Bangla field from the bridge); Rules mix bar of seven greys (A2 P1); Routine PC columns cut their text (A2 P1); ERP: Cash shows two different in-hand totals, Profit repeats one figure three times, Dashboard opens on the posts card, Inbox has 14 tabs, CRM AI card and Print-jobs wording, two primaries on phone Expenses (A3 P1s); dark look is still an inverted sheet, not tokens (B P1 - saturated photo colours shift); schedule chips are not keyboard-focusable (B P2; the day heads and row buttons are); ~95 literal colours in today's blocks (B P2); DESIGN.md's cockpit section now disagrees with the build and was not rewritten. Live sw cz-shell-v4-native-imp1.
- imp-2 (23 Nov 2026, live #76; owner: "finish everything that is left, verify everything, then one final report"). Round two of the impeccable findings. Four agents fixed the critique reports page by page (blocks imp-2-desk1, imp-2-desk2, imp-2-erp, imp-2-erp2; notes kept in the session scratch), the lead did imp-2-core and imp-2-fin. Brand desk: Posts card = one decision row (approve, reject, change text) + a quiet second row (score, plan fit, picture, more), the virality note no longer a second score; Plan date in Bangla on a button that opens the day picker; schedule chips are real buttons; Media tiles titled by the post that used the clip; Inbox previews cleaned of e-mail padding; status pills one shape; Ideas cards flat; Audience/Rules/Routine/Results fixes from A2. Dark look rebuilt as real dark tokens (block dark-1, generated from the desk CSS by scratch gen_dark.py: 346 rules; post previews, the Telegram chat and YouTube cards keep their own light look). ERP (A3/A4): Cash tile says what its total is, Profit stops repeating one figure, Dashboard opens on the money cards, Inbox tabs folded under "আরও", investor word ইনভেস্টর everywhere, mindmap opens at 100%, Watch headline tells the truth when the AI worker is off, Market empty state has a way forward, Tools buttons say what they do, joint stock says "এখনো বন্ধ করা বাকি" for a past month, inbox search hint Bangla, 44px taps on phone. Bridge: three AI prompts told to say প্রোডাক্ট and রাখা (bridge.py on the Mac, backup bridge.py.bak-imp2). Verified on the local real-data copy: all 362 ERP screen/sub-tab views on PC and phone (0 overflow, 0 script errors, 0 junk text), 16 desk pages light and dark (0 overflow, 0 script errors, dark contrast clean), every kind of desk button pressed, Bangla lint 0 errors, detector 9 anti-patterns (all accepted: live typing dots, progress bars, the cash card's chosen edge). Decided, not changed: the ERP home hub (a route change), the Expenses profit tile (owner asked for it), the Mac tools name (admin only). Live sw cz-shell-v4-native-imp2.

## own-1 / en-desk-1 / lights-1 (24 Nov 2026, live #78)

- **own-1**: the Apps menu, the Apps screens and 'Report a problem' show only for the platform admin (ME.platform); routeAllowed refuses apps/app for anyone else. The five unused customer apps (Find stock, Colour finder, Printer Passport, Print Doctor, Feedback) were switched off for every company in erp_app_flags (0 uses measured; nothing deleted, one switch turns each back on from Apps).
- **en-desk-1**: the Brand desk in English. A dictionary of ~5,500 desk words (rendered pages + the desk's own source strings, translated, then fixed page by page), applied to #bc_root, its toasts and dialogs; dates, times and counters by rule; what people or the AI wrote stays as written. The top-bar EN/বাং button switches the DESK while a desk page is open (bd_lang per device, default Bangla); the ERP keeps its own language. Not done: the stand-alone desk page (brand.costareen.com) has no switch; AI summaries of comments and AI style notes stay Bangla (data, not interface).
- **lights-1**: Plan grid chips lit by one rule: green = scheduled/posted, ring = AI does it, yellow triangle = needs a look, red diamond = act now (review < 3 h, own video < 48 h, today's slot going empty), hollow diamond = an earlier day went empty, dashed = you yourself / later. Hover (PC) or tap (phone) opens a pop-up at the chip: why, deadline, the planned topic, one action; 'ভিডিওর বিষয় বাছুন' ranks voice notes, the 60-day plan, the two closest commenter questions, idea bank and journal, and 'লেখান' asks the AI for a draft for that network (lands in Posts for review). Brief + review round: .impeccable/shape/plan-slot-lights.md. In-place hook: window.bcDesk (read handle on the desk state).

## font-1 (24 Nov 2026, live #79)

- The Brand desk reads in Noto Sans Bengali (owner picked it from 7 options): every desk font stack and the desk's own Google Fonts link; the ERP's Bangla mode keeps Hind Siliguri. Checked: 16 desk pages at 390 px, no overflow, no errors.

## line-1 (24 Nov 2026, live #80)

- **Post line.** The Posts page's যাবে / গেছে tabs are lanes: one row per network, the desk's own phone previews (picture, video, caption) in time order, now at the start (যাবে) or newest first (গেছে, 7 days, the post line keeps a sent post's media that long). 3 / 7 / 10 / 14 days, a from-date, and a date strip that scrolls every lane to that day.
- **Post sheet.** A card, or 'পুরো পোস্ট দেখুন' in the Plan pop-up, opens one post as the network shows it: every picture (strip + arrow keys), playable video, see more; a waiting draft links to its approval card.
- **The step explained.** 'পরের ধাপে খুলবে' says the network's step, the slot's step, the gate, today's median views and the next check.
- Server: bridge /line + erpBrandDeskLine (read, owner). Why the picture was missing before: the cockpit only carried the first 280 characters, never the media.
- Brief + review: .impeccable/shape/post-line.md.

## kst-1 + quiet-1 (25 Nov 2026, live #81, sw quiet1)

Owner: "news went out at 7 in the morning in Bangladesh - why?" and "make these rules live". Cause: news drafts had no
plan slot (two news a week on Facebook, already full), so they had no time; approving a draft without a time sent it
at once - approved at 10:15 in Seoul = 07:15 in Dhaka.

- Brand bridge + both business bridges (quiet-1): a draft approved without a time takes its planned time, else the
  plan's next free slot, else (news, or no slot within a day) the next good hour in Bangladesh (09:30 / 13:30 / 18:30 /
  21:30, 25 min clear of other posts). Nothing goes to Bangladesh between 00:30 and 07:30 (moves to 09:30) unless the
  owner picks the time himself (an explicit time, or "urgent" on a hand post). Story copies and autopilot follow it.
  Every waiting draft carries go_at.
- Brand bridge (quiet-2): the plan lists posts outside its slots as state 'extra' (news approved by hand, hand posts);
  the post line marks Story copies (story: true).
- Page: the waiting card says when it goes - "অনুমোদন দিলে যাবে বাংলাদেশে … · কোরিয়ায় …" (quiet-1 block, window.bcGoLine);
  the plan's pop-up explains an extra chip; post lanes count posts and Stories apart and tag Stories.
- kst-1 (same release): post lanes speak Korea time (heads, day chips, now rule, date picker); the phone card keeps
  Bangladesh time; a failed lane read waits 30 s instead of asking again without pause.
- NOT in this release: undo-1 (1-minute undo after a reject) - built and committed, bridges/function accept 'undo', but
  the page bar is out until the owner says yes. Function files were not redeployed (no change needed for quiet-1).
- Not verified: the waiting-card line on screen (local copy could not reach the Mac); checked on live after deploy.

## undo-1 live (25 Nov 2026, live #82, sw undo1)

Owner: "if these help me, do them all". The 1-minute undo after a reject is now on: every hand reject of a draft (Brand
desk, business Content desk) shows a bar with a 60 s count and Undo (Ctrl+Z too); the bridges take undo for 70 s and keep
a rejected video on the Mac for 10 min. Function files branddesk.js + contentdesk.js deployed live (backups in
/data/backups/live-function/), checked: an old draft answers "এক মিনিট পেরিয়ে গেছে". Automatic older-version rejects get
no bar. Not checked by hand on screen: a real reject + undo (it would change a real draft).

## olia-1 live (25 Nov 2026, function file apps.js)

A manager with the owner's 'act' switch now sees the "Only me" apps (Content desk) - labsOpen in handlers/apps.js.
Oliareen's marketer login oliareen@gmail.com = Oliareen only, manager + act + dash (no users, security, keys,
connections, cash, capital, P&L, Brand desk). Tests shareholder_test olia-1.

## studio-1 (26 Nov 2026, LIVE #83 the same night, sw studio1)

Owner: the Oliareen marketer makes videos with our engine from one prompt; her rules are remembered but never change
ours; nothing is lost between versions; no daily limit; her job waits only while our own video runs; tell her when it
is ready. Mock (impeccable, owner-approved after two rounds): .impeccable/mocks/studio-2026-11-26.
- Migration 177: content_studio_projects / jobs / msgs / rules; content_videos.hidden + studio_project (a studio version
  stays out of the desk's video list until "ড্রাফটে দিন").
- handlers/studio.js: erpStudio, erpStudioProject, erpStudioAsk, erpStudioFinish (save / draft / improve),
  erpStudioVideoUrl, erpStudioRules (+ the owner reads anyone's), erpStudioRuleSave / Remove (struck out, never deleted),
  erpStudioForget ("না, শুধু এটায়"), erpStudioPhone; bell line (alerts.js) and a WhatsApp note once per finished version
  (jobs.js studioJob, the business's own WhatsApp). Manager and up. Tests studio_test (32).
- Page: Content desk tab "স্টুডিও" (studio-1 block; hooks: window.cdCore in content-desk-ui-2, the bell's studio: link).
- Engine (PC, not in this repo): G:\bendar-brand\bizdesk\studio\studio_run.py - heartbeat, queue, her lane replaces
  LESSONS for her job only (bizvideo.STUDIO), revisions copy the last version and change only what the feedback needs,
  library clips instead of unattended Flow, upload hidden into the ERP. bizvideo.py waits while a studio job runs.
- fb2142a: no flooding (5 open jobs per person, 5 s between asks); engine notes never name tools/AI/library/Flow;
  every studio mp4 carries a metadata comment "oliareen-studio job N user U8 time" (trace, not a visible watermark).
- LIVE #83 (owner: "হ্যাঁ, live করো"): migration 177 on postgres + both *_native tenant DBs (pg_dump each first,
  /data/backups/live-deploy/20261126T145035Z-*-before-studio1.dump); function file-by-file allow/jobs/alerts/contentdesk/
  index/security + new studio.js (live = 52f80c0 before except CRLF; backup live-function/erp-20261126T145035Z-before-studio1.tgz);
  page = #82 undo-1 source + studio-1, sw cz-shell-v4-native-studio1, both Pages projects (prev page
  private/live-web-index-before-studio1-20261126.html). Windows task "Business studio queue" every minute
  (G:/bendar-brand/bizdesk/studio/studio_queue.cmd via run-hidden.vbs). Marketer WhatsApp number set in studio_phones.
  Checked live as owner on Oliareen: Studio tab desktop + phone, 0 page errors, engine heartbeat. Not checked: a real
  live job end to end (first one will be hers), the WhatsApp note on live.

## ship-1 (27 Nov 2026) - vendor shipment business (dev only)
Owner: a separate business, not inside Costareen: our own goods moved Korea <-> Bangladesh in travellers' luggage
(bags) or by air cargo; receivers in Dhaka Mehedi, Dipu, Rakib. Shaped with impeccable first (mocks in
.impeccable/mocks/luggage-2026-11-27, PROPOSAL.md); owner agreed: air cargo in the same app as a second type.
- Migration 178: ship_people, ships (one row per trip; a bag keeps its BG code over round trips; air = AC code),
  ship_items (sent qty, counted qty), ship_events. Nothing deleted (struck_at / removed_at).
- handlers/shipments.js (14 calls, gate = business_config business_kind 'cargo'); platform create takes kind 'cargo'.
  Money (fee, customs) needs manager; everything else any member (receivers may be sales).
- Page block ship-1: a cargo business shows only Shipments + Settings (nav, phone tabs hidden). Board of 4 lanes
  (Korea / on the way / Bangladesh / counted) + open shipment beside it on a computer; one column on a phone.
  Tag with a real QR (#/ship/BG-0007 opens it, kept through start-up), camera scan via scanOpen, USB scanner or typed
  code / nickname / AWB. Carrier profiles with trips and what they got (fee + customs paid back, per currency).
  Customs: not written / 0 / amount + who paid. Counting line by line; return trip from a counted bag.
- Tests: shipments_test 39/39; padmin 18/18; shareholder 43/43. Checked on the local copy: desktop + phone, full
  flow (new, pack, seal, money, receive, count, people). Dev: deployed by erp-devsync-native (db 178 + function + web);
  "Vendor Shipment" business made for the dev owner with demo shipments (made-up carriers).
- NOT done: live (owner's yes), staff logins for Mehedi/Dipu/Rakib, carrier self-fill link page (L2), WhatsApp and
  bell reminders through Alvi's number (L3), stock hand-off to Costareen/Oliareen (L4), tag print layout.

## ship-2 (27 Nov 2026) - one shipment per traveller + flight, permanent keywords, bag QR for life (dev only)
Owner agreed after research (package forwarders: permanent suite/customer ID + a tracking number per parcel;
airlines: per-journey bag tag; on-board couriers: one job per trip with hand-over proof):
- TR-0001 = one traveller on one flight (automatic number); holds any number of our bags + loose things (in hand,
  in the traveller's own bag). Air cargo unchanged (AC + AWB).
- Traveller keyword C-0001 (permanent) + QR card: print, or save as a picture to send on WhatsApp. Scan -> his open
  shipment; two open -> his page lists them. Phone number also finds him.
- Bag BG-0001: code + QR never change; "replace bag" raises the bag number (bag 2) with a reason (manager+); tag print
  shows the same QR + code + bag number + nickname; a bag cannot be in two open shipments; scanning a bag opens the
  shipment it is in. Way back = new shipment with the same bags.
- Migration 179 carries 178 rows over. Print uses a hidden frame (phones block pop-ups).
- Tests: shipments_test 43/43, padmin 18/18, shareholder 43/43. Local copy: computer + phone flows clicked.
  Dev: erp-devsync-native applied 179 + function + web; demo data migrated (TR codes, C-0001/C-0002).
- NOT done: live, staff logins, L2 traveller self-fill link page, L3 WhatsApp/bell (the keyword goes in those
  messages), a real camera scan on a phone (the reader is the ERP's existing scanOpen).

## ship-3 (27 Nov 2026, dev) - QR on shipment page, wide screens, bags per traveller
Owner: no QR visible on the shipment, page stuck to one side on his big screen, check every asked feature is there.
Shipment tag now carries the traveller keyword QR (or the shipment QR for air / no traveller); each bag group shows its QR.
Shipments screen centred, up to 2200px, side pane clamp(430px,30vw,640px). Traveller list/profile count bags taken
and pieces carried. NOT done: L2 carrier self-fill link, L3 bell + WhatsApp reminders (Alvi's number), L4 receive
into Costareen/Oliareen, live + logins for Mehedi/Dipu/Rakib, a real phone-camera scan of a printed tag.


## ship-4 (27 Nov 2026, dev) - reminders: bell + WhatsApp
handlers/shipnotify.js + migration 180 (ship_notes, one row per shipment+kind+phone = sent once). Traveller: day before
(flight, 2 h early, bags, keyword), day of, after landing - only when 'WhatsApp OK' on the profile. Team numbers
(business_config ship_team_wa): coming tomorrow, landed, not received after 4 h, count differences, air cargo arriving.
Sent from the business's Evolution link (Settings > Connections) by jobs 'alerts' every 10 minutes; without the link the
bell and the shipment page still show everything. Page: attention list on the board, 'বার্তা' tab, messages card per
shipment with send now. NOT done: Alvi's phone is not linked (owner/Alvi scan the QR under Settings > Connections on the
shipment business); sales-role staff see the list on the shipment screen but not the top-bar bell (manager+ only).


### ship-4 follow-up (27 Nov 2026): Alvi's WhatsApp linked on dev
Owner chose Alvi's number (the live Costareen inbox line 'Faujia Alvi', evolution2). Its server address, instance and
key were copied into the dev Vendor Shipment business (Settings > Connections reads them). On dev, messages to travellers
are off (demo phones) and no team numbers are set; one test went to the owner's own number. ship-4b: a message that does
not fit a shipment can no longer be sent by hand. Known risk: replies to Alvi's number arrive in Costareen's inbox where
the Costareen AI answers. Live: copy again into the live cargo business when it is made.


## ship-5..8 (28 Nov 2026, dev) - Benndar Express, review fixes, bag photos, team, traveller's own page
- ship-5: impeccable critique (2 isolated assessments) fixes: sticky action reachable, back/forward repaint, one lime, no card borders, AA contrast, 14px Bangla, 40px+ targets, phone header, folded messages, copy. Dev business renamed Benndar Express with the Benndar logo.
- ship-6: bag photos (migration 181): new bag needs 2 photos (max 6 per bag body), gallery, thumbs on shipment page; replaced bag gets its own photos.
- ship-7/8: team who meets travellers (182) and the traveller's own page web/c/ (183, handlers/shipportal.js, index.ts ?inbox=portal). Owner's rules: own details only without a bag; shipment view from carrier set until staff receive; his scan only logs; staff scans never change the carrier; new phone = WhatsApp code. Offline: c/sw.js + localStorage copy + cached QR picture. Requests (I can take luggage) -> ERP list -> make shipment. Airport guides + office number + meeting note. Reminder 3 days before the flight. Blueprint/mock .impeccable/mocks/traveller-portal-2026-11-28.
- NOT done: live; a real iPhone/Android check of install + offline (the preview browser refuses service workers); camera scan of the bag on the traveller page (a tap confirms instead); team members on dev not added; join link not yet sent to anyone.



## studioref-1 (28 Nov 2026, dev) - reference pictures and videos in the Content desk Studio
Owner (28 Nov): "the prompting site made for Raj bhai - give it a place for reference images and reference videos";
then: pictures = avatar / content pictures, shown inside the video or used to make new shots; a video = the style
structure, with two small choices.
- Migration 187 `content_studio_refs` (kind image|video, file path in the business's own `content/studio-refs/`, name,
  type, size, note, mode same|better, state uploading|ready|sent|removed, `used` = what the engine did). RLS like 177,
  no delete policy: removing before sending keeps the row; after sending the refs stay with the work log.
- handlers/studio.js: `erpStudioRefUpload` (signed upload; pictures JPG/PNG/WEBP/HEIC <= 15 MB, 6 per ask; videos
  MP4/MOV/WEBM <= 200 MB, 2 per ask; manager gate), `erpStudioRefConfirm`, `erpStudioRefSet` (video: "হুবহু এই ধরনে" /
  "এই ধরনে, আরো ভালো করে"), `erpStudioRefRemove`; `erpStudioAsk` takes `refIds` (new video and feedback);
  `erpStudio` / `erpStudioProject` return the attach tray and each log line's refs with 1-hour links;
  `erpContentStudioRefs` = the PC engine reads a job's refs with the business's engine key (like the video upload).
- Page (studio block): a small paperclip next to the send button (both bars) opens "ছবি দিন" / "ভিডিও দিন"; chips above
  the bar (thumbnail, upload bar, ×); a video chip has the two choices; the work log shows each prompt's files and what
  the engine did ("ছবি ভিডিওর ভেতরে দেখানো হয়েছে", "ছবি দিয়ে নতুন ক্লিপ রাতে বানানো হবে").
- Engine (G:/bendar-brand/bizdesk/studio, backups *.bak-studioref1): studio_run.py downloads the job's refs into
  work/studio-refs-job<N>; each picture becomes a 9:16 still with a slow push and is offered to the planner as clip
  ref<id> (always shown); the brief writer and the scene planner (Claude) see the pictures and a 4x2 contact sheet of each
  style video, plus its cut pace and words (faster-whisper small on the PC); "same" = follow the structure closely,
  "better" = this frame made more real/beautiful by the Bootcamp rules. When a new shot FROM a picture would be better,
  the picture + shot wish is saved in G:/ai-flow-inbox/<brand>/studio-requests for the night clip desk and the log says
  so. bizvideo.py: 3 small STUDIO hooks in prepare() (ref clips into the clip list, ref text + pictures to the planner,
  her picture shots keep their file). Owner's locked rules untouched; nothing is posted.
- Tests: supabase/tests/studioref_test.mjs (36): upload sign/confirm, type and size limits, 6/2 per ask, remove keeps
  the row, sent refs fixed, project log shows refs, engine call key-gated, sales refused, other business untouched.
- NOT done: the night clip desk does not read studio-requests by itself (Flow is by hand, 01:00-07:00 KST); when a night
  clip lands in the brand library, Raj presses "আরো ভালো করুন" to get it in a new version. HEIC pictures show as an icon
  in the browser (the engine converts them). Live waits for the owner's yes.
- studioref-1b/c (same day): tray chips loaded from the server got no key (the video choice landed on the first chip) -
  fixed; a failed upload takes its row off. Dev check: real upload into the dev file store from the PC, chips, choice,
  remove, the work log with thumbnails and the engine's line, desktop + 375 px phone (no sideways scroll). Dev engine
  run (job 3): her picture shown at 0:05 as a slow push, a night clip wish saved, style video read; 14 min on the PC.
  Dev only: the dev file store answers the browser's upload preflight (OPTIONS) with 404, so picking a file in the
  browser fails ON DEV; live's gateway answers it (checked with curl). Not changed (shared Caddy).
- Engine fixes found on the way (PC, not in this repo): the LIVE job 1 ("show me your creation process", 28 Nov 17:23)
  re-used the DEV test plan of 26 Nov (same work dir bz-oliareen-d9000001) and then failed at upload (draft id 0
  refused). Now live jobs use their own work dirs (d91xxxxx), a plan is re-used only when made for the same database,
  the upload passes no draft id. The engine also runs unchanged on a database without migration 187. That live job
  stays failed: Raj resends the prompt.

## clinic-1 — Doctor desk (ডাক্তার ডেস্ক), 28 Nov 2026 (dev, owner-only app `clinic`)

Owner (28 Nov): Oliareen's dermatologists now see customers on video calls; keep doctor and patient profiles, a WhatsApp
bot like Alvi books the slot and asks the doctor itself, and the schedule shows one line per doctor like the Brand desk
(tap a slot = the patient, tap the line = the doctor). Research: cal.com (weekly hours + overrides, length/buffer/notice,
"requires confirmation"), Medplum/FHIR (hold -> pending -> booked, serialised booking), Jane/Cliniko/DocTime (status
colours, reminder with the call link, pay first in Bangladesh). Mock + screenshots in `.impeccable/mocks/doctor-desk-2026-11-28/`.

- Migration `188_clinic.sql`: clinic_doctors, clinic_hours (weekly, Dhaka minutes), clinic_offs (struck, never deleted),
  clinic_patients (consent date + words), clinic_consults (requested / confirmed / done / no_show / cancelled / declined /
  expired; nothing deleted), clinic_events, clinic_photos. RLS manager.
- `handlers/clinic.js`: erpClinic (day / 7 / 30 days, free slots, waits, bot state) + slots, patients, patient page
  (consults, photos, the bot chat, history), doctor save + weekly hours + days off, patient save + photos, book (the
  doctor's row is locked; overlap refused; outside hours refused unless "any time"), erpClinicAct (confirm, decline, ask
  again, cancel with reason, done / no-show after the time, paid, note + follow-up, call link, move = old cancelled + new),
  assistant settings (owner only).
- The bot: a WhatsApp number with purpose **clinic** (wanumbers.js "Doctor booking"). inbox.js: ingest lets clinic chats
  through, agentReply hands them to `clinicReply` (its own prompt + tools: doctors, free_times, save_patient, book,
  my_bookings, cancel_booking, handover; consent before details; never says it is an AI; never diagnoses), deliver no
  longer reroutes a clinic number to Alvi. `doctorInbound`: the doctor's "হ্যাঁ" / "না" / "#C-12 ok" from their own phone
  (or in the doctors' group set in the settings) confirms or declines; the patient is told at once with the fee/pay text
  or three other times. Photos the patient sent in the chat are put on the profile at booking.
- Timer `clinicJob` (jobs.js, with the studio job): holds that ran out -> expired + other times to the patient + team
  phones; the doctor nudged once half-way; reminders the day before (3-24 h, unpaid fee) and N minutes before (link; the
  doctor hears it too).
- Page block `clinic-1` (menu "Doctor desk"): tabs সময়সূচি / রোগী / ডাক্তার / বুকিং বট; wait bar; day lanes per doctor
  (sittings, free runs merged, now rule), 7-day grid, 30-day counts; "আপনার দেখা দরকার" cards; today's flow; drawers for
  patient, doctor, booking (free slots), doctor form with weekly hours, day off; bot rules form.
- Tests: `clinic_test.mjs` 48/48; apps_test / wanumbers_test counts updated (+1 app, +1 purpose); inbox, superior,
  cgroups, salesagent, mgrdesk, holds, studio, contentdesk, serverfinal, shareholder, reviews green.
- NOT done: the bot's own WhatsApp number (owner gives a SIM, then Inbox > WhatsApp numbers > purpose Doctor booking);
  real doctor + hours on Oliareen (only demo on dev); live release waits for the owner's yes; payment is marked by hand
  (no bKash API); WhatsApp group booking by patients only talks times (health details go to a direct chat, by design).
- 28 Nov 2026 #84: studioref-1 released to LIVE (owner yes): migration 187 on postgres + both *_native, 4 function files = live + only the studioref diff, page = #83 source + studioref hunks; real browser upload checked; Raj told on WhatsApp with marked screenshots.

## studioref-2 (28 Nov 2026): a reference video as a LINK in the Content desk Studio (DEV)

- Page: the paperclip menu has a third item "লিংক দিন" that opens a small paste box ("YouTube / Facebook লিংক"; Enter or
  "যোগ করুন"; a pasted good link is added at once). The link becomes a video chip (site name + short link) with the same
  two choices "হুবহু এই ধরনে" / "এই ধরনে, আরো ভালো করে" and ×. Only http(s) links of youtube.com / youtu.be / facebook.com /
  fb.watch / instagram.com / tiktok.com (and their subdomains) are taken; anything else gets a plain Bangla error inside
  the box. A link counts toward the 2 videos per ask (file + link together). The work log shows it as a link that opens
  the video, plus a plain line when the engine could not download it.
- Server (no migration): erpStudioRefLink({url}) stores a ref with kind 'video', file_path 'link/<uuid>', name = the URL,
  mime 'text/uri-list', state 'ready' at once. refOut gives source ('link' | 'file'), site, failed; a link's url is the link
  itself. erpContentStudioRefs passes the link to the engine and accepts used.failed back. allow.js (manager), activity word.
- Engine (PC, not in this repo; backup studio_run.py.bak-studioref2): a link ref is downloaded with yt-dlp into the job's
  refs folder (720p, only the first 3 minutes, at most 200 MB), then read exactly like an uploaded style video (8-frame
  contact sheet, cut pace, words). Keep the style only: the video, frames and sound are deleted right after reading and
  the contact sheet once the planner has it; facts.json stays. A private / login-only / removed link: the job goes on with
  her prompt and the log says so in Bangla ("…লিংকের ভিডিওটা আনা গেল না (ভিডিওটা প্রাইভেট বা লগইন ছাড়া দেখা যায় না)…").
  Engine unit run: a 5-minute YouTube video cut to 180 s and read (15 cuts, words), a dead link noted, only facts.json left.
- Tests: studioref_test 60 (24 new: sales refused, 6 bad links refused, empty, Shorts link accepted and stored without a new
  column, duplicate refused, link without https taken, 2 links / link + file = limit for links and for file uploads,
  removed link keeps its row, choice on a link, tray, ask with link + file, engine gets the link, failed shows in the log,
  sent link stays, other business has none). studio_test + contentdesk_test and every other suite green.
- NOT done: Instagram / TikTok / Facebook often need a login for yt-dlp; then the job runs without the style video and
  says so (no cookies are used on purpose). Live waits for the owner's yes.

- 28 Nov 2026 nolimit-1: the Studio prompt / feedback has no length limit any more (was 4000 characters, cut silently). Owner asked; Raj told on WhatsApp. Test: a 13,000-character prompt is kept whole (studio_test 36/36).

## studiojson-1 (28 Nov 2026): a JSON video prompt in the Content desk Studio (DEV)

Owner (for Raj, Oliareen's marketer): "Raz vai ke ekta json er jayga kore dew promt er jaygay ekta option".
- Page: the paperclip menu has a fourth item "JSON দিন". It opens a small box under the bar (new-video bar and feedback
  bar): a monospace paste area with no length limit + "ফাইল (.json) বাছুন" (FileReader, 1 MB guard), "যোগ করুন"
  (Ctrl+Enter), Esc / × closes. Checked with JSON.parse; a mistake is said in plain Bangla with the line and column of the
  first wrong character (a small scanner, the same on the server, because newer V8 messages often give no position) and
  the cursor jumps there. A good JSON becomes a chip "JSON · <N টা দৃশ্য | first top keys>" with ×; a tap opens it again
  to view / edit. With a JSON the prompt may be empty; without one the 3-character rule stays (feedback now 3 too, as the
  server always had). The work log shows each JSON folded ("JSON · ৩টা দৃশ্য"), pretty-printed when opened.
- Server: migration 189_studio_json.sql (additive): content_studio_msgs.spec + content_studio_jobs.spec, type json (not
  jsonb: jsonb sorts her keys; stored as text cast to json so her key order stays). erpStudioAsk takes spec (text or
  object): must parse, be an object/list, not empty, <= 1 MB; a JSON-only new video is named from its title/name key or
  "JSON ভিডিও · Nটা দৃশ্য". erpStudioProject log lines carry spec; the feedback list names a JSON-only line "JSON প্রম্পট".
  No new call names (allow.js / security.js unchanged). Gate = manager, as the Studio.
- Engine (PC, not in this repo; backup G:/bendar-brand/bizdesk/studio/studio_run.py.bak-studiojson1; bizvideo.py
  unchanged). Owner's clarification the same day: "the JSON is only a gateway" - like a JSON prompt pasted into an AI
  chat. So no spec-mapping machinery: the raw JSON (pretty, whole; only a JSON over 60,000 characters is cut, and the log
  says so) goes to the brief writer, the scene planner (STUDIO ref_text) and the revise step as her request ("the
  marketer gave this JSON prompt; build the video from it"); the owner's locked rules still win and anything they do not
  allow goes into "dropped" in Bangla. Every new line runs only when a JSON is present; a database without 189 (live
  today) gives no spec key and the old path runs unchanged. Engine unit check 8/8 (no DB, no AI).
- studiojson-1c (same day): nothing starts on paste or attach - only the send button sends. No extra steps: a good JSON
  pasted into the box becomes the chip at once, and send takes a JSON still open in the box (checked first). 1b: the box
  header icon had no size on dev (fixed).
- Tests: new studiojson_test (27): pure checks, sales refused, bad JSON with line/column, unfinished JSON, string-only,
  empty, > 1 MB, 3-character rule without JSON, nothing written by refusals, JSON-only ask, key order kept on the job row,
  titles, JSON + prompt, old ask without spec, JSON-only feedback = revise with its own JSON, log keeps both, rules log
  word, owner reads it, other business untouched. studio_test 36, studioref_test 60, contentdesk_test 116 green.
- NOT done: no dev engine render with a JSON yet (unit check only); no new Flow/Veo clips from her JSON (library clips
  only, like the rest of the studio); her voice-over words still pass the script writer / humanizer, so a word can change. Live waits for the owner's yes (one combined kit with studioref-2 is prepared).
2026-11-28 — nosplash-oli-1 (owner: "ERP-তে লোড হওয়ার সময় আমার যে ছবি আসে ... অলিয়ারিনে ঢুকবে এমন কেউ সেই ছবি দেখবে না")
- The loading poster (bnsplash-1, icons/splash-*.webp) carries the owner's own photo. Brand fence: nobody who opens
  Oliareen sees it, Raj (manager) included. Oliareen now gets the plain loader: the animated Benndar B "লোড হচ্ছে…" on the
  light background, no photo.
- The splash runs before the server says which business is active, so the page decides from this device: the photo
  shows only when localStorage `bn_splash_pic` = 1. `applyBusinesses` sets it when the active business is not Oliareen
  (`bnSplashOli`: id starts 1d1ed79e live / 11826232 dev demo, or the name says Oliareen / অলিয়ারিন) and removes it otherwise;
  `switchBusiness` updates it at once; both sign-outs remove it. A new device, a fresh key link or any unknown state =
  no photo (the first load on a new device is always plain, even for the owner; the photo comes from the next load).
- NOT changed: the splash images stay on the site (a bare URL still opens them); phone once-per-visit / computer every
  load, the 1.8 s minimum and tap-to-skip are the same for both loaders.
- 1b/1c: the plain-loader class goes with the splash; on a phone the plain loader sits in the middle (the poster
  version stays low, under the face).
- Checked on dev (owner, desktop 1440 + phone 390): Demo 3D Shop = poster with photo; Oliareen (demo) = plain B, no
  splash picture requested; switching business flips the device flag at once.
- LIVE #88 29 Nov 2026 (owner yes): page = #87 clinic-1 live source + these hunks, sw cz-shell-v4-native-nosplasholi1,
  costareen-erp + office-erp. Checked live: a device with no key gets the plain loader, then the sign-in card.

### clinic-1 LIVE #87 (29 Nov 2026)
Owner: "ডাক্তারের ডেস্ক লাইভে দিয়ে দাও". Migration 188, function file-by-file (clinic diff only), page = #86 + clinic block (sw clinic1).
Doctor desk now in the Today menu group (clinic-1c). Oliareen: 8 unused menu screens off; first doctor Dr. Nusrat Nobi
(from Raj's WhatsApp: poster + prescription pad; hours, WhatsApp, BMDC still empty); assistant renamed "সাদিয়া".
The booking bot's WhatsApp lives on its OWN Evolution server (Mac evolution-clinic, /evoc), set as Oliareen's server only;
no number linked yet. Not seen live yet: a real patient chat, the doctor's yes/no, reminders.

2026-11-29 — nosplash-oli-2 (owner: "অলিয়ারিনের ও যে লোগোটা রয়েছে সেই লোগোটা সেট করে দাও অলিয়ারিনের জন্য")
- Oliareen's loading screen now shows Oliareen's own logo (G:/oliareen-brand logo-rose + mark-rose, inline SVG): the full
  "oliareen / BEAUTY & SKINCARE" logo on top, the Oliareen mark breathing inside rose / pink rings with a gold dot, and
  "লোড হচ্ছে…", on Oliareen cream #FBF3F0. Centred on computer and phone.
- Device flag localStorage `bn_splash_oli` = 1 (set by bnSplashRemember when the active business is Oliareen, removed
  otherwise and on both sign-outs). A new device / unknown state still gets the neutral Benndar B loader (no photo).
- Checked on dev (1440 + 390). LIVE #89 29 Nov 2026 (owner yes): #88 page + these hunks, sw cz-shell-v4-native-nosplasholi2,
  costareen-erp + office-erp; live shows the logo loader when the device remembers Oliareen.

2026-11-29 — oli-look-1 (owner: Oliareen's icon instead of the cut-off logo; Oliareen-only colours; desks fill the monitor; doctor photo)
- Menu logo slot (#bizMark, both paint paths incl. the first-paint fd_shell copy): while Oliareen is the business in use it shows
  Oliareen's square mark (G:/oliareen-brand/mark/oliareen-mark-rose.svg, inline) instead of the wide "oliareen BEAUTY &
  SKINCARE" logo that was cut off in the square. The uploaded wide logo is untouched (invoices, quotations, letterheads).
- Oliareen-only colours: fdThemeNow wrapper puts rose #AB3C50 as the accent (fdAccentTokens, contrast-checked) and, in light
  mode, a warm cream page (#FBF3F0, rose-tinted surfaces / borders / sidebar) on top of the person's own theme; html[data-oli].
  Never saved as their theme choice; any other business keeps its own look; switching business repaints at once.
  The Clean look pins its colours with !important, so the same palette is also set in CSS under html[data-oli="1"]
  (light: cream page, rose accent, pink #F7C1C5 for the selected states that were lime; dark: deep plum-grey + light rose).
- Doctor desk (.dk, was max 1320px) and Content desk (.cd, was max 1280px) now fill the screen; on big monitors they grow:
  zoom 1.1 from 1700px wide, 1.22 from 2100, 1.35 from 2500, 1.6 from 3200.
- Doctor photo: erpClinicDoctorPhoto (manager+, JPG/PNG/WEBP up to 6 MB, file in the clinic folder, name kept in
  business_config clinic_dphoto_<doctor id> - no migration); erpClinic gives photoUrl per doctor. The page shows it in the
  doctor card, the schedule lane and the doctor sheet (72px), with a "ছবি দিন / ছবি বদলান" button on the doctor sheet.
- Tests: clinic_test 61 (4 new: sales refused, non-picture refused, manager sets it, photo link only for that doctor).
- LIVE #92 29 Nov 2026 (owner asked): function file-by-file (allow, clinic, security = live + the photo diff only), page = #91 +
  these hunks (sw cz-shell-v4-native-olilook1). Dr Nusrat Nobi's photo set on live. Dev checked at 1920 / 2560 (photo stand-in on a demo doctor).
2026-11-29 — studiosteps-1 (owner 28 Nov, mockup approved "হ্যাঁ, বানাও"): the Content desk Studio step by step, for Raj
- Raj wants to be asked at every step instead of getting a finished video at once. The Studio home now opens on step 1:
  a stepper on top (আইডিয়া · ছবি · সিনের কার্ড · ভিডিও; done steps ✓ in lime, he can go back), the idea box with the
  existing 📎 (pictures / video / link / JSON), "ছবি বানান →" and the line "৫–১০ মিনিটে ৪টা ছবি আসবে। ভিডিও এখনো বানানো হবে
  না।". The old one-shot prompt -> video stays behind a small "সরাসরি ভিডিও বানান" link (and "ধাপে ধাপে বানান" back).
- Step 2 ছবি: 4 pictures (2 across on a phone, 4 on a computer); a big ✓ on each, "↻ আবার" (same prompt, new picture),
  "✎ বদলান" (a note -> that picture remade with the change), a free feedback box (the AI decides which pictures to remake
  and says so in the work log), the AI's advice line (Claude looks at the set, e.g. "৩ নম্বর ছবিতে ... আবার বানাব?"),
  "আজ আর Nটা ছবি বানানো যাবে", "আরো ৪টা ছবি বানান". Button "Nটা ছবি দিয়ে সিনের কার্ড বানান →".
- Step 3 সিনের কার্ড: per card the picture, "সিন k · N সেকেন্ড", the spoken line, the on-screen text chip; "✓ ঠিক",
  "✎ বদলান" (picture picker, seconds, line, on-screen text, or "AI-কে বলুন" for that card only, or "এই সিনটা বাদ দিন"),
  ↑ ↓, "+ সিন যোগ করুন", the AI's advice line, "ভিডিও এডিট করে দিন →".
- Step 4 ভিডিও: the video from the cards (each picture a still with the studioref-1 gentle push, the lines voiced in the
  Studio voice with captions, on-screen text as headlines, the last card as the follow closer, Studio music); versions;
  feedback -> Claude adjusts the cards (new set, old kept as 'replaced') -> next version; "↺ সিনের কার্ডে ফিরে যান";
  সেভ / ড্রাফটে দিন as before. A bell line + WhatsApp when the first pictures and each video are ready (remakes and card
  changes stay quiet). Work log (folded) under every step.
- Pictures: the business's OWN ChatGPT picture path (gpt-image-2 job on the AI gateway, called inside brand-bizdesk-oliareen
  with its own AI key), cast faces / his product photos used as the reference picture so faces and products stay the
  same; Claude writes every picture prompt (bootcamp still rules, Oliareen cast + rooms, no invented products, locked rules
  win, dropped asks said in Bangla). Day cap 30 (business_config studio_pic_day); over it - or on a ChatGPT usage limit -
  pictures WAIT (job wait_until: tomorrow 00:05 Dhaka / 30 min) and the page says so; nothing is refused or lost.
- Server: migration 190 (projects.mode/step/idea/advice, jobs kinds pics/cards/render + detail + wait_until, tables
  content_studio_pics + content_studio_cards, RLS like 177, nothing deleted). handlers/studiosteps.js (15 calls, manager;
  engine call erpContentStudioSteps = owner + engine key); studio.js: projects say their mode, the one-shot feedback /
  "আরো ভালো করুন" refuse a step project, bell/WhatsApp know picture jobs (to_jsonb read, safe without 190). Tests:
  studiosteps_test 55; studio 36, studioref 60, studiojson 27, contentdesk 116 green.
- Engine (PC, shared with the LIVE queue; backups studio_run.py.bak-studiosteps1, bizvideo.py.bak-studiosteps1 - bizvideo
  unchanged): new studio_steps.py; studio_run.py runs picture/card jobs in their own light lane (.studio-light.lock, never
  behind a render; bizvideo only watches .studio.lock), the heavy lane skips those kinds, a 'render' job builds the plan
  straight from the cards. A database without 190 has none of these kinds: the live queue runs as before.
- Engine render details: each picture clip is 14-18 s; a card longer than ~6 s becomes two scenes on the same picture (the
  house template cuts at most 8 s of a clip per scene, 'FREEZE' otherwise); a retried render job starts its render project clean.
- Dev check 29 Nov (Oliareen demo, project 3, desktop 1024 + phone 375, no sideways scroll): idea -> 4 REAL pictures on the
  Oliareen ChatGPT path (~1 min each) + advice line (it caught a mirror reflection that did not match) -> remake with a note
  -> 3 ticked -> 6 Claude cards (last = follow invite) + advice -> one card changed by the AI -> v1 video 40 s rendered ->
  feedback "text bigger, last scene shorter" -> v2 (text 1.3x, last card 3 s). Dev videos uploaded to dev storage by hand
  (STUDIO_DRY_UPLOAD). Screenshots + v1: .impeccable/mocks/studio-steps-2026-11-28/dev/.
- NOT done: the card "seconds" are a guide (the voice length decides; a short line gets a pause up to 3 s); a style
  video/link in the idea only shapes the card text (not the cut pace of the still video); pictures are not checked by a
  second AI pass before he sees them (the advice line is the check). Live waits for the owner's yes (one combined kit with
  studioref-2 + studiojson-1).

2026-11-29 — dkcard-1 (owner: "the doctor's photo is far too small for the card - make them beautiful and professional", /impeccable polish)
- Doctor desk > ডাক্তার: each doctor is a profile card - a 4:5 portrait (112px; 96px on a phone), a status pill (রোগী দেখছেন /
  এখন বন্ধ), name 19px, degrees (2 lines max), BMDC number, what they treat; under a rule three figures (fee or ফ্রি, minutes
  per patient, WhatsApp আছে / নেই) and the week bar. No photo = the initial large on the doctor's own colour. Hover lifts the
  card with a soft shadow, keyboard focus ring in the doctor's colour, reduced motion respected. Grid min 360px, one column on a phone.
- Doctor sheet: a 104px 4:5 portrait beside the name when there is a photo (the round initial stays when there is none).
- Dev checked 1440 + 390 (no sideways scroll). Only the card markup line, drHead and the clinic CSS changed.
- LIVE #93 29 Nov 2026 (owner yes): #92 page + these hunks, sw cz-shell-v4-native-dkcard1, costareen-erp + office-erp.

2026-11-29 — clinicqr-1 (owner: "Raj cannot connect the bot's WhatsApp ... make it fast, scan and it takes it")
- Cause: the bot-link box showed the QR once; WhatsApp replaces the link QR about every 20 s (the first after ~60 s), so the
  picture on screen was dead by the time Raj scanned. Evolution log: the instance ended in repeated LOGOUT (QR ran out), one
  Baileys "Invalid buffer" on a pairing-code try.
- erpClinicConnectQr (a read, manager+ with the owner's act switch like erpClinicConnect): connectionState, then GET
  /instance/connect - while 'connecting' Evolution returns its newest QR without a new round (checked on the live clinic
  server: count 18 -> 19 rotated in place); 'close' starts a fresh round (with the number); 'open' = linked.
- Page: the box asks every 3 s, swaps the QR image in place (no flicker), shows "N সেকেন্ড আগে নতুন হয়েছে", 220px QR with
  the steps for the QR, stops after 4 minutes ("নতুন কোড" starts again), and turns into "যুক্ত হয়েছে" the moment the scan lands.
- Tests: clinic_test 65 (4 new: sales refused, current QR while connecting, no new round while connecting, linked when open).
- NOT the cure for "Couldn't link device": Evolution 2.3.7's Baileys drops companion_reg_refresh (evolution-api #2696); handled separately.
- LIVE #95 29 Nov 2026 (owner yes): function allow.js + clinic.js (live #94 + this diff), page #94 + these hunks, sw cz-shell-v4-native-clinicqr1.
2026-11-29 — olinbox-1 (owner: "the bot's chats must all show in the Inbox, not only as a booking bot; build Oliareen's Inbox for Facebook, Messenger and Instagram like Costareen's; assign the bot like Costareen's - its number is the linked one")
- Why nothing showed: (1) on live the Doctor desk's WhatsApp (Evolution instance on /evoc) was never linked - "connecting", 0
  messages ever, so there was nothing to show; (2) in the code, a doctor's yes/no and a team order on the bot's number were
  handled by doctorInbound and never stored, and what the bot sent them (sendWa -> sendOut, not deliver) was never written.
  Patient chats already went through deliver and were stored.
- inbox.js keepSide(): the doctor's / team's message (kept first, inside one savepoint with doctorInbound - if doctorInbound
  does not take it, it is undone and the normal patient path runs) and every sendWa message from clinic.js (one hook after a
  good send) are kept in the Inbox chat for that number (author customer / ai, "Doctor desk bot"). Same WhatsApp id twice =
  kept once. The AI never answers those chats (doctorInbound still takes them first); a patient told by phone now has the
  bot's message in their chat too, so a reply has the context.
- Who answers on a channel: Inbox > Chat settings > each Facebook / Instagram / website / e-mail card has "Who answers here":
  Sales assistant (default) or Doctor booking assistant (<name>) - shown once the business has an active doctor, with the
  bot's WhatsApp and whether it is linked. Setting: inbox_channels.settings.agent = 'clinic'; agentReply then runs
  clinicReply on that channel. Owner only (erpInboxChannelSave); a WhatsApp number keeps getting its job under WhatsApp numbers.
- Facebook / Instagram: the connect flow was already per business (Settings > Connections > Connect with Facebook ->
  Use for Messenger / Use for Instagram). Added: (a) "Use for Instagram" subscribes the Instagram's Facebook page and, once,
  makes the Meta app listen to the "instagram" object at the same ?meta=hook (app token, verify word META_HOOK_VERIFY -
  deps.meta.hookVerify in index.ts); before this Instagram DMs could not arrive at all (the app listened to "page" only).
  (b) guard droppedPages(): a new login by the same Facebook person that leaves out a page another business's Inbox uses
  writes a plain warning (meta_warn) on the Facebook card; the card also says "keep every page ticked". (c) If the login did
  not allow instagram_manage_messages the Instagram row says so instead of a Use button.
- Dev check 29 Nov (Oliareen demo, 1440 + 390, no page errors, no sideways scroll): a demo website-chat channel "Website chat
  (olinbox demo)" -> Who answers here -> Doctor booking assistant (নুসরাত), "Its WhatsApp: none yet" (the demo has no bot
  number); a wrong value is refused. Dev has no Meta app (Facebook card shows "provider has not added the Meta app"), so the
  Facebook / Instagram part is checked by the tests only. Shots: session 5f3a9587 scratchpad dev/.
- Tests: new olinbox_test (26); clinic_test's two "no conversation for the doctor / team" checks became "their chat shows in
  the Inbox, no patient made, no AI reply waiting" (+1 check for the patient told by phone).
- LIVE #98 29 Nov 2026 (owner yes): function file-by-file on live #96/#97 files (clinic.js base 7ab0e028), page = #97 source + these hunks, sw cz-shell-v4-native-olinbox1, costareen-erp + office-erp. No migration, no Evolution/Meta call by the release.
- NOT done / needs the owner: link the bot's SIM on Doctor desk > Bot (until then live has no bot chats at all); log in with
  Facebook from Oliareen's ERP and tick Oliareen + Costareen 3D + 3D Owala together (live Costareen's login of 7 Nov reaches
  only Costareen 3D and 3D Owala and granted no Instagram permission); the provider must add instagram_basic +
  instagram_manage_messages to the Meta app's Facebook Login for Business configuration (dashboard click, the owner's);
  Instagram messages from people outside the app's roles need Meta's App Review for instagram_manage_messages. Messenger
  answers after 24 h need the templates (unchanged).

- 29 Nov 2026 navfix-1: the Content desk menu item stayed hidden when the page opened straight on a later block's screen (Doctor desk after a reload) - a MutationObserver + 90 s poll now shows it whenever the business has its desk (never hides, never moves the screen). Found on the owner's account (Oliareen). Live release waits for the owner's yes (kit scratchpad navfix, page = #95 + this fix).

## benstock-1 / benstock-2 (29 Nov 2026, dev) - Benndar Express stock by office; goods sent to our shops

Owner: "what do we have in Bangladesh and what abroad, office by office; goods counted when packed and once more when
the bag is opened; a shop's goods leave here in one click and are entered in the shop." Built with impeccable (shape ->
build -> finish review, 8 fixes applied).
- Migration 195: ship_places (offices; Korea office + Dhaka office 1-3 made on first use, renamed in Stock > নাম বদলান),
  ship_goods (one product of one owner: our shop / Benndar itself / another person with phone), ship_moves (every change,
  signed qty, nothing deleted). ship_items + goods_id / from_place_id / owner_kind; ships + stock_place_id / stocked_at.
- handlers/shipstock.js: erpShipStock, erpShipGoods, erpShipPlaceSave (manager), erpShipStockIn, erpShipStockMove,
  erpShipStockFix (manager, reason), erpShipStockArrive. shipments.js hooks: packing a line from an office's stock
  (goodsId + fromPlace, checked against what is left), sealing takes those lines out of the office, finishing the count
  with an office (placeId) puts what was FOUND into that office. Old counted shipments can be put in later (once).
- Migration 196 + handlers/shipshop.js: erpShipToShop (BX-0001 per send, goods leave the office at once), erpShipSends,
  erpShipShopIncoming / erpShipShopReceive in the shop's own ERP: a card on Stock entry, pick our SKU per line (guessed
  from last time / same name), count, receive = the normal receive (cost from the cost book, no supplier bill). The
  shop's count is written back: Benndar shows "পেয়েছে ১১/১২".
- Page: স্টক tab (Korea / Bangladesh totals, office + owner filters, table on PC / cards on phone, product page with
  history, অন্য অফিসে পাঠান, গুনে ঠিক করুন), মাল তুলুন, অফিস, দোকানে পাঠান; packing card "অফিসের স্টক থেকে নিন" and
  owner chips (replaces the free-text "কার জন্য"); counting card "গোনা মাল কোন অফিসে রাখবেন".
- Tests: shipstock_test 31, shipshop_test 13; shipments / shipnotify / shipportal / shipteam / apps / wanumbers green.
- NOT done: stage 3 (other people's goods: QR handover + income) - next; freight / customs of a shipment are not yet
  added to the shop's landed cost; live release waits for the owner's yes.

## benstock-3 (29 Nov 2026, dev) - other people's goods: parcel QR, hand-over, income; review fixes for stages 2-3

Owner: "other people's goods carry a QR; scanning shows the owner took it, and what that shipment earned is counted on
our desk."
- Migration 197 + handlers/shipparcel.js: a parcel PC-0001 = one owner's goods waiting in one office, made by itself
  when such goods come in (arrival count, মাল তুলুন, moved from another office). erpShipParcels (waiting with live
  contents + recent + this month's income), erpShipParcel, erpShipParcelFee, erpShipParcelHand (goods leave stock as
  'owner' moves; what we got is the income; part payment shows "বাকি"). erpShipFind opens PC- codes (QR). erpShip returns
  income per shipment (got / owed / handed / still waiting), shown as "এই চালানের আয়" under the shipment's details.
- Page: card "মালিককে দেওয়া বাকি" + "এ মাসের আয়" on the stock screen; parcel page with QR, call / WhatsApp, QR tag
  print, fee (৳ / ₩ / $) and "টাকা নিলাম · মালিক নিয়ে গেছেন". Money inputs take Bangla digits and commas; anything else
  is refused (no silent "paid in full").
- impeccable review fixes (stages 2-3): no double send; after a send the next shop starts at 0; only Bangladesh
  offices send to a shop (server refuses Korea); shop-side card keeps the first tap (no redraw on blur), says why
  Receive is off, refuses counting more than was sent (server too), labels on phone, 44px fields, Bangla text when the
  page is Bangla.
- Tests: shipparcel_test 14, shipshop_test 13 (Korea refused), shipstock 31, shipments 54.
- NOT done: the income is not yet posted into a money account / P&L of the Benndar business (it is counted on the
  desk only); freight + customs not yet in the shop's landed cost; WhatsApp message to the owner when his parcel
  arrives; live waits for the owner's yes.

2026-11-29 — studiomanual-1 (owner, for Raj; DEV only, branch wip/studiomanual-1, NOT merged): the Studio gets two modes
- Content desk → স্টুডিও now has two big buttons: "অটোমেটিক" (everything that was there, unchanged) and "ম্যানুয়াল" (new).
  Manual, in the owner's order (29 Nov change): 1 গল্প - Raj writes his 4 scenes himself (or his whole story + "AI দিয়ে ৪ সিনে
  ভাগ করুন"; "AI দিয়ে বদলান" rewrites ONE scene on his note; his text stays until the new one is written). 2 ছবি - per scene a
  picture made FROM that scene's text; he picks ChatGPT / Gemini / Veo each time, each shows "আজ আর Nটা"; a used-up source
  says "আজকের লিমিট শেষ" and is disabled (Gemini without a key: "চালু নেই"); Veo shows its queue + wait. Under each picture
  "লাইব্রেরিতে রাখুন" and "পরের ধাপে ব্যবহার করুন" + 1 2 3 4 (one picture per frame); "লাইব্রেরি থেকে নিন". 3 ভিডিও - 4 clips
  from the 4 frames (Veo through Flow: start frame = picture N, end frame = picture N+1, so they run into each other; or
  "ছবি নড়বে": the picture with a slow push, free); "শুধু এটা আবার বানান" per clip. 4 সম্পূর্ণ ভিডিও - the 4 clips joined by the
  existing render pipeline (render job detail.manual; his scene texts voiced in the Studio voice, last clip = follow closer);
  versions, edit feedback, সেভ / ড্রাফটে দিন. Redo one part: a new scene marks its picture "আগের গল্প থেকে", a new picture N
  makes only clip N stale (clip N-1 gets a soft "পরের ছবি বদলেছে" note), a new clip asks for a new join; the rest stays.
- Server: migration 193 (content_studio_manual: every scene / picture / clip version, never deleted, = the learning record;
  projects.mode 'manual'), handlers/studiomanual.js (15 calls; manager; Only-me app flag 'studiomanual' - open for the platform
  admin's businesses and their 'act' managers = Raj); studio.js one-shot feedback/improve refuse a manual project. Limits:
  business_config studio_manual_caps (ChatGPT 12/day, shared with the automatic Studio's picture cap; Gemini 10; Veo 20/day,
  ~10/hour), studio_manual_block (a source that hit its limit is off until 00:05 Dhaka). Gemini is made by the ERP at once.
  Tests studiomanual_test 63; studio 36, studiosteps 55, studioref 60, studiojson 27, contentdesk 116, shareholder 43, apps 51
  (counts updated for the new app) green. The full run of every suite was NOT finished (PC too slow: 46 of 221 in 90 min;
  ads_test 4 failures = the same before this change; a1/booksfinal died on a Postgres temp-dir error in the parallel run).
- PC engine: tools/studio-engine/studio_manual.py (Claude split / scene rewrite / picture prompts; ChatGPT pictures on the
  Oliareen path; still clips; Veo request files for the Flow desk in G:/ai-flow-inbox/oliareen/manual-requests (+ results
  import); copies every picture / clip / final to G:/oliareen-brand/raj-manual/<date>-p<id>-<title>/ + meta.json + INDEX.md;
  make_video for the join). NOT installed yet: `python tools/studio-engine/install.py --apply` copies it and puts 2 hooks in
  studio_run.py (light lane + render; backup .bak-studiomanual1) and writes raj-manual/README.md + the Flow desk note. A database
  without 193 (live) is untouched by the hooks.
- Dev check 29 Nov (Oliareen demo, project 4, 390 px): 4 scenes by hand -> 4 REAL ChatGPT pictures (engine pass run from the
  worktree against dev), Gemini honestly off (no key on dev; the live Oliareen key has 0 image quota - checked: 429), Veo picture
  queued (request file in a scratch Flow folder) -> 4 frames placed, one saved to the library -> 4 "ছবি নড়বে" clips made -> join
  queued; the join's render plan built (4 lines, 4 clips, closer) but NOT rendered (PC memory). Screenshots
  .impeccable/mocks/studio-manual-2026-11-29/manual-1..5.png.
- NOT done: no Veo picture/clip really made (needs the Flow desk to work manual-requests; nothing drives it yet); no Claude split
  run on dev; no final video rendered; the engine is not installed on the PC; live waits for the owner.

### studiomanual-1 LIVE #99 (29 Nov 2026, owner in chat: "Yes, live after restart") - merge 478b213, tag studiomanual-1
- Merged wip/studiomanual-1 into main (conflicts: allow.js ERP_READS + handlers/index.js keep both shipparcel and studiomanual;
  CHANGES both entries). Suites green: studiomanual 63, studio 36, studiosteps 55, studioref 60, studiojson 27, contentdesk 116,
  apps 51, shipparcel 14, shareholder 43; page syntax 0 errors. Dev = main (Mac devsync 22:35 KST).
- LIVE: migration 193 on postgres + both *_native (dumps first); function FILE-BY-FILE: allow.js handlers/{security,index,apps,studio}.js
  = live #98 files + ONLY the studiomanual-1 lines, new handlers/studiomanual.js; page = #98 live source + the studiomanual-1
  block, sw cz-shell-v4-native-studiomanual1 on costareen-erp + office-erp. No app-flag row: 'studiomanual' is a labs "Only me"
  app, open by itself for businesses whose owner is the platform admin (Oliareen) and their act managers (Raj); a flag row
  would open it for every company.
- PC engine installed (tools/studio-engine/install.py --apply): studio_manual.py beside studio_run.py, 2 hooks (backup
  studio_run.py.bak-studiomanual1), G:/oliareen-brand/raj-manual/README.md + INDEX.md, G:/ai-flow-inbox/oliareen/manual-requests/README.md.
- Live end-to-end check (Oliareen, owner, project 3 "TEST – manual studio"): 4 scenes by hand -> 4 real ChatGPT pictures from the
  scene texts (one failed once with HTTP 520 from the upload, the redo worked) -> 4 frames placed -> 4 "ছবি নড়বে" clips ->
  join render (under G:/OpenMontage/projects/.render.lock, Remotion concurrency 2, PC commit max 51%): PASS 29.3 s,
  -14.1 LUFS, 6 scenes; uploaded as Studio version 1 (content_videos 100, no draft = not posted). Files mirrored to
  G:/oliareen-brand/raj-manual/2026-11-29-p3-TEST-manual-studio/.
- NOT working / NOT done: Gemini shows as available on live (the business has a key) but that key has 0 image quota - a Gemini
  picture fails once and then the source is off till 00:05 Dhaka; Veo only writes request files to
  G:/ai-flow-inbox/oliareen/manual-requests - no Flow worker reads them yet, so Veo pictures/clips stay waiting; the join's
  closer card with a long scene-4 line covers the "অলিয়ারিন ফলো করুন" CTA and repeats the line as a caption (seen in the test
  video at 0:27); the every-minute studio queue renders with concurrency 3 and does not take the OpenMontage render lock (it
  only waits for bizvideo.py) - the test render was run by hand under the rules. Raj NOT told yet (separate owner yes).
- 29 Nov 2026 after #99 (PC engine only, no ERP live file changed):
  - renderlock-1 (G:/bendar-brand/bizdesk/studio/studio_run.py, backup studio_run.py.bak-renderlock1): every Studio render
    (one-shot, step-by-step, manual join) now waits while G:/OpenMontage/projects/.render.lock is younger than 40 min, writes
    'Studio <project> <KST>', renders, removes its own lock in finally (gives up after 2 h with a Bangla note); Remotion
    concurrency is forced to 2 (was setdefault 3). Checked: with the Costareen desk's lock held it waited and left the lock
    alone; take/release on a scratch lock; the live job 4 then ran through the every-minute queue: lock taken 23:16, released
    23:20.
  - endcard-1 (tools/studio-engine/studio_manual.py = PC copy, backup studio_manual.py.bak-endcard1): the closer card grows with
    its text from a fixed top and covered the follow CTA; now a last line <= 34 characters is typed in the card with its caption
    hidden (said once), a longer line keeps its caption and the card gets a short question of its own (Claude, <= 34
    characters, safe fallback). Re-render of the TEST project (job 4, content_videos 102, no draft, not posted): card 2 lines,
    "অলিয়ারিন ফলো করুন" fully visible. Frames .impeccable/mocks/studio-manual-2026-11-29/endcard-before.jpg / endcard-after.jpg /
    endcard-after-last.jpg. The shared biz-house template (Composition.tsx) is unchanged: other desks keep their own closers.

## flowpic-1 (1 Dec 2026): pictures without ChatGPT - Gemini, else Flow on the owner's PC
Owner: "no ChatGPT any more; pictures by Gemini if possible, else Veo/Flow from the PC". The gateway refuses ChatGPT
pictures (nogpt-1) and both Gemini API keys have picture quota 0 (free tier). Now `erpSocialAiPhoto` and the ad photo
of the day try ChatGPT (if a gateway still answers), then Gemini, and otherwise queue the picture as status `rendering`,
job `flow` (prompt + taste kept in meta). The page shows "Waiting: made in Flow on the PC" and does not poll for it.
The owner's PC reads the queue with `erpSocialFlowJobs` (shareholder+, product photo as data) and sends the file back
with `erpSocialFlowDone` (JPEG/PNG/WebP, 5 KB-8 MB; or `failed`). `tools/flowpic.py fetch|send|fail|list [--dev]`
does the calls; a desk makes the picture in Flow by hand (slow, Reelovio rules). Not finished in 3 days -> failed.
Words-alone pictures no longer need ChatGPT (they go to Flow). Tests: socialmake_test section 7 (67 pass), taste_test.
NOT done: Flow driving itself is by a Claude desk, not unattended; live release waits for the owner's yes.

## fence-1 (1 Dec 2026): Doctor desk only in the business that has it
Owner: "Oliareen's Doctor desk shows in Costareen - a doctor has no work in Costareen; one business's feature must not join another."
- `handlers/apps.js`: `BIZ_ONLY = ['clinic']` - such an app opens only where business_config `app_on_clinic` = '1'
  (`appIsOff` and the hello menu state), whatever the provider switch or the owner's "Only me" access.
- `clinic.js` / `clinicrx.js` gates: no provider (platform admin) bypass any more.
- Page clinic-1 block: the menu item follows `ME.apps.off` only (no `ME.platform` bypass).
- Migration `198_clinic_fence.sql`: every business that already has a doctor gets `app_on_clinic` = '1' (live Oliareen, dev Oliareen demo).
- Tests: clinic 71+ (3 fence checks), clinicrx 17, apps 51, wanumbers 26 pass.

## owner-1 (7 Dec 2026) - Alvi = the owner's personal agent (LIVE #104)
Owner: "Alvi is now my own personal AI agent for my main team everywhere; reminds people, passes my messages, checks things
are done, keeps me updated; I talk to her by voice or text on WhatsApp." handlers/ownerdesk.js (new): address book (MD +
manager built in, owner can name/add people), send_message (one person at once; several prepared -> his yes), followup_add /
list / stop (first ask now 09-21 Dhaka, then daily at its hour until the person says done; max 30 asks), every answer to the
owner at once (team via bosschat followup_answer; other people via superiorInbound), ownerTick in mgrTick. Voice notes of the
owner / MD / manager / follow-up people heard via the AI gateway POST /v1/audio/transcriptions -> brand-journal /hear (local
faster-whisper large-v3, ~16 s cold). Owner named "আবিদুর রহমান স্যার" / "রহমান নাজির স্যার", never just "রহমান" (owner-1b).
Data: business_config owner_people, owner_tasks. First task F1: MD (Hasnat Dipu) - new partner's printer/investment plan, daily
11:00 Dhaka. NOT done: no page screen (WhatsApp only); customers' own voice notes still unheard in the inbox (no Gemini key);
a follow-up person's other messages are swallowed into the follow-up while it is open. Tests: ownerdesk_test 28/28,
superior 47, mgrdesk 23, cgroups 54, salesagent 70, inbox 172. Live fn file-by-file (backup
erp-20261207T054016Z-before-owner1.tgz); gateway.mjs.bak-owner1; journal.py.bak-owner1.

## bx-track-1 (8 Dec 2026) - Benndar Express steps on the website's tracking page (DEV, owner-only)

Owner: customers type their shipment code (or customer code) on the Benndar Express website and see where the goods
are; the ERP feeds it, no double entry, no invented claims or guessed dates. Migration 199 `ship_track_queue` (one row per
code: wait / sent / held, tries, next try, last error). `handlers/shiptrack.js`: every recorded shipment step
(`shipments.js` log()) and every parcel made / handed (`shipparcel.js`) queues the code; after the call is saved one send is
tried (`POST {TRACK_PUSH_URL}/api/v1/track/push`, header `X-Track-Token` = `TRACK_PUSH_TOKEN`); a failure waits 1, 2, 4 ...
minutes (max 6 h) and the 'alerts' timer (every 10 min) sends what is due. Mapping: shipment made -> received (Korea/Dhaka
office); sealed / booked -> packed; handed to the traveller / picked up -> to_airport; flight left -> departed (airport);
landed at customs -> arrived; in hand -> scanned_in (+ "QR scanned"); counted -> scanned_in ("Counted"); parcel PC-n =
its shipment's steps + ready_for_pickup (office) + delivered when collected. A TR trip's customer code = the traveller's
C-n; cartons = bags in the trip (TR) or the cargo's carton count (AC). Held (not sent): drafts (not sealed/booked), AC
without a carton count, TR without a bag. Only codes, steps, recorded times, our offices / airports go out - no names,
phones, items, forwarder, AWB, flight number (test checks it). ext_id = bx:<biz8>:<code>:e<event id> so resends are
no-ops. Owner-only: "Only me" app `bxtrack` (on for everyone only via the provider flag; the platform admin's own
business always). Page: owner card "ওয়েবসাইট ট্র্যাকিং" on a shipment (state, last error, "এখনই পাঠান").
Local trial: `TRACK_PUSH_URL` passes through `local_server.mjs` to a real local site. Verified locally: AC-0002 and
TR-0007 (+ customer C-0003) show on the site's /track page.
NOT done: dev/live ERP env not set (TRACK_PUSH_URL + TRACK_PUSH_TOKEN go in the function env when the site is online -
the site is local only today); BG bag codes and BX shop hand-offs are not pushed; "arrived" for a traveller trip only
appears as "in hand" (the ERP has no landed step for trips - the planned landing time is never sent); site stage
sub-lines ("counted, QR per carton", "palletised at hub", "our own representative at the airport") are the website's
generic copy and are not facts the ERP records - website side to fix; place names are English on the Bangla page.
Tests: shiptrack_test 23/23; ship suites + apps (count of Only-me apps 23 -> 24) green.

## bx-rfq-1 - benndar.com buyer requests (RFQ) inside the Benndar desk (11 Dec 2026, dev)

Owner (11 Dec): no separate admin login on benndar.com; the RFQ inbox is controlled from the ERP; the e-mail per RFQ
stays as it is. New owner-only tab **RFQ** on the Benndar Express (cargo) Shipments screen, beside চালান / স্টক /
লাগেজ / পার্টনার / বার্তা: filter নতুন / উত্তর দেওয়া / বন্ধ / সব with counts, list (company, person, country,
products, quantity, date, status), detail (e-mail, phone, country, products, application, specs, quantity, port,
message, language, received time in Seoul time), status buttons, "আমার নোট" (saved on the website), and
"বায়ারকে ইমেইল" = mailto to the buyer with subject "Re: Your RFQ #n - Benndar" and a short English opening.
Buyers' words are shown as they wrote them (no translation).
How: handlers/benndarrfq.js (erpBxRfq, erpBxRfqGet, erpBxRfqSet, erpBxRfqConnect) calls the website server to server:
{url}/api/v1/erp/rfq with header X-Erp-Token. Address = business_config `bxrfq_url` (default https://benndar.com),
key = business_secrets BENNDAR_RFQ_KEY (write-only from the page's key button, never returned). Nothing is copied
into the ERP. Gate: "Only me" app `bxrfq`, cargo businesses only, role owner (or platform admin); kept out of the
manager "act" switch (NOT_ACT). Website side: G:\benndar-site 7faa13f (env RFQ_ERP_TOKEN; empty = off; new rfq.note).
Local trial: RFQ_SITE_URL (+ RFQ_LOCAL_CARGO=1 for the throwaway DB) in local_server.mjs.
NOT done: website not deployed yet and the key not set on dev/live (owner yes needed - benndar.com has no dev copy);
no reply sent from inside the ERP (mailto opens his mail app; replying from info@ needs Gmail "Send mail as");
no new-RFQ bell/WhatsApp ping in the ERP (the e-mail already does it); paging is 50 per page.
Tests: bxrfq_test 30/30; apps_test count 24 -> 25; website tests 220/220.
**LIVE 11 Dec 2026 (#105, owner "Yes, go live"):** benndar.com key set (7679b92 passes RFQ_ERP_TOKEN), same key in the live
Benndar Express business, function file-by-file + page from the #103 live source. Live check: 1 RFQ read from the website.
Dev keeps no key (real buyers). Release notes: G:\MACMINI-AI-HANDOFF.md #105.

2026-12-15 — bag-tag-sizes (dev; owner asked for tag sizes)
- A bag's page now has a "ট্যাগ প্রিন্ট" card with three buttons: small tag for the ID slot on the back of the bag, big sheet for inside the bag, or both on one page. The small tag's size is typed in mm (default 54 × 34, kept on that device, 25-120 × 15-90); QR, code, nickname and bag number scale to fit, and a warning shows when the QR would be under 20 mm. Same code + QR as before; nothing in the database changed.
- Not done: QR still points at the ERP address (erp.costareen.com/#/ship/BG-…); the owner has not chosen a Benndar short link yet. Not clicked through in the running app (test scratch env missing); print layout checked in a headless browser. Not live.
- Same day: owner measured the slot paper = 40 × 18 mm (now the default). 0.2 mm clear edge all round, nothing printed outside the paper; the cut line sits just outside the edge; QR 17.6 mm; small-QR warning now under 15 mm.

2026-12-15 — perf-1: the page opens faster (dev; owner asked for the speed fixes from the "30 fixes" reel)
- Measured first (Lighthouse mobile, dev ERP): performance 30, first paint 10.2 s, largest paint 14.8 s, blocking 1.5 s,
  3.3 MB moved. Cause: the whole app is one 6 MB HTML page (1.7 MB compressed) fetched again on every open
  (index.html is no-cache), and nothing can paint until all of it has arrived.
- Split on publish (deploy/split.mjs, after minify.mjs in `deploy.py web`): web/app.html stays one file; the published
  page keeps the head and the first small blocks inline (theme, splash, boot) and puts each long run of script/style
  blocks into /a/r<n>.<content hash>.js|css. The page itself is ~73 KB; the four /a/ files are kept a year
  (_headers immutable) and by the service worker (cache-first for /a/, an older file of the same part is dropped), so a
  reopen fetches ~73 KB instead of ~1.7 MB. Script order, timing (still synchronous, same place) and the cascade are
  unchanged; each run is compiled once at publish time and a clash stops the deploy.
- Head: the Google Fonts copy of Inter and its two preconnects are gone (Inter already comes from /fonts, fd-1); the
  Supabase library moved from the head to just before the first big script (it no longer holds back the first paint);
  a neutral meta description (no business name: every business uses this page).
- Caching: /fonts, /icons, /vendor one week (+ stale-while-revalidate) instead of re-asking on every open.
- robots.txt (allow all, valid file; before, the address answered with the app page). CSP lets the Cloudflare
  analytics beacon run (live showed a CSP error for it in the console on every open).
- Brand desk: erpBrandDeskSettings (and the weights / cadence answers) no longer carry the Mac's own ledgers
  (viral_*, pc_media_*, media_mac_*): ~1 MB on the owner's desk, read by no screen. Test added (branddesk_test 264/264).
- Database: 200_perf_indexes.sql - erp_errors (business_id, at desc) for the alerts/bell reads on every open (EXPLAIN on
  the dev DB: seq scan 0.42 ms -> index scan 0.11 ms on 951 rows; grows with the table), and cron.job_run_details
  (jobid, start_time desc) for Platform > Health, skipped with a notice where the role may not index the cron schema
  (it was skipped on the dev DB). Looked at and left: business_config, invoices, invoice_lines, payments, stock_* are
  already indexed for their hot reads; the inbox timer reads had no rows on dev to measure.
- Already there (left as is): splash/app shell paints from the head (bn-splash), dark/light set before paint, font-display
  swap on every face, gzip/brotli on the API (Cloudflare), Cloudflare CDN for the page, service worker, lazy-loaded
  games / barcode reader / Bangla web fonts, data never cached in the browser.
- Not done: code-splitting the app itself (the 3.6 MB main script still has to arrive and run before the first screen;
  the 500+ blocks wrap each other in order, so lazy-loading screens is a project of its own); Noto Sans Bengali as woff2
  (TTF today); the Pretendard font (290 KB) loads on the brand desk; the Mac dev database was not reachable from this PC
  (ssh refused), so the index was applied on the dev database in the cloud project only. Not live.

- Result on the dev ERP (devsync deployed 610c1d7; Lighthouse mobile, 2 clean runs after the CDN caught up):
  performance 30 -> 52-55, first paint 10.2 s -> 1.8-1.9 s, blocking time 1.5 s -> 0.47-0.83 s, SEO 82 -> 100,
  best practices 100. Largest paint 6.3-14.6 s (the brand desk's own data calls, e.g. erpBrandDeskPlan 455 KB / 4.5 s,
  decide it). Brand desk settings answer 1,564 KB -> 441 KB. Page 6.0 MB -> 73 KB; a reopen re-fetches only the page.
  13 screens clicked on dev (desktop + phone, Demo 3D Shop + brand desk): same text as before, 0 console errors.
- Live release needs: the live page kit must run deploy/split.mjs after minify and upload /a/; the live _headers needs
  the /a/ + /fonts rules and the cloudflareinsights CSP entries; function file branddesk.js; migration 200 on the live
  database (postgres + tenant DBs). Owner's yes first.
**LIVE 16 Dec 2026 (#107, owner "সব live করো"):** migration 200 (postgres: new cron index; erp_errors index was already there), branddesk.js file-by-file, page = #106 live source + perf-1 head + split (72.6 KB + 4 /a/ files), _headers/robots/sw, plus the two Inter woff2 files the live site never had. Lighthouse mobile live 55 -> 66-91, first paint 10 s -> 2 s. Release notes: G:\MACMINI-AI-HANDOFF.md #107.

## li-premium-1 (18 Dec 2026): LinkedIn Premium Business on a lead
Owner moved his personal LinkedIn to Premium Business and asked that every plan use it (plan: docs/LINKEDIN-PREMIUM-PLAN.md).
- Migration 201: inbox_leads.co_size / co_growth / co_hiring (company facts read on a Premium company page) and
  li_last / li_last_at (latest LinkedIn touch); touches are lead events "LinkedIn: <touch>".
- erpLeadAct({li}) records Connection request sent / InMail sent / Message sent / InMail replied / Viewed my profile;
  connect, InMail and message move a New lead to Contacted, an InMail reply to Interested (never down).
  erpLeadAct({facts: {size, growth, hiring}}) saves the facts ("1,200" reads as 1200; wrong numbers refused).
  Both are owner-only (his own LinkedIn account); a manager is refused.
- erpLeads({sort: 'fit'}) puts hiring, growing, bigger companies first; the owner gets `linkedin` = InMail sent this
  month + the touch list. Page: a LinkedIn box on an opened lead (touch buttons + company facts), facts and the last
  touch under the city, a "Best fit first" button and "InMail this month: N" on the Leads screen.
- Tests: leads_test 50 passed.
- NOT done: no link to LinkedIn itself (no API; he does everything by hand in his browser and taps here); InMail
  credits left are still typed in G:/_ai/LINKEDIN-PREMIUM.md, not in the ERP; screen strings are English like the rest
  of Leads; safety caps in the Brand desk bridge unchanged until the real limits are verified.

- LIVE 18 Dec 2026 (release #108, owner in chat: "Yes, release live"): migration 201 on postgres + both *_native
  (pg_dumps first), function file-by-file (handlers/leads.js only; live was main 59b089f^), page = #107 perf-1 live
  source + this stage's hunks (built, minified, split), sw cz-shell-v4-native-lipremium1-f130c3f on both Pages
  projects. On the live function tree + kit: leads 50, crm 81, inbox 172 passed. Live check: erpLeads (plain and
  sort fit) ok with the owner's linkedin panel; a wrong touch is refused; the new /a/ files serve 200.
  Later commit f130c3f made the Leads card list words follow the page language (Bangla), so the note above about
  English strings no longer holds.

2026-12-30 - auto-post-1 (owner: no more daily approval on the Brand desk) - LIVE
- Brand desk drafts go out by themselves at their time. The bridge approves a draft 45 minutes before its time
  (brand-core setting `auto_post`); all claim, picture, video and per-network day limits still apply, and a draft that
  cannot go says why (`auto_why`). Scope: his Brand desk only; Oliareen and Costareen keep their managers' approval.
- `erpBrandDeskDecide` takes `cancel` (reject) and `back` (take back to change) for a post still in the line and returns
  `out: {draft, story}`. `erpBrandDeskDraftDecide` takes `save`: his change is kept on a waiting draft without approving.
- Page: block `auto-post-1` (saves 2 s after a change), buttons on a post in the line, undo for a reject, new texts.
- Tests: branddesk 270 passed. Live page = private/live-src-lipremium1 + this stage's hunks, not main's app.html
  (main still holds unreleased ship work). Durable source: private/live-src-autopost1-20261230.html.
- Release lesson: never request a new /a/ file by its exact address right after a Pages deploy. An edge that has not got
  the file yet answers with the page's HTML and the year-long cache keeps it. Deploy the new /a/ file under the OLD page
  first, check it with a query string until 12 good answers in a row, then deploy the new page.

2027-01-02 - owner-tick-1 (owner: the AI may make a video but must never tick it; short rows; ticked ones on their own page) - NOT LIVE YET
- Bridge (G:/bendar-brand/bridge/bridge.py): series_autotick is gone; ai_untick() clears the old AI ticks at start (his stay).
  What the AI made is read from the drafts (AI_MADE), so fill_series / fill_voice still never make one topic twice.
  /series and /ideas/voice/list also send at, done_at, ai_made and drafts[].made. fill_voice without a language no longer fails.
- Page (Brand desk > Ideas): voice notes and series are one-line rows (tick box, number, short title, date, time); a tap opens
  the details. New tab "টিক দেওয়া": everything he ticked, newest first; the tick comes off there too.
- Tests: bridge/test_ownertick.py on a copy of brand-core 0 fails; branddesk 270 passed. Checked at 375 and 1280 px with real topics.
- Live release needs: owner's yes; bridge.py to the Mac + docker restart brand-bridge; page source for live =
  private/live-src-ownertick1-20270102.html (built on live-src-autopost1); desk-web page. No function or database change.
