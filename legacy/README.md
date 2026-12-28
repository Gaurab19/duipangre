# Pangre prototype

Plain HTML, CSS and JavaScript. Run it from the project folder with:

`python -m http.server 8000`

Then open http://localhost:8000. The downloaded Vespa OBJ, KTM Duke STL and supplied images are
fetched locally by the page, so use the server rather than opening index.html as a file.

## Models

- Yamaha FZ-S FI V2.0: built-in naked motorcycle learning model
- Sport 150: built-in faired sport-style learning model
- Retro 350: built-in classic roadster learning model
- City scooter 125: built-in step-through scooter learning model
- Vespa: OBJ model from the user's Downloads folder, with supplied texture maps
- KTM Duke: STL model from the user's Downloads folder, plus 11 supplied images

The built-in motorcycle and scooter models are illustrative. Their shapes, colors and part
positions are simplified for learning, not exact replicas of a specific showroom model. The
Vespa option uses the supplied model mesh and texture maps; its parts are grouped into broad,
model-derived regions, and the part guides are general scooter information.

The KTM Duke option uses the supplied STL converted to binary for faster loading, and shows the
supplied images as a reference gallery. An STL stores one mesh without named materials or UVs,
so the Duke surface is grouped into position-based part regions for the guide and tour. Those
regions are approximate and are not exact manufacturer part boundaries. The default Duke palette
is tuned to KTM's typical orange-and-black styling, but remains an approximation for this STL.

## Other prototype features

- Interactive part selection, search, see-through, pull-apart and camera controls
- Guided 3D tour and showroom spin for a more playful look around the bike
- Offline symptom guide with severity badges and links to related parts
- Ride-ready check with a personalized score, performance tips and links back to the 3D parts
- Offline “Ask Pangre” assistant for parts, symptoms, maintenance and buying advice
- Optional AI server via `ASK_AI_URL` in `js/app.js`; keep API keys on the server, not in the page
- Used-bike 10-point buyer checklist saved on the device
- Workshop search and optional GLB viewer with browser-only pins

Three.js (MIT licence) is in vendor/.
