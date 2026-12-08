// bx-track-1: Benndar Express steps go to the website's tracking page - owner-only, queued, retried, no personal data.
import { sql, FIX, deps, web, owner, sales, check, done } from './harness.mjs';

const B = FIX.B, B2 = FIX.B2;
for (const b of [B, B2]) await sql`insert into business_config (business_id, key, value) values (${b}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
const pushes = [];
let siteDown = false;
web.on(/^https:\/\/bx\.test\/api\/v1\/track\/push$/, (url, opts) => {
  if (siteDown) return { status: 503, body: 'down for a moment' };
  pushes.push({ body: JSON.parse(opts.body), token: opts.headers['x-track-token'] });
  return { status: 200, body: {} };
});
const q = async (code) => (await sql`select * from ship_track_queue where business_id = ${B} and code = ${code}`)[0];
const last = (code) => [...pushes].reverse().find((p) => p.body.code === code);

let r = await owner('erpShipStock', [{}]);
const [kr, d1] = r.result.places.map((p) => p.id);

// 1. switched off (owner is not the platform admin, no flag): nothing queued, Send refused
r = await owner('erpShipNew', [{ type: 'air', from: 'ICN', to: 'DAC', forwarder: 'Secret Forwarder Ltd' }]);
const air0 = r.result;
check('off: nothing queued', !(await q(air0.code)), await q(air0.code));
r = await owner('erpShipTrackSend', [{ code: air0.code }]);
check('off: send refused', !r.ok && /switched off/.test(r.error), r);
r = await sales('erpShipTrack', [{}]);
check('sales never sees it', !r.ok && /Only the owner/.test(r.error), r);

// 2. on (owner = platform admin), but no website address yet: queued, waiting, told why
await sql`insert into platform_admins (user_id) values (${FIX.U.owner}) on conflict do nothing`;
r = await owner('erpShipNew', [{ type: 'air', from: 'ICN', to: 'DAC', forwarder: 'Secret Forwarder Ltd' }]);
const air = r.result.id, code = r.result.code;
let row = await q(code);
check('draft is held, not shown to customers', row && row.state === 'held' && /draft/.test(row.last_error), row);
await owner('erpShipItems', [{ id: air, add: { name: 'Laptop', qty: 1, ownerKind: 'other', for: 'Karim Uddin', phone: '+8801700000001' } }]);
await owner('erpShipItems', [{ id: air, add: { name: 'Strap', qty: 5, ownerKind: 'ours' } }]);
r = await owner('erpShipStep', [{ id: air, action: 'book' }]);
row = await q(code);
check('booked but no carton count: held with the reason', row.state === 'held' && /carton count/.test(row.last_error), row);
r = await owner('erpShipAir', [{ id: air, forwarder: 'Secret Forwarder Ltd', awb: '180-1234', cartons: 3, weightKg: 40 }]);
row = await q(code);
check('no address: waiting, says why', row.state === 'wait' && /address or key/.test(row.last_error) && pushes.length === 0, row);
check('owner sees the state on the shipment', r.ok && r.result.track && r.result.track.on === true && r.result.track.configured === false && r.result.track.rows[0].code === code, r.result.track);

// 3. address + key set: the next step goes out at once
deps.trackPush = { url: 'https://bx.test', token: 'tok-123' };
r = await owner('erpShipStep', [{ id: air, action: 'pickup' }]);
row = await q(code);
let p = last(code);
check('sent after save', row.state === 'sent' && p && p.token === 'tok-123', row);
check('body: code, direction, cartons, no customer for air', p.body.code === code && p.body.direction === 'kr_bd' && p.body.cartons === 3 && p.body.customer_code === null, p.body);
check('stages so far: received, packed, to_airport', JSON.stringify(p.body.events.map((e) => e.stage)) === '["received","packed","to_airport"]', p.body.events);
check('ext ids unique and short', new Set(p.body.events.map((e) => e.ext_id)).size === 3 && p.body.events.every((e) => e.ext_id.length <= 60 && e.ext_id.includes(code)), p.body.events);
check('places are only our offices / airports', p.body.events.every((e) => ['', 'Korea office', 'Dhaka office', 'Incheon Airport', 'Dhaka Airport'].includes(e.place)), p.body.events);

// 4. the website is down: kept, retried later; Send now gets it through
siteDown = true;
r = await owner('erpShipStep', [{ id: air, action: 'fly' }]);
row = await q(code);
check('site down: waits with a retry time', row.state === 'wait' && row.tries === 1 && /503/.test(row.last_error) && new Date(row.next_at) > new Date(), row);
check('the step itself was saved anyway', r.ok && r.result.step === 3, r);
siteDown = false;
r = await owner('erpShipTrackSend', [{ code }]);
row = await q(code);
check('send now: through', r.ok && r.result.sent === 1 && row.state === 'sent' && row.tries === 0, { r, row });
check('departed from Incheon', last(code).body.events.some((e) => e.stage === 'departed' && e.place === 'Incheon Airport'), last(code).body.events);

// 5. landed, scanned in, counted into Dhaka 1 -> a parcel for Karim's goods
await owner('erpShipStep', [{ id: air, action: 'customs' }]);
r = await owner('erpShipStep', [{ id: air, action: 'receive', via: 'qr' }]);
const counts = {}; r.result.items.forEach((i) => { counts[i.id] = i.qty; });
r = await owner('erpShipCheck', [{ id: air, counts, finish: true, placeId: d1 }]);
p = last(code);
check('arrived, scanned in (QR), counted', ['arrived', 'scanned_in'].every((s) => p.body.events.some((e) => e.stage === s)) && p.body.events.some((e) => e.note_en === 'QR scanned') && p.body.events.some((e) => e.note_en === 'Counted'), p.body.events);
r = await sales('erpShipParcels', [{}]);
const parcel = r.result.waiting.find((x) => /Karim/.test(x.owner));
p = last(parcel.code);
check('parcel pushed: its shipment steps + ready for pickup', p && p.body.events.some((e) => e.stage === 'departed') && p.body.events[p.body.events.length - 1].stage === 'ready_for_pickup' && p.body.events.every((e) => e.ext_id.includes(parcel.code)), p && p.body);
await sales('erpShipParcelFee', [{ id: parcel.id, amt: 2000, cur: 'BDT' }]);
await sales('erpShipParcelHand', [{ id: parcel.id }]);
p = last(parcel.code);
check('collected = delivered', p.body.events[p.body.events.length - 1].stage === 'delivered', p.body.events);

// 6. a traveller's shipment: the traveller's C- code is the customer code; bags are the count
r = await owner('erpShipNew', [{ type: 'trip', from: 'ICN', to: 'DAC' }]);
const tr = r.result.id, trCode = r.result.code;
r = await owner('erpShipBagAdd', [{ id: tr, nickname: 'Blue' }]);
const bagId = r.result.bags[0].id;
await owner('erpShipItems', [{ id: tr, add: { name: 'Toner', qty: 4, place: 'bag', bagId, ownerKind: 'ours' } }]);
r = await owner('erpShipCarrier', [{ id: tr, person: { name: 'Rafi Hasan', phone: '+8801700000002' }, flightNo: 'KE657' }]);
const travellerCode = r.result.carrier.code;
r = await owner('erpShipStep', [{ id: tr, action: 'seal' }]);
p = last(trCode);
check('trip: customer code = traveller ID, 1 bag, packed', p && p.body.customer_code === travellerCode && p.body.cartons === 1 && p.body.events.some((e) => e.stage === 'packed'), p && p.body);

// 7. nothing personal ever left the ERP
const all = JSON.stringify(pushes);
check('no names, phones, items, forwarder, AWB', !/Karim|Rafi|\+880|Laptop|Strap|Toner|Secret Forwarder|180-1234|KE657/.test(all), all.slice(0, 400));

// 8. the other business: untouched
const other = await sql`select count(*)::int as n from ship_track_queue where business_id = ${B2}`;
check('other business has no queue rows', other[0].n === 0, other);

// 9. the timer sends what is due
await sql`update ship_track_queue set state = 'wait', next_at = now() - interval '1 minute' where business_id = ${B} and code = ${trCode}`;
const before = pushes.length;
const { trackDrain } = await import('../functions/erp/handlers/shiptrack.js');
const out = await sql.begin((tx) => trackDrain({ tx, sql, biz: B, memo: {}, deps, s: { role: 'owner' } }, {}));
check('timer drain sends the due row', out.sent === 1 && pushes.length === before + 1, out);
done();
