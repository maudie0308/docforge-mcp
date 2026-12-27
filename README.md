# DocForge MCP — Agent-to-Office PDF, Excel, DOCX, Chart & Table Pipeline

[![Run on Apify Store](https://img.shields.io/badge/Apify%20Store-Run%20DocForge%20MCP-00A859?style=for-the-badge&logo=apify)](https://apify.com/juicy_attic/docforge-mcp)
[![MCP Streamable HTTP](https://img.shields.io/badge/MCP-Streamable%20HTTP-5144DC?style=for-the-badge)](https://apify.com/juicy_attic/docforge-mcp)
[![Commercial Support](https://img.shields.io/badge/PayPal-Commercial%20License-00457C?style=for-the-badge&logo=paypal)](https://paypal.me/maxmaudie0308)

[![DocForge MCP connector](https://glama.ai/mcp/connectors/io.github.maudie0308/docforge-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.maudie0308/docforge-mcp)

> **Hosted Cloud Endpoint (Live on Apify Store)**: [`https://apify.com/juicy_attic/docforge-mcp`](https://apify.com/juicy_attic/docforge-mcp) · **Studio Catalog**: [`https://maudie0308.github.io/max-ai-studio/`](https://maudie0308.github.io/max-ai-studio/)

Turn structured JSON, CSV, and Markdown from AI agents (**Claude, ChatGPT, Codex, Cursor, Windsurf**) and workflow tools (**n8n, Make, Zapier**) into client-ready **Excel workbooks (`.xlsx`), Word reports (`.docx`), styled PDFs (`.pdf`), crisp SVG charts (`.svg`), and reconciled datasets** — in under 1 second, with zero headless browser overhead.

Built as an **Apify Standby MCP Server + Batch Actor** with transparent **Pay-Per-Event (PPE)** billing. Failed runs and invalid inputs are **never billed**.

---

## Why DocForge MCP?

AI agents excel at reasoning and writing Markdown, but clients and teams expect **formatted `.xlsx` spreadsheets with working formulas, executive `.docx` proposals, clean `.pdf` deliverables, and crisp charts**.

- **5 Production Tools in 1 Endpoint**: Excel, Word, PDF, SVG Charts, and Multi-Table Reconciliation.
- **Native MCP Streamable HTTP (`/mcp`)**: Plug straight into Claude, Cursor, Codex, or Apify MCP (`mcp.apify.com`).
- **Dual Standby + Batch Mode**: Sub-second stateless HTTP calls for agents **and** classic Apify Console / API / n8n batch runs with downloadable Key-Value Store URLs.
- **Pure Node.js & Zero-Flake**: Deterministic generation (`exceljs`, `docx`, `pdfkit`, pure XSS-safe SVG) — no fragile web scraping, no external API keys, no Chromium bloat.

---

## Included Tools & Pay-Per-Event Pricing

| Tool / Action | Billing Event | What It Delivers |
| :--- | :--- | :--- |
| **`generate_excel`** | `excel-generated` | Multi-sheet `.xlsx` with styled headers, auto-fit column widths, freeze panes, auto-filters, `currency`/`percent`/`number`/`text` formats, live `SUM`/`AVERAGE`/`COUNT` summary formulas, and conditional highlights. |
| **`generate_docx`** | `docx-generated` | Corporate-ready `.docx` Word document from Markdown and/or structured sections (cover title block, H1–H3, bullets, numbered lists, callouts, styled tables, page-numbered footer). |
| **`generate_pdf`** | `pdf-generated` | Fast pure-Node `.pdf` with 4 built-in themes (`executive`, `minimal`, `invoice`, `modern`), metadata bar, tables, callouts, and automatic pagination. |
| **`generate_chart`** | `chart-generated` | Publication-grade, XSS-safe standalone `.svg` charts (`bar`, `horizontal_bar`, `line`, `area`, `pie`, `donut`, `kpi_grid`) with legends, gridlines, value labels, and custom hex palettes. |
| **`reconcile_tables`** | `table-reconciled` | Cross-table CSV/JSON cleaner, deduplicator, and amount reconciler detecting exact matches, mismatches, missing rows, and duplicates — with optional formatted `.xlsx` audit report (`includeExcel: true`). |

---

## Quick Connect: MCP Client Setup (Claude / Cursor / Codex)

Add DocForge MCP as a remote Streamable HTTP MCP server using your Apify API token:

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

### Direct REST Examples (n8n / Make / cURL)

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

---

## Batch Mode Example (Apify Console / API)

Pass `action` and its matching payload object (see `.actor/input_schema.json` for all 5 prefilled schemas):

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

Artifacts are written to the Actor's **Key-Value Store** with a direct `downloadUrl` and summary pushed to the **Default Dataset**. Set `"includeBase64": true` inside any tool payload to also return the encoded artifact inline.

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

## Commercial Support & Custom Workflows

Need custom branded templates (invoices, contracts, CJK font packs, ERP/Feishu/n8n pipelines) or a dedicated commercial license?
- Direct payment / sponsorship via PayPal: https://paypal.me/maxmaudie0308

