# Open Design CMS Toolkit

快速為 Open Design 生成的單頁網站加入 JSON 內容管理後台。

## 三步驟設定

### 1. 部署 Worker（GitHub API 代理）

```bash
cd open-design-cms-toolkit
npx wrangler deploy worker.js --name my-cms-proxy
npx wrangler secret put GITHUB_TOKEN  # 輸入 GitHub PAT（repo 權限）
npx wrangler secret put GITHUB_REPO   # 輸入 "user/repo"
```

然後在 Cloudflare Dashboard 新增路由：
`cms-proxy.yourdomain.com/*` → 指向 `my-cms-proxy`

### 2. 生成 CMS 後台

```bash
node generate-admin.js index.html "專案名稱" \
  "https://cms-proxy.yourdomain.com" \
  "https://yoursite.pages.dev" \
  "你的密碼" > admin/index.html
```

這會自動：
- 分析 HTML 中的翻譯結構
- 生成 `admin/index.html`（分頁編輯器 + 即時預覽）
- 生成 `content/zh-TW.json` 和 `content/en.json`

### 3. 加入內容載入器

在網站 HTML 的 `</body>` 前加入這段 script：

```html
<script>
(function(){
  var s=document.createElement('script');
  s.src='content-loader.js';
  document.head.appendChild(s);
})();
</script>
```

或直接將 `content-loader.js` 的內容加到 translations 定義之後。

### 4. 部署

```bash
npx wrangler pages deploy . --project-name=your-project
```

## 檔案說明

| 檔案 | 用途 |
|------|------|
| `worker.js` | Cloudflare Worker — GitHub API 讀寫代理 |
| `generate-admin.js` | 從 HTML 生成 CMS 後台的腳本 |
| `content-loader.js` | 網站端內容載入器（可選） |

## 需求

- Node.js 18+
- Cloudflare 帳號（Pages + Workers）
- GitHub 帳號（儲存內容）
- GitHub Personal Access Token（repo 權限）
