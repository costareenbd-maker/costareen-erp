// benstock-1: stock of the shipment business by office. Goods come into an office by hand, move between offices,
// leave a Korea office when packed into a shipment, and the counted arrival goes into a Dhaka office.
import { sql, FIX, owner, mgr, sales, check, done } from './harness.mjs';

const B = FIX.B;
let r = await owner('erpShipStock', [{}]);
check('not cargo: refused', !r.ok && /shipment business/.test(r.error), r);
await sql`insert into business_config (business_id, key, value) values (${B}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
// one of the owner's shops (made-up name)
const shop = (await sql`insert into businesses (name) values ('Test Beauty') returning id`)[0].id;
await sql`insert into memberships (business_id, user_id, role) values (${shop}, ${FIX.U.owner}, 'owner')`;

// 1. four offices are there from the start; shops listed
r = await owner('erpShipStock', [{}]);
check('four offices made', r.ok && r.result.places.length === 4 && r.result.places[0].country === 'KR' && r.result.places.filter((p) => p.country === 'BD').length === 3, r);
check('shop listed, cargo business itself not', r.ok && r.result.shops.some((s) => s.name === 'Test Beauty') && !r.result.shops.some((s) => s.id === B), r);
const [kr, d1, d2, d3] = r.result.places.map((p) => p.id);
r = await sales('erpShipPlaceSave', [{ id: d1, name: 'Uttara' }]);
check('sales cannot rename an office', !r.ok, r);
r = await mgr('erpShipPlaceSave', [{ id: d1, name: 'Uttara office', country: 'BD' }]);
check('manager renames', r.ok && r.result.places.find((p) => p.id === d1).name === 'Uttara office', r);
r = await mgr('erpShipPlaceSave', [{ id: d2, name: 'uttara OFFICE' }]);
check('same name refused', !r.ok && /already/.test(r.error), r);

// 2. goods come into the Korea office by hand
r = await sales('erpShipStockIn', [{ placeId: kr, lines: [
  { name: 'Snail cream', ownerKind: 'shop', shopId: shop, qty: 30 },
  { name: 'Toner pads', ownerKind: 'ours', qty: 12 },
  { name: 'Laptop', ownerKind: 'other', owner: 'Karim', phone: '+880 1700-000000', qty: 1 }] }]);
check('three lines into Korea', r.ok && r.result.rows.length === 3 && r.result.places.find((p) => p.id === kr).pieces === 43, r);
const snail = r.result.rows.find((g) => g.name === 'Snail cream'), laptop = r.result.rows.find((g) => g.name === 'Laptop');
check('owner of each line', snail.ownerKind === 'shop' && snail.owner === 'Test Beauty' && laptop.ownerKind === 'other' && laptop.owner === 'Karim', r.result.rows);
r = await sales('erpShipStockIn', [{ placeId: kr, lines: [{ name: 'Laptop', ownerKind: 'other', owner: '', qty: 1 }] }]);
check('other goods need the owner name', !r.ok && /Whose/.test(r.error), r);
r = await sales('erpShipStockIn', [{ placeId: kr, lines: [{ name: 'snail cream', ownerKind: 'shop', shopId: shop, qty: 6 }] }]);
check('same product of same owner adds up', r.ok && r.result.rows.length === 3 && r.result.rows.find((g) => g.id === snail.id).at[kr] === 36, r);

// 3. move between offices; not more than there is
r = await sales('erpShipStockMove', [{ goodsId: snail.id, from: kr, to: d2, qty: 40 }]);
check('cannot move more than there is', !r.ok && /only 36/.test(r.error), r);
r = await sales('erpShipStockMove', [{ goodsId: snail.id, from: kr, to: d2, qty: 6 }]);
check('moved 6 to Dhaka 2', r.ok && r.result.at[kr] === 30 && r.result.at[d2] === 6 && r.result.moves.length === 4, r);

// 4. a recount (manager, with a reason)
r = await sales('erpShipStockFix', [{ goodsId: snail.id, placeId: d2, count: 5, reason: 'one broken' }]);
check('sales cannot correct a count', !r.ok, r);
r = await mgr('erpShipStockFix', [{ goodsId: snail.id, placeId: d2, count: 5, reason: '' }]);
check('reason needed', !r.ok && /reason/.test(r.error), r);
r = await mgr('erpShipStockFix', [{ goodsId: snail.id, placeId: d2, count: 5, reason: 'one broken' }]);
check('count fixed to 5', r.ok && r.result.at[d2] === 5 && r.result.moves[0].kind === 'adjust' && r.result.moves[0].qty === -1, r);

// 5. pack from the Korea office into a shipment; sealing takes it out of Korea
r = await owner('erpShipNew', [{ type: 'air', from: 'ICN', to: 'DAC', forwarder: 'Test Air' }]);
const air = r.result.id;
r = await owner('erpShipItems', [{ id: air, add: { goodsId: snail.id, fromPlace: kr, qty: 31 } }]);
check('cannot pack more than the office has', !r.ok && /Only 30/.test(r.error), r);
r = await owner('erpShipItems', [{ id: air, add: { goodsId: snail.id, fromPlace: kr, qty: 20 } }]);
check('packed from stock: name + owner from the stock', r.ok && r.result.items[0].name === 'Snail cream' && r.result.items[0].for === 'Test Beauty' && r.result.items[0].fromPlaceId === kr, r);
r = await owner('erpShipItems', [{ id: air, add: { name: 'Hair oil', qty: 10, ownerKind: 'ours' } }]);
check('typed line with owner', r.ok && r.result.items[1].ownerKind === 'ours' && r.result.items[1].goodsId, r);
r = await owner('erpShipStock', [{}]);
check('not out of Korea before sealing', r.result.rows.find((g) => g.id === snail.id).at[kr] === 30, r.result);
r = await owner('erpShipStep', [{ id: air, action: 'book' }]);
check('booked (sealed)', r.ok && r.result.step === 1, r);
r = await owner('erpShipGoods', [{ id: snail.id }]);
check('20 left Korea when sealed', r.ok && r.result.at[kr] === 10 && r.result.moves[0].kind === 'pack' && r.result.moves[0].ship === r.result.moves[0].ship, r);

// 6. arrival: counted, then into Dhaka office 3 (what was found, not what was packed)
for (const a of ['pickup', 'fly', 'customs', 'receive']) r = await owner('erpShipStep', [{ id: air, action: a }]);
check('in hand', r.ok && r.result.step === 5, r);
const counts = {}; r.result.items.forEach((i) => { counts[i.id] = i.qty; });
counts[r.result.items[0].id] = 19;   // one snail cream missing
r = await owner('erpShipCheck', [{ id: air, counts, finish: true, placeId: d3 }]);
check('counted and into Dhaka 3', r.ok && r.result.step === 6 && r.result.stockPlace && r.result.stockPlace.id === d3 && r.result.events.some((e) => /Into stock/.test(e.what)), r);
r = await owner('erpShipStock', [{}]);
const s2 = r.result.rows.find((g) => g.id === snail.id), oil = r.result.rows.find((g) => g.name === 'Hair oil');
check('Dhaka 3 got 19 snail (found), 10 oil', s2.at[d3] === 19 && oil.at[d3] === 10 && s2.total === 34, r.result.rows);
r = await owner('erpShipStockArrive', [{ id: air, placeId: d2 }]);
check('cannot go into stock twice', !r.ok && /already/.test(r.error), r);

// 7. an old counted shipment (no office chosen) can still go into stock once
r = await owner('erpShipNew', [{ type: 'air', from: 'ICN', to: 'DAC', forwarder: 'Old' }]);
const old = r.result.id;
await owner('erpShipItems', [{ id: old, add: { name: 'Sun cream', qty: 4, for: 'Test Beauty' } }]);
for (const a of ['book', 'pickup', 'fly', 'customs', 'receive']) r = await owner('erpShipStep', [{ id: old, action: a }]);
const c2 = {}; r.result.items.forEach((i) => { c2[i.id] = i.qty; });
r = await owner('erpShipCheck', [{ id: old, counts: c2, finish: true }]);
check('counted without an office', r.ok && r.result.step === 6 && !r.result.stockPlace, r);
r = await sales('erpShipStockArrive', [{ id: old, placeId: d1 }]);
check('put into stock later', r.ok, r);
r = await owner('erpShipStock', [{}]);
const sun = r.result.rows.find((g) => g.name === 'Sun cream');
check('old free-text owner matched to the shop', sun && sun.ownerKind === 'shop' && sun.at[d1] === 4, r.result.rows);

// 8. an office with goods cannot be closed; an empty one can
r = await mgr('erpShipPlaceSave', [{ id: d1, retire: true }]);
check('office with goods stays', !r.ok && /still has goods/.test(r.error), r);
r = await mgr('erpShipPlaceSave', [{ name: 'Busan office', country: 'KR' }]);
const busan = r.result.places.find((p) => p.name === 'Busan office').id;
r = await mgr('erpShipPlaceSave', [{ id: busan, retire: true }]);
check('empty office closed', r.ok && !r.result.places.some((p) => p.id === busan), r);

// 9. the other business sees nothing
const other = await sql`select count(*)::int as n from ship_moves where business_id <> ${B}`;
check('moves only in this business', other[0].n === 0, other);
done();
