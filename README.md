# Order to Print

[Try the interactive demo](https://treysonwelch.com/demos/order-to-print/) · [All demos](https://treysonwelch.com/demos/)

> Independent portfolio project with synthetic data. Use fictional orders only. The demo exports SVG files without sending jobs to a printer. AI extraction requires a local installation. Hosted changes stay in memory and reset on reload.

Turn a roster or a short order note into editable event badges, review each proof, then download cut-marked SVG sheets.

A change as small as adding a second copy can put a badge on a different page. A misspelled name can spoil every copy. Order to Print keeps the order, proof and quantity together until a person approves them. The same renderer produces the proof and the artwork on the sheet.

![Reviewing a synthetic order with its measured badge preview, editable fields and approval queue](docs/review.png)

## Run locally

Use Node.js 24 with npm. The application runs on one machine and starts with eight fictional orders. CSV import, review and export work without an account, model or API key.

```sh
npm ci
npm start
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). The server binds to loopback. To use a different port, copy [.env.example](.env.example) to `.env`, change `PORT` and restart.

**The batch lives in server memory.** A browser refresh retains saved drafts and approvals. Stopping the server or replacing the batch clears them. Download finished sheets first. Use synthetic orders, especially while evaluating a model.

### A two-minute walkthrough

1. Select Maya Chen. Change the organization, pick a color theme and increase the quantity. **Guides** shows an inset reference on the proof. It stays off the printed sheet.
2. Choose **Save draft** to return later, or **Approve & next** to include every copy and advance. Saving edits as a draft removes prior approval.
3. Open **Print sheets**. The three preapproved sample orders make the first sheet available immediately. Compare A4 and US Letter and download each page as SVG.
4. Open the SVG in a browser. Choose the matching paper size, 100% scale, no margins and no headers or footers. Measure a test print before printing a batch. Some print drivers rescale automatically.
5. Use **Manage batch** to start empty or restore the examples. **Import orders** adds to the current queue.

![A4 preview with six approved badges in two sizes, crop marks and a download control](docs/sheets.png)

## Import a roster

Upload the [sample CSV](public/example.csv) or paste text using this header and column order.

```csv
name,organization,event,role,theme,size,quantity
Sasha Wells,"Moss, Ink & Co.",Fieldwork 2026,Speaker,Alpine,Standard,1
Eli Song,Open Orchard,Fieldwork 2026,Staff,Grove,Compact,3
```

| Field | Accepted values |
| --- | --- |
| Name, organization, event | Required, up to 40, 44 and 24 characters respectively. Text must fit and have glyphs in the Latin font subset. |
| Role | Speaker, Attendee, Staff, Sponsor, Volunteer |
| Theme | Alpine, Dusk, Grove, Clay, Lagoon |
| Size | Standard (90 × 55 mm), Compact (75 × 45 mm) |
| Quantity | 1–12 whole copies |

Import up to 50 rows per request, with a limit of 100 orders per batch and 64 KiB per JSON request. The server validates all rows and checks text fit before adding any orders. A failed import leaves the batch unchanged.

## Optional local AI extraction

The **Local AI** tab accepts one plain-language order at a time. It needs a local server supporting the OpenAI-compatible chat completions endpoint and JSON Schema response format. The app never downloads weights. Check your model's license and the server's logging settings before use.

The tested setup used [llama.cpp](https://github.com/ggml-org/llama.cpp) and the Q4_K_M file from [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF). Keep the model outside the project. With `llama-server` on your path, run this in a separate terminal, substituting the file path.

```sh
llama-server -m /path/to/model.gguf -a local --host 127.0.0.1 --port 8080 -c 2048
```

Set `LOCAL_MODEL=local` in `.env` and restart the app. Choose **Import orders → Local AI** and try this fictional request.

> Please make 2 Speaker badges for Rowan Hale from Blue Finch.

The model proposes a name, organization, role and quantity. The server checks the first three against the note, validates the schema and gives explicit counts such as “2 Speaker badges” precedence over the model's count. Event, size and theme start at demo defaults. Compare the original note with the fields, set the event and review the proof. The model has no tools or approval permissions. Ambiguity, worded counts and multiple names can still cause mistakes.

## Architecture

```mermaid
flowchart LR
  CSV[CSV roster] --> Parse[CSV parser]
  Note[Order note] --> Model[Optional local model]
  Parse --> Validate[Schema and text fit]
  Model --> Validate
  Validate --> Batch[In-memory order queue]
  Batch --> Review[React reviewer]
  Review -->|Draft| Render[SVG renderer]
  Render -->|Proof| Review
  Review -->|Save or approve revision| Batch
  Batch -->|Approved copies| Pack[Row packing]
  Pack --> Render
  Render --> Export[SVG sheet]
```

- **React, TypeScript and Vite** power the [review workspace](src/main.tsx) and [import and sheet views](src/panels.tsx).
- **Node HTTP** serves the built client and [JSON API](server/app.ts). A batch ID rejects writes after a reset. Order revisions prevent a stale tab from overwriting a newer review.
- **Zod and csv-parse** enforce the [order schema](shared/model.ts) and [import rules](server/intake.ts). The local model adapter accepts structured data only.
- **OpenType.js and SVG** handle [font measurement and rendering](server/art.ts). DM Sans comes from Fontsource under the SIL Open Font License. Exports embed the font data and license. The UI uses Phosphor icons.

## Engineering decisions

**Proof fidelity.** Each proof uses the same vector shapes and editable text as its exported counterpart. The renderer measures glyph advances, shrinks long labels within a limit, and rejects unsupported glyphs or illegibly small text. SVG viewers vary in support for embedded fonts and text length. Verify the final viewer before sending a sheet to a printer.

**Packing.** The [layout engine](server/layout.ts) sorts approved copies by decreasing height and picks the first row with room, starting a new row or page when needed. It reserves a 10 mm outer margin and a 4 mm gap for cut marks. Coverage divides badge area by total paper area. Keeping the artwork upright makes the output predictable and can leave unused space.

**Review and privacy.** One local process owns a shared batch. The server revalidates edits and composes sheets from approved records. A downloaded page is a snapshot. Regenerate it after changes. There is no authentication, durable storage or cross-tab live synchronization. Keep the server on loopback.

## Tests

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

The first command exercises imports, structured extraction, XML escaping, physical units, approval enforcement, stale writes and placement bounds. Playwright starts an isolated app on port 4197 and checks mobile review and an upload-to-download workflow. Set `PW_CHANNEL=chrome` to use installed Chrome. Set `TEST_LOCAL_AI=1` with the local model running under alias `local` to include the live extraction test. Otherwise that test is skipped.

## Limits and next steps

This version supports one badge design, five palettes and a Latin font subset. It produces RGB SVGs without bleed, color profiles or printer-specific calibration. A practical next step is a printable scale check. Additional script support would need font fallback and shaping tests. Persistent batches would need explicit storage, retention and access controls.

## Build the hosted demo

After installing dependencies and Playwright Chromium, run these commands from the project root.

```sh
npm run build:demo
npm run test:demo
```

Serve the contents of `showcase/` from a static HTTP server. Vite bundles the CSV parser, proof fonts, layout engine and renderer. The browser keeps the order queue in memory. Dependency notices are included in `third-party.txt`. The browser test exercises the build under a nested URL and checks for unexpected network requests. Use fictional examples only. Files you download remain on your device after a reset.
