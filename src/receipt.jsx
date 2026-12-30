import { useState } from "react";
import { ImageDown, Printer, Share2 } from "lucide-react";
import { settle, splitShares } from "./settle.js";
import { fmtMoney, digits } from "./i18n.js";
import { fmtRange } from "./ui.jsx";

// Compute subtotal, tax/VAT, tip, grand total, per-person breakdown & transfers (all cleanly rounded!)
function computeReceipt(bill, cur, taxPct, tipPct) {
  const expenses = (bill.expenses || []).filter(x => (x.cur || "VND") === cur);
  const subtotal = expenses.reduce((a, x) => a + Math.round(x.amount), 0);
  const mult = 1 + (taxPct || 0) / 100 + (tipPct || 0) / 100;
  const tax = Math.round(subtotal * (taxPct || 0) / 100);
  const tip = Math.round(subtotal * (tipPct || 0) / 100);
  const grandTotal = subtotal + tax + tip;

  const adjusted = expenses.map(x => {
    const newAmt = Math.round(x.amount * mult);
    let custom = null;
    if (x.custom) {
      const entries = Object.entries(splitShares(x));
      custom = {};
      let sum = 0;
      entries.forEach(([id, v], i) => {
        const share = i === entries.length - 1 ? Math.max(0, newAmt - sum) : Math.round(v * mult);
        custom[id] = share;
        sum += share;
      });
    }
    return { ...x, amount: newAmt, ...(custom ? { custom } : {}) };
  });

  // Per-person owed total
  const perPerson = {};
  (bill.members || []).forEach(m => { perPerson[m.id] = 0; });
  adjusted.forEach(x => {
    const map = splitShares(x);
    Object.entries(map).forEach(([id, v]) => { perPerson[id] = (perPerson[id] || 0) + v; });
  });

  const transfers = settle(bill.members || [], adjusted);
  return { expenses, subtotal, tax, tip, grandTotal, perPerson, transfers };
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

async function renderReceiptBlob({ bill, cur, taxPct, tipPct, lang, T, data }) {
  const who = Object.fromEntries((bill.members || []).map(m => [m.id, m.name]));
  const money = v => fmtMoney(v, cur, lang);
  const W = 760, PAD = 48, INNER = W - PAD * 2;
  const dpr = 2;

  // Measure height first
  const tmp = document.createElement("canvas").getContext("2d");
  tmp.font = "600 18px system-ui,sans-serif";
  let H = 170; // header
  data.expenses.forEach(x => {
    H += 26 + 22;
    if (x.place) H += 18;
    H += 14;
  });
  H += 26; // divider + subtotal
  if (taxPct > 0) H += 26;
  if (tipPct > 0) H += 26;
  H += 44; // grand total
  const activePeople = Object.entries(data.perPerson).filter(([, v]) => v > 0);
  if (activePeople.length) H += 44 + activePeople.length * 26;
  if (data.transfers.length) H += 44 + data.transfers.length * 28;
  H += 78; // footer

  const cv = document.createElement("canvas");
  cv.width = W * dpr;
  cv.height = H * dpr;
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  // Soft outer backdrop & crisp white paper receipt
  ctx.fillStyle = "#f2f4f2";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 28);
  ctx.fill();
  ctx.strokeStyle = "#e3e8e4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let y = 62;
  const drawDashed = () => {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "#d4dcd6";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
    ctx.restore();
    y += 24;
  };

  // Header
  ctx.fillStyle = "#19a24a";
  ctx.font = "700 13px system-ui,sans-serif";
  ctx.fillText("EVENLY · " + T("Receipt summary", "HÓA ĐƠN TỔNG HỢP").toUpperCase(), PAD, y);
  y += 30;
  ctx.fillStyle = "#17211a";
  ctx.font = "700 28px system-ui,sans-serif";
  const title = wrapText(ctx, bill.name, INNER)[0] || bill.name;
  ctx.fillText(title, PAD, y);
  y += 26;
  if (bill.date) {
    ctx.fillStyle = "#667269";
    ctx.font = "500 14px system-ui,sans-serif";
    ctx.fillText(fmtRange(bill.date, lang), PAD, y);
    y += 20;
  }
  y += 8;
  drawDashed();

  // Expenses list
  data.expenses.forEach(x => {
    ctx.fillStyle = "#17211a";
    ctx.font = "600 16px system-ui,sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(x.name, PAD, y);
    ctx.textAlign = "right";
    ctx.fillText(money(x.amount), W - PAD, y);
    ctx.textAlign = "left";
    y += 20;
    if (x.place) {
      ctx.fillStyle = "#19a24a";
      ctx.font = "500 12px system-ui,sans-serif";
      ctx.fillText(x.place, PAD, y);
      y += 18;
    }
    const shareNames = Object.keys(splitShares(x)).map(id => who[id]).join(", ");
    ctx.fillStyle = "#667269";
    ctx.font = "400 12.5px system-ui,sans-serif";
    ctx.fillText(`${who[x.payer]} ${T("paid for", "trả cho")} ${shareNames}`, PAD, y);
    y += 26;
  });

  drawDashed();

  // Totals
  const row = (lbl, val, bold = false, accent = false) => {
    ctx.fillStyle = accent ? "#19a24a" : bold ? "#17211a" : "#667269";
    ctx.font = `${bold ? "700" : "500"} ${bold ? 20 : 15}px system-ui,sans-serif`;
    ctx.textAlign = "left"; ctx.fillText(lbl, PAD, y);
    ctx.textAlign = "right"; ctx.fillText(val, W - PAD, y);
    ctx.textAlign = "left";
    y += bold ? 34 : 25;
  };
  row(T("Subtotal", "Tạm tính"), money(data.subtotal));
  if (taxPct > 0) row(`${T("Tax", "Thuế VAT")} (${taxPct}%)`, money(data.tax));
  if (tipPct > 0) row(`${T("Tip", "Tiền boa")} (${tipPct}%)`, money(data.tip));
  row(T("Grand total", "Tổng cộng"), money(data.grandTotal), true, true);

  if (activePeople.length) {
    drawDashed();
    ctx.fillStyle = "#667269";
    ctx.font = "700 12px system-ui,sans-serif";
    ctx.fillText(T("Per person", "MỖI NGƯỜI").toUpperCase(), PAD, y);
    y += 22;
    activePeople.forEach(([id, v]) => {
      row(who[id], money(v));
    });
  }

  if (data.transfers.length) {
    drawDashed();
    ctx.fillStyle = "#667269";
    ctx.font = "700 12px system-ui,sans-serif";
    ctx.fillText(T("Settlement", "CẦN CHUYỂN KHOẢN").toUpperCase(), PAD, y);
    y += 24;
    data.transfers.forEach(p => {
      row(`${who[p.from]} → ${who[p.to]}`, money(p.amount), false, false);
    });
  }

  // Footer
  y = H - 48;
  ctx.fillStyle = "#9aa49c";
  ctx.font = "500 12px system-ui,sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(T("Shared with Evenly", "Tạo bởi Evenly") + ` · ${cur}`, W / 2, y);

  return new Promise(res => cv.toBlob(res, "image/png"));
}

export function ReceiptModal({ bill, cur, lang, T }) {
  const [taxPct, setTaxPct] = useState(0);
  const [tipPct, setTipPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const who = Object.fromEntries((bill.members || []).map(m => [m.id, m.name]));
  const money = v => fmtMoney(v, cur, lang);
  const data = computeReceipt(bill, cur, taxPct, tipPct);
  const activePeople = Object.entries(data.perPerson).filter(([, v]) => v > 0);
  const fname = `${(bill.name || "receipt").replace(/[\\/:*?"<>|]/g, "-")}-${cur}.png`;

  const handleSaveImg = async share => {
    setBusy(true);
    try {
      const blob = await renderReceiptBlob({ bill, cur, taxPct, tipPct, lang, T, data });
      if (!blob) return;
      if (share && navigator.canShare) {
        const file = new File([blob], fname, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: bill.name });
          return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fname;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    } finally { setBusy(false); }
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=720,height=880");
    if (!win) { window.print(); return; }
    const esc = s => String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const expRows = data.expenses.map(x => `
      <div class="row">
        <div>
          <div class="nm">${esc(x.name)}</div>
          ${x.place ? `<div class="pl">${esc(x.place)}</div>` : ""}
          <div class="sub">${esc(who[x.payer])} ${esc(T("paid for", "trả cho"))} ${esc(Object.keys(splitShares(x)).map(id => who[id]).join(", "))}</div>
        </div>
        <div class="am">${esc(money(x.amount))}</div>
      </div>`).join("");
    const pplRows = activePeople.map(([id, v]) => `<div class="kv"><span>${esc(who[id])}</span><b>${esc(money(v))}</b></div>`).join("");
    const trRows = data.transfers.map(p => `<div class="kv"><span>${esc(who[p.from])} → ${esc(who[p.to])}</span><b>${esc(money(p.amount))}</b></div>`).join("");
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(bill.name)}</title><style>
      body{font-family:system-ui,sans-serif;background:#f4f6f4;padding:32px;color:#17211a;margin:0}
      .paper{max-width:560px;margin:0 auto;background:#fff;border-radius:20px;padding:32px;border:1px solid #e2e8e3}
      .eyebrow{color:#19a24a;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
      h1{margin:8px 0 4px;font-size:26px}
      .dt{color:#667269;font-size:13px;margin-bottom:16px}
      hr{border:0;border-top:1.5px dashed #d3dcd5;margin:18px 0}
      .row{display:flex;justify-content:space-between;gap:12px;margin:10px 0}
      .nm{font-weight:600;font-size:15px}
      .pl{color:#19a24a;font-size:12px;margin-top:2px}
      .sub{color:#667269;font-size:12px;margin-top:2px}
      .am{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
      .kv{display:flex;justify-content:space-between;margin:6px 0;font-size:14px}
      .kv.tot{font-size:18px;font-weight:700;color:#19a24a;margin-top:10px}
      .sec{font-size:11px;font-weight:700;letter-spacing:.06em;color:#667269;text-transform:uppercase;margin-bottom:8px}
      .ft{text-align:center;color:#929c94;font-size:12px;margin-top:24px}
      @media print{body{background:#fff;padding:0}.paper{border:0;border-radius:0;padding:12px}}
    </style></head><body><div class="paper">
      <div class="eyebrow">Evenly · ${esc(T("Receipt summary", "Hóa đơn tổng hợp"))}</div>
      <h1>${esc(bill.name)}</h1>
      ${bill.date ? `<div class="dt">${esc(fmtRange(bill.date, lang))}</div>` : ""}
      <hr>${expRows}<hr>
      <div class="kv"><span>${esc(T("Subtotal", "Tạm tính"))}</span><span>${esc(money(data.subtotal))}</span></div>
      ${taxPct > 0 ? `<div class="kv"><span>${esc(T("Tax", "Thuế VAT"))} (${taxPct}%)</span><span>${esc(money(data.tax))}</span></div>` : ""}
      ${tipPct > 0 ? `<div class="kv"><span>${esc(T("Tip", "Tiền boa"))} (${tipPct}%)</span><span>${esc(money(data.tip))}</span></div>` : ""}
      <div class="kv tot"><span>${esc(T("Grand total", "Tổng cộng"))}</span><span>${esc(money(data.grandTotal))}</span></div>
      ${pplRows ? `<hr><div class="sec">${esc(T("Per person", "Mỗi người"))}</div>${pplRows}` : ""}
      ${trRows ? `<hr><div class="sec">${esc(T("Settlement", "Cần chuyển khoản"))}</div>${trRows}` : ""}
      <div class="ft">${esc(T("Shared with Evenly", "Tạo bởi Evenly"))} · ${esc(cur)}</div>
    </div><script>window.onload=()=>{window.print()}</script></body></html>`);
    win.document.close();
  };

  return <div className="space-y-4 text-sm">
    <div className="grid grid-cols-2 gap-2.5">
      <label className="space-y-1">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Tax / VAT (%)", "Thuế VAT (%)")}</span>
        <input type="number" min="0" max="50" step="0.5" className="field !py-2 tabular-nums" value={taxPct} onChange={e => setTaxPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} />
      </label>
      <label className="space-y-1">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Tip (%)", "Tiền boa (%)")}</span>
        <input type="number" min="0" max="50" step="0.5" className="field !py-2 tabular-nums" value={tipPct} onChange={e => setTipPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} />
      </label>
    </div>

    <div className="receipt-paper space-y-3 rounded-2xl border border-line bg-bg p-4">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-accent">Evenly · {T("Receipt summary", "Hóa đơn tổng hợp")}</p>
        <h3 className="mt-1 text-xl font-bold">{bill.name}</h3>
        {bill.date && <p className="text-xs text-muted">{fmtRange(bill.date, lang)}</p>}
      </div>
      <div className="space-y-2 border-y border-dashed border-line py-3">
        {data.expenses.map(x => <div key={x.id} className="flex items-start justify-between gap-2 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{x.name}</p>
            {x.place && <p className="text-accent">{x.place}</p>}
            <p className="text-muted">{who[x.payer]} {T("paid for", "trả cho")} {Object.keys(splitShares(x)).map(id => who[id]).join(", ")}</p>
          </div>
          <span className="font-semibold tabular-nums">{money(x.amount)}</span>
        </div>)}
      </div>
      <div className="space-y-1 text-xs">
        <div className="flex justify-between text-muted"><span>{T("Subtotal", "Tạm tính")}</span><span className="tabular-nums">{money(data.subtotal)}</span></div>
        {taxPct > 0 && <div className="flex justify-between text-muted"><span>{T("Tax", "Thuế VAT")} ({taxPct}%)</span><span className="tabular-nums">{money(data.tax)}</span></div>}
        {tipPct > 0 && <div className="flex justify-between text-muted"><span>{T("Tip", "Tiền boa")} ({tipPct}%)</span><span className="tabular-nums">{money(data.tip)}</span></div>}
        <div className="flex justify-between pt-1 text-base font-bold text-accent"><span>{T("Grand total", "Tổng cộng")}</span><span className="tabular-nums">{money(data.grandTotal)}</span></div>
      </div>
      {activePeople.length > 0 && <div className="space-y-1 border-t border-dashed border-line pt-3 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{T("Per person", "Mỗi người")}</p>
        {activePeople.map(([id, v]) => <div key={id} className="flex justify-between"><span>{who[id]}</span><b className="tabular-nums">{money(v)}</b></div>)}
      </div>}
      {data.transfers.length > 0 && <div className="space-y-1 border-t border-dashed border-line pt-3 text-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{T("Settlement", "Cần chuyển khoản")}</p>
        {data.transfers.map(p => <div key={p.from + p.to} className="flex justify-between"><span>{who[p.from]} → {who[p.to]}</span><b className="tabular-nums">{money(p.amount)}</b></div>)}
      </div>}
    </div>

    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy} className="btn flex flex-1 items-center justify-center gap-1.5" onClick={() => handleSaveImg(false)}><ImageDown size={16} />{T("Save as image", "Lưu ảnh PNG")}</button>
      {typeof navigator !== "undefined" && navigator.share && <button type="button" disabled={busy} className="btn-ghost gap-1.5" onClick={() => handleSaveImg(true)}><Share2 size={15} />{T("Share image", "Gửi ảnh")}</button>}
      <button type="button" className="btn-ghost flex-1 gap-1.5" onClick={handlePrint}><Printer size={16} />{T("Save PDF / Print", "Lưu PDF / In")}</button>
    </div>
  </div>;
}
