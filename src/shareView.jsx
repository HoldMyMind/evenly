import { useState } from "react";
import { Copy, Check, Code2, Eye, MapPin, CalendarDays, ChevronDown, Download, ExternalLink } from "lucide-react";
import { settle, splitShares } from "./settle.js";
import { buildPayment, saveQr } from "./pay.js";
import { fmtMoney, tr } from "./i18n.js";
import { fmtDate, fmtRange, textOn, cleanHtml } from "./ui.jsx";
import { KOFI_URL, MOMO_URL } from "./components.jsx";

export function ShareModal({ T, url, onClose, onPreview }) {
  const [copied, setCopied] = useState("");
  const embed = `<iframe src="${url}" width="100%" height="640" style="border:0;border-radius:16px" title="Evenly bill"></iframe>`;
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    setCopied(key); setTimeout(() => setCopied(""), 1800);
  };
  const isLocal = location.protocol === "file:";
  return <div className="space-y-3 text-sm">
    <p className="leading-relaxed text-muted">{T("Anyone with this link can view the bill, see who paid each expense, and tap their own name to scan a QR code. Payment status is hidden.", "Ai có link này đều xem được hóa đơn, biết ai đã trả từng khoản và bấm tên mình để quét mã QR. Trạng thái đã trả/chưa trả sẽ được ẩn.")}</p>
    {isLocal && <p className="diff-warn">{T("You're opening a local file. Host Evenly online so friends can open this link from any device.", "Bạn đang mở file local trên máy. Khi đưa web lên mạng (Vercel/Cloudflare), bạn bè mới mở link này trên điện thoại được.")}</p>}
    <div className="space-y-1.5">
      <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Share link", "Link chia sẻ")}</span>
      <div className="flex gap-2">
        <input readOnly className="field flex-1 text-xs" value={url} onFocus={e => e.target.select()} />
        <button type="button" className="btn flex flex-none items-center gap-1.5" onClick={() => copy(url, "link")}>{copied === "link" ? <Check size={15} /> : <Copy size={15} />}{copied === "link" ? T("Copied", "Đã chép") : T("Copy", "Chép")}</button>
      </div>
    </div>
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted"><Code2 size={13} />{T("Embed code (iframe)", "Mã nhúng (iframe)")}</span>
      <div className="flex gap-2">
        <input readOnly className="field flex-1 text-xs" value={embed} onFocus={e => e.target.select()} />
        <button type="button" className="btn flex flex-none items-center gap-1.5" onClick={() => copy(embed, "embed")}>{copied === "embed" ? <Check size={15} /> : <Copy size={15} />}{copied === "embed" ? T("Copied", "Đã chép") : T("Copy", "Chép")}</button>
      </div>
    </div>
    <div className="flex gap-2 border-t border-line pt-3">
      <button type="button" className="btn-ghost flex-1 gap-1.5" onClick={onPreview}><Eye size={16} />{T("Preview view", "Xem thử")}</button>
      <button type="button" className="btn flex-1" onClick={onClose}>{T("Done", "Xong")}</button>
    </div>
  </div>;
}

export function ShareView({ data, onExit }) {
  const lang = data.lang || "en";
  const T = (en, vi) => tr(lang, en, vi);
  const bill = data.b;
  const who = Object.fromEntries(bill.members.map(m => [m.id, m.name]));
  const money = (v, c) => fmtMoney(v, c, lang);
  const [openPayer, setOpenPayer] = useState(null);
  const curs = [...new Set(bill.expenses.map(x => x.cur || "VND"))];

  return <div className="min-h-screen px-4 py-6 text-ink">
    <div className="enter mx-auto max-w-xl space-y-4">
      <div className="sh-bar flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2"><span className="logo-mark h-6 w-6" aria-hidden="true" /><span className="font-medium text-muted">{T("Read-only bill · Shared via Evenly", "Chỉ xem · Chia sẻ từ Evenly")}</span></div>
        <button type="button" className="inline-flex items-center gap-1 rounded-full bg-soft px-3 py-1 font-semibold text-accent hover:brightness-95" onClick={onExit}>{T("Open Evenly", "Mở Evenly")}</button>
      </div>

      <header className="space-y-2 px-1">
        <h1 className="text-3xl font-bold">{bill.name}</h1>
        {bill.date && <p className="flex items-center gap-1.5 text-sm text-muted"><CalendarDays size={15} />{fmtRange(bill.date, lang)}</p>}
        {!!bill.tags?.length && <div className="flex flex-wrap gap-1.5">{bill.tags.map(t => <span key={t.id} className="rounded-full px-3 py-0.5 text-xs font-medium" style={{ background: t.color, color: textOn(t.color) }}>{t.name}</span>)}</div>}
      </header>

      <section className="sh-card space-y-3 rounded-3xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{T("Expenses", "Chi tiết các khoản chi")}</h2>
        {!bill.expenses.length && <p className="text-sm text-muted">{T("No expenses yet.", "Chưa có khoản chi nào.")}</p>}
        {bill.expenses.map(x => {
          const c = x.cur || "VND", map = splitShares(x);
          return <div key={x.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold">{x.name}</p>
                {(x.date || x.place) && <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {x.date && <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-xs text-muted"><CalendarDays size={11} />{fmtDate(x.date, lang)}</span>}
                  {x.place && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.place)}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-xs text-accent hover:underline"><MapPin size={11} /><span className="truncate">{x.place}</span></a>}
                </div>}
                <p className="mt-1 text-xs text-muted"><b className="text-ink">{who[x.payer]}</b> {T("paid · split between", "đã trả · chia cho")} {Object.keys(map).map(id => who[id]).join(", ")}</p>
              </div>
              <span className="font-semibold tabular-nums">{money(x.amount, c)}</span>
            </div>
            {(x.items?.length > 0 || x.custom) && <div className="mt-2 space-y-1 rounded-2xl bg-bg p-2.5 text-xs">
              {x.items?.length > 0 ? x.items.map(it => <div key={it.id} className="flex justify-between gap-2"><span className="text-muted"><b className="text-ink">{it.name}</b> ({(it.shares || []).map(id => who[id]).join(", ")})</span><span className="tabular-nums">{money(it.amount, c)}</span></div>)
                : Object.entries(map).map(([id, v]) => <div key={id} className="flex justify-between gap-2"><span className="text-muted">{who[id]}</span><span className="tabular-nums">{money(v, c)}</span></div>)}
            </div>}
          </div>;
        })}
      </section>

      {curs.map(c => {
        const items = bill.expenses.filter(x => (x.cur || "VND") === c), pays = settle(bill.members, items);
        const byPayer = {};
        pays.forEach(p => { (byPayer[p.from] ||= []).push(p); });
        return <section key={c} className="sh-card space-y-3 rounded-3xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{T("Tap your name to pay", "Chọn tên của bạn để thanh toán")} ({c})</h2>
            <span className="text-xs text-muted">{T("Total", "Tổng")}: {money(items.reduce((a, x) => a + x.amount, 0), c)}</span>
          </div>
          {!Object.keys(byPayer).length && <p className="text-sm text-muted">{T("Nothing to settle.", "Không có khoản nào cần trả.")}</p>}
          <div className="space-y-2">
            {Object.entries(byPayer).map(([fromId, list]) => {
              const key = `${c}:${fromId}`, isOpen = openPayer === key;
              return <div key={key} className={`sh-payer ${isOpen ? "on" : ""}`}>
                <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpenPayer(isOpen ? null : key)}>
                  <span className="font-semibold">{who[fromId]}</span>
                  <span className="flex items-center gap-1.5 text-sm text-accent">{T("View & scan QR", "Xem & quét QR")}<ChevronDown size={16} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} /></span>
                </button>
                {isOpen && <div className="pop mt-3 space-y-3 border-t border-line pt-3">
                  {list.map(p => {
                    const acc = bill.accounts?.[p.to];
                    const pay = buildPayment(acc, p.amount, c, `${who[p.from]} tra ${who[p.to]}`);
                    return <div key={p.to} className="space-y-2 text-sm">
                      <p className="flex items-center justify-between"><span>{T("Pay to", "Chuyển cho")} <b>{who[p.to]}</b></span><b className="tabular-nums text-accent">{money(p.amount, c)}</b></p>
                      {pay ? <>
                        <img src={pay.src} alt="QR" className="qr-img" />
                        {pay.link && <a href={pay.link} target="_blank" rel="noopener noreferrer" className="qr-link-btn"><ExternalLink size={14} />{T("Open payment link", "Mở link thanh toán")}</a>}
                        <button type="button" className="btn flex w-full items-center justify-center gap-2" onClick={() => saveQr(pay.src, pay.dl)}><Download size={16} />{T("Download QR", "Tải mã QR")}</button>
                      </> : <p className="rounded-xl bg-soft/60 px-3 py-2 text-xs text-muted">{T("No QR account attached for this recipient — please contact the person who shared this link.", "Người nhận chưa gắn tài khoản QR — vui lòng liên hệ người đã chia sẻ link.")}</p>}
                    </div>;
                  })}
                </div>}
              </div>;
            })}
          </div>
        </section>;
      })}

      {bill.notes && bill.notes.replace(/<[^>]+>/g, "").trim() && <section className="sh-card space-y-2 rounded-3xl border border-line bg-surface p-4">
        <h2 className="font-semibold">{T("Notes", "Ghi chú")}</h2>
        <div className="rn-ed !min-h-0 text-sm" dangerouslySetInnerHTML={{ __html: cleanHtml(bill.notes) }} />
      </section>}

      <p className="px-2 text-center text-xs leading-relaxed text-muted">{T("Payment status is not shown on this link. If you paid the wrong amount, please contact the person who shared this link.", "Trạng thái đã trả/chưa trả không hiển thị trên link này. Nếu chuyển nhầm số tiền, vui lòng liên hệ người đã chia sẻ link.")}</p>
      <p className="pb-6 text-center text-xs text-muted">{T("Free forever · ", "Miễn phí · ")}<a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">Ko-fi</a> · <a href={MOMO_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:underline">MoMo</a></p>
    </div>
  </div>;
}
