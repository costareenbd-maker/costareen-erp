// benstock-2 (owner 29 Nov 2026): our shops' goods leave a Benndar Express office and are received in the shop's ERP.
// Migration 196 (ship_handoffs). One send = one code BX-0001; the goods leave the office at once (move 'shop'); the
// shop's staff see the send on their Stock entry screen and receive it through their normal receive (stock, lots,
// cost from the cost book; no supplier bill - the goods were paid for elsewhere). What the shop really counted is
// written back on the send, so a shortfall shows on both sides.
//
//   erpShipToShop({placeId, lines: [{goodsId, qty}], note?})        shipment business: send to the goods' shop(s)
//   erpShipSends()                                                  shipment business: sends and whether received
//   erpShipShopIncoming()                                           any shop: what Benndar sent, waiting
//   erpShipShopReceive({code, lines: [{id, sku, qty}]})              any shop (manager+): receive one send
import { getConfig } from '../lib/ext.js';
import { onHand } from './shipstock.js';
import { erpReceiveShipment } from './stock.js';

const str = (v) => String(v == null ? '' : v).trim();
const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
const iso = (d) => (d ? new Date(d).toISOString() : null);

async function whoName(ctx) {
  const r = (await ctx.tx`select full_name, email from profiles where id = ${ctx.s.userId}`)[0];
  return r ? (str(r.full_name) || str(r.email).split('@')[0]) : str(ctx.s.name);
}
async function cargo(ctx) {
  if (str(await getConfig(ctx, 'business_kind', '')) !== 'cargo') throw new Error('Sending to a shop is done from the shipment business.');
}
async function nextCode(ctx) {
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_handoffs:' + ctx.biz}))`;
  const n = Number((await ctx.tx`select coalesce(max(substring(code from 4)::int), 0) as n from ship_handoffs where business_id = ${ctx.biz}`)[0].n);
  return 'BX-' + String(n + 1).padStart(4, '0');
}
function group(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.code)) m.set(r.code, { code: r.code, shopId: r.shop_business_id, from: r.from_name, sentBy: r.sent_by, at: iso(r.created_at), note: r.note, place: r.place_name || '', lines: [] });
    m.get(r.code).lines.push({ id: Number(r.id), name: r.name, qty: r.qty, state: r.state, sku: r.sku, got: r.got_qty, receivedAt: iso(r.received_at), receivedBy: r.received_by, goodsId: Number(r.goods_id) });
  }
  return [...m.values()];
}

export async function erpShipToShop(ctx, payload) {
  await cargo(ctx);
  const p = payload || {};
  const pl = (await ctx.tx`select * from ship_places where business_id = ${ctx.biz} and id = ${int(p.placeId)} and retired_at is null`)[0];
  if (!pl) throw new Error('From which office? Choose one of our offices.');
  if (pl.country !== 'BD') throw new Error('Shops get goods from a Bangladesh office. Goods in ' + pl.name + ' come on a shipment first.');
  const lines = (Array.isArray(p.lines) ? p.lines : []).filter((l) => int(l.qty) > 0);
  if (!lines.length) throw new Error('Choose at least one product and how many.');
  if (lines.length > 200) throw new Error('At most 200 lines at once.');
  await ctx.tx`select pg_advisory_xact_lock(hashtext(${'ship_stock:' + ctx.biz}))`;
  const fromName = ((await ctx.tx`select name from businesses where id = ${ctx.biz}`)[0] || {}).name || '';
  const by = await whoName(ctx), byShop = new Map();
  for (const l of lines) {
    const g = (await ctx.tx`select * from ship_goods where business_id = ${ctx.biz} and id = ${int(l.goodsId)}`)[0];
    if (!g) throw new Error('That product is not in our stock list.');
    if (g.owner_kind !== 'shop' || !g.shop_business_id) throw new Error(g.name + ' is not a shop’s goods. Only Costareen / Oliareen goods go to a shop.');
    const have = await onHand(ctx, Number(g.id), Number(pl.id));
    const q = int(l.qty);
    if (q > have) throw new Error(pl.name + ' has only ' + have + ' of ' + g.name + '.');
    if (!byShop.has(g.shop_business_id)) byShop.set(g.shop_business_id, []);
    byShop.get(g.shop_business_id).push({ g, q });
  }
  const codes = [];
  for (const [shop, L] of byShop) {
    const code = await nextCode(ctx);
    codes.push(code);
    for (const { g, q } of L) {
      const mv = (await ctx.tx`insert into ship_moves (business_id, goods_id, place_id, qty, kind, note, by_user, by_name)
        values (${ctx.biz}, ${g.id}, ${pl.id}, ${-q}, 'shop', ${code + ' → ' + g.owner_label}, ${ctx.s.userId}, ${by}) returning id`)[0];
      await ctx.tx`insert into ship_handoffs (business_id, shop_business_id, code, goods_id, name, qty, place_id, move_id, note, sent_by, from_name, shop_name, place_name)
        values (${ctx.biz}, ${shop}, ${code}, ${g.id}, ${g.name}, ${q}, ${pl.id}, ${mv.id}, ${str(p.note).slice(0, 300)}, ${by}, ${fromName}, ${g.owner_label}, ${pl.name})`;
    }
  }
  return { codes, ...(await erpShipSends(ctx)) };
}

export async function erpShipSends(ctx) {
  await cargo(ctx);
  const rows = await ctx.tx`select h.* from ship_handoffs h
    where h.business_id = ${ctx.biz} order by h.id desc limit 600`;
  return { sends: group(rows).map((s) => ({ ...s, shop: (rows.find((r) => r.code === s.code) || {}).shop_name || '', waiting: s.lines.some((l) => l.state === 'sent') })) };
}

export async function erpShipShopIncoming(ctx) {
  const rows = await ctx.tx`select h.* from ship_handoffs h where h.shop_business_id = ${ctx.biz} and (h.state = 'sent' or h.received_at > now() - interval '14 days') order by h.id`;
  const sends = group(rows);
  // a SKU for each line: what this product was received as before, else a product with the same name
  for (const s of sends) for (const l of s.lines) {
    if (l.sku) continue;
    const before = (await ctx.tx`select sku from ship_handoffs where shop_business_id = ${ctx.biz} and goods_id = ${l.goodsId} and sku <> '' order by id desc limit 1`)[0];
    const same = before ? null : (await ctx.tx`select sku from products where business_id = ${ctx.biz} and lower(name) = lower(${l.name}) limit 1`)[0];
    l.suggest = (before || same || {}).sku || '';
  }
  const incoming = sends.filter((s) => s.lines.some((l) => l.state === 'sent'));
  const products = incoming.length ? (await ctx.tx`select sku, name from products where business_id = ${ctx.biz} order by name limit 5000`).map((x) => ({ sku: x.sku, name: x.name })) : [];
  return { incoming, products, done: sends.filter((s) => !s.lines.some((l) => l.state === 'sent')).reverse().slice(0, 10) };
}

export async function erpShipShopReceive(ctx, payload) {
  const p = payload || {};
  const code = str(p.code).toUpperCase();
  const rows = await ctx.tx`select * from ship_handoffs where shop_business_id = ${ctx.biz} and code = ${code} and state = 'sent' order by id for update`;
  if (!rows.length) throw new Error('Nothing waiting under ' + (code || 'that code') + '. It may be received already.');
  const want = new Map((Array.isArray(p.lines) ? p.lines : []).map((l) => [int(l.id), l]));
  const lines = [];
  for (const r of rows) {
    const l = want.get(Number(r.id));
    if (!l) throw new Error('Every line of ' + code + ' is received together. Count each line.');
    let sku = str(l.sku); const q = int(l.qty);
    if (q < 0) throw new Error(r.name + ': a count from 0.');
    if (q > r.qty) throw new Error(r.name + ': counted ' + q + ' but only ' + r.qty + ' were sent. Count again.');
    if (q > 0 && !sku) throw new Error('Which of our products is ' + r.name + '? Choose it first.');
    if (q > 0) {
      const pr = (await ctx.tx`select sku from products where business_id = ${ctx.biz} and lower(sku) = lower(${sku}) limit 1`)[0];
      if (!pr) throw new Error(sku + ' is not one of our products.');
      sku = pr.sku;   // as the shop writes it
    }
    lines.push({ r, sku, q });
  }
  const recv = lines.filter((x) => x.q > 0);
  if (recv.length) {
    const from = rows[0].from_name || 'Benndar Express';
    await erpReceiveShipment(ctx, { from: 'other', reference: code + ' ' + from, supplier: '', notes: 'From ' + from + ' (' + code + ')', lines: recv.map((x) => ({ sku: x.sku, qty: x.q })) });
  }
  const by = await whoName(ctx);
  for (const x of lines) await ctx.tx`update ship_handoffs set state = 'received', sku = ${x.sku}, got_qty = ${x.q}, received_at = now(), received_by = ${by} where id = ${x.r.id}`;
  return { received: recv.reduce((a, x) => a + x.q, 0), short: lines.filter((x) => x.q !== x.r.qty).map((x) => ({ name: x.r.name, sent: x.r.qty, got: x.q })), ...(await erpShipShopIncoming(ctx)) };
}

export const HANDLERS = { erpShipToShop, erpShipSends, erpShipShopIncoming, erpShipShopReceive };
