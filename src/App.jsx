import { useEffect, useRef, useState } from "react";
import {
  Plus, Search, Upload, Download, Settings, PanelLeft, PanelRight, Ellipsis,
  Tag, Pencil, Trash2, MapPin, BookOpen, FolderUp, RotateCcw, X, CalendarDays,
  Share2, Pin, PinOff, Clock, ReceiptText, Filter, CheckSquare, RefreshCw, Check,
} from "lucide-react";
import "@fontsource/comfortaa/latin-700.css";
import { ColorPick, DatePick, Select, ThemePick, PlacePick, RichNotes, fmtDate, fmtRange, parseRange, textOn } from "./ui.jsx";
import { Modal, Card, DonateModal, Payment } from "./components.jsx";
import { ReceiptModal } from "./receipt.jsx";
import { settle, splitShares, allTransfers, transferKey } from "./settle.js";
import { encodeShare, decodeShare } from "./share.js";
import { ShareModal, ShareView } from "./shareView.jsx";
import { fetchRates, readCachedRates, getRate, convertAmountStr, fmtRate } from "./fx.js";
import { tr, defaultBillTitle, coffeeLabel, digits, fmtMoney, localeOf } from "./i18n.js";

const KEY = "evenly";
const CURS = ["USD", "VND", "EUR", "GBP", "JPY", "KRW", "CNY", "THB", "SGD", "AUD"];
const uid = () => Math.random().toString(36).slice(2, 9);
const blank = name => ({ id: uid(), name, date: "", pinned: false, tags: [], members: [], expenses: [], accounts: {}, paid: {}, notes: "" });
const unique = (base, list) => {
  const used = list.map(b => b.name.toLowerCase());
  let n = base, i = 1;
  while (used.includes(n.toLowerCase())) n = `${base} #${i++}`;
  return n;
};
const fix = b => ({
  ...blank("Untitled"),
  ...b,
  paid: b?.paid && typeof b.paid === "object" ? b.paid : {},
  pinned: !!b?.pinned,
  expenses: (b.expenses || []).map(e => ({ cur: "VND", ...e })),
});
function load() {
  let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!Array.isArray(s?.bills)) s = { bills: [] };
  return { lang: "en", currency: "USD", ...s, theme: !s.theme || s.theme === "emerald" ? "evenly" : s.theme, bills: s.bills.map(fix) };
}
function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const emptyForm = () => ({ name: "", place: "", date: "", amount: "", payer: "", skip: [], cur: null, mode: "equal", custom: {}, items: [] });
const parseAmt = (str, c) => {
  const s = String(str ?? "").trim(); if (!s) return 0;
  const d = digits(c);
  const raw = d ? s.replace(",", ".") : s.replace(/[.,\s]/g, "");
  const n = Math.round(Number(raw) * 10 ** d);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};
const fmtInputAmt = (v, c) => {
  if (!(v > 0)) return "";
  const d = digits(c);
  return d ? String(v / 10 ** d) : String(Math.round(v));
};
const inDateFilter = (val, mode) => {
  const [a] = parseRange(val);
  if (mode === "all") return true;
  if (mode === "none") return !a;
  if (!a) return false;
  const now = new Date(), d = new Date(a + "T00:00");
  if (mode === "month") return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  if (mode === "30d") return (now - d) / 86400000 <= 30 && d <= new Date(now.getTime() + 86400000);
  return true;
};
const ageDays = val => {
  const [a] = parseRange(val);
  if (!a) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const d = new Date(a + "T00:00");
  return Math.max(0, Math.floor((now - d) / 86400000));
};
const monthKey = (val, lang) => {
  const [a] = parseRange(val);
  if (!a) return { k: "9999", l: tr(lang, "No date", "Chưa gắn ngày") };
  const d = new Date(a + "T00:00");
  return { k: a.slice(0, 7), l: d.toLocaleDateString(localeOf(lang), { month: "long", year: "numeric" }) };
};
  // Supporter key validation will be connected to a backend endpoint when launched.

export default function App() {
  const [s, setS] = useState(load);
  const [view, setView] = useState("home"); // "home" | "bill" | "pending"
  const [shared, setShared] = useState(null);
  const [shareUrl, setShareUrl] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [modal, setModal] = useState(s.seen ? null : "guide");
  const [receiptCur, setReceiptCur] = useState("USD");
  const [panel, setPanel] = useState(null);
  const [menu, setMenu] = useState(null);
  const [topMenu, setTopMenu] = useState(false);
  const topRef = useRef(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState({ name: "", color: "#19a24a" });
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [full, setFull] = useState(false);
  const [picked, setPicked] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [dlg, setDlg] = useState(null);
  const [renameVal, setRenameVal] = useState("");
  const [dragging, setDragging] = useState(false);
  const [lockedTheme, setLockedTheme] = useState(null);
  const [previewTheme, setPreviewTheme] = useState(null);
  const [fltOpen, setFltOpen] = useState(false);
  const [fTag, setFTag] = useState("");
  const [fDate, setFDate] = useState("all");
  const [grp, setGrp] = useState("none");
  const [selMode, setSelMode] = useState(false);
  const [selBills, setSelBills] = useState([]);
  const [bulkTag, setBulkTag] = useState({ name: "", color: "#19a24a" });
  const [fx, setFx] = useState(readCachedRates);
  const [fxBusy, setFxBusy] = useState(false);
  const [fxNote, setFxNote] = useState("");
  // Keep an exact source snapshot so switching VND -> USD -> EUR -> VND never compounds rounding drift!
  const fxAnchorRef = useRef(null);

  const T = (en, vi) => tr(s.lang, en, vi);
  const bill = s.bills.find(b => b.id === s.active) || s.bills[0] || blank("");
  const set = patch => setS(v => ({ ...v, ...patch }));
  const edit = (patch, id = bill.id) => setS(v => ({ ...v, bills: v.bills.map(b => b.id === id ? { ...b, ...patch } : b) }));

  // Persist locally
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); setFull(false); } catch { setFull(true); }
  }, [s]);
  useEffect(() => {
    document.documentElement.dataset.theme = previewTheme || s.theme;
    document.documentElement.lang = s.lang;
  }, [s.theme, s.lang, previewTheme]);

  // Load live exchange rates once quietly (cached for 6h)
  useEffect(() => { fetchRates(false).then(r => r && setFx(r)); }, []);

  // Share link listener
  useEffect(() => {
    decodeShare(location.hash).then(d => d && setShared(d));
    const onHash = () => decodeShare(location.hash).then(d => setShared(d));
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  // Drag & drop .evl / .json files (stable ref so listeners attach only once!)
  const loadFilesRef = useRef(null);
  useEffect(() => {
    let depth = 0;
    const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const onEnter = e => { if (hasFiles(e)) { e.preventDefault(); depth++; setDragging(true); } };
    const onOver = e => { if (hasFiles(e)) e.preventDefault(); };
    const onLeave = e => { e.preventDefault(); depth = Math.max(0, depth - 1); if (depth === 0) setDragging(false); };
    const onDrop = e => { e.preventDefault(); depth = 0; setDragging(false); if (e.dataTransfer?.files?.length) loadFilesRef.current?.(e.dataTransfer.files, false); };
    addEventListener("dragenter", onEnter);
    addEventListener("dragover", onOver);
    addEventListener("dragleave", onLeave);
    addEventListener("drop", onDrop);
    return () => {
      removeEventListener("dragenter", onEnter);
      removeEventListener("dragover", onOver);
      removeEventListener("dragleave", onLeave);
      removeEventListener("drop", onDrop);
    };
  }, []);

  // Top menu outside click
  useEffect(() => {
    if (!topMenu) return;
    const out = e => (e.type === "keydown" ? e.key === "Escape" : !topRef.current?.contains(e.target)) && setTopMenu(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", out);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", out); };
  }, [topMenu]);

  const add = b => { set({ bills: [b, ...s.bills], active: b.id }); setPanel(null); setView("bill"); };
  const open = id => {
    setView("bill");
    setS(v => ({ ...v, active: id, bills: v.bills.map(b => b.id === id ? { ...b, isNew: false } : b) }));
    setPanel(null); setError(""); setEditingId(null); setForm(emptyForm()); setName(""); setFxNote(""); fxAnchorRef.current = null;
  };
  const newBill = () => {
    setRenameVal("");
    setDlg({ kind: "newbill" });
  };
  const createBill = rawName => {
    const base = String(rawName || "").trim() || defaultBillTitle(s.lang);
    add(blank(unique(base, s.bills)));
    setDlg(null);
  };
  const rename = (b, value) => edit({ name: unique(value.trim() || defaultBillTitle(s.lang), s.bills.filter(o => o.id !== b.id)) }, b.id);
  const togglePin = b => edit({ pinned: !b.pinned }, b.id);
  const remove = b => {
    setDlg({
      kind: "confirm",
      title: T("Delete bill", "Xóa hóa đơn"),
      msg: s.lang === "vi" ? `Xóa “${b.name}”?` : s.lang === "zh" ? `确定删除“${b.name}”吗？` : `Delete “${b.name}”?`,
      danger: true,
      ok: T("Delete", "Xóa"),
      onYes: () => {
        const rest = s.bills.filter(o => o.id !== b.id);
        setView("bill");
        set({ bills: rest, active: b.id === bill.id ? rest[0]?.id : bill.id });
        setDlg(null);
      },
    });
  };
  const loadFiles = async (fileList, restore) => {
    const files = [...fileList], found = [], bad = [];
    for (const file of files) {
      try {
        const d = JSON.parse(await file.text());
        if (restore || (file.name.toLowerCase().endsWith(".json") && Array.isArray(d.data?.bills))) {
          if (!Array.isArray(d.data?.bills)) throw 0;
          setDlg({
            kind: "confirm",
            title: T("Restore backup", "Khôi phục bản sao lưu"),
            msg: T("Replace all data with this backup?", "Thay toàn bộ dữ liệu bằng bản sao lưu này?"),
            danger: true,
            ok: T("Confirm", "Xác nhận"),
            onYes: () => { setS({ ...d.data, bills: d.data.bills.map(fix) }); setModal(null); setDlg(null); },
          });
          return;
        }
        const list = d.bills || [d.bill];
        if (d.app !== KEY || !list.every(b => Array.isArray(b?.members) && Array.isArray(b?.expenses))) throw 0;
        found.push(...list.map(b => fix({ ...b, id: uid() })));
      } catch { bad.push(file.name); }
    }
    if (bad.length) setDlg({ kind: "alert", title: T("Invalid file", "File không hợp lệ"), msg: `${bad.join(", ")}: ` + T("not a valid Evenly file.", "không phải file Evenly hợp lệ.") });
    if (found.length) { setIncoming(found); setPicked(found.map(b => b.id)); setModal("import"); }
  };
  const readFile = (e, restore) => { loadFiles(e.target.files, restore); e.target.value = ""; };
  loadFilesRef.current = loadFiles;
  const openExport = ids => { setPicked(ids); setModal("export"); };
  const confirmPick = () => {
    const source = modal === "import" ? incoming : s.bills;
    const chosen = source.filter(b => picked.includes(b.id));
    if (modal === "export") {
      download(
        chosen.length === 1 ? `${chosen[0].name.replace(/[\\/:*?"<>|]/g, "-")}.evl` : `evenly-${chosen.length}-bills.evl`,
        { app: KEY, version: 2, bills: chosen.map(({ isNew, ...b }) => b) },
      );
    } else {
      const added = [];
      chosen.forEach(b => added.push({ ...b, name: unique(String(b.name || defaultBillTitle(s.lang)), [...s.bills, ...added]), isNew: true }));
      set({ bills: [...added, ...s.bills] });
    }
    setModal(null);
  };

  // Toggle local-only "Paid" status for a transfer
  const togglePaid = (billId, key) => {
    setS(v => ({
      ...v,
      bills: v.bills.map(b => {
        if (b.id !== billId) return b;
        const paid = { ...(b.paid || {}) };
        if (paid[key]) delete paid[key];
        else paid[key] = Date.now();
        return { ...b, paid };
      }),
    }));
  };

  // Pending bills summary (every bill with >= 1 unpaid transfer)
  const pendingBills = s.bills
    .map(b => {
      const transfers = allTransfers(b);
      const unpaid = transfers.filter(p => !b.paid?.[p.key]);
      return { bill: b, unpaid, total: transfers.length, days: ageDays(b.date) };
    })
    .filter(item => item.unpaid.length > 0)
    .sort((a, b) => (b.days ?? -1) - (a.days ?? -1));

  const who = Object.fromEntries(bill.members.map(m => [m.id, m.name]));
  const cur = form.cur || s.lastCur || s.currency;
  const payer = who[form.payer] ? form.payer : bill.members[0]?.id;
  const money = (v, c) => fmtMoney(v, c, s.lang);

  // Switch currency inside the expense form & convert from the exact original anchor (zero round-trip drift!)
  const switchExpenseCurrency = async nextCur => {
    const prevCur = cur;
    if (nextCur === prevCur) return;
    setFxNote("");
    const hasValue = !!form.amount || Object.values(form.custom || {}).some(Boolean) || (form.items || []).some(it => it.amount);
    if (!hasValue) {
      fxAnchorRef.current = null;
      setForm(f => ({ ...f, cur: nextCur }));
      return;
    }
    // Capture exact anchor on the first switch since the user last typed a number
    if (!fxAnchorRef.current) {
      fxAnchorRef.current = {
        cur: prevCur,
        amount: form.amount,
        custom: { ...(form.custom || {}) },
        items: Object.fromEntries((form.items || []).map(it => [it.id, it.amount])),
      };
    }
    const anchor = fxAnchorRef.current;
    // Returning to the original currency restores the exact untouched value (0đ drift!)
    if (nextCur === anchor.cur) {
      fxAnchorRef.current = null;
      setForm(f => ({
        ...f,
        cur: nextCur,
        amount: anchor.amount,
        custom: { ...anchor.custom },
        items: (f.items || []).map(it => ({ ...it, amount: anchor.items[it.id] ?? it.amount })),
      }));
      setFxNote(`${T("Restored exact original amount", "Đã khôi phục đúng số tiền gốc")} (${anchor.cur})`);
      return;
    }
    let data = fx;
    if (!data?.rates || Date.now() - data.at > 6 * 60 * 60 * 1000) {
      setFxBusy(true);
      data = await fetchRates(false);
      if (data) setFx(data);
      setFxBusy(false);
    }
    const rate = getRate(data?.rates, anchor.cur, nextCur);
    if (!rate) {
      setFxNote(T("Rate unavailable, kept original amount.", "Chưa lấy được tỷ giá, giữ nguyên số tiền."));
      setForm(f => ({ ...f, cur: nextCur }));
      return;
    }
    const conv = v => {
      const out = convertAmountStr(v, anchor.cur, nextCur, data.rates, digits);
      return out === null ? v : out;
    };
    setForm(f => ({
      ...f,
      cur: nextCur,
      amount: conv(anchor.amount),
      custom: Object.fromEntries(Object.entries(anchor.custom).map(([k, v]) => [k, conv(v)])),
      items: (f.items || []).map(it => ({ ...it, amount: conv(anchor.items[it.id] ?? it.amount) })),
    }));
    setFxNote(`${T("Live rate", "Tỷ giá")}: 1 ${anchor.cur} ≈ ${fmtRate(rate, nextCur, digits)} ${nextCur}`);
  };
  const refreshFx = async () => {
    setFxBusy(true);
    const data = await fetchRates(true);
    if (data) { setFx(data); setFxNote(`${T("Live rate", "Tỷ giá")} (${data.source})`); }
    setFxBusy(false);
  };

  const addPeople = e => {
    e.preventDefault();
    const members = [...bill.members];
    name.split(",").map(n => n.trim()).filter(Boolean).forEach(n => members.some(m => m.name.toLowerCase() === n.toLowerCase()) || members.push({ id: uid(), name: n }));
    edit({ members }); setName("");
  };
  const startShare = async () => {
    if (view !== "bill" || !s.bills.length) return;
    const code = await encodeShare(bill, s.lang, s.theme);
    setShareUrl(`${location.href.split("#")[0]}#share=${code}`);
    setModal("share");
  };
  const openReceipt = c => { setReceiptCur(c); setModal("receipt"); };
  const setMode = mode => {
    const ids = bill.members.map(m => m.id).filter(id => !form.skip.includes(id));
    if (mode === "custom" && !Object.values(form.custom || {}).some(Boolean)) {
      const total = parseAmt(form.amount, cur), next = {};
      if (total > 0 && ids.length) {
        const base = Math.floor(total / ids.length), extra = total - base * ids.length;
        ids.forEach((id, j) => { next[id] = fmtInputAmt(base + (j < extra ? 1 : 0), cur); });
      }
      setForm(f => ({ ...f, mode, custom: next })); return;
    }
    if (mode === "items" && !(form.items || []).length) {
      setForm(f => ({ ...f, mode, items: [{ id: uid(), name: "", amount: "", shares: ids.length ? ids : bill.members.map(m => m.id) }] })); return;
    }
    setForm(f => ({ ...f, mode }));
  };
  const editExpense = x => {
    const c = x.cur || s.currency;
    const custom = {};
    if (x.custom) Object.entries(x.custom).forEach(([id, v]) => { custom[id] = fmtInputAmt(v, c); });
    const items = (x.items || []).map(it => ({ id: it.id || uid(), name: it.name || "", amount: fmtInputAmt(it.amount, c), shares: [...(it.shares || [])] }));
    const mode = items.length ? "items" : x.custom ? "custom" : "equal";
    const skip = bill.members.map(m => m.id).filter(id => !(x.shares || []).includes(id));
    setEditingId(x.id);
    setForm({ name: x.name, place: x.place || "", date: x.date || "", amount: fmtInputAmt(x.amount, c), payer: x.payer, skip, cur: c, mode, custom, items });
    setError(""); setFxNote(""); fxAnchorRef.current = null;
    document.getElementById("exp-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const itemsTotalMinor = (form.items || []).reduce((a, it) => a + parseAmt(it.amount, cur), 0);
  const customTotalMinor = bill.members.reduce((a, m) => a + parseAmt(form.custom?.[m.id], cur), 0);
  const enteredMinor = parseAmt(form.amount, cur);
  const effectiveMinor = form.mode === "items" && !enteredMinor ? itemsTotalMinor : enteredMinor;
  const splitDiff = form.mode === "custom" ? (enteredMinor - customTotalMinor) : form.mode === "items" && enteredMinor > 0 ? (enteredMinor - itemsTotalMinor) : 0;
  const fillRemaining = () => {
    if (splitDiff <= 0) return;
    const targetIds = bill.members.map(m => m.id);
    if (!targetIds.length) return;
    const next = { ...(form.custom || {}) };
    const base = Math.floor(splitDiff / targetIds.length), extra = splitDiff - base * targetIds.length;
    targetIds.forEach((id, j) => { next[id] = fmtInputAmt(parseAmt(next[id], cur) + base + (j < extra ? 1 : 0), cur); });
    setForm(f => ({ ...f, custom: next }));
  };
  const addExpense = e => {
    e.preventDefault();
    if (!form.name.trim()) return setError(T("Enter a description.", "Nhập nội dung khoản chi."));
    let amount = effectiveMinor, shares = [], custom = null, items = null;
    if (form.mode === "equal") {
      shares = bill.members.map(m => m.id).filter(id => !form.skip.includes(id));
      if (!(amount > 0) || !shares.length) return setError(T("Enter a valid amount and select at least one person.", "Nhập số tiền hợp lệ và chọn ít nhất một người."));
    } else if (form.mode === "custom") {
      if (!(amount > 0)) return setError(T("Enter a valid total amount.", "Nhập tổng số tiền hợp lệ."));
      custom = {};
      bill.members.forEach(m => { const v = parseAmt(form.custom?.[m.id], cur); if (v > 0) custom[m.id] = v; });
      const sum = Object.values(custom).reduce((a, v) => a + v, 0);
      if (sum !== amount) return setError(T("Individual amounts must add up to the total.", "Tổng tiền từng người phải bằng tổng khoản chi."));
      shares = Object.keys(custom);
    } else {
      const built = (form.items || []).map(it => ({
        id: it.id || uid(),
        name: it.name.trim() || T("Item", "Món"),
        amount: parseAmt(it.amount, cur),
        shares: (it.shares || []).filter(id => who[id]),
      })).filter(it => it.amount > 0 && it.shares.length);
      if (!built.length) return setError(T("Add at least one item with an amount and people.", "Thêm ít nhất 1 món có giá tiền và người chia."));
      const sum = built.reduce((a, it) => a + it.amount, 0);
      if (enteredMinor > 0 && enteredMinor !== sum) return setError(T("Items total does not match the expense total. Use the items total or adjust prices.", "Tổng các món chưa khớp tổng hóa đơn. Hãy bấm lấy tổng món hoặc chỉnh lại giá."));
      amount = sum; items = built; custom = {};
      built.forEach((it, idx) => {
        const n = it.shares.length, base = Math.floor(it.amount / n), extra = it.amount - base * n;
        it.shares.forEach((id, j) => { custom[id] = (custom[id] || 0) + base + ((j - (idx % n) + n) % n < extra ? 1 : 0); });
      });
      shares = Object.keys(custom);
    }
    const payload = { id: editingId || uid(), name: form.name.trim(), place: form.place.trim(), date: form.date, amount, cur, payer, shares, ...(custom ? { custom } : {}), ...(items ? { items } : {}) };
    edit({ expenses: editingId ? bill.expenses.map(o => o.id === editingId ? payload : o) : [...bill.expenses, payload] });
    set({ lastCur: cur });
    setEditingId(null); setForm({ ...emptyForm(), cur }); setError(""); setFxNote(""); fxAnchorRef.current = null;
  };
  const removePerson = id => bill.expenses.some(x => x.payer === id || x.shares.includes(id))
    ? setError(T("This person is in an expense. Remove that expense first.", "Người này đang có trong khoản chi. Hãy xóa khoản đó trước."))
    : edit({ members: bill.members.filter(m => m.id !== id) });
  const sample = () => {
    const members = ["Alex", "Minh", "Lan"].map(n => ({ id: uid(), name: n })), ids = members.map(m => m.id), k = 10 ** digits(s.currency), n = s.currency === "VND" ? 10000 : 1;
    edit({ members, expenses: [["Dinner", 60, 0, ids], ["Drinks", 18, 1, ids.slice(0, 2)], ["Taxi", 12, 2, ids]].map(([t, v, p, shares]) => ({ id: uid(), name: t, amount: v * n * k, cur: s.currency, payer: ids[p], shares })) });
  };
  const addTag = e => { e.preventDefault(); if (!tag.name.trim()) return; edit({ tags: [...bill.tags, { id: uid(), name: tag.name.trim(), color: tag.color }] }); setTag({ ...tag, name: "" }); };
  const curSelect = (value, onChange, cls = "") => <Select label={T("Currency", "Tiền tệ")} className={cls} value={value} onChange={onChange} options={CURS} />;

  // Sidebar filtering, pinning & grouping
  const q = query.toLowerCase();
  const allTags = [...new Map(s.bills.flatMap(b => b.tags).map(t => [t.name.toLowerCase(), t])).values()];
  const hasFilter = !!fTag || fDate !== "all" || grp !== "none";
  const filtered = s.bills
    .filter(b =>
      [b.name, ...b.tags.map(t => t.name)].join(" ").toLowerCase().includes(q)
      && (!fTag || b.tags.some(t => t.name.toLowerCase() === fTag.toLowerCase()))
      && inDateFilter(b.date, fDate))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));

  const groups = (() => {
    if (grp === "none") return [{ k: "all", l: "", c: "", items: filtered }];
    const map = new Map();
    if (grp === "month") {
      filtered.forEach(b => {
        const { k, l } = monthKey(b.date, s.lang);
        if (!map.has(k)) map.set(k, { k, l, c: "", items: [] });
        map.get(k).items.push(b);
      });
      return [...map.values()].sort((a, b) => b.k.localeCompare(a.k));
    }
    filtered.forEach(b => {
      const list = b.tags.length ? b.tags : [{ name: "", color: "" }];
      list.forEach(t => {
        const k = t.name ? t.name.toLowerCase() : "__none";
        const l = t.name || T("Untagged", "Chưa gắn tag");
        if (!map.has(k)) map.set(k, { k, l, c: t.color, items: [] });
        map.get(k).items.push(b);
      });
    });
    return [...map.values()].sort((a, b) => a.k === "__none" ? 1 : b.k === "__none" ? -1 : a.l.localeCompare(b.l));
  })();

  const toggleSel = id => setSelBills(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]);
  const left = s.left !== false, right = s.right !== false, width = s.width || 320;
  const toggle = key => {
    const wide = matchMedia(key === "left" ? "(min-width:768px)" : "(min-width:1280px)").matches;
    const id = key === "left" ? "bills" : "notes";
    if (wide) set({ [key]: !(key === "left" ? left : right) });
    else setPanel(panel === id ? null : id);
  };
  const resize = e => {
    e.preventDefault();
    const root = document.documentElement, shell = document.querySelector(".shell");
    let w = width, raf = 0;
    root.classList.add("resizing");
    const move = ev => {
      w = Math.min(560, Math.max(240, innerWidth - ev.clientX));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; shell?.style.setProperty("--w", w + "px"); });
    };
    const up = () => {
      if (raf) cancelAnimationFrame(raf);
      root.classList.remove("resizing");
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      set({ width: w });
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };
  const icon = "grid h-9 w-9 place-items-center rounded-full transition-all duration-150 hover:bg-soft active:scale-90";
  const side = "fixed inset-y-0 z-30 flex w-72 flex-col gap-1 bg-surface p-3";
  const hasActiveBill = view === "bill" && s.bills.length > 0;
  const billCurs = [...new Set(bill.expenses.map(x => x.cur))];

  if (shared) return <ShareView data={shared} onExit={() => { history.replaceState(null, "", location.href.split("#")[0]); setShared(null); }} />;

  const renderBillItem = b => {
    const checked = selBills.includes(b.id);
    const active = !selMode && view === "bill" && b.id === bill.id;
    return <li key={b.id} className={`bill-li ${selMode ? "bill-sel" : ""} ${active || (selMode && checked) ? "bill-on" : b.isNew ? "bill-new" : ""}`} onContextMenu={e => { e.preventDefault(); if (!selMode) setMenu(b.id); }}>
      {selMode && <input type="checkbox" className="mr-1 h-4 w-4 flex-none accent-[var(--accent)]" checked={checked} onChange={() => toggleSel(b.id)} aria-label={b.name} />}
      <button type="button" className="bill-main" onClick={() => selMode ? toggleSel(b.id) : open(b.id)}>
        {b.pinned && <Pin size={12} className="flex-none text-accent" />}
        <span className={`truncate ${b.isNew ? "font-bold" : ""}`}>{b.name}</span>
        {b.isNew && <em className="rounded-full bg-accent px-2 text-[10px] not-italic text-on">{T("New", "Mới")}</em>}
        {b.tags.map(t => <i key={t.id} title={t.name} className="h-2 w-2 flex-none rounded-full" style={{ background: t.color }} />)}
      </button>
      {!selMode && <button type="button" className="bill-more" aria-label={`Menu ${b.name}`} onClick={e => { e.stopPropagation(); setMenu(menu === b.id ? null : b.id); }}><Ellipsis size={16} /></button>}
      {!selMode && menu === b.id && <div className="pop absolute right-2 top-full z-40 mt-1 w-44 rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
        <button type="button" className="row" onClick={() => togglePin(b)}>{b.pinned ? <PinOff size={15} /> : <Pin size={15} />}{b.pinned ? T("Unpin", "Bỏ ghim") : T("Pin", "Ghim")}</button>
        <button type="button" className="row" onClick={() => { setRenameVal(b.name); setDlg({ kind: "rename", bill: b }); }}><Pencil size={15} />{T("Rename", "Đổi tên")}</button>
        <button type="button" className="row" onClick={() => { open(b.id); setTimeout(() => document.getElementById("tag")?.focus(), 300); }}><Tag size={15} />{T("Add tag", "Thêm tag")}</button>
        <button type="button" className="row" onClick={() => openExport([b.id])}><Download size={15} />{T("Export", "Xuất file")}</button>
        <button type="button" className="row text-red-600" onClick={() => remove(b)}><Trash2 size={15} />{T("Delete", "Xóa")}</button>
      </div>}
    </li>;
  };

  return <div className={`shell min-h-screen ${left ? "lo" : ""} ${right ? "ro" : ""}`} style={{ "--w": width + "px" }} onClick={() => setMenu(null)}>
    {panel && <div className={`fade fixed inset-0 z-20 bg-black/40 ${panel === "bills" ? "md:hidden" : "xl:hidden"}`} onClick={() => setPanel(null)} />}

    <nav className={`${side} left-0 border-r border-line ${left ? "md:w-64" : "md:w-16 md:items-center md:px-2"} ${panel === "bills" ? "translate-x-0 opacity-100" : "max-md:invisible max-md:-translate-x-full max-md:opacity-0"}`}>
      {left ? <>
        <div className="mb-2 flex items-center gap-2 px-1">
          <button type="button" className="flex items-center gap-2" onClick={() => { setView("home"); setPanel(null); }}><span className="logo-mark h-9 w-9" aria-hidden="true" /><span className="brand text-2xl">evenly</span></button>
          <button type="button" className={icon + " ml-auto"} aria-label={T("Collapse sidebar", "Thu gọn thanh bên")} onClick={() => toggle("left")}><PanelLeft size={18} /></button>
        </div>
        <label className="row border border-line"><Search size={17} /><input id="bill-search" className="min-w-0 flex-1 bg-transparent outline-none" value={query} onChange={e => setQuery(e.target.value)} placeholder={T("Search bills or tags", "Tìm hóa đơn hoặc tag")} /></label>
        <button type="button" className="row" onClick={newBill}><Plus size={17} />{T("New bill", "Hóa đơn mới")}</button>
        <button type="button" className={`row ${view === "pending" ? "bg-soft font-semibold text-accent" : ""}`} onClick={() => { setView("pending"); setPanel(null); }}>
          <Clock size={17} />{T("Pending", "Chờ thanh toán")}
          {pendingBills.length > 0 && <span className="sb-badge">{pendingBills.length}</span>}
        </button>
        <label className="row cursor-pointer"><Upload size={17} />{T("Import", "Nhập file")}<input type="file" accept=".evl,.json" multiple hidden onChange={e => readFile(e)} /></label>
        <button type="button" className="row" disabled={!s.bills.length} onClick={() => openExport([])}><Download size={17} />{T("Export", "Xuất file")}</button>

        <div className="mt-2 flex items-center justify-between border-t border-line px-1 pt-2.5">
          <span className="text-xs font-medium text-muted">{T("Your bills", "Hóa đơn của bạn")}</span>
          <div className="flex items-center gap-0.5">
            <button type="button" className={`sb-ibtn ${fltOpen || hasFilter ? "on" : ""}`} title={T("Filter", "Lọc")} aria-label={T("Filter", "Lọc")} onClick={() => setFltOpen(v => !v)}>
              <Filter size={14} />{hasFilter && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
            <button type="button" className={`sb-ibtn ${selMode ? "on" : ""}`} title={T("Select", "Chọn nhiều")} aria-label={T("Select", "Chọn nhiều")} onClick={() => { setSelMode(v => !v); setSelBills([]); }}>
              <CheckSquare size={14} />
            </button>
          </div>
        </div>

        {fltOpen && <div className="pop my-1.5 space-y-2 rounded-2xl border border-line bg-bg p-2.5 text-xs">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">{T("Group by", "Nhóm theo")}</p>
            <div className="flex flex-wrap gap-1">{[["none", T("None", "Không")], ["tag", T("Tag", "Tag")], ["month", T("Month", "Tháng")]].map(([k, l]) => <button key={k} type="button" className={`sb-chip ${grp === k ? "on" : ""}`} onClick={() => setGrp(k)}>{l}</button>)}</div>
          </div>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">{T("Date", "Ngày")}</p>
            <div className="flex flex-wrap gap-1">{[["all", T("All", "Tất cả")], ["month", T("This month", "Tháng này")], ["30d", T("Last 30 days", "30 ngày qua")], ["none", T("No date", "Chưa gắn ngày")]].map(([k, l]) => <button key={k} type="button" className={`sb-chip ${fDate === k ? "on" : ""}`} onClick={() => setFDate(k)}>{l}</button>)}</div>
          </div>
          {allTags.length > 0 && <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted">{T("Tag", "Tag")}</p>
            <div className="flex flex-wrap gap-1">
              <button type="button" className={`sb-chip ${!fTag ? "on" : ""}`} onClick={() => setFTag("")}>{T("All", "Tất cả")}</button>
              {allTags.map(t => <button key={t.name} type="button" className={`sb-chip ${fTag.toLowerCase() === t.name.toLowerCase() ? "on" : ""}`} onClick={() => setFTag(v => v.toLowerCase() === t.name.toLowerCase() ? "" : t.name)}><i style={{ background: t.color }} />{t.name}</button>)}
            </div>
          </div>}
        </div>}

        {selMode && <div className="flex items-center justify-between px-2 py-1 text-[11px] text-muted">
          <span>{selBills.length} {T("selected", "đã chọn")}</span>
          <button type="button" className="font-semibold text-accent" onClick={() => setSelBills(selBills.length === filtered.length && filtered.length > 0 ? [] : filtered.map(b => b.id))}>
            {selBills.length === filtered.length && filtered.length > 0 ? T("Clear selection", "Bỏ chọn") : T("Select all", "Chọn tất cả")}
          </button>
        </div>}

        <ul className="min-h-0 flex-1 overflow-y-auto pt-1">
          {groups.map(g => <div key={g.k}>
            {grp !== "none" && <li className="flex items-center gap-1.5 px-2 pb-1 pt-2 text-[11px] font-bold text-muted">{g.c && <i className="h-2 w-2 rounded-full" style={{ background: g.c }} />}<span>{g.l}</span><span className="ml-auto opacity-70">{g.items.length}</span></li>}
            {g.items.map(renderBillItem)}
          </div>)}
        </ul>

        {selMode && <div className="pop my-1 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-soft/40 p-1.5">
          <button type="button" disabled={!selBills.length} onClick={() => openExport(selBills)} className="flex flex-col items-center gap-0.5 rounded-xl border border-line bg-surface py-1.5 text-[10px] font-semibold disabled:opacity-40"><Download size={13} />{T("Export", "Xuất")}</button>
          <button type="button" disabled={!selBills.length} onClick={() => { setBulkTag({ name: "", color: "#19a24a" }); setDlg({ kind: "bulktag" }); }} className="flex flex-col items-center gap-0.5 rounded-xl border border-line bg-surface py-1.5 text-[10px] font-semibold disabled:opacity-40"><Tag size={13} />{T("Tag", "Gắn tag")}</button>
          <button type="button" disabled={!selBills.length} onClick={() => setDlg({
            kind: "confirm", title: T("Delete selected", "Xóa mục đã chọn"),
            msg: s.lang === "vi" ? `Xóa ${selBills.length} hóa đơn đã chọn?` : s.lang === "zh" ? `确定删除所选的 ${selBills.length} 个账单吗？` : `Delete ${selBills.length} selected bills?`,
            danger: true, ok: T("Delete", "Xóa"),
            onYes: () => {
              const rest = s.bills.filter(b => !selBills.includes(b.id));
              setView("bill"); set({ bills: rest, active: rest.some(b => b.id === s.active) ? s.active : rest[0]?.id });
              setSelBills([]); setSelMode(false); setDlg(null);
            },
          })} className="flex flex-col items-center gap-0.5 rounded-xl border border-line bg-surface py-1.5 text-[10px] font-semibold text-red-600 disabled:opacity-40"><Trash2 size={13} />{T("Delete", "Xóa")}</button>
        </div>}

        <div className="mt-1 space-y-0.5 border-t border-line pt-1.5">
          <button type="button" className="row" onClick={() => setModal("coffee")}>☕ {coffeeLabel(s.lang)}</button>
          <button type="button" className="row" onClick={() => setModal("settings")}><Settings size={17} />{T("Settings", "Cài đặt")}</button>
        </div>
      </> : <div className="hidden flex-1 flex-col items-center gap-1.5 md:flex">
        <button type="button" className="mb-1 grid h-10 w-10 place-items-center rounded-xl transition-transform hover:scale-105 active:scale-95" title="Evenly" onClick={() => { setView("home"); setPanel(null); }}><span className="logo-mark h-8 w-8" aria-hidden="true" /></button>
        <button type="button" className={icon} title={T("Expand sidebar", "Mở rộng thanh bên")} aria-label={T("Expand sidebar", "Mở rộng thanh bên")} onClick={() => toggle("left")}><PanelLeft size={18} /></button>
        <button type="button" className={icon} title={T("Search bills or tags", "Tìm hóa đơn hoặc tag")} aria-label={T("Search bills or tags", "Tìm hóa đơn hoặc tag")} onClick={() => { set({ left: true }); setTimeout(() => document.getElementById("bill-search")?.focus(), 200); }}><Search size={18} /></button>
        <button type="button" className={icon} title={T("New bill", "Hóa đơn mới")} aria-label={T("New bill", "Hóa đơn mới")} onClick={newBill}><Plus size={18} /></button>
        <button type="button" className={`relative ${icon} ${view === "pending" ? "bg-soft text-accent" : ""}`} title={T("Pending", "Chờ thanh toán")} aria-label={T("Pending", "Chờ thanh toán")} onClick={() => { setView("pending"); setPanel(null); }}>
          <Clock size={18} />
          {pendingBills.length > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-red-500" />}
        </button>
        <label className={`${icon} cursor-pointer`} title={T("Import", "Nhập file")} aria-label={T("Import", "Nhập file")}><Upload size={18} /><input type="file" accept=".evl,.json" multiple hidden onChange={e => readFile(e)} /></label>
        <button type="button" className={icon + " disabled:opacity-40"} disabled={!s.bills.length} title={T("Export", "Xuất file")} aria-label={T("Export", "Xuất file")} onClick={() => openExport([])}><Download size={18} /></button>
        <div className="flex-1" />
        <button type="button" className={icon} title={coffeeLabel(s.lang)} aria-label={coffeeLabel(s.lang)} onClick={() => setModal("coffee")}>☕</button>
        <button type="button" className={icon} title={T("Settings", "Cài đặt")} aria-label={T("Settings", "Cài đặt")} onClick={() => setModal("settings")}><Settings size={18} /></button>
      </div>}
    </nav>

    <main className="mx-auto max-w-xl space-y-4 px-4 pb-12 pt-3">
      {/* Top bar: ONLY show Share / Receipt / ⋯ when a bill is actually open! */}
      <div className="flex min-h-9 items-center justify-between md:justify-end">
        <button type="button" className={`${icon} md:hidden`} aria-label={T("Show sidebar", "Hiện thanh bên")} onClick={() => toggle("left")}><PanelLeft size={18} /></button>
        {hasActiveBill && <div className="flex items-center gap-1">
          {billCurs.length > 0 && <button type="button" className={icon} title={T("Create receipt", "Tạo hóa đơn")} aria-label={T("Create receipt", "Tạo hóa đơn")} onClick={() => openReceipt(billCurs[0])}><ReceiptText size={17} /></button>}
          <button type="button" className={icon} title={T("Share bill link", "Chia sẻ link hóa đơn")} aria-label={T("Share bill link", "Chia sẻ link hóa đơn")} onClick={startShare}><Share2 size={17} /></button>
          <div ref={topRef} className="relative">
            <button type="button" className={icon} aria-label={T("Bill options", "Tùy chọn hóa đơn")} aria-haspopup="menu" aria-expanded={topMenu} onClick={e => { e.stopPropagation(); setTopMenu(v => !v); }}><Ellipsis size={18} /></button>
            {topMenu && <div role="menu" className="dd-menu pop absolute right-0 top-full z-40 mt-2 w-48">
              <button type="button" role="menuitem" className="row" onClick={() => { setTopMenu(false); startShare(); }}><Share2 size={16} />{T("Share link", "Chia sẻ link")}</button>
              {billCurs.length > 0 && <button type="button" role="menuitem" className="row" onClick={() => { setTopMenu(false); openReceipt(billCurs[0]); }}><ReceiptText size={16} />{T("Create receipt", "Tạo hóa đơn")}</button>}
              <button type="button" role="menuitem" className="row" onClick={() => { setTopMenu(false); openExport([bill.id]); }}><Download size={16} />{T("Save / Export bill", "Lưu / Xuất hóa đơn")}</button>
              <button type="button" role="menuitem" className="row" onClick={() => { setTopMenu(false); toggle("right"); }}><PanelRight size={16} />{T("Open notes", "Mở ghi chú")}</button>
            </div>}
          </div>
        </div>}
      </div>

      {full && <p role="alert" className="text-sm text-red-600">{T("Changes couldn't be saved in this browser.", "Không lưu được thay đổi trên trình duyệt này.")}</p>}

      <div key={view === "home" ? "home" : view === "pending" ? "pending" : !s.bills.length ? "empty" : bill.id} className="enter space-y-4">
        {view === "home" ? <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4">
          <span className="logo-mark float h-24 w-24" aria-hidden="true" />
          <h1 className="brand text-5xl">evenly</h1>
          <button type="button" className="btn flex items-center gap-2" onClick={newBill}><Plus size={18} />{T("New bill", "Hóa đơn mới")}</button>
        </div>

        : view === "pending" ? <div className="space-y-4">
          <div>
            <h1 className="text-3xl font-bold">{T("Pending", "Chờ thanh toán")}</h1>
            <p className="mt-1 text-sm text-muted">
              {pendingBills.length
                ? `${pendingBills.length} ${T("unpaid", "khoản chưa hoàn tất")}`
                : T("All caught up! Every transfer is marked paid.", "Tuyệt vời! Mọi khoản đều đã được đánh dấu đã trả.")}
            </p>
          </div>
          {!pendingBills.length && <div className="card-anim rounded-3xl border border-line bg-surface p-10 text-center text-muted">
            <Check size={28} className="mx-auto mb-2 text-accent" />
            <p className="font-medium">{T("No pending payments", "Không có khoản nào chờ thanh toán")}</p>
          </div>}
          {pendingBills.map(({ bill: b, unpaid, days }) => {
            const w = Object.fromEntries(b.members.map(m => [m.id, m.name]));
            const overdue = days !== null && days >= 3;
            return <Card key={b.id} title={b.name} right={
              <div className="flex items-center gap-2">
                {days !== null && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${overdue ? "bg-red-500/15 text-red-600" : "bg-soft text-muted"}`}>
                  {days === 0 ? T("Today", "Hôm nay") : days === 1 ? T("Yesterday", "Hôm qua") : `${days} ${T("days ago", "ngày trước")}`}
                </span>}
                <button type="button" className="text-xs font-semibold text-accent hover:underline" onClick={() => open(b.id)}>{T("Open bill", "Mở")}</button>
              </div>
            }>
              <div className="space-y-2">
                {unpaid.map(p => <div key={p.key} className="flex items-center justify-between gap-2 border-t border-line pt-2 first:border-t-0 first:pt-0">
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-medium">{w[p.from]} → {w[p.to]}: <span className="tabular-nums text-accent">{money(p.amount, p.cur)}</span></p>
                  </div>
                  <button type="button" className="paid-btn" onClick={() => togglePaid(b.id, p.key)}>{T("Mark paid", "Đã trả")}</button>
                </div>)}
              </div>
            </Card>;
          })}
        </div>

        : !s.bills.length ? <p className="py-32 text-center text-muted">{T("There is nothing here, try creating a new bill!", "Ở đây chưa có gì, hãy tạo hóa đơn mới nhé!")}</p>

        : <>
          <header className="space-y-2">
            <div className="flex items-center gap-2">
              <input key={bill.id + bill.name} aria-label="Title" className="min-w-0 flex-1 bg-transparent text-3xl font-bold outline-none" defaultValue={bill.name} onBlur={e => rename(bill, e.target.value)} onKeyDown={e => e.key === "Enter" && !e.nativeEvent.isComposing && e.target.blur()} />
              <button type="button" className={`${icon} ${bill.pinned ? "bg-soft text-accent" : "text-muted"}`} title={bill.pinned ? T("Unpin", "Bỏ ghim") : T("Pin", "Ghim")} onClick={() => togglePin(bill)}>{bill.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
            </div>
            <DatePick range value={bill.date} lang={s.lang} onChange={date => edit({ date })} />
            <div className="flex flex-wrap items-center gap-2">
              {bill.tags.map(t => <span key={t.id} className="pop tag-pill text-sm font-medium" style={{ background: t.color, color: textOn(t.color) }}>
                <ColorPick label={T("Tag color", "Màu tag")} value={t.color} trigger={t.name} onChange={color => edit({ tags: bill.tags.map(o => o.id === t.id ? { ...o, color } : o) })} />
                <button type="button" className="x" aria-label={`Remove ${t.name}`} onClick={() => edit({ tags: bill.tags.filter(o => o.id !== t.id) })}><X size={11} strokeWidth={2.6} /></button>
              </span>)}
              <form onSubmit={addTag} className="flex items-center gap-1.5">
                <input id="tag" className="w-28 rounded-full border border-dashed border-line bg-transparent px-3 py-1 text-sm outline-none focus:border-accent" placeholder={"+ " + T("Add tag", "Thêm tag")} value={tag.name} onChange={e => setTag({ ...tag, name: e.target.value })} />
                <ColorPick label={T("Tag color", "Màu tag")} value={tag.color} onChange={color => setTag({ ...tag, color })} trigger={<span className="block h-6 w-6 rounded-full border border-black/10" style={{ background: tag.color }} />} />
              </form>
            </div>
          </header>

          {!bill.members.length && !bill.expenses.length && <button type="button" className="rounded-full bg-soft px-4 py-2 text-sm font-medium text-accent transition hover:brightness-95" onClick={sample}>{T("Try sample data", "Dùng thử dữ liệu mẫu")}</button>}
          {error && <p role="alert" className="pop rounded-2xl bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}

          <Card title={T("People", "Thành viên")}>
            <form onSubmit={addPeople} className="flex gap-2">
              <input className="field" value={name} onChange={e => setName(e.target.value)} placeholder={T("Names, separated by commas", "Tên, cách nhau bằng dấu phẩy")} />
              <button type="submit" className="btn flex-none" disabled={!name.trim()}>{T("Add", "Thêm")}</button>
            </form>
            <div className="flex flex-wrap gap-2">
              {bill.members.map(m => <span key={m.id} className="pop chip-pill bg-soft text-sm">
                <span>{m.name}</span>
                <button type="button" className="x" aria-label={`Remove ${m.name}`} onClick={() => removePerson(m.id)}><X size={12} strokeWidth={2.6} /></button>
              </span>)}
            </div>
          </Card>

          <Card title={T("Expenses", "Khoản chi")}>
            {bill.members.length < 2 ? <p className="text-sm text-muted">{T("Add at least 2 people to start.", "Thêm ít nhất 2 người để bắt đầu.")}</p> :
              <form id="exp-form" onSubmit={addExpense} className="space-y-2.5">
                {editingId && <div className="flex items-center justify-between gap-2 rounded-2xl bg-soft px-3 py-2 text-xs font-medium text-accent">
                  <span>{T("Editing expense", "Đang sửa khoản chi")}: <b>{form.name}</b></span>
                  <button type="button" className="underline" onClick={() => { setEditingId(null); setForm(emptyForm()); setError(""); setFxNote(""); fxAnchorRef.current = null; }}>{T("Cancel", "Hủy")}</button>
                </div>}
                <input className="field" placeholder={T("Description", "Nội dung")} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <PlacePick value={form.place} lang={s.lang} onChange={place => setForm(f => ({ ...f, place }))} />
                <DatePick compact value={form.date} lang={s.lang} onChange={date => setForm(f => ({ ...f, date }))} />
                <div className="flex gap-2">
                  <input className="field tabular-nums" inputMode="decimal" placeholder={form.mode === "items" ? T("Total (optional, auto-sum)", "Tổng tiền (tự cộng theo món)") : T("Amount", "Số tiền")} value={form.amount} onChange={e => { fxAnchorRef.current = null; setForm({ ...form, amount: e.target.value.replace(/[^\d.,]/g, "") }); }} />
                  {curSelect(cur, switchExpenseCurrency, "w-28 flex-none")}
                </div>
                {(fxBusy || fxNote) && <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-muted">
                  <span>{fxBusy ? T("Updating rate…", "Đang cập nhật tỷ giá…") : fxNote}</span>
                  <button type="button" className="inline-flex items-center gap-1 text-accent hover:underline" onClick={refreshFx}><RefreshCw size={11} className={fxBusy ? "animate-spin" : ""} />{T("Refresh rate", "Cập nhật")}</button>
                </div>}
                <div className="space-y-1 text-sm text-muted"><span>{T("Paid by", "Người trả")}</span><Select label={T("Paid by", "Người trả")} value={payer} onChange={v => setForm({ ...form, payer: v })} options={bill.members.map(m => ({ value: m.id, label: m.name }))} /></div>
                <div className="space-y-1.5">
                  <span className="text-sm text-muted">{T("Split mode", "Cách chia")}</span>
                  <div className="seg" role="tablist">
                    {[["equal", T("Equal", "Đều")], ["custom", T("Custom", "Tùy chỉnh")], ["items", T("Items", "Theo món")]].map(([k, lbl]) => <button key={k} type="button" role="tab" aria-selected={form.mode === k} onClick={() => setMode(k)} className={`seg-btn ${form.mode === k ? "on" : ""}`}>{lbl}</button>)}
                  </div>
                </div>
                {form.mode === "equal" && <div className="flex flex-wrap gap-3">{bill.members.map(m => <label key={m.id} className="flex items-center gap-1.5 text-sm"><input type="checkbox" className="accent-[var(--accent)]" checked={!form.skip.includes(m.id)} onChange={() => setForm({ ...form, skip: form.skip.includes(m.id) ? form.skip.filter(i => i !== m.id) : [...form.skip, m.id] })} />{m.name}</label>)}</div>}
                {form.mode === "custom" && <div className="space-y-2">
                  {bill.members.map(m => <div key={m.id} className="flex items-center gap-2"><span className="w-24 flex-none truncate text-sm font-medium">{m.name}</span><input className="field min-w-0 flex-1 !py-1.5 text-sm tabular-nums" inputMode="decimal" placeholder="0" value={form.custom?.[m.id] || ""} onChange={e => { fxAnchorRef.current = null; setForm(f => ({ ...f, custom: { ...(f.custom || {}), [m.id]: e.target.value.replace(/[^\d.,]/g, "") } })); }} /></div>)}
                  {enteredMinor > 0 && splitDiff > 0 && <div className="diff-warn"><span>{T("Unassigned", "Chưa chia")}: <b>{money(splitDiff, cur)}</b></span><button type="button" className="font-semibold underline" onClick={fillRemaining}>{T("Split remaining", "Chia phần dư")}</button></div>}
                  {enteredMinor > 0 && splitDiff < 0 && <div className="diff-over"><span>{T("Over by", "Dư ra")}: <b>{money(-splitDiff, cur)}</b></span></div>}
                </div>}
                {form.mode === "items" && <div className="space-y-2">
                  {(form.items || []).map(it => <div key={it.id} className="item-box">
                    <div className="flex items-center gap-2">
                      <input className="field min-w-0 flex-1 !py-1.5 text-sm" placeholder={T("Item name", "Tên món")} value={it.name} onChange={e => setForm(f => ({ ...f, items: f.items.map(o => o.id === it.id ? { ...o, name: e.target.value } : o) }))} />
                      <input className="field !w-28 flex-none !py-1.5 text-sm tabular-nums" inputMode="decimal" placeholder={T("Price", "Giá")} value={it.amount} onChange={e => { fxAnchorRef.current = null; setForm(f => ({ ...f, items: f.items.map(o => o.id === it.id ? { ...o, amount: e.target.value.replace(/[^\d.,]/g, "") } : o) })); }} />
                      <button type="button" className="x flex-none" aria-label={T("Remove item", "Xóa món")} onClick={() => setForm(f => ({ ...f, items: f.items.filter(o => o.id !== it.id) }))}><X size={12} strokeWidth={2.6} /></button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{bill.members.map(m => { const on = (it.shares || []).includes(m.id); return <button key={m.id} type="button" onClick={() => setForm(f => ({ ...f, items: f.items.map(o => o.id === it.id ? { ...o, shares: on ? o.shares.filter(i => i !== m.id) : [...o.shares, m.id] } : o) }))} className={`share-chip ${on ? "on" : ""}`}>{m.name}</button>; })}</div>
                  </div>)}
                  <button type="button" className="row justify-center border border-dashed border-line text-accent" onClick={() => setForm(f => ({ ...f, items: [...(f.items || []), { id: uid(), name: "", amount: "", shares: bill.members.map(m => m.id) }] }))}><Plus size={15} />{T("Add item", "Thêm món")}</button>
                  {enteredMinor > 0 && splitDiff > 0 && <div className="diff-warn"><span>{T("Unassigned", "Chưa chia")}: <b>{money(splitDiff, cur)}</b></span><button type="button" className="font-semibold underline" onClick={() => setForm(f => ({ ...f, amount: fmtInputAmt(itemsTotalMinor, cur) }))}>{T("Use items total", "Lấy tổng món")}</button></div>}
                  {enteredMinor > 0 && splitDiff < 0 && <div className="diff-over"><span>{T("Over by", "Dư ra")}: <b>{money(-splitDiff, cur)}</b></span><button type="button" className="font-semibold underline" onClick={() => setForm(f => ({ ...f, amount: fmtInputAmt(itemsTotalMinor, cur) }))}>{T("Use items total", "Lấy tổng món")}</button></div>}
                  {!enteredMinor && itemsTotalMinor > 0 && <p className="text-right text-xs text-muted">{T("Items total", "Tổng món")}: <b className="text-ink">{money(itemsTotalMinor, cur)}</b></p>}
                </div>}
                <button type="submit" className="btn w-full">{editingId ? T("Save changes", "Lưu thay đổi") : T("Add expense", "Thêm khoản chi")}</button>
              </form>}

            {bill.expenses.map(x => {
              const map = splitShares(x);
              return <div key={x.id} className="pop flex items-start gap-2 border-t border-line pt-2.5">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">{x.name}</p>
                  {(x.place || x.date) && <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {x.date && <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-xs text-muted"><CalendarDays size={11} />{fmtDate(x.date, s.lang)}</span>}
                    {x.place && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.place)}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-xs text-accent hover:underline"><MapPin size={11} /><span className="truncate">{x.place}</span></a>}
                  </div>}
                  <p className="text-xs text-muted">{who[x.payer]} {T("paid for", "trả cho")} {Object.keys(map).map(i => who[i]).join(", ")}</p>
                  {(x.items?.length > 0 || x.custom) && <details className="mt-1 text-xs text-muted">
                    <summary className="cursor-pointer font-medium text-accent">{x.items?.length ? `${x.items.length} ${T("Items", "món").toLowerCase()}` : T("Custom split", "Chia tùy chỉnh")}</summary>
                    <div className="mt-1 space-y-0.5 rounded-xl bg-bg p-2">
                      {x.items?.length > 0 ? x.items.map(it => <div key={it.id} className="flex justify-between gap-2"><span>{it.name} ({it.shares.map(i => who[i]).join(", ")})</span><span className="tabular-nums">{money(it.amount, x.cur)}</span></div>)
                        : Object.entries(map).map(([id, v]) => <div key={id} className="flex justify-between gap-2"><span>{who[id]}</span><span className="tabular-nums">{money(v, x.cur)}</span></div>)}
                    </div>
                  </details>}
                </div>
                <span className="tabular-nums font-medium">{money(x.amount, x.cur)}</span>
                <div className="flex flex-none items-center gap-1">
                  <button type="button" className={`${icon} !h-7 !w-7 text-muted hover:text-accent`} aria-label={`Edit ${x.name}`} onClick={() => editExpense(x)}><Pencil size={13} /></button>
                  <button type="button" className="x" aria-label={`Remove ${x.name}`} onClick={() => edit({ expenses: bill.expenses.filter(o => o.id !== x.id) })}><X size={12} strokeWidth={2.6} /></button>
                </div>
              </div>;
            })}
          </Card>

          {billCurs.map(c => {
            const items = bill.expenses.filter(x => x.cur === c);
            const pays = settle(bill.members, items);
            return <Card key={c} title={`${T("Settle up", "Thanh toán")} (${c})`} right={
              <button type="button" className="inline-flex items-center gap-1 rounded-full bg-soft px-3 py-1 text-xs font-semibold text-accent hover:brightness-95" onClick={() => openReceipt(c)}><ReceiptText size={13} />{T("Receipt", "Hóa đơn")}</button>
            }>
              <p className="text-sm text-muted">{T("Total", "Tổng chi")}: <b className="text-ink tabular-nums">{money(items.reduce((a, x) => a + x.amount, 0), c)}</b></p>
              {!pays.length && <p className="text-sm text-muted">{T("All settled", "Đã cân bằng")}</p>}
              {pays.map(p => {
                const k = transferKey(c, p.from, p.to);
                return <Payment
                  key={k}
                  T={T}
                  cur={c}
                  amount={p.amount}
                  text={`${who[p.from]} → ${who[p.to]}: ${money(p.amount, c)}`}
                  memo={`${who[p.from]} tra ${who[p.to]}`}
                  account={bill.accounts[p.to]}
                  onAccount={a => edit({ accounts: { ...bill.accounts, [p.to]: a } })}
                  isPaid={!!bill.paid?.[k]}
                  onTogglePaid={() => togglePaid(bill.id, k)}
                />;
              })}
            </Card>;
          })}
        </>}
      </div>
    </main>

    <aside className={`${side} notes right-0 border-l border-line ${right ? "xl:visible xl:translate-x-0 xl:opacity-100" : "xl:invisible xl:translate-x-full xl:opacity-0"} ${panel === "notes" ? "translate-x-0 opacity-100" : "max-xl:invisible max-xl:translate-x-full max-xl:opacity-0"}`}>
      <div onPointerDown={resize} title={T("Drag to resize", "Kéo để đổi kích thước")} className="absolute inset-y-0 left-0 hidden w-2 cursor-col-resize touch-none transition-colors hover:bg-accent/40 xl:block" />
      <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">{T("Notes", "Ghi chú")}</h2><button type="button" className={icon} aria-label={T("Hide notes", "Ẩn ghi chú")} onClick={() => toggle("right")}><PanelRight size={18} /></button></div>
      <RichNotes key={hasActiveBill ? bill.id : "none"} lang={s.lang} disabled={!hasActiveBill} value={hasActiveBill ? bill.notes : ""} onChange={notes => edit({ notes })} placeholder={T("Notes for this bill…", "Ghi chú cho hóa đơn này…")} />
    </aside>

    {/* Modals */}
    {(modal === "export" || modal === "import") && <Modal title={modal === "export" ? T("Export bills", "Xuất hóa đơn") : T("Import bills", "Nhập hóa đơn")} onClose={() => setModal(null)}>
      {(() => {
        const src = modal === "import" ? incoming : s.bills, all = picked.length === src.length;
        return <div className="space-y-1">
          <button type="button" className="text-sm font-semibold text-accent" onClick={() => setPicked(all ? [] : src.map(b => b.id))}>{all ? T("Clear selection", "Bỏ chọn") : T("Select all", "Chọn tất cả")}</button>
          {src.map(b => <label key={b.id} className="row cursor-pointer"><input type="checkbox" className="accent-[var(--accent)]" checked={picked.includes(b.id)} onChange={() => setPicked(picked.includes(b.id) ? picked.filter(i => i !== b.id) : [...picked, b.id])} /><span className="truncate">{b.name}</span></label>)}
          <button type="button" className="btn mt-3 w-full" disabled={!picked.length} onClick={confirmPick}>{modal === "export" ? T("Export", "Xuất file") : T("Import", "Nhập")} ({picked.length})</button>
        </div>;
      })()}
    </Modal>}

    {modal === "share" && <Modal title={T("Share bill", "Chia sẻ hóa đơn")} onClose={() => setModal(null)}>
      <ShareModal T={T} url={shareUrl} onClose={() => setModal(null)} onPreview={() => { setModal(null); decodeShare(shareUrl.slice(shareUrl.indexOf("#"))).then(d => d && setShared(d)); }} />
    </Modal>}

    {modal === "receipt" && <Modal title={T("Receipt summary", "Hóa đơn tổng hợp")} wide onClose={() => setModal(null)}>
      <ReceiptModal bill={bill} cur={receiptCur} lang={s.lang} T={T} />
    </Modal>}

    {modal === "guide" && <Modal title={T("Welcome to Evenly", "Chào mừng đến Evenly")} onClose={() => { setModal(null); set({ seen: true }); }}>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">{[
        T("Add the people in your group (separate names with commas).", "Thêm thành viên trong nhóm (ngăn cách bằng dấu phẩy)."),
        T("Add each expense with optional date, place & live currency conversion. Split equally, by custom amounts (shows unassigned or over amount), or by individual items.", "Thêm từng khoản chi (kèm ngày, địa điểm & đổi tiền trực tiếp). Chọn 1 trong 3 cách chia: Đều, Tùy chỉnh (tự báo chưa chia/dư ra), hoặc Theo món."),
        T("Tap the pencil icon on any expense to edit details, price, place or split anytime.", "Bấm biểu tượng cây bút trên khoản chi để sửa lại tên, giá, địa điểm hoặc cách chia bất cứ lúc nào."),
        T("Mark transfers as Paid locally (even cash payments), check the Pending tab for unpaid bills, and generate a clean Receipt image or PDF to share with your group.", "Đánh dấu Đã trả ngay trên máy (kể cả tiền mặt), xem tab Chờ thanh toán để gom các hóa đơn chưa trả, và tạo Hóa đơn tổng hợp dạng ảnh/PDF gửi cho nhóm."),
        T("Tap Share to create a read-only link (or iframe embed) for friends to tap their name and scan QR. Payment status stays hidden. Use .evl export/import for editing or backup.", "Bấm Chia sẻ để tạo link chỉ-xem (hoặc mã nhúng iframe) cho bạn bè bấm tên quét QR. Trạng thái đã trả vẫn ẩn. File .evl dùng để soạn thảo/sao lưu."),
      ].map(t => <li key={t}>{t}</li>)}</ol>
      <button type="button" className="btn mt-4 w-full" onClick={() => { setModal(null); set({ seen: true }); }}>{T("Get started", "Bắt đầu")}</button>
    </Modal>}

    {modal === "coffee" && <Modal title={coffeeLabel(s.lang)} onClose={() => setModal(null)}>
      <DonateModal T={T} onClose={() => setModal(null)} />
    </Modal>}

    {modal === "donateTheme" && lockedTheme && <Modal title={T("Support Evenly", "Ủng hộ Evenly")} onClose={() => setModal(null)}>
      <DonateModal
        T={T}
        theme={lockedTheme}
        unlocked={!!s.proUnlocked}
        onPreview={id => setPreviewTheme(id)}
        onApply={id => { setPreviewTheme(null); set({ theme: id }); }}
        onUnlock={null}
        onClose={() => setModal(null)}
      />
    </Modal>}

    {modal === "settings" && <Modal title={T("Settings", "Cài đặt")} onClose={() => setModal(null)}>
      <div className="space-y-4 text-sm">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Theme", "Giao diện")}</span>
            <ThemePick value={previewTheme || s.theme} unlocked={!!s.proUnlocked} onChange={theme => { setPreviewTheme(null); set({ theme }); }} onLocked={t => { setLockedTheme(t); setModal("donateTheme"); }} />
          </div>
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Language", "Ngôn ngữ")}</span>
            <Select label={T("Language", "Ngôn ngữ")} value={s.lang} onChange={lang => set({ lang })} options={[{ value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }, { value: "zh", label: "中文" }]} />
          </div>
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{T("Default currency", "Tiền tệ mặc định")}</span>
            {curSelect(s.currency, c => { set({ currency: c, lastCur: null }); setForm(f => ({ ...f, cur: null })); })}
          </div>
        </div>
        <div className="space-y-0.5 border-t border-line pt-3">
          <button type="button" className="row" onClick={() => setModal("guide")}><BookOpen size={16} className="text-muted" />{T("Show guide", "Xem hướng dẫn")}</button>
          <button type="button" className="row" onClick={() => download("evenly-data.json", { data: s })}><Download size={16} className="text-muted" />{T("Back up all data", "Sao lưu toàn bộ dữ liệu")}</button>
          <label className="row cursor-pointer"><FolderUp size={16} className="text-muted" />{T("Restore backup", "Khôi phục bản sao lưu")}<input type="file" accept=".json" hidden onChange={e => readFile(e, true)} /></label>
        </div>
        <div className="space-y-1 border-t border-line pt-3">
          <button type="button" className="row text-red-600" onClick={() => setDlg({
            kind: "confirm", title: T("Reset everything", "Đặt lại từ đầu"),
            msg: T("Delete all data and reset?", "Xóa toàn bộ dữ liệu và đặt lại?"),
            danger: true, ok: T("Confirm", "Xác nhận"),
            onYes: () => { localStorage.removeItem(KEY); location.reload(); },
          })}><RotateCcw size={16} />{T("Reset everything", "Đặt lại từ đầu")}</button>
          <details className="rounded-xl px-2.5 py-2 text-muted hover:bg-soft/60">
            <summary className="cursor-pointer font-medium text-ink">{T("About", "Giới thiệu")}</summary>
            <div className="mt-2 space-y-2 text-xs leading-relaxed">
              <p>{T("Evenly helps groups split shared costs effortlessly with minimal transfers, multi-currency totals, rich notes, place suggestions, receipts and VietQR / international QR codes.", "Evenly giúp nhóm chia chi phí chung gọn gàng với số lần chuyển tiền tối thiểu, đổi tiền theo tỷ giá thực tế, ghi chú có định dạng, gợi ý địa điểm, xuất hóa đơn ảnh/PDF và mã VietQR / QR quốc tế.")}</p>
              <p>{T("All bills stay locally in your browser unless you export them as .evl or .json files. VietQR sends account details to vietqr.io, place search uses Photon (OpenStreetMap), and exchange rates use open.er-api.com.", "Mọi hóa đơn lưu ngay trên trình duyệt của bạn, trừ khi bạn tự xuất file .evl hoặc .json. Mã VietQR dùng vietqr.io, gợi ý địa điểm dùng Photon (OpenStreetMap) và tỷ giá lấy từ open.er-api.com.")}</p>
              <p className="border-t border-line pt-2 font-semibold text-ink">{T("Created by Ivyn · Evenly", "Thiết kế & phát triển bởi Ivyn · Evenly")}</p>
            </div>
          </details>
        </div>
      </div>
    </Modal>}

    {/* Custom New Bill / Rename / Confirm / Alert / Bulk Tag dialogs */}
    {dlg?.kind === "newbill" && <Modal title={T("New bill", "Hóa đơn mới")} onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); createBill(renameVal); }} className="space-y-2.5">
        <label className="block space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{T("Bill name", "Tên hóa đơn")}</span>
          <input className="field" autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)} placeholder={unique(defaultBillTitle(s.lang), s.bills)} />
        </label>
        <p className="text-xs text-muted">{T("Leave blank for default", "Để trống hoặc nhấn Enter để dùng tên mặc định.")}</p>
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn-ghost flex-1" onClick={() => setDlg(null)}>{T("Cancel", "Hủy")}</button>
          <button type="submit" className="btn flex-1">{T("Create", "Tạo")}</button>
        </div>
      </form>
    </Modal>}

    {dlg?.kind === "rename" && <Modal title={T("Rename", "Đổi tên")} onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); rename(dlg.bill, renameVal); setDlg(null); }}>
        <input className="field" autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)} onFocus={e => e.target.select()} />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setDlg(null)}>{T("Cancel", "Hủy")}</button>
          <button type="submit" className="btn flex-1">{T("Save", "Lưu")}</button>
        </div>
      </form>
    </Modal>}

    {dlg?.kind === "bulktag" && <Modal title={T("Add tag to selected", "Gắn tag cho mục đã chọn")} onClose={() => setDlg(null)}>
      <form onSubmit={e => {
        e.preventDefault();
        if (!bulkTag.name.trim()) return;
        set({
          bills: s.bills.map(b => selBills.includes(b.id) && !b.tags.some(t => t.name.toLowerCase() === bulkTag.name.trim().toLowerCase())
            ? { ...b, tags: [...b.tags, { id: uid(), name: bulkTag.name.trim(), color: bulkTag.color }] }
            : b),
        });
        setDlg(null);
      }}>
        <div className="flex items-center gap-2">
          <input className="field flex-1" autoFocus placeholder={T("Tag name", "Tên tag")} value={bulkTag.name} onChange={e => setBulkTag(t => ({ ...t, name: e.target.value }))} />
          <ColorPick label={T("Tag color", "Màu tag")} value={bulkTag.color} onChange={color => setBulkTag(t => ({ ...t, color }))} trigger={<span className="block h-8 w-8 rounded-full border border-black/10" style={{ background: bulkTag.color }} />} />
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setDlg(null)}>{T("Cancel", "Hủy")}</button>
          <button type="submit" className="btn flex-1" disabled={!bulkTag.name.trim()}>{T("Apply tag", "Gắn tag")}</button>
        </div>
      </form>
    </Modal>}

    {dlg?.kind === "confirm" && <Modal title={dlg.title} onClose={() => setDlg(null)}>
      <p className="text-sm leading-relaxed text-muted">{dlg.msg}</p>
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={() => setDlg(null)}>{T("Cancel", "Hủy")}</button>
        <button type="button" className={`btn flex-1 ${dlg.danger ? "btn-danger" : ""}`} onClick={dlg.onYes}>{dlg.ok || T("Confirm", "Xác nhận")}</button>
      </div>
    </Modal>}

    {dlg?.kind === "alert" && <Modal title={dlg.title} onClose={() => setDlg(null)}>
      <p className="text-sm leading-relaxed text-muted">{dlg.msg}</p>
      <div className="mt-4"><button type="button" className="btn w-full" onClick={() => setDlg(null)}>{T("OK", "Đã hiểu")}</button></div>
    </Modal>}

    {previewTheme && <div className="pop fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-accent bg-surface py-1.5 pl-3.5 pr-1.5 text-xs font-semibold shadow-xl">
      <span>{T("Previewing", "Đang xem thử")}: <b className="capitalize">{previewTheme}</b></span>
      <button type="button" className="rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-on" onClick={() => setPreviewTheme(null)}>{T("Exit preview", "Thoát")}</button>
    </div>}

    {dragging && <div className="fade pointer-events-none fixed inset-0 z-[90] grid place-items-center bg-bg/90 p-6">
      <div className="pop flex w-full max-w-sm flex-col items-center gap-2.5 rounded-3xl border-2 border-dashed border-accent bg-surface p-8 text-center shadow-2xl">
        <Upload size={34} className="text-accent" />
        <b className="text-base">{T("Drop .evl file to import", "Thả file .evl để nhập")}</b>
        <span className="text-xs text-muted">{T("Or drop a .json backup file", "Hoặc thả file sao lưu .json")}</span>
      </div>
    </div>}
  </div>;
}
