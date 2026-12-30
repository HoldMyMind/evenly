import { useState } from "react";
import { X, Coffee, Upload, ExternalLink, Check, RotateCcw, Wallet } from "lucide-react";
import { Select } from "./ui.jsx";
import { BANKS, buildPayment, resizeQrImage, saveQr } from "./pay.js";

export const KOFI_URL = "https://ko-fi.com/devivyn";
export const MOMO_URL = "https://me.momo.vn/X5IzT1tms2i5FjigIdIMt8";

export function Modal({ title, onClose, wide = false, children }) {
  return <div className="fade fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
    <div role="dialog" aria-label={title} onClick={e => e.stopPropagation()} className={`modal-pop max-h-[88vh] w-full ${wide ? "max-w-lg" : "max-w-sm"} overflow-y-auto rounded-3xl bg-surface p-5 shadow-2xl`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold leading-none">{title}</h2>
        <button type="button" className="x" aria-label="Close" onClick={onClose}><X size={13} strokeWidth={2.6} /></button>
      </div>
      {children}
    </div>
  </div>;
}

export const Card = ({ title, right, children }) => <section className="card-anim space-y-3 rounded-3xl border border-line bg-surface p-4">
  <div className="flex items-center justify-between gap-2">
    <h2 className="font-semibold">{title}</h2>
    {right}
  </div>
  {children}
</section>;

export function DonateModal({ T, theme = null, unlocked = false, onPreview, onUnlock, onApply, onClose }) {
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState("");
  const submit = e => {
    e.preventDefault();
    if (onUnlock?.(key)) { setMsg("ok"); setKey(""); }
    else setMsg("err");
  };
  return <div className="space-y-3.5 text-sm">
    {theme && <div className="flex h-20 items-center justify-center gap-3 rounded-2xl border border-black/15" style={{ background: theme.bg }}>
      <span className="h-8 w-8 rounded-full shadow-md" style={{ background: theme.accent }} />
      <span className="text-base font-bold" style={{ color: theme.id === "obsidian" ? "#eef0f7" : "#201b16" }}>{theme.label}</span>
    </div>}
    <p className="leading-relaxed text-muted">
      {theme
        ? T("This theme is reserved for Evenly supporters. Thank you for helping keep Evenly free!", "Giao diện này dành tặng cho người ủng hộ Evenly. Cảm ơn bạn đã giúp Evenly luôn miễn phí!")
        : T("Thank you for supporting Evenly! If you find this app helpful, consider buying Ivyn a coffee. Supporter keys for Pearl & Obsidian themes are coming soon.", "Cảm ơn bạn đã ủng hộ Evenly! Nếu ứng dụng hữu ích, mời Ivyn một ly cafe nhé. Mã mở khóa theme Pearl & Obsidian sẽ sớm ra mắt.")}
    </p>
    <div className="space-y-2">
      <a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className="kofi-btn"><Coffee size={16} />{T("Support on Ko-fi", "Ủng hộ trên Ko-fi")}</a>
      <a href={MOMO_URL} target="_blank" rel="noopener noreferrer" className="momo-btn"><Wallet size={16} />{T("Send via MoMo", "Chuyển tiền miễn phí qua MoMo")}</a>
    </div>
    {theme && <div className="flex gap-2">
      <button type="button" className="btn-ghost flex-1" onClick={() => { onPreview?.(theme.id); onClose?.(); }}>{T("Preview", "Xem thử")}</button>
      {unlocked && <button type="button" className="btn flex-1" onClick={() => { onApply?.(theme.id); onClose?.(); }}>{T("Apply", "Áp dụng")}</button>}
    </div>}
    {theme && !unlocked && <div className="border-t border-line pt-3">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Supporter key", "Mã mở khóa")}</span>
      {onUnlock ? <>
        <form className="flex gap-2" onSubmit={submit}>
          <input className="field flex-1" value={key} onChange={e => { setKey(e.target.value); setMsg(""); }} placeholder={T("Enter supporter key", "Nhập mã mở khóa")} />
          <button type="submit" className="btn flex-none" disabled={!key.trim()}>{T("Unlock", "Mở khóa")}</button>
        </form>
        {msg === "err" && <p className="mt-1.5 text-xs text-red-600">{T("Invalid key", "Mã không hợp lệ")}</p>}
        {msg === "ok" && <p className="mt-1.5 text-xs font-semibold text-accent">{T("Unlocked! Enjoy your theme.", "Đã mở khóa! Chúc bạn dùng vui nhé.")}</p>}
      </> : <div className="flex gap-2">
        <input className="field flex-1" disabled placeholder={T("Key system coming soon", "Hệ thống key sắp ra mắt")} />
        <button type="button" className="btn flex-none" disabled>{T("Unlock", "Mở khóa")}</button>
      </div>}
    </div>}
  </div>;
}

export function Payment({ T, text, cur, amount, memo, account, onAccount, isPaid, onTogglePaid }) {
  const [show, setShow] = useState(false);
  const isVnd = cur === "VND";
  const mode = account?.mode || (isVnd ? "vietqr" : "link");
  const bank = account?.bank || "970422";
  const no = account?.no || "";
  const name = account?.name || "";
  const link = account?.link || "";
  const pay = buildPayment({ ...account, mode }, amount, cur, memo);
  const tabs = isVnd
    ? [["vietqr", "VietQR"], ["link", T("Link / PayPal", "Link / PayPal")], ["img", T("Upload QR", "Tải ảnh QR")]]
    : [["link", T("Link / PayPal", "Link / PayPal")], ["img", T("Upload QR", "Tải ảnh QR")]];

  return <div className={`border-t border-line pt-2.5 ${isPaid ? "opacity-75" : ""}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p className={`font-medium ${isPaid ? "line-through text-muted" : ""}`}>{text}</p>
        {!isPaid && <button type="button" className="text-xs font-medium text-accent hover:underline" onClick={() => setShow(!show)}>{show ? T("Hide QR code", "Ẩn mã QR") : T("Get QR code", "Tạo mã QR")}</button>}
      </div>
      <button type="button" onClick={onTogglePaid} className={`paid-btn ${isPaid ? "on" : ""}`}>
        {isPaid ? <><Check size={13} strokeWidth={2.8} />{T("Paid", "Đã trả")}</> : T("Mark paid", "Đánh dấu đã trả")}
      </button>
    </div>
    {!isPaid && show && <div className="pop mt-2.5 space-y-2">
      <div className="qr-tabs" role="tablist">
        {tabs.map(([id, lbl]) => <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => onAccount({ ...account, mode: id })} className={`qr-tab ${mode === id ? "on" : ""}`}>{lbl}</button>)}
      </div>
      {mode === "vietqr" && isVnd && <>
        <Select label={T("Bank", "Ngân hàng")} value={bank} onChange={b => onAccount({ ...account, mode: "vietqr", bank: b, no })} options={BANKS.map(([id, lbl]) => ({ value: id, label: lbl }))} />
        <input className="field" placeholder={T("Account number", "Số tài khoản")} value={no} onChange={e => onAccount({ ...account, mode: "vietqr", bank, no: e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 19) })} />
        <input className="field" placeholder={T("Account name (optional)", "Tên chủ TK (không bắt buộc)")} value={name} onChange={e => onAccount({ ...account, mode: "vietqr", bank, name: e.target.value.slice(0, 50) })} />
      </>}
      {mode === "link" && <input className="field" placeholder={T("Payment link (PayPal.me, Wise, Revolut…)", "Link thanh toán (PayPal.me, Wise, Revolut…)")} value={link} onChange={e => onAccount({ ...account, mode: "link", link: e.target.value })} />}
      {mode === "img" && <label className="qr-up"><Upload size={16} />{T("Upload QR image", "Tải ảnh mã QR lên")}<input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { onAccount({ ...account, mode: "img", qrImg: await resizeQrImage(f) }); } catch {} }} /></label>}
      {pay && <>
        <img key={pay.src} src={pay.src} alt="QR" className="qr-img" />
        {pay.link && <a href={pay.link} target="_blank" rel="noopener noreferrer" className="qr-link-btn"><ExternalLink size={14} />{T("Open payment link", "Mở link thanh toán")}</a>}
        <div className="flex gap-2">
          <button type="button" className="btn flex-1" onClick={() => saveQr(pay.src, pay.dl)}>{T("Download QR", "Tải mã QR")}</button>
          {mode === "img" && <button type="button" className="btn-ghost" onClick={() => onAccount({ ...account, qrImg: "" })}><RotateCcw size={14} /></button>}
        </div>
      </>}
    </div>}
  </div>;
}
