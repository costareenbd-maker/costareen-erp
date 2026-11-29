// benstock-3: other people's goods - a parcel per owner per office, QR scan, fee, hand-over, income per shipment.
import { sql, FIX, owner, sales, check, done } from './harness.mjs';

const B = FIX.B;
await sql`insert into business_config (business_id, key, value) values (${B}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
let r = await owner('erpShipStock', [{}]);
const [kr, d1, d2] = r.result.places.map((p) => p.id);

// 1. a shipment with Karim's laptop + his case, Nadia's phone case, and our own strap; counted into Dhaka 1
r = await owner('erpShipNew', [{ type: 'air', from: 'ICN', to: 'DAC', forwarder: 'Test Air' }]);
const air = r.result.id, code = r.result.code;
await owner('erpShipItems', [{ id: air, add: { name: 'Laptop', qty: 1, ownerKind: 'other', for: 'Karim', phone: '+8801700000001' } }]);
await owner('erpShipItems', [{ id: air, add: { name: 'Laptop case', qty: 2, ownerKind: 'other', for: 'karim' } }]);
await owner('erpShipItems', [{ id: air, add: { name: 'Phone case', qty: 3, ownerKind: 'other', for: 'Nadia' } }]);
r = await owner('erpShipItems', [{ id: air, add: { name: 'Strap', qty: 5, ownerKind: 'ours' } }]);
for (const a of ['book', 'pickup', 'fly', 'customs', 'receive']) r = await owner('erpShipStep', [{ id: air, action: a }]);
const counts = {}; r.result.items.forEach((i) => { counts[i.id] = i.qty; });
r = await owner('erpShipCheck', [{ id: air, counts, finish: true, placeId: d1 }]);
check('counted into Dhaka 1', r.ok && r.result.stockPlace.id === d1, r);
check('shipment income: nothing yet, 2 waiting', r.result.income && r.result.income.handed === 0 && r.result.income.waiting === 2, r.result.income);

// 2. one parcel per owner (Karim and karim are the same owner)
r = await sales('erpShipParcels', [{}]);
check('two parcels waiting', r.ok && r.result.waiting.length === 2, r);
const karim = r.result.waiting.find((p) => /karim/i.test(p.owner));
check('Karim: laptop + 2 cases, from this shipment, his phone', karim && karim.lines.length === 2 && karim.pieces === 3 && karim.ships[0] === code && karim.phone === '+8801700000001', karim);

// 3. a scanned QR finds the parcel
r = await sales('erpShipFind', [{ q: 'https://erp.example.com/#/ship/' + karim.code }]);
check('QR -> parcel', r.ok && r.result.kind === 'parcel' && r.result.code === karim.code, r);

// 4. fee first, then hand over
r = await sales('erpShipParcelHand', [{ id: karim.id }]);
check('fee needed first', !r.ok && /fee/.test(r.error), r);
r = await sales('erpShipParcelFee', [{ id: karim.id, amt: 3500, cur: 'BDT' }]);
check('fee set', r.ok && r.result.fee.amt === 3500, r);
r = await sales('erpShipParcelHand', [{ id: karim.id, paid: 3000 }]);
check('handed, paid 3000', r.ok && r.result.state === 'handed' && r.result.paid.amt === 3000 && r.result.lines.length === 2, r);
r = await sales('erpShipParcelHand', [{ id: karim.id }]);
check('not twice', !r.ok && /Already/.test(r.error), r);
r = await owner('erpShipStock', [{}]);
check('Karim goods left stock, strap stays', !r.result.rows.some((g) => /Laptop/.test(g.name) && g.total) && r.result.rows.find((g) => g.name === 'Strap').at[d1] === 5, r.result.rows);

// 5. income: month + per shipment
r = await owner('erpShipParcels', [{}]);
check('month income 3000 BDT', r.ok && r.result.income.month.BDT === 3000 && r.result.waiting.length === 1 && r.result.handed.length === 1, r);
r = await owner('erpShip', [{ id: air }]);
check('shipment earned 3000, 500 owed, 1 waiting', r.result.income.got.BDT === 3000 && r.result.income.owed.BDT === 500 && r.result.income.handed === 1 && r.result.income.waiting === 1, r.result.income);

// 6. goods put in by hand also get a parcel; a move to another office makes one there
r = await sales('erpShipStockIn', [{ placeId: d2, lines: [{ name: 'Camera', ownerKind: 'other', owner: 'Rafi', qty: 1 }] }]);
r = await sales('erpShipParcels', [{}]);
const rafi = r.result.waiting.find((p) => p.owner === 'Rafi');
check('hand-put goods get a parcel', rafi && rafi.placeId === d2, r.result.waiting);
const nadiaGoods = (await owner('erpShipStock', [{}])).result.rows.find((g) => g.name === 'Phone case');
r = await sales('erpShipStockMove', [{ goodsId: nadiaGoods.id, from: d1, to: kr, qty: 3 }]);
r = await sales('erpShipParcels', [{}]);
check('moved goods: parcel in the new office, old one empty and hidden', r.result.waiting.some((p) => p.owner === 'Nadia' && p.placeId === kr) && !r.result.waiting.some((p) => p.owner === 'Nadia' && p.placeId === d1), r.result.waiting);
done();
