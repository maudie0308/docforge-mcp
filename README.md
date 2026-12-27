# DocForge MCP — Agent-to-Office PDF, Excel, DOCX, Chart & Table Pipeline

[![Run on Apify Store](https://img.shields.io/badge/Apify%20Store-Run%20DocForge%20MCP-00A859?style=for-the-badge&logo=apify)](https://apify.com/juicy_attic/docforge-mcp)
[![MCP Streamable HTTP](https://img.shields.io/badge/MCP-Streamable%20HTTP-5144DC?style=for-the-badge)](https://apify.com/juicy_attic/docforge-mcp)

[![DocForge MCP connector](https://glama.ai/mcp/connectors/io.github.maudie0308/docforge-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.maudie0308/docforge-mcp)

> **Hosted Cloud Endpoint (Live on Apify Store)**: [`https://apify.com/juicy_attic/docforge-mcp`](https://apify.com/juicy_attic/docforge-mcp) · **OAuth MCP Gateway**: `https://mcp.apify.com/?actors=juicy_attic/docforge-mcp` · **Studio Catalog**: [`https://maudie0308.github.io/max-ai-studio/`](https://maudie0308.github.io/max-ai-studio/)

Turn structured JSON, CSV, and Markdown from AI agents (**Claude Desktop, Cursor, Windsurf, VS Code, ChatGPT, Codex**) and workflow tools (**n8n, Make, Zapier**) into client-ready **Excel workbooks (`.xlsx`), Word reports (`.docx`), styled PDFs (`.pdf`), crisp SVG charts (`.svg`), and reconciled datasets** — in under 1 second, with zero headless browser overhead.

Built as an **Apify Standby MCP Server + Batch Actor** with transparent **Pay-Per-Event (PPE)** billing. Invalid inputs, path-traversal rejections, and failed runs are **never billed ($0)**.

---

## Free Trial & Transparent Pricing

- **Apify Free Plan includes $5/month in free platform credits** (no credit card required to start) — enough for **330+ Excel, Word, or PDF generations** (`$0.015`/call), **625 SVG charts** (`$0.008`/call), or **250 multi-table reconciliations** (`$0.020`/call) every month.
- **$0 billed on errors:** Invalid inputs, oversized payloads, or failed executions never trigger a tool charge (`Actor.charge()` runs only after non-empty artifact generation succeeds).
- **Zero-config batch demo:** Open [DocForge MCP on Apify Store](https://apify.com/juicy_attic/docforge-mcp), click **Try for free**, and hit **Start** with the prefilled offline sample workbook.

| Tool / Action | Billing Event | Price (USD / Call) | Calls per $5 Credit | What It Delivers |
| :--- | :--- | :---: | :---: | :--- |
| **`generate_excel`** | `excel-generated` | `$0.015` | 333 | Multi-sheet `.xlsx` with styled headers, auto-fit column widths, freeze panes, auto-filters, `currency`/`percent`/`number`/`text` formats, live `SUM`/`AVERAGE`/`COUNT` summary formulas, and conditional highlights. |
| **`generate_docx`** | `docx-generated` | `$0.015` | 333 | Corporate-ready `.docx` Word document from Markdown and/or structured sections (cover title block, H1–H3, bullets, numbered lists, callouts, styled tables, page-numbered footer). |
| **`generate_pdf`** | `pdf-generated` | `$0.015` | 333 | Fast pure-Node `.pdf` with 4 built-in themes (`executive`, `minimal`, `invoice`, `modern`), metadata bar, tables, callouts, and automatic pagination. |
| **`generate_chart`** | `chart-generated` | `$0.008` | 625 | Publication-grade, XSS-safe standalone `.svg` charts (`bar`, `horizontal_bar`, `line`, `area`, `pie`, `donut`, `kpi_grid`) with legends, gridlines, value labels, and custom hex palettes. |
| **`reconcile_tables`** | `table-reconciled` | `$0.020` | 250 | Cross-table CSV/JSON cleaner, deduplicator, and amount reconciler detecting exact matches, mismatches, missing rows, and duplicates — with optional formatted `.xlsx` audit report (`includeExcel: true`). |

> *Pricing reflects Apify Free-tier PPE rates. Paid Apify tiers receive automatic volume discounts (Bronze 10% off, Silver 20% off, Gold 30% off). Apify platform actor-start fee (`apify-actor-start`) is `$0.00005` per GB start.*

---

## 1-Click MCP Connect (Claude Desktop, Cursor, Windsurf, VS Code, n8n)

### Option 1 — Apify Hosted OAuth Gateway (No Manual API Token Needed)

Use Apify's OAuth-enabled MCP endpoint in Claude Connectors, Cursor, or any OAuth-capable MCP client:

```text
https://mcp.apify.com/?actors=juicy_attic/docforge-mcp
```

### Option 2 — Direct Standby Streamable HTTP (`/mcp`)

Use your Apify API token (`Authorization: Bearer <YOUR_APIFY_TOKEN>`) for sub-second stateless MCP calls:

- **Cursor (`~/.cursor/mcp.json`) / Windsurf (`~/.codeium/windsurf/mcp_config.json`):**

```json
{
  "mcpServers": {
    "docforge": {
      "url": "https://juicy-attic--docforge-mcp.apify.actor/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_APIFY_TOKEN>"
      }
    }
  }
}
```

- **VS Code (`.vscode/mcp.json`):**

```json
{
  "servers": {
    "docforge": {
      "type": "http",
      "url": "https://juicy-attic--docforge-mcp.apify.actor/mcp",
      "headers": {
        "Authorization": "Bearer ${input:apify_token}"
      }
    }
  }
}
```

- **Claude Desktop (`claude_desktop_config.json` via `mcp-remote`):**

```json
{
  "mcpServers": {
    "docforge": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://juicy-attic--docforge-mcp.apify.actor/mcp",
        "--header",
        "Authorization: Bearer <YOUR_APIFY_TOKEN>"
      ]
    }
  }
}
```

- **n8n (HTTP Request Node):**
  - **Method:** `POST`
  - **URL:** `https://juicy-attic--docforge-mcp.apify.actor/api/tools/generate_excel`
  - **Header:** `Authorization: Bearer {{$env.APIFY_TOKEN}}` and `Content-Type: application/json`
  - **Body (JSON):** Tool arguments directly (see cURL examples below).

---

## Example Output

Calling `generate_excel` on Apify returns structured JSON with a direct downloadable Key-Value Store URL (add `"includeBase64": true` to also receive the file bytes inline):

```json
{
  "action": "generate_excel",
  "fileName": "2f7b918d-f7ef-4c40-a119-3c82b5d4aca7-sales.xlsx",
  "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "sizeBytes": 6977,
  "downloadUrl": "https://api.apify.com/v2/key-value-stores/<STORE_ID>/records/2f7b918d-f7ef-4c40-a119-3c82b5d4aca7-sales.xlsx"
}
```

*(When running locally outside Apify without `DOCFORGE_OUTPUT_DIR`, `downloadUrl` returns a self-contained `data:` URI.)*

---

## Why DocForge MCP?

AI agents excel at reasoning and writing Markdown, but clients and teams expect **formatted `.xlsx` spreadsheets with working formulas, executive `.docx` proposals, clean `.pdf` deliverables, and crisp charts**.

- **5 Production Tools in 1 Endpoint**: Excel, Word, PDF, SVG Charts, and Multi-Table Reconciliation.
- **Native MCP Streamable HTTP (`/mcp`)**: Plug straight into Claude Desktop, Cursor, Windsurf, VS Code, Codex, or Apify MCP (`mcp.apify.com`).
- **Dual Standby + Batch Mode**: Sub-second stateless HTTP calls for agents **and** classic Apify Console / API / n8n batch runs with downloadable Key-Value Store URLs.
- **Pure Node.js & Zero-Flake**: Deterministic generation (`exceljs`, `docx`, `pdfkit`, pure XSS-safe SVG) — no fragile web scraping, no external API keys, no Chromium bloat.

---

## Direct REST & Batch Examples

### Direct REST (n8n / Make / cURL)

**Generate a formatted Excel workbook with `SUM` formulas and conditional highlights:**

```bash
curl -X POST "https://juicy-attic--docforge-mcp.apify.actor/api/tools/generate_excel" \
  -H "Authorization: Bearer <YOUR_APIFY_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "fileName": "sales.xlsx",
    "sheets": [
      {
        "name": "Sales",
        "columns": [
          { "key": "region", "header": "Region" },
          { "key": "sales", "header": "Net sales", "format": "currency", "summary": "SUM" }
        ],
        "rows": [
          { "region": "West", "sales": 12500 },
          { "region": "East", "sales": 9100 }
        ],
        "highlights": [
          { "key": "sales", "operator": "greaterThan", "value": 10000, "color": "#BCF5DC" }
        ]
      }
    ]
  }'
```

**Render a standalone SVG chart:**

```bash
curl -X POST "https://juicy-attic--docforge-mcp.apify.actor/api/tools/generate_chart" \
  -H "Authorization: Bearer <YOUR_APIFY_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "bar",
    "title": "Regional sales",
    "data": [
      { "label": "West", "value": 12500 },
      { "label": "East", "value": 9100 }
    ]
  }'
```

### Batch Mode (Apify Console / API)

Pass `action` and its matching payload object (see `.actor/input_schema.json` for all 5 offline-ready prefilled schemas):

```json
{
  "action": "reconcile_tables",
  "reconcile_tables": {
    "leftRows": "id,amount\nA,120\nB,75",
    "rightRows": [
      { "id": "a", "amount": 120 },
      { "id": "B", "amount": 70 }
    ],
    "keyColumn": "id",
    "amountColumn": "amount",
    "includeExcel": true
  }
}
```

---

## FAQ

**Why does opening the Standby URL directly in a browser return `HTTP 401`?**  
Apify Standby Actors require authentication via `Authorization: Bearer <YOUR_APIFY_TOKEN>` on direct `/mcp` and `/api/tools/*` requests. To connect without manually pasting an API token, use **Option 1** (`https://mcp.apify.com/?actors=juicy_attic/docforge-mcp`) with OAuth sign-in.

**Where are generated Excel, Word, PDF, and SVG files stored?**  
On Apify, every generated artifact is written to the Actor's **Default Key-Value Store** and returned with a direct `downloadUrl` (plus a summary record in the **Default Dataset** during batch runs). Pass `"includeBase64": true` in any tool payload to also return the encoded file inline.

**Am I charged if my input is invalid or a tool fails?**  
No — invalid JSON schemas, oversized payloads (> 5 MiB or > 50,000 rows), and failed executions are **$0 (never billed)**. `Actor.charge()` runs only after a non-empty artifact is successfully produced and stored.

**Can I self-host DocForge MCP with Docker?**  
Yes! DocForge MCP is MIT-licensed and ships with a standalone `Dockerfile.mcp`:

```bash
docker build -f Dockerfile.mcp -t docforge-mcp .
docker run --rm -p 8080:8080 docforge-mcp
```

---

## Local Development & Verification

```bash
npm install
npm run typecheck
npm run build
npm test
npm run start:mcp
```

- Health check: `GET http://localhost:8080/health`
- MCP endpoint: `POST http://localhost:8080/mcp`
- Limits: 5 MiB max payload, 50,000 rows max per input table.
- Security & Billing: Filenames are sanitized against path traversal, SVG/XML outputs are properly escaped, and `Actor.charge()` executes only on Apify after non-empty artifact generation succeeds.

---

## Custom Enterprise / Self-Hosted Support

Need custom branded templates (invoices, contracts, CJK font packs, ERP/n8n pipelines) or dedicated commercial support for self-hosted deployments?

[![Commercial Support](https://img.shields.io/badge/PayPal-Commercial%20License-00457C?style=for-the-badge&logo=paypal)](https://paypal.me/maxmaudie0308)
