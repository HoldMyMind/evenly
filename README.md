<p align="center">
  <img src="src/logo.png" width="76" alt="Evenly logo" />
</p>

<h1 align="center">Evenly</h1>

<p align="center">
  Split shared expenses effortlessly — local-first, multilingual (EN / VI / 中文), minimal transfers, live exchange rates, receipts, read-only share links, and VietQR / international payment QR codes.
</p>

<p align="center">
  <a href="https://evenly-smoky.vercel.app/">
    <img src="https://img.shields.io/badge/Live%20Demo-evenly--smoky.vercel.app-19a24a?style=for-the-badge" alt="Live Demo" />
  </a>
  <a href="https://ko-fi.com/devivyn">
    <img src="https://img.shields.io/badge/Ko--fi-Support%20Ivyn-ff5e5b?style=for-the-badge&logo=kofi&logoColor=white" alt="Support on Ko-fi" />
  </a>
  <a href="https://me.momo.vn/X5IzT1tms2i5FjigIdIMt8">
    <img src="https://img.shields.io/badge/MoMo-Tip%20in%20VND-d82d8b?style=for-the-badge" alt="Tip via MoMo" />
  </a>
</p>

---

## Live App

👉 **Try Evenly now:** https://evenly-smoky.vercel.app/

No sign-up required — all bills stay locally in your browser unless you export or share them.

## Features

- **Minimal transfers** (`src/settle.js`): exact integer math (never fractional VND) across **Equal**, **Custom**, and **Itemized** splits.
- **Live currency conversion** (`src/fx.js`): converts amounts in real time when switching currencies via `open.er-api.com` (fallback `frankfurter.app`), anchored to the original input to prevent round-trip drift.
- **Receipt generator** (`src/receipt.jsx`): clean summary with editable **Tax/VAT (%)** and **Tip (%)**, exportable as a crisp 2× **PNG image** or **PDF / Print**.
- **Read-only share links** (`src/share.js`, `src/shareView.jsx`): zero-backend URL-hash sharing and `<iframe>` embed with QR payments (local paid status stays strictly private).
- **Local payment tracking & Pending view**: mark cash or bank transfers as **Paid**, and review all unpaid bills in **Pending**.
- **VietQR & international QR** (`src/pay.js`): VietQR (with optional account name and rounded amounts), PayPal.me / payment links, and uploaded QR images.
- **Sidebar productivity**: Pin bills, Group by Tag / Month, Filter by Date / Tag, Multi-select bulk Export / Tag / Delete, and `.evl` / `.json` drag-and-drop.
- **Rich Notes**: Bold (`Ctrl+B`), Italic (`Ctrl+I`), Underline (`Ctrl+U`), Strikethrough (`Ctrl+Shift+X`), lists, and clear formatting.
- **Place suggestions**: free OpenStreetMap autocomplete via Photon with clickable Google Maps links.
- **Multilingual & Themes**: English, Tiếng Việt, and 中文 · 5 built-in themes (`Evenly`, `Ocean`, `Violet`, `Rose`, `Midnight`) + supporter themes (`Pearl`, `Obsidian`).

## Status & Roadmap

- **v1.0 (Live on Vercel)** — Core expense splitting, live FX, receipts, share links, Pending view, VietQR & international QR, EN/VI/中文.
- **Planned** — PWA offline install, Android app (Capacitor / TWA), optional cloud account backup (Supabase), and supporter key verification for `Pearl` & `Obsidian`.

## Development

```bash
npm install
npm run dev
npm run build
```

`npm run build` outputs a single self-contained HTML file at `dist/index.html` (via `vite-plugin-singlefile`).

## Credits

Created by **Ivyn**.
- Support via [Ko-fi](https://ko-fi.com/devivyn)
- Tip in VND via [MoMo](https://me.momo.vn/X5IzT1tms2i5FjigIdIMt8)
