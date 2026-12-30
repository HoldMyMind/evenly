// Fewest transfers: split balances into zero-sum groups, then greedily match within each.
// All amounts are integer minor units (e.g. whole VND, USD cents) — never fractional VND.
function greedy(list) {
  const owe = list.filter(p => p.v < 0).map(p => ({ id: p.id, v: -p.v }));
  const get = list.filter(p => p.v > 0).map(p => ({ ...p }));
  const out = [];
  while (owe.length && get.length) {
    owe.sort((a, b) => b.v - a.v);
    get.sort((a, b) => b.v - a.v);
    const amount = Math.round(Math.min(owe[0].v, get[0].v));
    if (amount > 0) out.push({ from: owe[0].id, to: get[0].id, amount });
    owe[0].v -= amount;
    get[0].v -= amount;
    if (owe[0].v <= 0) owe.shift();
    if (get[0].v <= 0) get.shift();
  }
  return out;
}

export function splitShares(x) {
  const total = Math.round(Number(x.amount) || 0);
  if (x.custom && typeof x.custom === "object") {
    const vals = Object.entries(x.custom)
      .map(([id, v]) => [id, Math.round(Number(v) || 0)])
      .filter(([, v]) => v > 0);
    if (vals.reduce((a, [, v]) => a + v, 0) === total) return Object.fromEntries(vals);
  }
  const n = x.shares?.length || 0;
  const out = {};
  if (!n) return out;
  const base = Math.floor(total / n);
  const extra = total - base * n;
  x.shares.forEach((id, j) => { out[id] = base + (j < extra ? 1 : 0); });
  return out;
}

export function settle(members, expenses) {
  const bal = Object.fromEntries(members.map(m => [m.id, 0]));
  expenses.forEach((x, i) => {
    const total = Math.round(Number(x.amount) || 0);
    bal[x.payer] = (bal[x.payer] || 0) + total;
    if (x.custom && typeof x.custom === "object") {
      const vals = Object.entries(x.custom)
        .map(([id, v]) => [id, Math.round(Number(v) || 0)])
        .filter(([, v]) => v > 0);
      if (vals.reduce((a, [, v]) => a + v, 0) === total) {
        vals.forEach(([id, v]) => { bal[id] = (bal[id] || 0) - v; });
        return;
      }
    }
    const n = x.shares?.length || 0;
    if (!n) return;
    const base = Math.floor(total / n);
    const extra = total - base * n;
    x.shares.forEach((id, j) => {
      bal[id] = (bal[id] || 0) - (base + ((j - (i % n) + n) % n < extra ? 1 : 0));
    });
  });

  const l = Object.entries(bal).map(([id, v]) => ({ id, v: Math.round(v) })).filter(p => p.v);
  const n = l.length;
  if (!n || n > 18) return greedy(l);

  const sum = new Float64Array(1 << n);
  const best = new Int8Array(1 << n);
  for (let m = 1; m < 1 << n; m++) {
    const low = m & -m;
    sum[m] = sum[m ^ low] + l[31 - Math.clz32(low)].v;
    let b = 0;
    for (let t = m; t; t &= t - 1) b = Math.max(b, best[m ^ (t & -t)]);
    best[m] = b + (sum[m] === 0 ? 1 : 0);
  }
  const out = [];
  let group = [];
  let m = (1 << n) - 1;
  while (m) {
    const want = best[m] - (sum[m] === 0 ? 1 : 0);
    let bit = 0;
    for (let t = m; t; t &= t - 1) {
      bit = t & -t;
      if (best[m ^ bit] === want) break;
    }
    group.push(l[31 - Math.clz32(bit)]);
    m ^= bit;
    if (sum[m] === 0) {
      out.push(...greedy(group));
      group = [];
    }
  }
  return out;
}

// Compute every transfer for a bill grouped by currency with a stable key for local "paid" tracking.
export const transferKey = (cur, from, to) => `${cur}:${from}:${to}`;
export function allTransfers(bill) {
  const curs = [...new Set((bill.expenses || []).map(x => x.cur || "VND"))];
  const out = [];
  for (const cur of curs) {
    const items = bill.expenses.filter(x => (x.cur || "VND") === cur);
    for (const p of settle(bill.members || [], items)) {
      out.push({ ...p, cur, key: transferKey(cur, p.from, p.to) });
    }
  }
  return out;
}
