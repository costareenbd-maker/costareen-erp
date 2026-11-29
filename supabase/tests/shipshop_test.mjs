// benstock-2: a shop's goods leave a Benndar office and are received in the shop's own ERP.
import { sql, FIX, owner, sales, check, done } from './harness.mjs';

const B = FIX.B;
await sql`insert into business_config (business_id, key, value) values (${B}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
const shop = (await sql`insert into businesses (name) values ('Test Beauty') returning id`)[0].id;
await sql`insert into memberships (business_id, user_id, role) values (${shop}, ${FIX.U.owner}, 'owner')`;
await sql`insert into products (business_id, sku, name) values (${shop}, 'SC-50', 'Snail Cream 50ml'), (${shop}, 'TN-1', 'Toner')`;

let r = await owner('erpShipStock', [{}]);
const [kr, d1] = r.result.places.map((p) => p.id);
r = await owner('erpShipStockIn', [{ placeId: d1, lines: [
  { name: 'Snail cream 50ml', ownerKind: 'shop', shopId: shop, qty: 20 },
  { name: 'Toner', ownerKind: 'shop', shopId: shop, qty: 6 },
  { name: 'Strap', ownerKind: 'ours', qty: 3 }] }]);
const G = Object.fromEntries(r.result.rows.map((g) => [g.name, g.id]));

// 1. send: only a shop's goods, not more than the office has
r = await sales('erpShipToShop', [{ placeId: d1, lines: [{ goodsId: G.Strap, qty: 1 }] }]);
check('our own goods do not go to a shop', !r.ok && /not a shop/.test(r.error), r);
r = await sales('erpShipToShop', [{ placeId: kr, lines: [{ goodsId: G['Snail cream 50ml'], qty: 5 }] }]);
check('not from a Korea office', !r.ok && /Bangladesh office/.test(r.error), r);
r = await sales('erpShipToShop', [{ placeId: d1, lines: [{ goodsId: G['Snail cream 50ml'], qty: 12 }, { goodsId: G.Toner, qty: 6 }] }]);
check('sent as BX-0001', r.ok && r.result.codes[0] === 'BX-0001' && r.result.sends[0].shop === 'Test Beauty' && r.result.sends[0].waiting, r);
r = await owner('erpShipStock', [{}]);
check('left the office at once', r.result.rows.find((g) => g.id === G['Snail cream 50ml']).at[d1] === 8 && !(r.result.rows.find((g) => g.id === G.Toner) || { at: {} }).at[d1], r.result.rows);

// 2. the shop sees it and receives it (with a shortfall)
await sql`insert into erp_prefs (user_id, active_business) values (${FIX.U.owner}, ${shop}) on conflict (user_id) do update set active_business = ${shop}`;
r = await owner('erpShipShopIncoming', [{}]);
const inc = r.ok && r.result.incoming[0];
check('shop sees BX-0001 with a SKU guess', inc && inc.code === 'BX-0001' && inc.lines.length === 2 && inc.lines.find((l) => l.name === 'Toner').suggest === 'TN-1' && inc.from, r);
const snailLine = inc.lines.find((l) => l.name === 'Snail cream 50ml'), tonerLine = inc.lines.find((l) => l.name === 'Toner');
r = await owner('erpShipShopReceive', [{ code: 'BX-0001', lines: [{ id: snailLine.id, sku: '', qty: 12 }, { id: tonerLine.id, sku: 'TN-1', qty: 6 }] }]);
check('a product must be chosen', !r.ok && /Which of our products/.test(r.error), r);
r = await owner('erpShipShopReceive', [{ code: 'BX-0001', lines: [{ id: tonerLine.id, sku: 'TN-1', qty: 6 }] }]);
check('all lines together', !r.ok && /together/.test(r.error), r);
r = await owner('erpShipShopReceive', [{ code: 'BX-0001', lines: [{ id: snailLine.id, sku: 'sc-50', qty: 11 }, { id: tonerLine.id, sku: 'TN-1', qty: 6 }] }]);
check('received 17, one short', r.ok && r.result.received === 17 && r.result.short.length === 1 && r.result.short[0].got === 11 && !r.result.incoming.length, r);
const st = await sql`select p.sku, coalesce(sum(case when m.direction = 'IN' then m.qty else -m.qty end), 0)::int as n from products p left join stock_movements m on m.product_id = p.id where p.business_id = ${shop} group by p.sku order by p.sku`;
check('shop stock up: SC-50 11, TN-1 6', st.find((x) => x.sku === 'SC-50').n === 11 && st.find((x) => x.sku === 'TN-1').n === 6, st);
r = await owner('erpShipShopReceive', [{ code: 'BX-0001', lines: [] }]);
check('cannot receive twice', !r.ok && /Nothing waiting/.test(r.error), r);

// 3. back in Benndar: the send shows received with the shop's count
await sql`update erp_prefs set active_business = ${B} where user_id = ${FIX.U.owner}`;
r = await owner('erpShipSends', [{}]);
const s1 = r.result.sends[0];
check('send marked received, shop count written back', !s1.waiting && s1.lines.find((l) => l.name === 'Snail cream 50ml').got === 11, r);
// next send of the same product remembers its SKU
r = await owner('erpShipToShop', [{ placeId: d1, lines: [{ goodsId: G['Snail cream 50ml'], qty: 2 }] }]);
await sql`update erp_prefs set active_business = ${shop} where user_id = ${FIX.U.owner}`;
r = await owner('erpShipShopIncoming', [{}]);
check('SKU remembered from last time', r.ok && r.result.incoming[0].lines[0].suggest === 'SC-50', r);
await sql`update erp_prefs set active_business = ${B} where user_id = ${FIX.U.owner}`;

// 4. someone outside the shop sees nothing
const other = await sql`select count(*)::int as n from ship_handoffs where shop_business_id = ${FIX.B2}`;
check('nothing for other businesses', other[0].n === 0, other);
done();
