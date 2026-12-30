import { useState, useRef, useEffect } from "react";
import {
  CalendarDays, ChevronLeft, ChevronRight, ChevronDown, Check, MapPin, Loader2,
  Bold, Italic, Underline, Strikethrough, List, ListOrdered, RemoveFormatting, Lock,
} from "lucide-react";
import { localeOf, tr } from "./i18n.js";

const COLORS = ["#19a24a","#14b8a6","#0ea5e9","#3b82f6","#6366f1","#a855f7","#ec4899","#ef4444","#f97316","#eab308","#84cc16","#64748b"];

export const THEMES = [
  { id: "evenly", label: "Evenly", bg: "#f8faf8", card: "#ffffff", accent: "#19a24a" },
  { id: "ocean", label: "Ocean", bg: "#f8faf8", card: "#ffffff", accent: "#0369a1" },
  { id: "violet", label: "Violet", bg: "#f8faf8", card: "#ffffff", accent: "#6d28d9" },
  { id: "rose", label: "Rose", bg: "#f8faf8", card: "#ffffff", accent: "#be123c" },
  { id: "midnight", label: "Midnight", bg: "#0f1115", card: "#181b21", accent: "#19a24a" },
  { id: "pearl", label: "Pearl", locked: true, bg: "radial-gradient(circle at 22% 18%,#f4d7a1,transparent 58%),radial-gradient(circle at 82% 84%,#f1cac4,transparent 58%),linear-gradient(135deg,#fffdf9,#ede0ca)", card: "#fffdf8", accent: "linear-gradient(135deg,#d4a04c,#a96f24)" },
  { id: "obsidian", label: "Obsidian", locked: true, bg: "radial-gradient(circle at 20% 20%,rgba(139,92,246,.72),transparent 58%),radial-gradient(circle at 85% 82%,rgba(45,212,191,.52),transparent 58%),linear-gradient(135deg,#14172b,#05060b)", card: "#0f1220", accent: "linear-gradient(135deg,#a78bfa,#2dd4bf)" },
];

export const textOn = h => {
  const n = parseInt(String(h).slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150 ? "#17211a" : "#fff";
};

function Pop({ trigger, children, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const out = e => (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", out);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", out); };
  }, [open]);
  return <span ref={ref} className="relative inline-flex">
    <button type="button" aria-label={label} aria-expanded={open} className="transition-transform duration-150 active:scale-95" onClick={() => setOpen(!open)}>{trigger}</button>
    {open && <div className="pop absolute left-0 top-full z-40 mt-2 rounded-3xl border border-line bg-surface p-3 shadow-xl">{children(() => setOpen(false))}</div>}
  </span>;
}

export function Select({ value, onChange, options, label, className = "" }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const ref = useRef(null);
  const items = options.map(o => typeof o === "object" ? o : { value: o, label: o });
  const current = items.find(o => o.value === value);
  useEffect(() => {
    if (!open) return;
    const out = e => (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", out);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", out); };
  }, [open]);
  const toggle = () => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setUp(window.innerHeight - r.bottom < 220 && r.top > 220);
    }
    setOpen(!open);
  };
  return <div ref={ref} className={`relative ${className || "w-full"}`}>
    <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={toggle} className={`field flex items-center justify-between gap-2 text-left text-sm ${open ? "!border-accent shadow-[0_0_0_3px_var(--soft)]" : ""}`}>
      <span className="truncate">{current ? current.label : value}</span>
      <ChevronDown size={16} className={`flex-none text-muted transition-transform duration-200 ${open ? "rotate-180 text-accent" : ""}`} />
    </button>
    {open && <div role="listbox" className={`dd-menu absolute left-0 right-0 z-50 max-h-60 overflow-y-auto ${up ? "pop-up bottom-full mb-2" : "pop top-full mt-2"}`}>
      {items.map(o => <button type="button" role="option" aria-selected={o.value === value} key={o.value} onClick={() => { onChange(o.value); setOpen(false); }} className={`dd-item ${o.value === value ? "on" : ""}`}>
        <span className="truncate">{o.label}</span>
        {o.value === value && <Check size={15} className="flex-none" />}
      </button>)}
    </div>}
  </div>;
}

// All 7 themes laid out identically — no flashy "PRO" label or separate row.
// Locked supporter themes simply show a subtle lock icon and trigger the calm Donate modal.
export const ThemePick = ({ value, onChange, onLocked, unlocked = false }) => <div className="grid grid-cols-4 gap-2">
  {THEMES.map(t => {
    const isLocked = t.locked && !unlocked;
    const on = value === t.id;
    return <button type="button" key={t.id} aria-pressed={on} onClick={() => isLocked ? onLocked?.(t) : onChange(t.id)} className={`theme-card ${on ? "on" : ""} ${isLocked ? "opacity-85" : ""}`}>
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-black/10" style={{ background: t.bg }}>
        <span className="h-4 w-4 rounded-full shadow-sm" style={{ background: t.accent }} />
        {on && !isLocked && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-accent text-on shadow"><Check size={10} strokeWidth={3} /></span>}
        {isLocked && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm"><Lock size={9} strokeWidth={2.5} /></span>}
      </span>
      <span className="truncate">{t.label}</span>
    </button>;
  })}
</div>;

export const cleanHtml = html => {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed").forEach(el => el.remove());
  doc.querySelectorAll("*").forEach(el => {
    [...el.attributes].forEach(a => {
      if (/^on/i.test(a.name) || (a.name === "href" && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    });
  });
  return doc.body.innerHTML;
};

const toEditorHtml = val => {
  if (!val) return "";
  if (/<[a-z][\s\S]*>/i.test(val)) return cleanHtml(val);
  return val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
};

export function RichNotes({ value, onChange, disabled, placeholder, lang }) {
  const ref = useRef(null), last = useRef(""), [fmt, setFmt] = useState({});
  const syncFmt = () => {
    try {
      setFmt({
        b: document.queryCommandState("bold"),
        i: document.queryCommandState("italic"),
        u: document.queryCommandState("underline"),
        s: document.queryCommandState("strikeThrough"),
        ul: document.queryCommandState("insertUnorderedList"),
        ol: document.queryCommandState("insertOrderedList"),
      });
    } catch {}
  };
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (value !== last.current) { el.innerHTML = toEditorHtml(value); last.current = value; }
  }, [value]);
  useEffect(() => {
    const onSel = () => { if (document.activeElement === ref.current) syncFmt(); };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);
  const emit = () => {
    const el = ref.current; if (!el) return;
    const isEmpty = !el.textContent.trim() && !el.querySelector("ul,ol");
    const next = isEmpty ? "" : cleanHtml(el.innerHTML);
    last.current = next; onChange(next); syncFmt();
  };
  const cmd = (c, e) => { e?.preventDefault(); if (disabled) return; ref.current?.focus(); document.execCommand(c, false, null); emit(); };
  const onKey = e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "x") { e.preventDefault(); cmd("strikeThrough"); }
  };
  const empty = !value || !toEditorHtml(value).replace(/<[^>]+>/g, "").trim();
  const T = (en, vi) => tr(lang, en, vi);
  const tools = [
    ["bold", "b", Bold, T("Bold (Ctrl+B)", "In đậm (Ctrl+B)")],
    ["italic", "i", Italic, T("Italic (Ctrl+I)", "In nghiêng (Ctrl+I)")],
    ["underline", "u", Underline, T("Underline (Ctrl+U)", "Gạch chân (Ctrl+U)")],
    ["strikeThrough", "s", Strikethrough, T("Strikethrough (Ctrl+Shift+X)", "Gạch ngang (Ctrl+Shift+X)")],
    null,
    ["insertUnorderedList", "ul", List, T("Bullet list", "Danh sách chấm")],
    ["insertOrderedList", "ol", ListOrdered, T("Numbered list", "Danh sách số")],
    ["removeFormat", null, RemoveFormatting, T("Clear formatting", "Xóa định dạng")],
  ];
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="rn-bar" role="toolbar" aria-label={T("Formatting", "Định dạng")}>
      {tools.map((it, idx) => it ? <button key={it[0]} type="button" disabled={disabled} title={it[3]} aria-label={it[3]} aria-pressed={it[1] ? !!fmt[it[1]] : undefined} onMouseDown={e => cmd(it[0], e)} className={`rn-btn ${it[1] && fmt[it[1]] ? "on" : ""}`}>{(() => { const Icon = it[2]; return <Icon size={15} />; })()}</button> : <span key={idx} className="rn-sep" />)}
    </div>
    <div ref={ref} contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={T("Notes", "Ghi chú")} data-placeholder={placeholder} data-empty={empty ? "true" : "false"} className={`rn-ed ${disabled ? "is-off" : ""}`} onInput={emit} onKeyUp={syncFmt} onMouseUp={syncFmt} onKeyDown={onKey} />
  </div>;
}

export function PlacePick({ value, onChange, lang }) {
  const [open, setOpen] = useState(false), [items, setItems] = useState([]), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false);
  const ref = useRef(null), skip = useRef(false);
  useEffect(() => {
    const out = e => (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) && setOpen(false);
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", out);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", out); };
  }, []);
  useEffect(() => {
    if (skip.current) { skip.current = false; return; }
    const q = value.trim();
    if (q.length < 3 || !open) { setItems([]); setLoading(false); setFailed(false); return; }
    const ac = new AbortController();
    setLoading(true); setFailed(false);
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`, { signal: ac.signal });
        if (!res.ok) throw 0;
        const data = await res.json();
        const seen = new Set(), out = [];
        for (const f of data.features || []) {
          const p = f.properties || {};
          const title = p.name || p.street || p.city || "";
          const sub = [p.street && p.street !== title ? p.street : "", p.district || p.suburb, p.city || p.county || p.state, p.country].filter(Boolean).join(", ");
          if (!title) continue;
          const k = (title + "|" + sub).toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          const pick = p.name && p.city && !p.name.toLowerCase().includes(p.city.toLowerCase()) ? `${p.name}, ${p.city}` : title;
          out.push({ key: k, title, sub, pick });
        }
        setItems(out); setLoading(false);
      } catch (e) { if (e.name !== "AbortError") { setItems([]); setLoading(false); setFailed(true); } }
    }, 380);
    return () => { clearTimeout(id); ac.abort(); };
  }, [value, open]);
  const showBox = open && value.trim().length >= 3 && (loading || items.length > 0 || failed);
  return <div ref={ref} className="relative">
    <div className="field flex items-center gap-2 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--soft)]">
      <MapPin size={16} className="flex-none text-muted" />
      <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder={tr(lang, "Place (optional)", "Địa điểm (không bắt buộc)")} value={value} onFocus={() => setOpen(true)} onChange={e => { onChange(e.target.value); setOpen(true); }} />
      {loading && <Loader2 size={15} className="flex-none animate-spin text-muted" />}
      {!loading && value && <button type="button" className="grid h-5 w-5 flex-none place-items-center rounded-full bg-soft text-xs font-bold text-muted hover:text-ink" aria-label={tr(lang, "Clear place", "Xóa địa điểm")} onClick={() => { onChange(""); setItems([]); }}>×</button>}
    </div>
    {showBox && <div className="dd-menu pop absolute left-0 right-0 top-full z-50 mt-2 max-h-60 overflow-y-auto">
      {loading && !items.length && <p className="px-3 py-2 text-xs text-muted">{tr(lang, "Searching places…", "Đang tìm địa điểm…")}</p>}
      {items.map(it => <button type="button" key={it.key} className="dd-item !justify-start" onClick={() => { skip.current = true; onChange(it.pick); setItems([]); setOpen(false); }}>
        <MapPin size={14} className="mt-0.5 flex-none self-start text-accent" />
        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{it.title}</span>{it.sub && <span className="block truncate text-xs font-normal text-muted">{it.sub}</span>}</span>
      </button>)}
      {!loading && !items.length && <p className="px-3 py-2 text-xs text-muted">{tr(lang, "No suggestions — you can still keep your text.", "Chưa có gợi ý — vẫn lưu được tên bạn nhập.")}</p>}
    </div>}
  </div>;
}

export const ColorPick = ({ value, onChange, label, trigger }) => <Pop label={label} trigger={trigger}>{() =>
  <div className="grid w-44 grid-cols-5 gap-2">
    {COLORS.map(c => <button type="button" key={c} aria-label={c} onClick={() => onChange(c)} className={`h-7 w-7 rounded-full transition hover:scale-110 ${c === value ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""}`} style={{ background: c }} />)}
    <label className="h-7 w-7 cursor-pointer overflow-hidden rounded-full" style={{ background: "conic-gradient(red,yellow,lime,cyan,blue,magenta,red)" }}><input type="color" className="opacity-0" value={value} onChange={e => onChange(e.target.value)} aria-label={label} /></label>
  </div>}</Pop>;

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseRange = v => { const [a = "", b = ""] = String(v || "").split(".."); return [a, b || ""]; };
export const fmtDate = (d, lang) => new Date(d + "T00:00").toLocaleDateString(localeOf(lang), { dateStyle: "medium" });
const fmtShort = (d, lang) => new Date(d + "T00:00").toLocaleDateString(localeOf(lang), { day: "numeric", month: "short" });
const daySpan = (a, b) => Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 86400000) + 1;
export const fmtRange = (v, lang) => {
  const [a, b] = parseRange(v);
  if (!a) return tr(lang, "Add date", "Thêm ngày");
  if (!b || b === a) return fmtDate(a, lang);
  return `${fmtShort(a, lang)} – ${fmtDate(b, lang)} (${daySpan(a, b)} ${tr(lang, "days", "ngày")})`;
};

function Month({ value, onPick, onClose, lang, range }) {
  const loc = localeOf(lang), [rStart, rEnd] = parseRange(value), start = rStart ? new Date(rStart + "T00:00") : new Date();
  const [m, setM] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const move = n => setM(new Date(m.getFullYear(), m.getMonth() + n, 1));
  const lead = (m.getDay() + 6) % 7, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), today = iso(new Date());
  const nav = "grid h-8 w-8 place-items-center rounded-full transition-all duration-150 hover:bg-soft active:scale-90";
  const pickDay = d => {
    if (!range) { onPick(d); onClose(); return; }
    if (!rStart || rEnd) { onPick(d); return; }
    if (d === rStart) { onClose(); return; }
    onPick(d < rStart ? `${d}..${rStart}` : `${rStart}..${d}`);
    onClose();
  };
  return <div className="w-64 text-center text-sm">
    <div className="mb-2 flex items-center justify-between"><button type="button" aria-label="Previous month" className={nav} onClick={() => move(-1)}><ChevronLeft size={16} /></button><b className="capitalize">{m.toLocaleDateString(loc, { month: "long", year: "numeric" })}</b><button type="button" aria-label="Next month" className={nav} onClick={() => move(1)}><ChevronRight size={16} /></button></div>
    <div key={`${m.getFullYear()}-${m.getMonth()}`} className="fade grid grid-cols-7 gap-y-1">
      {[0,1,2,3,4,5,6].map(i => <span key={i} className="text-xs text-muted">{new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: "narrow" })}</span>)}
      {Array.from({ length: lead }, (_, i) => <span key={"b" + i} />)}
      {Array.from({ length: days }, (_, i) => {
        const d = iso(new Date(m.getFullYear(), m.getMonth(), i + 1));
        const edge = d === rStart || d === rEnd;
        const mid = range && rStart && rEnd && d > rStart && d < rEnd;
        return <button type="button" key={d} onClick={() => pickDay(d)} className={`mx-auto h-8 w-8 rounded-full transition-all duration-150 hover:scale-105 active:scale-95 ${edge ? "bg-accent text-on" : mid ? "bg-soft font-medium text-ink" : d === today ? "bg-soft font-bold" : "hover:bg-soft"}`}>{i + 1}</button>;
      })}
    </div>
    {range && <p className="mt-2 text-[11px] text-muted">{rStart && !rEnd ? tr(lang, "Pick end date", "Chọn ngày kết thúc") : tr(lang, "Pick 1 day or a date range", "Chọn 1 ngày hoặc khoảng ngày")}</p>}
    <div className="mt-2 flex justify-between text-accent"><button type="button" onClick={() => { onPick(""); onClose(); }}>{tr(lang, "Clear", "Xóa ngày")}</button><button type="button" onClick={() => { onPick(today); onClose(); }}>{tr(lang, "Today", "Hôm nay")}</button></div>
  </div>;
}

export const DatePick = ({ value, onChange, lang, range = false, compact = false }) => <Pop label={tr(lang, "Pick a date", "Chọn ngày")} trigger={
  <span className={compact ? "field flex w-full items-center gap-2 text-sm text-muted" : "flex items-center gap-2 text-sm text-muted"}>
    <CalendarDays size={16} className="flex-none" />
    <span className="truncate">{range ? fmtRange(value, lang) : value ? fmtDate(value, lang) : tr(lang, "Add date", "Thêm ngày")}</span>
  </span>
}>{close => <Month value={value} lang={lang} range={range} onPick={onChange} onClose={close} />}</Pop>;
