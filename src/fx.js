// Live currency exchange rates (free, no API key, CORS-enabled) with localStorage caching.
// Primary: open.er-api.com (supports VND, KRW, THB, SGD, AUD, USD, EUR, GBP, JPY, CNY...)
// Fallback: api.frankfurter.app
const FX_KEY = "evenly_fx";
const TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function readCachedRates() {
  try {
    const d = JSON.parse(localStorage.getItem(FX_KEY));
    if (d?.rates && typeof d.rates.USD === "number") return d;
  } catch {}
  return null;
}

export async function fetchRates(force = false) {
  const cached = readCachedRates();
  if (!force && cached && Date.now() - cached.at < TTL_MS) return cached;

  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD");
    if (!r.ok) throw new Error("er-api failed");
    const j = await r.json();
    if (j?.result === "success" && j?.rates?.USD) {
      const data = { base: "USD", rates: j.rates, at: Date.now(), source: "open.er-api.com" };
      try { localStorage.setItem(FX_KEY, JSON.stringify(data)); } catch {}
      return data;
    }
    throw new Error("bad payload");
  } catch {
    try {
      const r = await fetch("https://api.frankfurter.app/latest?from=USD");
      if (!r.ok) throw new Error("frankfurter failed");
      const j = await r.json();
      if (j?.rates) {
        const data = { base: "USD", rates: { USD: 1, ...j.rates }, at: Date.now(), source: "frankfurter.app" };
        try { localStorage.setItem(FX_KEY, JSON.stringify(data)); } catch {}
        return data;
      }
    } catch {}
  }
  return cached;
}

export function getRate(rates, from, to) {
  if (from === to) return 1;
  if (!rates || typeof rates[from] !== "number" || typeof rates[to] !== "number") return null;
  return rates[to] / rates[from];
}

// Convert a human-readable amount string between currencies without losing precision.
// For 0-decimal currencies (VND, JPY, KRW) rounds cleanly to whole numbers.
export function convertAmountStr(str, from, to, rates, digitsFn) {
  if (from === to) return str;
  const s = String(str ?? "").trim();
  if (!s) return "";
  const rate = getRate(rates, from, to);
  if (!rate) return null;
  const fd = digitsFn(from), td = digitsFn(to);
  const raw = fd ? s.replace(",", ".") : s.replace(/[.,\s]/g, "");
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return s;
  const converted = num * rate;
  if (td === 0) return String(Math.round(converted));
  return converted.toFixed(td).replace(/\.?0+$/, "");
}

export function fmtRate(rate, to, digitsFn) {
  if (!rate) return "";
  const td = digitsFn(to);
  if (td === 0) return Math.round(rate).toLocaleString("en-US");
  return rate >= 10 ? rate.toFixed(2) : rate.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}
