# 3D model shortlist

Real-bike models found on Sketchfab on 2026-12-16 using its public search API (`downloadable=true`). Each was checked visually from its preview. Downloading needs a free Sketchfab account.

**Not checked yet:** these are community models, not manufacturer CAD. Until a file is downloaded and inspected, we don't know whether parts are separate objects (that is what makes them clickable), how accurate the model is, or the exact model year.

## Recommended

| Bike | Kind | Triangles | Licence | Author | Link |
|---|---|---|---|---|---|
| Royal Enfield Hunter 350 | Modelled | 549k | CC BY | keshavckm1 | https://sketchfab.com/3d-models/none-181adce5a476412e8bcc272883225397 |
| Yamaha YZF-R15 (V4 styling) | Modelled | 1.05M | CC BY | niev | https://sketchfab.com/3d-models/none-4d15543f73334cf280fe1c2a42b3b428 |
| Royal Enfield Classic (Desert Storm paint) | **Scan of a real bike** | 500k | CC BY | adderecreations | https://sketchfab.com/3d-models/none-c281cd335877408bb541c9f5e3f647d0 |
| Vespa LX 125 (the VXL's sibling) | **Scan of a real scooter** | 100k | CC BY | axlvisual | https://sketchfab.com/3d-models/none-c2f8e53e5ce54c2786e7b95e4ee93f58 |
| Bajaj Pulsar (150/220, recent) | Modelled | 500k | Sketchfab Free Standard | raobott | https://sketchfab.com/3d-models/none-8a76e4c77c46435ca5371ee10ed2956e |

## Possible

| Bike | Notes | Licence | Link |
|---|---|---|---|
| Royal Enfield Classic 350 | 733k triangles. The preview only shows the rear, so quality is unclear | CC BY | https://sketchfab.com/3d-models/none-f6495bfbffe443e89c499a2ba8766c88 |
| KTM 390 Duke (2017, gen 2) | 1.77M triangles, but untextured grey clay. It would need painting like the Super Duke | Free Standard | https://sketchfab.com/3d-models/none-ede1022f3f334db2b400cc5aeddb26eb |
| Vespa Primavera Sprint | Clean and detailed, but 2.3M triangles, so heavy | CC BY | https://sketchfab.com/3d-models/none-5b501ed444834140a6c335c7af17d6cc |
| Kawasaki Z650 | Scan of a real bike, 1.3M triangles | CC BY | https://sketchfab.com/3d-models/none-5f17f9751632491c8ff0f251da824161 |
| Pulsar 135 LS, Yamaha FZ16 | Low detail (24k and 37k triangles), but CC BY | CC BY | https://sketchfab.com/3d-models/none-36d04d99171e4d59b540c25d8650dbd5, https://sketchfab.com/3d-models/none-c522b1bae9c2425db12d435ecb5e8783 |

No usable downloadable model was found for: Honda Shine, Dio (only 13k–22k-triangle ones), Activa, Hero Splendor, TVS NTORQ, Apache RTR 160 4V, Suzuki Access, Yamaha MT-15, Himalayan 450 (only one with a rider on it), or the current 200 and 390 Duke.

## Licences

- **CC BY 4.0:** commercial use is allowed. The site must credit the author with the licence and a link, and say that we changed the model.
- **Sketchfab Free Standard:** read Sketchfab's licence terms before a public launch, especially the rules on redistribution. A web app serves the file to every visitor.
- Models can carry manufacturer logos and names, which are trademarks. That's fine for a private prototype. Check before a public or commercial launch.

## Scans vs. modelled bikes

- **Scans** (photogrammetry) capture a real physical bike, scratches and dirt included. They usually come as one fused mesh with lighting baked into the texture, often with a piece of ground under it. They look the most real, but parts can't be clicked unless someone cuts the mesh apart in Blender.
- **Modelled** bikes are built by an artist from reference photos. They are cleaner, often split into parts, and have proper materials. They are usually the better base for the explorer.

## Downloading

1. Sign in to Sketchfab (free account).
2. Open the link and click **Download 3D model**.
3. Choose **glTF Binary (.glb)**, the "autoconverted format". If the original `.blend` or `.fbx` is also offered, download that too: it often keeps part names that the autoconversion merges.
4. Put the files in `assets-src/incoming/`. That folder is not served to the web.
