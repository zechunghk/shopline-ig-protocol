# SHOPLINE IG Username Binding Automation

自動將 IG username 綁定到 SHOPLINE 客戶備註既瀏覽器自動化工具。

## 目的

呢個工具自動化以下流程：

1. **Message Center** - 搵有問題既顧客，記低顧客名
2. **Instagram** - 搵顧客既 IG username
3. **SHOPLINE** - 將 IG username 加入顧客備註

## 資料夾結構

```
shopline-ig-protocol/
├── protocols/
│   └── shopline-ig-added.md   # 已完成顧客既記錄
├── scripts/
│   └── shopline-ig-bind.ts    # 自動化腳本 (Playwright)
├── package.json
├── .env.example
└── README.md
```

## 使用方法

### 前置需求

- Node.js 18+
- Google Chrome / Chromium
- 有效既 SHOPLINE / Instagram 登入資料

### 安裝

```bash
# 安裝依賴
npm install

# 安裝 Playwright 瀏覽器
npx playwright install chromium
```

### 設定 credentials

```bash
# 複製環境變數模板
cp .env.example .env

# 編輯 .env，填入你的登入資料
SHOPLINE_EMAIL=your_email@gmail.com
SHOPLINE_PASSWORD=your_password
```

### 運行自動化

```bash
# 方式 1：直接運行（需要先設定 .env）
npx tsx scripts/shopline-ig-bind.ts

# 方式 2：使用 npm script
npm run bind
```

### 運行時注意

- **2FA**：如果需要 2FA，自動化會暂停，等你喺瀏覽器手動輸入驗證碼
- **不要關閉瀏覽器**：自動化需要透過瀏覽器操作，請保持開啟
- **30秒後自動關閉**：完成後瀏覽器會喺30秒後自動關閉

### 執行後檢查

- 查看 `protocols/shopline-ig-added.md` 確認更新
- 如果有失敗既顧客，睇睇邊個步驟出錯

## Protocol 流程

```
Message Center              Instagram DM              SHOPLINE Users
     │                          │                          │
     ▼                          ▼                          ▼
搵顧客對話 ──────────► 搜顧客搵username ──────────► 加備註
     │                          │                          │
     │                          │                          │
     ▼                          ▼                          ▼
記錄顧客名 ──────────► 記錄IG username ──────────► 更新log
```

## 注意事項

- 2FA 需要手動輸入（瀏覽器弹出嗰時）
- 每個步驟後會等 2-3 秒等頁面 loading
- 如果搵唔到顧客，會 skip 並報告
- 每次運行會檢查 `shopline-ig-added.md` 避免重複

## 安全提醒

- **永遠唔好 commit .env 檔案** — 佢包含敏感資料
- **密碼已移除** — 預設 credentials 已从代码中移除，改用環境變數
- 如果發現 credentials 洩漏，請立即更換

## Credential

預設使用：
- SHOPLINE Message Center: `ccyee2@gmail.com` (請喺 `.env` 更新)
- IG / SHOPLINE: 使用 `.env` 入面既帳號

如需更換，編輯 `.env` 檔案。