// benstock-1 (owner 29 Nov 2026): stock of the shipment business (Benndar Express), office by office.
// Goods are counted twice: when packed (the packing list) and when the bag is opened on arrival. What was really
// found goes into the office chosen when counting ends. Goods also come into an office by hand (bought in Korea),
// move between offices, and leave a Korea office when they are packed into a shipment. Migration 195.
//
//   erpShipStock({placeId?, q?})            offices with counts + one row per product of one owner, qty per office
//   erpShipGoods({id})                       one product: qty per office + every move
//   erpShipPlaceSave({id?, name, country, retire?})           manager+: add / rename / close an office
//   erpShipStockIn({placeId, lines: [{goodsId? | name, ownerKind, owner, qty}], note?})   goods came into an office
//   erpShipStockMove({goodsId, from, to, qty, note?})        office -> office
//   erpShipStockFix({goodsId, placeId, count, reason})       manager+: a recount says there are `count`
//   erpShipStockArrive({id, placeId})                        a counted shipment's goods go into an office
// Hooks used by shipments.js: arriveInto (count finished with an office), packOut (sealing takes packed-from-stock
// lines out of their office), goodsOf (a packing line -> its product).
import { getConfig, setConfig } from '../lib/ext.js';
import { roleAtLeast } from '../allow.js';
import { parcelsFor } from './shipparcel.js';

const str = (v) => String(v == null ? '' : v).trim();
const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
const iso = (d) => (d ? new Date(d).toISOString() : null);
const KINDS = ['shop', 'ours', 'other'];
const DEFAULT_PLACES = [['কোরিয়া অফিস', 'KR'], ['ঢাকা অফিস ১', 'BD'], ['ঢাকা অফিস ২', 'BD'], ['ঢাকা অফিস ৩', 'BD']];

async function gate(ctx) {
  if (str(await getConfig(ctx, 'business_kind', '')) !== 'cargo') throw new Error('Stock here is only in the shipment business. Switch to it from the business menu.');
}
function needManager(ctx) { if (!roleAtLeast(ctx.s.role, 'manager')) throw new Error('Only a manager or the owner can do this.'); }
async function whoName(ctx) {
  const r = (await ctx.tx`select full_name, email from profiles where id = ${ctx.s.userId}`)[0];
  return r ? (str(r.full_name) || str(r.email).split('@')[0]) : str(ctx.s.name);
}

/** Our offices; the first call makes the four the owner asked for (renamed later). */
export async function placesOf(ctx, all) {
  let rows = await ctx.tx`select id, name, country, sort, retired_at from ship_places where business_id = ${ctx.biz} order by sort, id`;
  if (!rows.length) {
    await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_places:' + ctx.biz}))`;
    rows = await ctx.tx`select id, name, country, sort, retired_at from ship_places where business_id = ${ctx.biz} order by sort, id`;
    if (!rows.length) {
      let i = 0;
      for (const [n, c] of DEFAULT_PLACES) await ctx.tx`insert into ship_places (business_id, name, country, sort) values (${ctx.biz}, ${n}, ${c}, ${++i * 10}) on conflict do nothing`;
      rows = await ctx.tx`select id, name, country, sort, retired_at from ship_places where business_id = ${ctx.biz} order by sort, id`;
    }
  }
  return rows.filter((p) => all || !p.retired_at);
}
async function placeOf(ctx, id, label) {
  const p = (await placesOf(ctx, false)).find((x) => Number(x.id) === int(id));
  if (!p) throw new Error((label || 'Office') + ': choose one of our offices.');
  return p;
}
/** The other businesses of this login (Costareen, Oliareen...): the shops our goods belong to. */
// Staff cannot see the shops' own rows, so the list a manager or owner last saw is kept in business_config ship_shops.
async function shopsOf(ctx) {
  let saved = [];
  try { saved = JSON.parse(str(await getConfig(ctx, 'ship_shops', '[]'))) || []; } catch { saved = []; }
  if (!roleAtLeast(ctx.s.role, 'manager')) return saved;
  const mine = (await ctx.tx`select b.id, b.name from memberships m join businesses b on b.id = m.business_id
    where m.user_id = ${ctx.s.userId} and b.id <> ${ctx.biz} and m.role in ('owner', 'manager')
      and coalesce((select value from business_config c where c.business_id = b.id and c.key = 'business_kind'), '') <> 'cargo'
    order by b.name`).map((b) => ({ id: b.id, name: b.name }));
  const all = [...mine, ...saved.filter((s) => !mine.some((m) => m.id === s.id))];
  if (JSON.stringify(all) !== JSON.stringify(saved)) await setConfig(ctx, 'ship_shops', JSON.stringify(all));
  return all;
}
/** One product of one owner (made the first time it is named). */
export async function goodsOf(ctx, g) {
  const name = str(g.name).slice(0, 160);
  if (!name) throw new Error('Type the product name.');
  let kind = KINDS.includes(g.ownerKind) ? g.ownerKind : 'ours';
  let label = str(g.owner).slice(0, 60), shopId = null;
  if (kind === 'shop') {
    const shops = await shopsOf(ctx);
    const s = shops.find((x) => x.id === str(g.shopId)) || shops.find((x) => label && x.name.toLowerCase() === label.toLowerCase());
    if (!s) { if (!label) throw new Error('Which shop are these goods for?'); kind = 'other'; }
    else { shopId = s.id; label = s.name; }
  }
  if (kind === 'ours') label = '';
  if (kind === 'other' && !label) throw new Error('Whose goods are these? Write the owner’s name.');
  const phone = kind === 'other' ? str(g.phone).replace(/[^0-9+]/g, '').slice(0, 20) : '';
  const row = (await ctx.tx`insert into ship_goods (business_id, name, owner_kind, owner_label, owner_phone, shop_business_id)
      values (${ctx.biz}, ${name}, ${kind}, ${label}, ${phone}, ${shopId})
      on conflict (business_id, owner_kind, lower(owner_label), lower(name)) do update set owner_phone = case when excluded.owner_phone <> '' then excluded.owner_phone else ship_goods.owner_phone end
      returning id`)[0];
  return Number(row.id);
}
async function goodsRow(ctx, id) {
  const g = (await ctx.tx`select * from ship_goods where business_id = ${ctx.biz} and id = ${int(id)}`)[0];
  if (!g) throw new Error('That product is not in our stock list. Open the stock again.');
  return g;
}
export async function onHand(ctx, goodsId, placeId) {
  return Number((await ctx.tx`select coalesce(sum(qty), 0)::int as n from ship_moves where business_id = ${ctx.biz} and goods_id = ${goodsId} and place_id = ${placeId}`)[0].n);
}
async function addMove(ctx, m) {
  const r = (await ctx.tx`insert into ship_moves (business_id, goods_id, place_id, qty, kind, ship_id, pair_id, note, by_user, by_name)
    values (${ctx.biz}, ${m.goodsId}, ${m.placeId}, ${m.qty}, ${m.kind}, ${m.shipId || null}, ${m.pairId || null}, ${str(m.note).slice(0, 300)}, ${ctx.s.userId}, ${m.by || await whoName(ctx)}) returning id`)[0];
  return Number(r.id);
}
function ownerOut(g) { return { ownerKind: g.owner_kind, owner: g.owner_kind === 'ours' ? '' : g.owner_label, phone: g.owner_phone || '', shopId: g.shop_business_id || null }; }

export async function erpShipStock(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const places = await placesOf(ctx, false);
  const sums = await ctx.tx`select m.goods_id, m.place_id, sum(m.qty)::int as n, max(m.at) as last_at from ship_moves m where m.business_id = ${ctx.biz} group by m.goods_id, m.place_id`;
  const goods = await ctx.tx`select id, name, owner_kind, owner_label, owner_phone, shop_business_id from ship_goods where business_id = ${ctx.biz}`;
  const byId = new Map(goods.map((g) => [Number(g.id), { id: Number(g.id), name: g.name, ...ownerOut(g), at: {}, total: 0, lastAt: null }]));
  for (const s of sums) {
    const g = byId.get(Number(s.goods_id)); if (!g || !s.n) continue;
    g.at[Number(s.place_id)] = s.n; g.total += s.n;
    if (!g.lastAt || new Date(s.last_at) > new Date(g.lastAt)) g.lastAt = iso(s.last_at);
  }
  const q = str(p.q).toLowerCase();
  const rows = [...byId.values()].filter((g) => g.total !== 0 || Object.keys(g.at).length)
    .filter((g) => !q || (g.name + ' ' + g.owner).toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const placeOut = places.map((pl) => {
    const id = Number(pl.id), here = rows.filter((g) => g.at[id]);
    return { id, name: pl.name, country: pl.country, kinds: here.length, pieces: here.reduce((a, g) => a + g.at[id], 0) };
  });
  const shops = (await shopsOf(ctx)).map((s) => ({ id: s.id, name: s.name }));
  return { places: placeOut, rows, shops, canEdit: roleAtLeast(ctx.s.role, 'manager') };
}

export async function erpShipGoods(ctx, payload) {
  await gate(ctx);
  const g = await goodsRow(ctx, (payload || {}).id);
  const places = await placesOf(ctx, true);
  const moves = await ctx.tx`select m.id, m.place_id, m.qty, m.kind, m.note, m.by_name, m.at, s.code as ship_code
    from ship_moves m left join ships s on s.id = m.ship_id where m.business_id = ${ctx.biz} and m.goods_id = ${g.id} order by m.at desc, m.id desc limit 200`;
  const at = {};
  for (const r of await ctx.tx`select place_id, sum(qty)::int as n from ship_moves where business_id = ${ctx.biz} and goods_id = ${g.id} group by place_id`) if (r.n) at[Number(r.place_id)] = r.n;
  const pname = new Map(places.map((p) => [Number(p.id), p.name]));
  return { id: Number(g.id), name: g.name, ...ownerOut(g), at, total: Object.values(at).reduce((a, n) => a + n, 0),
    moves: moves.map((m) => ({ id: Number(m.id), placeId: Number(m.place_id), place: pname.get(Number(m.place_id)) || '', qty: m.qty, kind: m.kind, note: m.note, by: m.by_name, at: iso(m.at), ship: m.ship_code || '' })) };
}

export async function erpShipPlaceSave(ctx, payload) {
  await gate(ctx); needManager(ctx);
  const p = payload || {};
  await placesOf(ctx, true);
  const id = int(p.id);
  if (p.retire) {
    const pl = await placeOf(ctx, id);
    const left = Number((await ctx.tx`select coalesce(sum(abs(n)), 0)::int as n from (select sum(qty) as n from ship_moves where business_id = ${ctx.biz} and place_id = ${pl.id} group by goods_id) x`)[0].n);
    if (left) throw new Error('This office still has goods. Send them to another office first.');
    await ctx.tx`update ship_places set retired_at = now() where business_id = ${ctx.biz} and id = ${pl.id}`;
    return erpShipStock(ctx, {});
  }
  const name = str(p.name).slice(0, 40);
  if (!name) throw new Error('Write the office name.');
  const country = ['KR', 'BD', 'OTHER'].includes(p.country) ? p.country : 'BD';
  const clash = (await ctx.tx`select id from ship_places where business_id = ${ctx.biz} and lower(name) = lower(${name}) and id <> ${id}`)[0];
  if (clash) throw new Error('Another office already has this name.');
  if (id) {
    await placeOf(ctx, id);
    await ctx.tx`update ship_places set name = ${name}, country = ${country} where business_id = ${ctx.biz} and id = ${id}`;
  } else {
    const n = Number((await ctx.tx`select count(*)::int as n from ship_places where business_id = ${ctx.biz} and retired_at is null`)[0].n);
    if (n >= 30) throw new Error('At most 30 offices.');
    await ctx.tx`insert into ship_places (business_id, name, country, sort) values (${ctx.biz}, ${name}, ${country}, ${(n + 1) * 10})`;
  }
  return erpShipStock(ctx, {});
}

export async function erpShipStockIn(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const pl = await placeOf(ctx, p.placeId);
  const lines = Array.isArray(p.lines) ? p.lines : [];
  if (!lines.length) throw new Error('Add at least one product.');
  if (lines.length > 200) throw new Error('At most 200 lines at once.');
  const by = await whoName(ctx);
  for (const l of lines) {
    const qty = int(l.qty);
    if (qty < 1 || qty > 100000) throw new Error('How many? A number from 1.');
    const gid = l.goodsId ? Number((await goodsRow(ctx, l.goodsId)).id) : await goodsOf(ctx, l);
    await addMove(ctx, { goodsId: gid, placeId: Number(pl.id), qty, kind: 'in', note: str(p.note), by });
  }
  await parcelsFor(ctx, Number(pl.id));   // benstock-3: other people's goods get a parcel + QR
  return erpShipStock(ctx, {});
}

export async function erpShipStockMove(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const g = await goodsRow(ctx, p.goodsId);
  const a = await placeOf(ctx, p.from, 'From'), b = await placeOf(ctx, p.to, 'To');
  if (Number(a.id) === Number(b.id)) throw new Error('Choose two different offices.');
  const qty = int(p.qty);
  if (qty < 1) throw new Error('How many? A number from 1.');
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_stock:' + ctx.biz}))`;
  const have = await onHand(ctx, Number(g.id), Number(a.id));
  if (qty > have) throw new Error(a.name + ' has only ' + have + ' of this.');
  const by = await whoName(ctx), note = str(p.note) || (a.name + ' → ' + b.name);
  const out = await addMove(ctx, { goodsId: Number(g.id), placeId: Number(a.id), qty: -qty, kind: 'move', note, by });
  await addMove(ctx, { goodsId: Number(g.id), placeId: Number(b.id), qty, kind: 'move', pairId: out, note, by });
  if (g.owner_kind === 'other') await parcelsFor(ctx, Number(b.id));
  return erpShipGoods(ctx, { id: g.id });
}

export async function erpShipStockFix(ctx, payload) {
  await gate(ctx); needManager(ctx);
  const p = payload || {};
  const g = await goodsRow(ctx, p.goodsId);
  const pl = await placeOf(ctx, p.placeId);
  const count = int(p.count), reason = str(p.reason);
  if (count < 0 || count > 1000000) throw new Error('The count is a number from 0.');
  if (!reason) throw new Error('Why is the count different? Write a short reason.');
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_stock:' + ctx.biz}))`;
  const d = count - await onHand(ctx, Number(g.id), Number(pl.id));
  if (!d) throw new Error('The stock already says ' + count + '.');
  await addMove(ctx, { goodsId: Number(g.id), placeId: Number(pl.id), qty: d, kind: 'adjust', note: reason });
  return erpShipGoods(ctx, { id: g.id });
}

/** A counted shipment's goods (what was really found) go into one office. Once only. */
export async function arriveInto(ctx, t, placeId) {
  if (t.stocked_at) throw new Error('These goods are already in ' + ((await ctx.tx`select name from ship_places where id = ${t.stock_place_id}`)[0] || {}).name + '.');
  const pl = await placeOf(ctx, placeId);
  const items = await ctx.tx`select id, name, got_qty, goods_id, owner_kind, for_label from ship_items where ship_id = ${t.id} and struck_at is null order by id`;
  const by = await whoName(ctx);
  let n = 0;
  for (const i of items) {
    if (!i.got_qty) continue;
    let gid = i.goods_id == null ? null : Number(i.goods_id);
    if (!gid) {
      const k = i.owner_kind === 'ours' && str(i.for_label) ? 'shop' : (KINDS.includes(i.owner_kind) ? i.owner_kind : 'ours');   // an old line: 'for' was free text
      gid = await goodsOf(ctx, { name: i.name, ownerKind: k, owner: i.for_label });
      await ctx.tx`update ship_items set goods_id = ${gid} where id = ${i.id}`;
    }
    await addMove(ctx, { goodsId: gid, placeId: Number(pl.id), qty: i.got_qty, kind: 'arrive', shipId: t.id, note: t.code, by });
    n += i.got_qty;
  }
  await ctx.tx`update ships set stock_place_id = ${pl.id}, stocked_at = now(), updated_at = now() where id = ${t.id}`;
  await parcelsFor(ctx, Number(pl.id));
  await ctx.tx`insert into ship_events (business_id, ship_id, what, by_user, by_name) values (${ctx.biz}, ${t.id}, ${'Into stock: ' + pl.name + ' (' + n + ' pcs)'}, ${ctx.s.userId}, ${by})`;
  return pl;
}
/** Sealing a shipment takes the lines packed from an office's stock out of that office. */
export async function packOut(ctx, t) {
  const items = await ctx.tx`select id, name, qty, goods_id, from_place_id from ship_items where ship_id = ${t.id} and struck_at is null and from_place_id is not null and goods_id is not null and qty > 0`;
  if (!items.length) return;
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_stock:' + ctx.biz}))`;
  const need = new Map();
  for (const i of items) { const k = i.goods_id + ':' + i.from_place_id; need.set(k, (need.get(k) || 0) + i.qty); }
  for (const [k, q] of need) {
    const [g, pl] = k.split(':').map(Number);
    const have = await onHand(ctx, g, pl);
    if (q > have) {
      const nm = items.find((i) => Number(i.goods_id) === g).name, pn = ((await ctx.tx`select name from ship_places where id = ${pl}`)[0] || {}).name;
      throw new Error(pn + ' has only ' + have + ' of ' + nm + ', but ' + q + ' are packed. Change the count first.');
    }
  }
  const by = await whoName(ctx);
  for (const i of items) await addMove(ctx, { goodsId: Number(i.goods_id), placeId: Number(i.from_place_id), qty: -i.qty, kind: 'pack', shipId: t.id, note: t.code, by });
}

export async function erpShipStockArrive(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const t = (await ctx.tx`select * from ships where business_id = ${ctx.biz} and id = ${int(p.id)}`)[0];
  if (!t) throw new Error('That shipment is not here any more.');
  if (Number(t.step) < 6) throw new Error('Count the shipment first, then put it into stock.');
  await arriveInto(ctx, t, p.placeId);
  return { ok: true };
}

export const HANDLERS = { erpShipStock, erpShipGoods, erpShipPlaceSave, erpShipStockIn, erpShipStockMove, erpShipStockFix, erpShipStockArrive };
