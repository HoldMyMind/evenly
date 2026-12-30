<p align="center">
  <img src="src/logo.png" width="76" alt="Evenly logo" />
</p>

<h1 align="center">Evenly</h1>

<p align="center">
  <a href="#english">English</a> · <a href="#tiếng-việt">Tiếng Việt</a> · <a href="#中文">中文</a>
</p>

<p align="center">
  <a href="https://evenly-smoky.vercel.app/">
    <img src="https://img.shields.io/badge/Live%20Demo-evenly--smoky.vercel.app-19a24a?style=for-the-badge" alt="Live Demo" />
  </a>
  <a href="https://github.com/HoldMyMind/evenly/releases/latest">
    <img src="https://img.shields.io/badge/Android%20APK-Download%20Latest-3ddc84?style=for-the-badge&logo=android&logoColor=white" alt="Download Android APK" />
  </a>
  <a href="https://ko-fi.com/devivyn">
    <img src="https://img.shields.io/badge/Ko--fi-Support%20Ivyn-ff5e5b?style=for-the-badge&logo=kofi&logoColor=white" alt="Support on Ko-fi" />
  </a>
  <a href="https://me.momo.vn/X5IzT1tms2i5FjigIdIMt8">
    <img src="https://img.shields.io/badge/MoMo-Tip%20in%20VND-d82d8b?style=for-the-badge" alt="Tip via MoMo" />
  </a>
</p>

---

<a id="english"></a>

## English

Split shared expenses effortlessly. Local-first, multilingual (EN / VI / 中文), minimal transfers, live exchange rates, receipts, read-only share links, and VietQR / international payment QR codes.

👉 **Try Evenly now:** https://evenly-smoky.vercel.app/
📱 **Download Android APK:** https://github.com/HoldMyMind/evenly/releases/latest

No sign-up required. All bills stay locally in your browser unless you export or share them.

### Features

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

### Status & Roadmap

- **v1.0 (Live on Vercel):** Core expense splitting, live FX, receipts, share links, Pending view, VietQR & international QR, EN/VI/中文.
- **Planned:** PWA offline install, Android app (Capacitor / TWA), optional cloud account backup (Supabase), and supporter key verification for `Pearl` & `Obsidian`.

### Development

```bash
npm install
npm run dev
npm run build
```

`npm run build` outputs a single self-contained HTML file at `dist/index.html` (via `vite-plugin-singlefile`).

---

<a id="tiếng-việt"></a>

## Tiếng Việt

Chia chi phí chung gọn gàng. Ưu tiên lưu trên máy (local-first), hỗ trợ 3 ngôn ngữ (EN / VI / 中文), tối ưu số lần chuyển tiền, đổi tỷ giá thực tế, xuất hóa đơn ảnh/PDF, link chia sẻ chỉ-xem và mã VietQR / QR quốc tế.

👉 **Dùng thử ngay:** https://evenly-smoky.vercel.app/
📱 **Tải APK cho Android:** https://github.com/HoldMyMind/evenly/releases/latest

Không cần đăng ký tài khoản. Mọi hóa đơn được lưu ngay trên trình duyệt của bạn, trừ khi bạn tự xuất file hoặc chia sẻ.

### Tính năng nổi bật

- **Tối thiểu lượt chuyển tiền** (`src/settle.js`): tính bằng số nguyên chính xác (không bao giờ lẻ `.33đ`), hỗ trợ **Chia đều**, **Tùy chỉnh** (tự báo chưa chia/dư ra) và **Theo món**.
- **Đổi tiền theo tỷ giá thực tế** (`src/fx.js`): tự quy đổi ngay khi đổi đơn vị tiền tệ qua `open.er-api.com` (dự phòng `frankfurter.app`), giữ mốc số tiền gốc để đổi qua lại không bị lệch.
- **Tạo hóa đơn tổng hợp (`Receipt`)** (`src/receipt.jsx`): thêm được **Thuế VAT (%)** và **Tiền boa (%)**, xuất thành **ảnh PNG nét 2×** hoặc **PDF / In**.
- **Link chia sẻ chỉ-xem** (`src/share.js`, `src/shareView.jsx`): không cần backend, nén thẳng vào URL hash + có mã nhúng `<iframe>` (trạng thái *Đã trả* của người tạo luôn được ẩn).
- **Theo dõi thanh toán & mục Chờ thanh toán (`Pending`)**: đánh dấu **Đã trả** riêng trên máy (kể cả tiền mặt) và gom mọi hóa đơn còn khoản chưa trả vào một nơi.
- **VietQR & QR quốc tế** (`src/pay.js`): VietQR (có tên chủ TK, luôn làm tròn số tiền), link PayPal.me / Wise / Revolut, và tải lên ảnh QR cá nhân.
- **Tiện ích thanh bên**: Ghim hóa đơn, Nhóm theo Tag / Tháng, Lọc theo Ngày / Tag, Chọn nhiều để Xuất / Gắn tag / Xóa hàng loạt, và kéo thả file `.evl` / `.json`.
- **Ghi chú có định dạng**: In đậm (`Ctrl+B`), In nghiêng (`Ctrl+I`), Gạch chân (`Ctrl+U`), Gạch ngang (`Ctrl+Shift+X`), danh sách chấm/số, xóa định dạng.
- **Gợi ý địa điểm**: tự gợi ý miễn phí qua Photon (OpenStreetMap), bấm vào mở thẳng Google Maps.
- **Đa ngôn ngữ & Giao diện**: English, Tiếng Việt, 中文 · 5 theme có sẵn (`Evenly`, `Ocean`, `Violet`, `Rose`, `Midnight`) + 2 theme ủng hộ (`Pearl`, `Obsidian`).

### Trạng thái & Lộ trình

- **v1.0 (Đang chạy trên Vercel):** Chia tiền 3 chế độ, tỷ giá trực tiếp, xuất hóa đơn ảnh/PDF, link chia sẻ, mục Chờ thanh toán, VietQR & QR quốc tế, EN/VI/中文.
- **Dự kiến:** Cài đặt PWA offline, app Android (PWABuilder / Capacitor), tài khoản sao lưu đám mây (Supabase) và hệ thống key mở khóa cho `Pearl` & `Obsidian`.

### Chạy local

```bash
npm install
npm run dev
npm run build
```

Lệnh `npm run build` xuất ra một file HTML duy nhất tại `dist/index.html` (qua `vite-plugin-singlefile`).

---

<a id="中文"></a>

## 中文

轻松分摊共同消费。本地优先、支持三语（EN / VI / 中文）、最少转账次数、实时汇率换算、收据生成、只读分享链接以及 VietQR / 国际付款码。

👉 **立即体验：** https://evenly-smoky.vercel.app/
📱 **下载 Android APK：** https://github.com/HoldMyMind/evenly/releases/latest

无需注册账号。除非你主动导出或分享，所有账单数据仅保存在你的本地浏览器中。

### 核心功能

- **最少转账方案** (`src/settle.js`)：精确整数计算（避免出现小数尾差），支持 **均分**、**自定义金额**（自动提示未分配或超出金额）和 **按菜品分摊**。
- **实时汇率换算** (`src/fx.js`)：切换货币时通过 `open.er-api.com`（备用 `frankfurter.app`）实时换算，并锚定原始输入金额防止来回切换产生误差。
- **账单收据生成** (`src/receipt.jsx`)：可添加 **税费/VAT (%)** 与 **小费 (%)**，一键导出清晰的 2× **PNG 图片** 或 **PDF / 打印**。
- **只读分享链接** (`src/share.js`, `src/shareView.jsx`)：无需后端，压缩存储在 URL hash 中并支持 `<iframe>` 嵌入（本地“已付”状态完全隐藏）。
- **本地付款跟踪与待结算视图 (`Pending`)**：支持手动标记现金或转账为 **已付**，集中查看所有尚有未结款项的账单。
- **VietQR 与国际付款码** (`src/pay.js`)：支持 VietQR（可选户名、自动取整金额）、PayPal.me / Wise / Revolut 链接以及上传自定义二维码图片。
- **高效侧边栏**：置顶账单、按标签/月份分组、按日期/标签筛选、多选批量导出/打标签/删除，以及 `.evl` / `.json` 拖拽导入。
- **富文本备注**：加粗（`Ctrl+B`）、斜体（`Ctrl+I`）、下划线（`Ctrl+U`）、删除线（`Ctrl+Shift+X`）、项目符号/编号列表、清除格式。
- **地点推荐**：基于 Photon (OpenStreetMap) 的免费地点自动补全，点击可打开 Google 地图。
- **多语言与主题**：English、Tiếng Việt、中文 · 5 款内置主题（`Evenly`、`Ocean`、`Violet`、`Rose`、`Midnight`）+ 2 款支持者主题（`Pearl`、`Obsidian`）。

### 状态与路线图

- **v1.0（已部署至 Vercel）：** 三种分摊模式、实时汇率、收据导出、只读分享、待结算视图、VietQR 与国际付款码、EN/VI/中文。
- **计划中：** PWA 离线安装、Android 应用（PWABuilder / Capacitor）、可选云端备份账号（Supabase），以及 `Pearl` 与 `Obsidian` 主题兑换码系统。

### 本地开发

```bash
npm install
npm run dev
npm run build
```

`npm run build` 会通过 `vite-plugin-singlefile` 输出单个独立的 HTML 文件：`dist/index.html`。

---

## Credits

Created by **Ivyn**.
- Support via [Ko-fi](https://ko-fi.com/devivyn)
- Tip in VND via [MoMo](https://me.momo.vn/X5IzT1tms2i5FjigIdIMt8)
