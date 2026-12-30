# Evenly

Split shared expenses effortlessly — local-first, multilingual (EN / VI / 中文), minimal transfers, live exchange rates, receipts, read-only share links, and VietQR / international payment QR codes.

Created by **Ivyn**.

## Features

- **Minimal transfers** (`src/settle.js`): exact integer math (never fractional VND) across Equal, Custom, and Itemized splits.
- **Live currency conversion** (`src/fx.js`): converts entered amounts in real time when switching currencies using `open.er-api.com` (fallback `frankfurter.app`).
- **Receipt generator** (`src/receipt.jsx`): clean summary with VAT/Tax & Tip, exportable as crisp 2× PNG image or PDF/Print.
- **Read-only share links** (`src/share.js`, `src/shareView.jsx`): zero-backend URL-hash sharing + `<iframe>` embed with QR payments (local paid status stays private).
- **Local payment tracking & Pending view**: mark cash or bank transfers as **Paid**, see all bills with unpaid balances in **Pending**.
- **VietQR & international QR** (`src/pay.js`): VietQR (with optional account name), PayPal.me / payment links, and uploaded QR images.
- **Sidebar productivity**: Pin bills, Group by Tag / Month, Filter by Date / Tag, Multi-select bulk Export / Tag / Delete, and `.evl` / `.json` drag-and-drop.
- **Rich Notes**: Bold, Italic, Underline, Strikethrough, Lists, Clear formatting.
- **Themes**: Evenly, Ocean, Violet, Rose, Midnight + supporter themes **Pearl** & **Obsidian**.

## Development

```bash
npm install
npm run dev
npm run build
```

`npm run build` outputs a single self-contained HTML file at `dist/index.html` (via `vite-plugin-singlefile`).
