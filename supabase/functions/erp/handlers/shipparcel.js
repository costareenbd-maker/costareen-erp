// benstock-3 (owner 29 Nov 2026): other people's goods that came through our shipments. Migration 197.
// A parcel (PC-0001) = one owner's goods waiting in one office, made by itself when such goods come in (arrival,
// goods put in by hand, moved from another office). Its QR goes on the goods; scanning it opens the parcel; staff
// take the fee and press "the owner took it": the goods leave stock, the fee is our income, linked to the shipments
// the goods came on (so a shipment shows what it earned).
//
//   erpShipParcels()                          waiting parcels (with what is in them now) + recently handed + income
//   erpShipParcel({code})                     one parcel
//   erpShipParcelFee({id, amt, cur})          the fee we charge for it
//   erpShipParcelHand({id, paid})             the owner took it (paid = what we got; defaults to the fee)
// parcelsFor(ctx, placeId) is called by shipstock.js after goods come into an office.
import { getConfig } from '../lib/ext.js';
import { trackMark } from './shiptrack.js';

const str = (v) => String(v == null ? '' : v).trim();
const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
const iso = (d) => (d ? new Date(d).toISOString() : null);
const CURS = ['BDT', 'KRW', 'USD'];

async function gate(ctx) {
  if (str(await getConfig(ctx, 'business_kind', '')) !== 'cargo') throw new Error('Parcels are only in the shipment business.');
}
async function whoName(ctx) {
  const r = (await ctx.tx`select full_name, email from profiles where id = ${ctx.s.userId}`)[0];
  return r ? (str(r.full_name) || str(r.email).split('@')[0]) : str(ctx.s.name);
}
/** What an owner has in an office now: [{goodsId, name, qty}] */
async function contents(ctx, label, placeId) {
  return (await ctx.tx`select g.id, g.name, sum(m.qty)::int as n from ship_moves m join ship_goods g on g.id = m.goods_id
    where m.business_id = ${ctx.biz} and m.place_id = ${placeId} and g.owner_kind = 'other' and lower(g.owner_label) = lower(${label})
    group by g.id, g.name having sum(m.qty) > 0 order by g.name`).map((r) => ({ goodsId: Number(r.id), name: r.name, qty: r.n }));
}
/** Every owner with goods in this office gets a waiting parcel (once). */
export async function parcelsFor(ctx, placeId) {
  const owners = await ctx.tx`select distinct on (lower(g.owner_label)) g.owner_label, g.owner_phone from ship_moves m join ship_goods g on g.id = m.goods_id
    where m.business_id = ${ctx.biz} and m.place_id = ${placeId} and g.owner_kind = 'other'
    group by g.owner_label, g.owner_phone having sum(m.qty) > 0 order by lower(g.owner_label), (g.owner_phone = '') asc, min(m.at) asc`;
  for (const o of owners) {
    if ((await ctx.tx`select 1 from ship_parcels where business_id = ${ctx.biz} and state = 'waiting' and place_id = ${placeId} and lower(owner_label) = lower(${o.owner_label})`).length) continue;
    await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_parcels:' + ctx.biz}))`;
    const n = Number((await ctx.tx`select coalesce(max(substring(code from 4)::int), 0) as n from ship_parcels where business_id = ${ctx.biz}`)[0].n);
    await ctx.tx`insert into ship_parcels (business_id, code, owner_label, owner_phone, place_id) values (${ctx.biz}, ${'PC-' + String(n + 1).padStart(4, '0')}, ${o.owner_label}, ${o.owner_phone || ''}, ${placeId})
      on conflict do nothing`;
    try { await trackMark(ctx, 'PC-' + String(n + 1).padStart(4, '0')); } catch (e) { console.error('bxtrack mark', e); }   // bx-track-1
  }
}
async function out(ctx, p) {
  const pl = (await ctx.tx`select name, country from ship_places where id = ${p.place_id}`)[0] || {};
  const lines = p.state === 'waiting' ? await contents(ctx, p.owner_label, p.place_id) : (p.lines || []);
  let ships = str(p.ship_codes).split(' ').filter(Boolean);
  if (p.state === 'waiting' && lines.length) ships = (await ctx.tx`select distinct s.code from ship_moves m join ships s on s.id = m.ship_id
      where m.business_id = ${ctx.biz} and m.kind = 'arrive' and m.place_id = ${p.place_id} and m.goods_id in ${ctx.tx(lines.map((l) => l.goodsId))} order by s.code`).map((r) => r.code);
  return { id: Number(p.id), code: p.code, owner: p.owner_label, phone: p.owner_phone, placeId: Number(p.place_id), place: pl.name || '', state: p.state,
    fee: p.fee_amt == null ? null : { amt: Number(p.fee_amt), cur: p.fee_cur }, paid: p.paid_amt == null ? null : { amt: Number(p.paid_amt), cur: p.fee_cur },
    lines, pieces: lines.reduce((a, l) => a + l.qty, 0), ships, handedAt: iso(p.handed_at), handedBy: p.handed_by, at: iso(p.created_at) };
}
async function row(ctx, q) {
  const p = q.id ? (await ctx.tx`select * from ship_parcels where business_id = ${ctx.biz} and id = ${int(q.id)}`)[0]
    : (await ctx.tx`select * from ship_parcels where business_id = ${ctx.biz} and code = ${str(q.code).toUpperCase()}`)[0];
  if (!p) throw new Error('No parcel with that code.');
  return p;
}

/** Income from parcels: this month and per currency, plus per shipment code. */
async function income(ctx) {
  const m = await ctx.tx`select fee_cur, coalesce(sum(paid_amt), 0) as amt, count(*)::int as n from ship_parcels
    where business_id = ${ctx.biz} and state = 'handed' and handed_at >= date_trunc('month', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka' group by fee_cur`;
  return { month: Object.fromEntries(m.map((r) => [r.fee_cur, Number(r.amt)])), monthCount: m.reduce((a, r) => a + r.n, 0) };
}
export async function incomeOfShip(ctx, code) {
  const r = await ctx.tx`select fee_cur, coalesce(sum(paid_amt), 0) as amt, coalesce(sum(greatest(fee_amt - paid_amt, 0)), 0) as owed, count(*)::int as n from ship_parcels
    where business_id = ${ctx.biz} and state = 'handed' and ship_codes like ${'% ' + code + ' %'} group by fee_cur`;
  const w = await ctx.tx`select count(*)::int as n from ship_parcels p where p.business_id = ${ctx.biz} and p.state = 'waiting'
    and exists (select 1 from ship_moves m join ship_goods g on g.id = m.goods_id join ships s on s.id = m.ship_id
                where m.business_id = p.business_id and m.place_id = p.place_id and m.kind = 'arrive' and s.code = ${code} and g.owner_kind = 'other' and lower(g.owner_label) = lower(p.owner_label))`;
  return { got: Object.fromEntries(r.map((x) => [x.fee_cur, Number(x.amt)])), owed: Object.fromEntries(r.map((x) => [x.fee_cur, Number(x.owed)])), handed: r.reduce((a, x) => a + x.n, 0), waiting: w[0].n };
}

export async function erpShipParcels(ctx) {
  await gate(ctx);
  const waiting = await ctx.tx`select * from ship_parcels where business_id = ${ctx.biz} and state = 'waiting' order by created_at`;
  const handed = await ctx.tx`select * from ship_parcels where business_id = ${ctx.biz} and state = 'handed' order by handed_at desc limit 20`;
  const w = [];
  for (const p of waiting) { const o = await out(ctx, p); if (o.lines.length) w.push(o); }
  const h = [];
  for (const p of handed) h.push(await out(ctx, p));
  return { waiting: w, handed: h, income: await income(ctx) };
}
export async function erpShipParcel(ctx, payload) {
  await gate(ctx);
  return out(ctx, await row(ctx, payload || {}));
}
export async function erpShipParcelFee(ctx, payload) {
  await gate(ctx);
  const p = await row(ctx, payload || {});
  if (p.state !== 'waiting') throw new Error('This parcel is already handed over.');
  const a = payload.amt === null || payload.amt === '' ? null : Number(payload.amt);
  if (a != null && (!Number.isFinite(a) || a < 0 || a > 1e9)) throw new Error('The fee is a number from 0.');
  const cur = CURS.includes(payload.cur) ? payload.cur : p.fee_cur;
  await ctx.tx`update ship_parcels set fee_amt = ${a}, fee_cur = ${cur} where id = ${p.id}`;
  return out(ctx, { ...p, fee_amt: a, fee_cur: cur });
}
export async function erpShipParcelHand(ctx, payload) {
  await gate(ctx);
  const p = await row(ctx, payload || {});
  if (p.state !== 'waiting') throw new Error('Already handed over' + (p.handed_by ? ' by ' + p.handed_by : '') + '.');
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_stock:' + ctx.biz}))`;
  const o = await out(ctx, p);
  if (!o.lines.length) throw new Error('Nothing of ' + p.owner_label + ' is in ' + o.place + ' now.');
  if (p.fee_amt == null) throw new Error('Write the fee first (0 if it is free).');
  const paid = payload.paid === undefined || payload.paid === null || payload.paid === '' ? Number(p.fee_amt) : Number(payload.paid);
  if (!Number.isFinite(paid) || paid < 0 || paid > 1e9) throw new Error('What we got is a number from 0.');
  const by = await whoName(ctx);
  for (const l of o.lines) {
    await ctx.tx`insert into ship_moves (business_id, goods_id, place_id, qty, kind, parcel_id, note, by_user, by_name)
      values (${ctx.biz}, ${l.goodsId}, ${p.place_id}, ${-l.qty}, 'owner', ${p.id}, ${p.code + ' · ' + p.owner_label}, ${ctx.s.userId}, ${by})`;
  }
  const codes = o.ships.length ? ' ' + o.ships.join(' ') + ' ' : '';
  await ctx.tx`update ship_parcels set state = 'handed', paid_amt = ${paid}, lines = ${ctx.tx.json(o.lines)}, ship_codes = ${codes}, handed_at = now(), handed_by = ${by},
    note = ${str(payload.note).slice(0, 300)} where id = ${p.id}`;
  try { await trackMark(ctx, p.code); } catch (e) { console.error('bxtrack mark', e); }   // bx-track-1: collected
  return out(ctx, await row(ctx, { id: p.id }));
}

export const HANDLERS = { erpShipParcels, erpShipParcel, erpShipParcelFee, erpShipParcelHand };
