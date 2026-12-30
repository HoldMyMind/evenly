import { digits } from "./i18n.js";

export const BANKS = [
  ["970422", "MB Bank"],
  ["970436", "Vietcombank"],
  ["970407", "Techcombank"],
  ["970416", "ACB"],
  ["970418", "BIDV"],
  ["970415", "VietinBank"],
  ["970432", "VPBank"],
  ["970423", "TPBank"],
  ["970403", "Sacombank"],
  ["970405", "Agribank"],
  ["971025", "MoMo"],
];

export const normUrl = raw => {
  const t = String(raw || "").trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

const stripVi = s => String(s || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/đ/g, "d")
  .replace(/Đ/g, "D");

// Always round QR amounts cleanly so bank apps never see decimals like 33333.33
export function buildPayment(acc, amount, cur, memo) {
  const isVnd = cur === "VND";
  const mode = acc?.mode || (isVnd ? "vietqr" : "link");
  const roundedMinor = Math.round(Number(amount) || 0);
  if (roundedMinor <= 0) return null;

  if (mode === "vietqr" && isVnd && acc?.no && acc.no.length >= 6) {
    const info = stripVi(memo).slice(0, 25);
    const name = stripVi(acc.name).toUpperCase().trim();
    const src = `https://img.vietqr.io/image/${acc.bank || "970422"}-${acc.no}-compact2.png?amount=${Math.round(roundedMinor)}&addInfo=${encodeURIComponent(info)}`
      + (name ? `&accountName=${encodeURIComponent(name)}` : "");
    return { kind: "qr", src, dl: "vietqr.png", link: "" };
  }

  if (mode === "link" && acc?.link?.trim()) {
    let url = normUrl(acc.link);
    const d = digits(cur);
    const major = d ? (roundedMinor / 10 ** d).toFixed(d).replace(/\.?0+$/, "") : String(Math.round(roundedMinor));
    if (/paypal\.me\/[^/?#]+\/?$/i.test(url)) url = `${url.replace(/\/$/, "")}/${major}${cur}`;
    return {
      kind: "qr",
      src: `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(url)}`,
      dl: "payment-qr.png",
      link: url,
    };
  }

  if (mode === "img" && acc?.qrImg) {
    return { kind: "img", src: acc.qrImg, dl: "payment-qr.png", link: "" };
  }
  return null;
}

export const resizeQrImage = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = reject;
  reader.onload = () => {
    const img = new Image();
    img.onerror = reject;
    img.onload = () => {
      const max = 320;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(cv.toDataURL("image/jpeg", 0.82));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

export async function saveQr(src, dl = "qr.png") {
  try {
    const r = await fetch(src);
    if (!r.ok) throw new Error("fetch failed");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await r.blob());
    a.download = dl;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  } catch {
    window.open(src, "_blank");
  }
}
