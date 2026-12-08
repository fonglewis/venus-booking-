# 匠愛家園場地預訂系統

高雄市岡山區大莊路350號

網頁放在 GitHub Pages，預訂資料存在 Google 試算表（透過 Google Apps Script）。
使用者不需要任何帳號，打開網址即可預訂。

## 檔案

| 檔案 | 用途 |
| --- | --- |
| `index.html` | 預訂網頁（GitHub Pages 顯示的頁面） |
| `Code.gs` | 貼到 Google Apps Script 的後端程式，負責讀寫試算表 |

## 設定步驟

### 一、建立後端（Google 試算表＋Apps Script）

1. 新增一份空白 Google 試算表，命名為「匠愛家園場地預訂」。
2. 「擴充功能」→「Apps Script」，用 `Code.gs` 的內容取代原本的程式碼，儲存。
3. （建議）把第一行 `const ADMIN_PIN = '';` 改成一組密碼，例如 `'8888'`。
   設定後，預訂不需密碼，但修改、標記清場、取消都要輸入密碼。
4. 「部署」→「新增部署作業」→ 類型「網頁應用程式」
   - 執行身分：我
   - 誰可以存取：所有人
5. 授權後，複製「網頁應用程式網址」（結尾是 `/exec`）。

### 二、把網址填進網頁

打開 `index.html`，找到：

```js
const API_URL='';
```

把網址貼進引號內，存檔並推上 GitHub。

### 三、開啟 GitHub Pages

儲存庫的 Settings → Pages → Source 選「Deploy from a branch」，
Branch 選 `main`、資料夾 `/ (root)` → Save。
約一分鐘後，網址會是 `https://<帳號>.github.io/<儲存庫名稱>/`。

## 之後修改

- 改 `index.html`（名單、用途選項、顏色）：推上 GitHub 即可，約一分鐘生效。
- 改 `Code.gs`（密碼、時段）：在 Apps Script 改完後，「部署」→「管理部署作業」→ 鉛筆 → 版本選「新版本」→ 部署。網址不變。

## 注意

- 任何拿到網址的人都可以預訂；未設定管理密碼時，也可以取消別人的預訂。
- 網頁上的人名與用途選項是公開的。
- 網頁每 30 秒自動更新一次預訂狀態。
