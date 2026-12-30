// URL-hash share encoder/decoder (zero backend).
// IMPORTANT: Never include `paid` status in shared links — friends should not see who paid or hasn't.
const b64u = bytes => {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = str => {
  const b = str.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b + "=".repeat((4 - b.length % 4) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const pipe = async (bytes, stream) => {
  const w = stream.writable.getWriter();
  w.write(bytes); w.close();
  const chunks = [], r = stream.readable.getReader();
  while (true) { const { value, done } = await r.read(); if (done) break; chunks.push(value); }
  const len = chunks.reduce((a, c) => a + c.length, 0), out = new Uint8Array(len);
  let off = 0; for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
};

export async function encodeShare(bill, lang, theme) {
  const payload = {
    v: 1, lang, theme,
    b: {
      name: bill.name,
      date: bill.date || "",
      tags: bill.tags || [],
      members: bill.members || [],
      expenses: bill.expenses || [],
      accounts: bill.accounts || {},
      notes: bill.notes || "",
      // Intentionally omit `paid` so shared viewers never see payment status!
    },
  };
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream !== "undefined") {
    try { return "z:" + b64u(await pipe(raw, new CompressionStream("deflate-raw"))); } catch {}
  }
  return "r:" + b64u(raw);
}

export async function decodeShare(hash) {
  const m = String(hash || "").match(/share=(z:|r:)?([A-Za-z0-9\-_]+)/);
  if (!m) return null;
  try {
    const bytes = unb64u(m[2]);
    const raw = m[1] === "z:" && typeof DecompressionStream !== "undefined"
      ? await pipe(bytes, new DecompressionStream("deflate-raw"))
      : bytes;
    const d = JSON.parse(new TextDecoder().decode(raw));
    if (!d?.b || !Array.isArray(d.b.members) || !Array.isArray(d.b.expenses)) return null;
    return d;
  } catch { return null; }
}
