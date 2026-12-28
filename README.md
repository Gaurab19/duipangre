# Duipangre · दुईपाङ्ग्रे

*"Two-wheeler" in Nepali.* A prototype web app for riders who don't speak mechanic. Pick your motorcycle or scooter, explore it in 3D, find the part your mechanic just mentioned, ask an AI assistant about a fault, and find a workshop nearby.

> **Prototype status.** The 3D models are third-party models with uncleared licences, the specs are unverified, and there is no database or user accounts yet. See [What's real](#whats-real-and-what-isnt) before showing it to anyone as more than a draft.

## Features

| Area | What it does | Route |
|---|---|---|
| Catalogue | A short list of bikes, each with a real 3D model: a register of aligned rows with headline figures, plus a record pane for the active bike. Search, filters and sort appear once the list is long enough to need them, and live in the URL | `/explore`, `/brands/[slug]` |
| 3D explorer | Orbit, zoom, click or hover any part, numbered hotspots, exploded view, x-ray, isolate, deep links (`?part=chain`), keyboard shortcuts (`/` `E` `X` `I` `R` `Esc`) | `/bikes/[slug]` |
| Bike record | For a bike whose mesh is pending: spec ledger, every part, symptoms, the assistant, and an option to open your own `.glb` on the page | `/bikes/[slug]` |
| Parts guide | 54 components: what each does, how it works, how it fails, symptoms, care, and the words mechanics use for it | `/parts` |
| AI assistant | Claude, grounded in the parts and symptom knowledge, with structured answers (safety level, "see a mechanic" flag, related parts, sources). Falls back to an offline matcher | `/assistant`, and the *Ask AI* tab in the explorer |
| Workshops | Motorcycle workshops and dealers from OpenStreetMap, sorted by distance. Location is optional; city presets are provided | `/workshops` |
| My garage | Service diary, costs in NPR, reminders from your manual's intervals. Stored in localStorage, with export and import | `/garage` |
| REST API | Versioned, read-only catalogue API plus the assistant endpoint | `/api/v1/*` |

## Running it

Requirements: Node 24+ and pnpm.

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

### AI assistant (optional)

Without credentials the assistant uses its built-in offline guide, and the UI shows an "Offline guide" badge. To use Claude:

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

The server picks up either automatically through `new Anthropic()`. Set `DUIPANGRE_AI=off` to force the offline guide, for example in demos where you don't want API spend.

Model: `claude-opus-5-5` with adaptive thinking, `effort: "low"` (chat-style answers), structured output validated with Zod, and the server-side refusal fallback (`fallbacks: "default"`) enabled. The key is only read on the server (`src/server/**`, which imports `server-only`).

### Scripts

| Command | |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm lint` | ESLint (Next core-web-vitals + TypeScript) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest: catalogue integrity, catalogue query, model and poster files exist, the Duke GLB parses and maps to known parts, mesh mapping, assistant validation and retrieval |
| `MODEL_PATH=<file> pnpm model:check` | Reports how a candidate `.glb`/`.obj` maps onto the part-name contract before it is added |
| `node scripts/render-posters.cjs [baseUrl] [slug…]` | Renders each bike's card image from its 3D model into `public/posters/`. Needs Playwright (not a dependency; see the script header). Rebuild afterwards |
| `public/posters/*-studio.jpg` | 16:10 captures of the live stage (overlays hidden, spin off, three-quarter view), so the card and the studio show the same bike. Re-capture when materials or textures change, and give the file a new name so clients do not keep the old one |
| `node scripts/convert-duke-stl.mjs <in.stl> <out.glb> [--debug]` | Offline asset pipeline: turns the raw Duke STL into a segmented, painted GLB. `--debug` colours each region and prints a legend |
| `node scripts/draw-xpulse.mjs [out.glb]` | Draws pangre's likeness of the Hero Xpulse 200 4V in code (three.js shapes at Hero's published dimensions) and writes `public/models/pangre/xpulse-200-4v.glb`, one node per part. Shared helpers live in `scripts/lib/draw-kit.mjs` |
| `node scripts/segment-open-glb.mjs <in.glb> <out.glb> <motorcycle\|scooter> [--debug]` | Offline asset pipeline: splits an open model whose few big nodes hold the whole bike into standard-named parts (engine, tank, seat, exhaust, brakes, lights…), keeping its materials and textures. Turns the model to face +x. `--debug` writes `<out>.debug.glb` with one flat colour per part and prints a legend. Originals are in `assets-src/open/` |

## Stack

Next.js 16 (App Router, Cache Components, React Compiler) · React 19 · TypeScript (strict) · Tailwind CSS v4 · three.js with React Three Fiber and drei · Zod · Leaflet with OpenStreetMap and Overpass · Anthropic TypeScript SDK · Vitest.

## Architecture

```
src/
  domain/            Pure data and types. No React, no three.js.
    types.ts           Bike, 3D asset, ComponentInfo, licence and verification types
    catalog.ts         Manufacturers and bikes (specs marked "unverified" with a source note)
    components.ts      The parts knowledge base
    problems.ts        Symptom → likely parts, rider checks, urgency; riding tips
  features/
    explorer/          3D: asset loaders, mesh → component mapping, scene, UI,
                       plus the part and symptom panels both readers share
    studio/            Record page for bikes with no mesh: spec ledger, part
                       index, own-.glb viewer
    catalogue/         Pure catalogue query: parsing, filtering, sorting
    assistant/         Request/answer schemas, retrieval, offline engine, chat UI
    workshops/         Overpass client + map UI
  server/              Server-only: AI provider, HTTP envelope helpers, rate limiting
  app/                 Routes (pages + /api/v1)
tests/                 Vitest
legacy/                The original static HTML/JS prototype, untouched
```

### Key decisions

**One mesh-naming contract for every 3D source.** Each model, whether a GLB from our asset pipeline, one exported from Blender, or a user-loaded file, is a tree of nodes named like `fuel_tank`, `front_brake`, `chain` or `cvt_case`. `STANDARD_MESH_MAP` in `src/features/explorer/meshMap.ts` resolves those names to component IDs, and suffixes such as `.001`, `_left` and `_2` are stripped. The explorer only ever works with component IDs. When licensed or commissioned models arrive, they plug in by following the naming convention. No UI changes are needed.

**No generated stand-ins, but a bike no longer waits for its mesh.** An earlier version generated a simplified model for every bike from a layout description (frame type, wheel sizes, exhaust routing). The layouts were right, but the models looked like toys, and that undermined trust in the whole app, so they were removed.

The rule still holds, and it now decides what gets listed: **a bike is in the catalogue when a real, detailed model of it exists.** Nothing is drawn as a bike that isn't one, and an entry with nothing to show is not an entry. That is why the catalogue is short.

`Bike.assets` is allowed to be empty and `hasModel()` is the only branch. A bike added before its mesh arrives opens its record page instead of an empty stage: masthead, key figures, the full spec ledger, every part and symptom (the parts knowledge is written per drivetrain, not per model), the assistant, and the option to open the rider's own `.glb`. That surface exists so a model can be dropped in later without touching the UI, not as a way to pad the catalogue.

**Parts are filtered to the bike, not just the drivetrain.** The knowledge base is written per drivetrain, but an air-cooled scooter has no radiator, so `componentsForBike()` also filters on `Bike.cooling` (`air`, `oil`, `liquid`). A part carries `cooling` only when it exists on some engines; everything else stays in the list.

**Selecting a part highlights it, it does not dissolve the bike.** Clicking a part tints that part only. The rest of the bike fades to 45% (not 22%) and only when the rider ticks "Fade the rest of the bike", which is off by default. A stage where the bike turns semi-transparent the moment you click it reads as a rendering bug, not as focus.

**One record, two readers.** The studio's part panel and symptom list were extracted to `src/features/explorer/PartDetails.tsx` and `SymptomsPanel.tsx` so the 3D studio and the record page render the same part knowledge from one implementation. What was deliberately not extracted is the studio's parts overlay, camera dock, hotspot projector and title block: each needs a dozen studio-specific callbacks and would have turned into prop soup. The record page has its own simpler parts list on purpose.

**Light studio stage.** The 3D stage is a seamless "cyclorama": the floor is a `ShadowMaterial` plane over a background of the same colour, so the bike sits in space with only a real shadow-map shadow grounding it. drei's `ContactShadows` rendered nothing with three 0.187 here, and the cause wasn't pinned down, so it was replaced with a standard directional-light shadow map.

**Grounded, structured AI.** The assistant never answers free-form. The route retrieves knowledge snippets, which is a lexical stand-in for pgvector. The model returns a Zod-validated object. The server then drops any `relatedComponents` or `sources` that weren't in the known IDs or the retrieved set. If Claude is unavailable, refuses, or isn't configured, the deterministic offline engine answers from the same snippets. In that path, symptom matches take priority over part descriptions, so safety advice always surfaces.

**API contract.** Responses are `{ data, meta }` on success and `{ error: { code, message, details? } }` on failure. Every response carries an `x-request-id` header. Inputs are validated with Zod, and page sizes are clamped. The assistant is rate-limited to 20 requests per 10 minutes per client, using an in-memory limiter that is good enough for a single-instance prototype.

**No database yet.** The catalogue is typed TypeScript data, so the domain model can change cheaply. The planned move is PostgreSQL with PostGIS (workshops) and pgvector (retrieval). The `/api/v1` contracts are designed so that move doesn't change the clients.

**Raw meshes go through an offline pipeline, not a runtime loader.** The Duke mesh from the old prototype is a single STL with no names, materials or UVs. The texture PNGs that came with it are UV atlases, and an STL has no UVs to map them onto, so they can't be used. `scripts/convert-duke-stl.mjs` welds vertices and splits the mesh into connected components using union-find. It finds the wheels (round, thin, touching the ground) and classifies each component into a region (frame, tank, fork, brakes and so on) using position and shape rules. It then applies a KTM-style paint scheme and crease-angle normals, and exports a GLB whose node names follow the mesh-naming contract. The browser loads a 9 MB GLB instead of parsing an STL. Region assignment is heuristic, so a few small pieces are mislabelled. The sources live in `assets-src/duke/`, which is not served.

**The Xpulse 200 4V is drawn in code instead of sourced.** No freely licensed Xpulse mesh exists, so `scripts/draw-xpulse.mjs` builds a likeness from three.js primitives, using helpers from `scripts/lib/draw-kit.mjs`:
- lathes for the tyres (with cut dual-purpose blocks), rims, hubs, lamps and covers;
- 36 tangent-laced spokes per wheel;
- tubes for the frame and cables;
- lofts and channels for the tank, seat and fenders;
- extrusions for the cases, shrouds, petal discs and sprockets.

It uses Hero's published figures for the Standard trim: 1,410 mm wheelbase, 825 mm seat, 220 mm clearance, 90/90-21 and 120/80-18 tyres, 276 and 220 mm discs. Proportions and colours were matched against Hero's side-on studio image of the Black Sports Red scheme, scaled by the wheelbase (about 294 px/m). The 27° rake and every surface are still estimates, and no logos are drawn. It writes one node per part (47 parts), so every boundary is exact. `referenceModelSlug` points dual-sport and enduro bikes without a mesh at it. The file is about 9 MB uncompressed (the app's GLTFLoader has no meshopt/Draco decoder); it gzips in transit.

**The open models are split up by the same kind of offline pass.** The three vinish.dev models (`public/models/open/`) arrive as six nested nodes (Body, Fork, Swingarm, Wheel_Front, Wheel_Rear, Side_Stand). The app tags a node by its name and stops there, so "Body" made the whole bike one part. `scripts/segment-open-glb.mjs` (uses the dev dependency `@gltf-transform/core`) bakes the transforms and splits every primitive into connected pieces. It sorts each piece into a part by its material name (Seat, Exhaust, Lamp_Red, Chain…), source node, position relative to the wheels, and shape. Leftover pieces join the nearest classified piece, or fall back to frame/fork/swingarm. Result: street 29 parts, cafe racer 28, scooter 20. Boundaries are approximate. A few small fittings land in a neighbouring part, and parts the source never modelled separately (such as a rear drum brake inside the hub) can't be separated. `tests/catalog.test.ts` checks that every mesh maps to a part and that the core parts exist.

The mesh's geometry (V-twin, trellis frame, single-sided swingarm) is a **1290 Super Duke R**, not a 200 Duke. It is catalogued as its own bike (`ktm-1290-super-duke-r`) and is not presented as the 200. A bike page opens with `bike.assets[0]`.

**The Vespa is shaded from its own material names, not from guesses.** The OBJ's `usemtl` groups are the original V-Ray materials (`VRayMtl2SG` paint, `5SG`/`8SG` engine metal, `11SG` chrome, `4SG` tyres, `6SG` seat and dark rubber). The MTL is black and untextured, so `loadVespaObj` reads it only for the names, then rebuilds each group as PBR: painted panels get the repainted atlas with a clearcoat, chrome gets true metalness, the seat and tyres stay rough. Assigning by region instead (the previous behaviour) painted the seat and mirrors like the body, which is why the scooter looked like a toy. The body atlas is repainted at load time: the grey regions of its texture atlas are recoloured to the bike's paint, and its normals are smoothed. It is a generic modern Vespa body, not specifically the VXL.

**Hotspots are DOM, not drei `<Html>`.** `<Html>` creates a React root per label. Toggling many at once (for example during explode) raced React's commit and threw a `removeChild` error. The labels are now ordinary buttons in one overlay, positioned each frame by projecting their 3D anchors.

### API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/manufacturers` | |
| GET | `/api/v1/vehicles?brand=&type=&q=&model=3d\|pending&page=&pageSize=` | `model` filters on mesh availability; items carry `hasModel`; `pageSize` ≤ 100 |
| GET | `/api/v1/vehicles/{slug}` | 404 `not_found` |
| GET | `/api/v1/components?category=&type=&q=` | |
| GET | `/api/v1/components/{id}` | |
| POST | `/api/v1/assistant` | `{ question, bikeSlug?, componentId?, history? }`; 400 `invalid_json` / `validation_failed`, 429 `rate_limited` |

## What's real and what isn't

- **3D models are detailed, not exact.** They are third-party models, not manufacturer CAD. Part regions are assigned by us and may be approximate. The Vespa model is low-poly.
- **Specs are unverified.** Each bike has `specStatus: "unverified"` and a source note, and the UI shows an *Unverified* badge.
- **No part numbers or prices are invented.** The parts guide explains parts; it doesn't sell them.
- **Workshops are raw OpenStreetMap data.** They are not ratings. Coordinates go to the public Overpass API only when the user searches, and nothing is stored.
- **Third-party assets: licence NOT cleared.** `public/models/duke/duke.glb` (converted from `assets-src/duke/duke.stl`) and `public/models/vespa/` (OBJ and textures) came from the original prototype with no licence information. They are flagged in the catalogue (`clearedForPublic: false`) and in the UI. **Remove them or obtain a licence before any public deployment.**

## Adding a bike

Two steps, and they are independent.

1. **Catalogue it.** Add a `Bike` to `src/domain/catalog.ts` with the four `quick` figures (Power, Torque, Kerb weight, Tank), its specs, `specStatus: "unverified"`, the source note and `assets: []`. The bike immediately gets a record page with parts, symptoms and the assistant. Add a manufacturer if the brand is new.
2. **Give it a model.** Check the file against the part-name contract first:

   ```bash
   MODEL_PATH=~/Downloads/classic350.glb pnpm model:check
   ```

   It prints the triangle and texture count, the model's extent, and which parts will be clickable (and which meshes it did not recognise). Then put the files under `public/models/<slug>/`, add a `Vehicle3DAsset` to `assets`, and render a poster into `public/posters/`. The bike opens in the 3D studio with no other change: `hasModel()` switches the surface, and a mesh with no poster yet shows its figures on the card rather than reading "Model pending".

### 3D model requirements

What a model needs before it can be added:

| | Requirement |
|---|---|
| **Format** | **`.glb`** (binary glTF 2.0) is best. `.gltf` + `.bin` + textures, `.fbx` or `.blend` are fine, and get converted to GLB in Blender. `.obj` + `.mtl` + textures works but loses materials quality. Avoid `.stl`: it has no colours, materials or part names (the Duke had to be painted by a script) |
| **Separate parts** | Mechanical parts as **separate objects**, not one merged mesh: wheels, forks, tank, seat, engine, exhaust, brakes, chain or CVT, frame, handlebar, lights. This is what makes parts clickable. Ideally named like `fuel_tank`, `front_brake` (see `STANDARD_MESH_MAP`); otherwise we rename them in Blender |
| **Materials** | PBR materials (base colour, metalness, roughness, normal maps). Textures at 2K, 4K at most |
| **Detail** | Roughly 100k–1M triangles. Under ~50k looks low-poly up close; over ~2M is too heavy for phones |
| **Scale and pose** | Real-world scale, upright on its wheels, on its side stand or upright; no rider |
| **Licence** | Must allow use in a public web app (for example CC BY, or a royalty-free commercial licence). Note the author and link: this goes into `licence` in the catalogue. "Editorial use only" or no licence is not usable |

Where to look: Sketchfab (filter "Downloadable" and check the licence), CGTrader and TurboSquid (paid, royalty-free), and Blender Market. Search the exact model name plus "rigged" or "high poly" and check the wireframe preview for separate parts.

### Sourcing a model for a subcontinent bike (checked December 2026)

No model of a specific Indian/Nepal-market bike could be fetched anonymously under a licence that allows a public web app. What exists:

| Option | Model | Licence / access | Verdict |
|---|---|---|---|
| Sketchfab | Royal Enfield Classic 350, by Mansoor | CC-BY; download requires a free Sketchfab account | Closest usable option. Download it, then `pnpm model:check` |
| Sketchfab | Bajaj Pulsar 135 LS, by e-restrepo1114 | CC-BY; account required | Same |
| Free3D | Royal Enfield Classic (Battle Green) | $159, editorial use only | Not usable in a public app |
| CGTrader / TurboSquid | Hero Splendor | $8 paid, or editorial-only | Not usable without purchase |
| vinish.dev | Generic street bike / cafe racer / scooter | CC BY 4.0, downloads anonymously | Rejected: each is a single `Body` mesh plus fork and wheels, so 6 parts map instead of ~51. A generic shape makes the parts experience collapse and misrepresents a specific bike |

The contract is what makes a download cheap to integrate: export or rename the mechanical parts per `STANDARD_MESH_MAP`, and the explorer picks them up with no UI change. Common alternative spellings (`Wheel_Front`, `Fork`, `Body`) are already accepted.

## Known limitations

- A removed or unknown bike URL renders the not-found page with HTTP 200, because `notFound()` runs inside a streamed Suspense boundary.
- Overpass and OSM tile servers are community-run and rate-limited. The client tries three Overpass mirrors with one backoff pass. A production version should proxy and cache through `/api/v1/workshops` and use a commercial tile provider.
- The rate limiter and AI-disable timer live in process memory, so they reset on restart and aren't shared between instances.
- Garage data lives in one browser only.
- No i18n yet. The UI is English with Nepali touches, and the retrieval understands some romanised Nepali (for example *chain set gayo*).
- The R3F bundle is heavy for low-end phones. Model building is synchronous on the main thread, taking roughly tens of milliseconds per bike.

## Legacy prototype

The original HTML/CSS/JS version is preserved unchanged in [`legacy/`](legacy/). Open `legacy/index.html` through any static server.
