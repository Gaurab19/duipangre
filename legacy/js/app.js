// Optional: URL of your own server that answers questions with an AI model.
// Never put an AI API key in this file; anyone visiting the site could read it.
const ASK_AI_URL = "";

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("aria-") || k.startsWith("data-") || k === "role") n.setAttribute(k, v);
    else n[k] = v;
  }
  n.append(...kids); return n;
};
const byId = Object.fromEntries([...PARTS, ...SCOOTER_PARTS].map(p => [p.id, p]));
const partsForBike = () => {
  if (bike?.type === "vespa") return VESPA_PARTS;
  if (bike?.type === "duke") return DUKE_PARTS;
  if (bike?.type === "scooter") return SCOOTER_PARTS;
  if (bike?.type === "sport") return PARTS;
  return PARTS.filter(p => p.id !== "fairing");
};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

let bike, bikeKey = "", view = "diagram", selected = null, xray = false, exploded = false, pinning = false;
let renderer, scene, camera, controls, diagram, fileModel = null, fileKey = "", pins = {}, pinGroup, goal = null, explodeAmount = 0;
let spin = false, tourSteps = null, tourIndex = 0, checkState = {};

/* ---------- Choose a bike ---------- */
function buildSelectedDiagram() {
  if (bike.type === "vespa" || bike.type === "duke") return { root:new THREE.Group(), parts:{} };
  if (bike.type === "scooter") return buildScooterDiagram();
  if (bike.type === "sport" || bike.type === "classic") return buildStyledMotorcycle(bike.type);
  return buildDiagram();
}
$("#open").onclick = async () => {
  bikeKey = $("#model").value;
  bike = BIKES[bikeKey];
  if (!bike) { alert("Model not found: " + bikeKey); return; }
  endTour(); setSpin(false);
  $("#search").value = "";
  $("#aiAnswer").replaceChildren();
  renderAIChips();
  const openButton = $("#open");
  openButton.disabled = true;
  selected = null;
  exploded = false; xray = false;
  toggle("#explode", false); toggle("#xray", false);
  $("#start").hidden = true; $("#app").hidden = false;
  $("#bikeName").textContent = bike?.name || "Unknown Bike";
  $("#stageTitle").textContent = bike?.name || "Unknown Bike";
  if (!renderer) init3D();
  else {
    scene.remove(diagram.root);
    diagram = buildSelectedDiagram();
    scene.add(diagram.root);
  }
  renderList(); renderProblemChips(); renderRideCheck(); setView("diagram"); showPart(); resize();
  if (!renderer) { openButton.disabled = false; return; }
  if (bike.type !== "vespa" && bike.type !== "duke") resetCamera(true);
  if (bike.type === "vespa") {
    $("#stageNote").textContent = "Loading your Vespa model and texture maps…";
    try {
      const model = await loadVespaModel();
      scene.remove(diagram.root); diagram = model; scene.add(diagram.root);
      renderList(); renderRideCheck(); showPart(); resetCamera(true);
      $("#stageNote").textContent = "Your Vespa OBJ model with supplied texture maps · Drag to rotate, scroll to zoom.";
    } catch (error) {
      console.error(error);
      $("#stageNote").textContent = "The Vespa model could not be loaded. Run Pangre from the project folder with a local web server, then retry.";
    }
  }
  if (bike.type === "duke") {
    $("#stageNote").textContent = "Loading your KTM Duke STL model…";
    try {
      const model = await loadDukeModel();
      scene.remove(diagram.root); diagram = model; scene.add(diagram.root);
      renderList(); renderRideCheck(); showPart(); resetCamera(true);
      $("#stageNote").textContent = "Your KTM Duke STL model and supplied images · Drag to rotate, scroll to zoom.";
    } catch (error) {
      console.error(error);
      $("#stageNote").textContent = "The KTM Duke model could not be loaded. Check assets/duke/duke.stl and use a local web server, then retry.";
    }
  }
  openButton.disabled = false;
};
$("#home").onclick = () => { endTour(); setSpin(false); $("#start").hidden = false; $("#app").hidden = true; $("#bikeName").textContent = ""; };

/* ---------- 3D ---------- */
function init3D() {
  const box = $("#canvasBox");
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch { box.append(el("p", { textContent: "This browser can't show 3D. The parts list and guides still work." })); renderer = null; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  box.prepend(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, .01, 100);
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.minDistance = .35; controls.maxDistance = 9;
  controls.autoRotateSpeed = 1.2;
  controls.addEventListener("start", () => { goal = null; if (spin) setSpin(false); });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, .95));
  const sun = new THREE.DirectionalLight(0xffffff, .75); sun.position.set(2, 4, 3); scene.add(sun);
  const back = new THREE.DirectionalLight(0xffffff, .35); back.position.set(-3, 2, -3); scene.add(back);
  diagram = buildSelectedDiagram(); scene.add(diagram.root);
  pinGroup = new THREE.Group(); scene.add(pinGroup);
  new ResizeObserver(resize).observe(box);
  bindPointer(renderer.domElement);
  renderer.setAnimationLoop(frame);
}
function resize() {
  if (!renderer) return;
  const { clientWidth: w, clientHeight: h } = $("#canvasBox");
  if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function frame() {
  const target = exploded ? 1 : 0;
  explodeAmount += (target - explodeAmount) * (calm ? 1 : .1);
  for (const g of Object.values(diagram.parts)) g.position.copy(g.userData.explode).multiplyScalar(explodeAmount);
  if (goal) {
    const k = calm ? 1 : .1;
    camera.position.lerp(goal.pos, k); controls.target.lerp(goal.look, k);
    if (camera.position.distanceTo(goal.pos) < .005) goal = null;
  }
  controls.update(); renderer.render(scene, camera);
}
function flyTo(look, dir, dist, now) {
  if (!renderer) return;
  if (spin) setSpin(false);
  const pos = look.clone().add(dir.clone().normalize().multiplyScalar(dist));
  if (now) { camera.position.copy(pos); controls.target.copy(look); goal = null; }
  else goal = { pos, look: look.clone() };
}
// Fit each custom model to the active viewport, including narrow phone screens.
const fitDistance = () => {
  if (!camera || !diagram) return 3.2;
  const bounds = new THREE.Box3().setFromObject(diagram.root);
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
  return sphere.radius / Math.sin(Math.min(vHalf, hHalf)) * (exploded ? 1.75 : 1.12);
};
const resetCamera = now => {
  if (!camera || !diagram) return;
  const bounds = new THREE.Box3().setFromObject(diagram.root);
  const center = bounds.getCenter(new THREE.Vector3());
  flyTo(center, new THREE.Vector3(.35, .22, 1), fitDistance(), now);
};
const sideView = s => {
  if (!camera || !diagram) return;
  const center = new THREE.Box3().setFromObject(diagram.root).getCenter(new THREE.Vector3());
  flyTo(center, new THREE.Vector3(0, .08, s), fitDistance());
};

function paint() {
  if (!renderer) return;
  const ghost = xray || (selected && ["piston", "clutch"].includes(selected));
  for (const [id, g] of Object.entries(diagram.parts)) g.traverse(m => {
    if (!m.isMesh) return;
    const on = id === selected;
    m.material.emissive.setHex(on ? 0xd98e00 : 0);
    m.material.transparent = ghost && !on;
    m.material.opacity = ghost && !on ? .2 : 1;
    m.material.depthWrite = !(ghost && !on);
    m.material.needsUpdate = true;
  });
}

/* ---------- Pointer: hover, click, pin ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function hitAt(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mouse, camera);
  if (view === "diagram") {
    const hits = ray.intersectObject(diagram.root, true);
    if (!hits.length) return null;
    // In see-through mode, let people reach the parts inside the engine.
    const inner = xray && hits.find(h => ["piston", "clutch"].includes(h.object.parent.userData.partId));
    return { id: (inner || hits[0]).object.parent.userData.partId };
  }
  const pinHit = ray.intersectObject(pinGroup, true)[0];
  if (pinHit && !pinning) return { id: pinHit.object.userData.partId };
  const hit = fileModel && ray.intersectObject(fileModel, true)[0];
  return hit ? { point: hit.point } : null;
}
function bindPointer(c) {
  let down = null;
  c.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]);
  c.addEventListener("pointermove", e => {
    const h = e.buttons ? null : hitAt(e), tip = $("#tip");
    tip.hidden = !h?.id; c.style.cursor = pinning ? "crosshair" : h?.id ? "pointer" : "grab";
    if (h?.id) {
      const r = c.getBoundingClientRect();
      tip.textContent = byId[h.id].name;
      tip.style.left = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 4) + "px";
      tip.style.top = e.clientY - r.top + 14 + "px";
    }
  });
  c.addEventListener("pointerleave", () => $("#tip").hidden = true);
  c.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const h = hitAt(e);
    if (pinning && h?.point && selected) {
      pins[selected] = h.point.toArray(); store.set(fileKey, pins); drawPins(); setPinning(false);
      $("#fileMsg").textContent = `Pinned: ${byId[selected].name}. Select another part to pin it.`;
    } else if (h?.id) select(h.id, false);
  });
}

/* ---------- Views ---------- */
const modelNote = () => {
  if (bike?.type === "duke") return "Your KTM Duke STL model and supplied images · Part regions are grouped by position.";
  if (bike?.type === "vespa") return "Your Vespa OBJ model with supplied texture maps · Part regions are grouped by position.";
  return `Learning model for ${bike?.name}; part positions are illustrative.`;
};
function setView(v, keepTour = false) {
  if (!keepTour) endTour();
  view = v;
  document.querySelectorAll("#views button").forEach(b => b.classList.toggle("on", b.dataset.view === v));
  if (v === "file" && !renderer) init3D();
  $("#canvasBox").hidden = false; $("#embed").hidden = true; $("#embed").replaceChildren(); $("#tools").hidden = false;
  $("#fileBox").hidden = v !== "file"; $("#tip").hidden = true;
  $("#xray").hidden = $("#explode").hidden = v !== "diagram";
  $("#pin").hidden = v !== "file"; $("#spin").hidden = !renderer; $("#tour").hidden = v !== "diagram" || !renderer; setPinning(false);
  $("#stageNote").textContent = v === "diagram"
    ? `Drag to rotate · Scroll or pinch to zoom · ${modelNote()}`
    : "Pins are saved in this browser only.";
  if (renderer) { diagram.root.visible = v === "diagram"; if (fileModel) fileModel.visible = v === "file"; pinGroup.visible = v === "file"; }
  drawPins();
}
document.querySelectorAll("#views button").forEach(b => b.onclick = () => { setView(b.dataset.view); resetCamera(true); });
function toggle(btn, value) { $(btn).setAttribute("aria-pressed", value); }
$("#xray").onclick = () => { xray = !xray; toggle("#xray", xray); paint(); };
$("#explode").onclick = () => { exploded = !exploded; toggle("#explode", exploded); resetCamera(); };
function setPinning(v) { pinning = v; toggle("#pin", v); }
$("#pin").onclick = () => {
  if (!fileModel || !selected) { $("#fileMsg").textContent = "Open a model file and select a part first."; return; }
  setPinning(!pinning);
  $("#fileMsg").textContent = pinning ? `Click where the ${byId[selected].name.toLowerCase()} is on the model.` : "";
};
$("#left").onclick = () => sideView(-1); $("#right").onclick = () => sideView(1);
$("#reset").onclick = () => resetCamera();
$("#spin").onclick = () => setSpin(!spin);
$("#tour").onclick = () => tourSteps ? endTour() : startTour();
$("#tourNext").onclick = nextTour;
$("#tourEnd").onclick = () => endTour();

/* ---------- Guided tour and showroom spin ---------- */
const TOURS = {
  fz: [
    { id:"cylinder", title:"The engine", text:"The finned cylinder is where fuel and air burn. Clean fins shed heat, and clean oil keeps it alive." },
    { id:"chain", title:"Power to the wheel", text:"The chain sends drive to the rear wheel. A clean, correctly tensioned chain feels smoother and lasts longer." },
    { id:"caliper", title:"Stopping power", text:"The caliper squeezes the front disc. Check the pads and brake fluid before they become a problem." },
    { id:"forks", title:"Front suspension", text:"Forks soak up bumps and keep the front tyre planted. Wipe the tubes and watch for leaks." },
    { id:"monoshock", title:"Rear suspension", text:"The monoshock carries the rear. Set preload for your weight and luggage so the bike stays balanced." },
    { id:"ecu", title:"The brain", text:"The ECU manages fuel and spark from sensor readings. It is one reason a healthy battery matters." }
  ],
  vespa: [
    { id:"scooterbody", title:"The body", text:"The step-through body makes a scooter easy to mount and shields the engine and rider from splashes." },
    { id:"cvt", title:"CVT drive", text:"A belt and variator change the ratio automatically. A squeal or shudder means the belt should be checked." },
    { id:"ftyre", title:"Front wheel", text:"The front tyre steers and does most of the braking. Check its pressure weekly, when the tyre is cold." },
    { id:"monoshock", title:"Rear suspension", text:"The rear shock carries you and your pillion. Add preload when you carry a load." },
    { id:"headlamp", title:"Lighting", text:"The headlamp and mirrors are your visibility package. Test them before every ride." },
    { id:"seat", title:"Seat and storage", text:"The seat covers the engine bay and often the underseat storage. Keep the latch and cover in good shape." }
  ],
  sport: [
    { id:"fairing", title:"The fairing", text:"The fairing covers the front and pushes air around the rider. Check its clips and mounts after a tip-over." },
    { id:"cylinder", title:"The engine", text:"The finned cylinder is where fuel and air burn. Clean fins shed heat, and clean oil keeps it alive." },
    { id:"chain", title:"Power to the wheel", text:"The chain sends drive to the rear wheel. A clean, correctly tensioned chain feels smoother and lasts longer." },
    { id:"caliper", title:"Stopping power", text:"The caliper squeezes the front disc. Check the pads and brake fluid before they become a problem." },
    { id:"monoshock", title:"Rear suspension", text:"The monoshock carries the rear. Set preload for your weight and luggage so the bike stays balanced." },
    { id:"ecu", title:"The brain", text:"The ECU manages fuel and spark from sensor readings. It is one reason a healthy battery matters." }
  ],
  classic: [
    { id:"tank", title:"The tank", text:"A classic tank is a visual signature. Keep the cap seal clean and avoid running the pump dry." },
    { id:"headlamp", title:"Round headlamp", text:"The round lamp is the classic cue. Check the beam and aim before night rides." },
    { id:"chain", title:"Chain drive", text:"A clean, lubricated chain keeps the retro ride smooth. Check tension and sprocket teeth regularly." },
    { id:"forks", title:"Front suspension", text:"Forks soak up bumps and keep the front tyre planted. Wipe the tubes and watch for leaks." },
    { id:"seat", title:"Long seat", text:"The long flat seat carries a pillion and luggage. Keep the cover dry and the latch secure." },
    { id:"ecu", title:"The brain", text:"The ECU manages fuel and spark from sensor readings. It is one reason a healthy battery matters." }
  ],
  duke: [
    { id:"headlamp", title:"The headlamp", text:"The headlamp lights the road and makes you visible. Check the beam and aim before night rides." },
    { id:"forks", title:"Front suspension", text:"The forks hold the front wheel and soak up bumps. Wipe the tubes and watch for oil leaks." },
    { id:"ftyre", title:"Front wheel", text:"The front tyre steers and does most of the braking. Check its pressure weekly, when the tyre is cold." },
    { id:"tank", title:"The tank", text:"The tank stores petrol and often covers the airbox. Keep the cap seal clean and avoid running it dry." },
    { id:"chain", title:"Chain drive", text:"The chain sends engine power to the rear wheel. Clean, lubricate and check tension regularly." },
    { id:"monoshock", title:"Rear suspension", text:"The monoshock carries the rear. Set preload for your weight and luggage so the bike stays balanced." }
  ]
};
const tourFor = () => {
  if (bike?.type === "vespa" || bike?.type === "scooter") return TOURS.vespa;
  if (bike?.type === "sport") return TOURS.sport;
  if (bike?.type === "classic") return TOURS.classic;
  if (bike?.type === "duke") return TOURS.duke;
  return TOURS.fz;
};
function setSpin(v) {
  spin = v;
  if (controls) controls.autoRotate = v;
  const b = $("#spin");
  if (b) { b.setAttribute("aria-pressed", v); b.textContent = v ? "Stop spin" : "Spin"; }
}
function startTour() {
  if (!renderer || !diagram) return;
  if (view !== "diagram") setView("diagram", true);
  setSpin(false);
  tourSteps = tourFor(); tourIndex = 0;
  $("#tourCard").hidden = false;
  $("#tour").setAttribute("aria-pressed", true);
  $("#tour").textContent = "Stop tour";
  showTourStep();
}
function showTourStep() {
  const step = tourSteps?.[tourIndex];
  if (!step) return endTour(true);
  $("#tourProgress").textContent = `${tourIndex + 1} / ${tourSteps.length}`;
  $("#tourTitle").textContent = step.title;
  $("#tourText").textContent = step.text;
  $("#tourNext").textContent = tourIndex === tourSteps.length - 1 ? "Finish" : "Next";
  select(step.id, true, true);
}
function nextTour() {
  if (!tourSteps) return;
  if (tourIndex >= tourSteps.length - 1) return endTour(true);
  tourIndex++; showTourStep();
}
function endTour(done = false) {
  if (!tourSteps) return;
  tourSteps = null;
  $("#tourCard").hidden = true;
  $("#tour").setAttribute("aria-pressed", false);
  $("#tour").textContent = "Show me around";
  if (done) $("#stageNote").textContent = "Tour complete — click any part or use the list to keep exploring.";
}

/* ---------- Your own model file ---------- */
$("#glb").onchange = async e => {
  const file = e.target.files[0];
  if (!file || !renderer) return;
  const msg = $("#fileMsg"); msg.textContent = "Opening…";
  const fail = () => msg.textContent = "Could not open that file. Choose an uncompressed .glb model.";
  try {
    new THREE.GLTFLoader().parse(await file.arrayBuffer(), "", gltf => {
      const model = gltf.scene, holder = new THREE.Group();
      let b = new THREE.Box3().setFromObject(model);
      const size = b.getSize(new THREE.Vector3());
      model.scale.multiplyScalar(2 / Math.max(size.x, size.y, size.z));
      b = new THREE.Box3().setFromObject(model);
      const c = b.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
      holder.add(model);
      if (size.z > size.x) holder.rotation.y = Math.PI / 2;   // turn it side-on
      if (fileModel) scene.remove(fileModel);
      fileModel = holder; scene.add(holder); holder.visible = view === "file";
      fileKey = "duipangre-pins:" + file.name; pins = store.get(fileKey); drawPins(); resetCamera();
      msg.textContent = "Model opened. Select a part, press “Pin part”, then click that spot.";
    }, fail);
  } catch { fail(); }
};
function drawPins() {
  if (!pinGroup) return;
  pinGroup.clear();
  if (!fileModel) return;
  for (const [id, xyz] of Object.entries(pins)) {
    const on = id === selected;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(on ? .045 : .025, 16, 12),
      new THREE.MeshBasicMaterial({ color: on ? 0xf2a900 : 0xc3102f, depthTest: false }));
    dot.renderOrder = 1; dot.position.fromArray(xyz); dot.userData.partId = id; pinGroup.add(dot);
  }
}

/* ---------- Parts list and details ---------- */
function renderList() {
  const q = $("#search").value.trim().toLowerCase(), list = $("#partList");
  const found = partsForBike().filter(p => !q || `${p.name} ${p.aka} ${p.system}`.toLowerCase().includes(q));
  list.replaceChildren();
  let system = "";
  for (const p of found) {
    if (p.system !== system) list.append(el("h3", { textContent: system = p.system }));
    const b = el("button", { textContent: p.name, onclick: () => select(p.id, true) });
    b.dataset.id = p.id; b.classList.toggle("on", p.id === selected); list.append(b);
  }
  if (!found.length) list.append(el("p", { textContent: "No part matches. Try another word, or describe the issue under Problem." }));
}
$("#search").oninput = renderList;
$("#search").onkeydown = e => { if (e.key === "Enter") $("#partList button")?.click(); };

function select(id, fly, fromTour = false) {
  if (tourSteps && !fromTour) endTour();
  selected = id; setPinning(false); $("#tip").hidden = true;
  paint(); drawPins(); renderList(); showPart(); openTab("part");
  document.querySelector(`#partList button[data-id="${id}"]`)?.scrollIntoView({ block: "nearest" });
  if (!fly || !renderer) return;
  if (view === "diagram" && renderer && diagram.parts[id]) {
    const g = diagram.parts[id];
    const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()).sub(g.position)
      .add(g.userData.explode.clone().multiplyScalar(exploded ? 1 : 0));
    // Look from the side the part is on.
    const side = Math.abs(c.z) > .03 ? Math.sign(c.z) : 1;
    flyTo(c, new THREE.Vector3(.25, .25, side), 2.3 * Math.max(1, 1.1 / camera.aspect));
  } else if (pins[id]) {
    const c = new THREE.Vector3().fromArray(pins[id]);
    flyTo(c, new THREE.Vector3(.25, .25, c.z < 0 ? -1 : 1), 1.6);
  }
  if (innerWidth <= 980) $("#stage").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
}
function showPart() {
  const box = $("#tab-part"), p = byId[selected];
  if (!p) {
    const rows = bike.specs.map(([k, v]) => el("tr", {}, el("td", { textContent: k }), el("td", { textContent: v })));
    const children = [
      el("h2", { textContent: "Bike and model details" }),
      el("p", { textContent: "Rotate the real bike in the viewer. Use the parts guide to learn common names and functions." }),
      el("table", {}, el("tbody", {}, ...rows)),
      el("p", { className: "muted", textContent: "Use your owner's manual for service specifications and exact variant details." })
    ];
    if (bike.type === "duke") {
      children.push(
        el("h3", { textContent: "Supplied images" }),
        el("p", { className: "muted", textContent: "These are the image files that came with your Duke model. The STL stores one mesh without named materials or UVs, so the app groups its surface into position-based part regions." }),
        el("div", { className: "ref-gallery" }, ...DUKE_IMAGES.map(image =>
          el("a", { href: image.full, target: "_blank", rel: "noopener", title: image.label },
            el("img", { src: image.thumb, alt: image.label, loading: "lazy" }))))
      );
    }
    box.replaceChildren(...children);
    return;
  }
  const fact = (title, text, cls = "") => el("div", { className: "fact " + cls }, el("h3", { textContent: title }), el("p", { textContent: text }));
  const related = problemsForBike().filter(f => f.parts.includes(p.id)).slice(0, 3);
  box.replaceChildren(el("h2", { textContent: p.name }), el("p", { className: "muted", textContent: "General two-wheeler guide · Also called: " + p.aka }),
    fact("What it does", p.does), fact("Signs of trouble", p.signs, "warn"), fact("Care", p.care, "care"),
    ...(related.length ? [el("div", { className: "fact" }, el("h3", { textContent: "Common symptoms" }),
      el("div", { className: "chips" }, ...related.map(f => el("button", { type: "button", textContent: f.title, onclick: () => openProblem(f.title) }))))] : []),
    el("button", { type: "button", textContent: "Ask Pangre", onclick: () => {
      openTab("ai"); const q = "What should I know about the " + p.name.toLowerCase() + "?"; $("#aiQuestion").value = q; askAI(q);
    } }), " ",
    el("button", { textContent: "Find a workshop", onclick: () => openTab("shops") }), " ",
    el("button", { textContent: "Show all specs", onclick: () => { selected = null; paint(); drawPins(); renderList(); showPart(); } }));
}
function openTab(name) {
  document.querySelectorAll(".tabs button").forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", String(on));
  });
  document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== "tab-" + name);
}
document.querySelectorAll(".tabs button").forEach((b, i, all) => {
  b.setAttribute("role", "tab");
  b.setAttribute("aria-controls", "tab-" + b.dataset.tab);
  b.setAttribute("aria-selected", String(b.classList.contains("on")));
  b.onclick = () => openTab(b.dataset.tab);
  b.onkeydown = e => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const at = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length;
    all[at].focus(); all[at].click();
  };
});
document.querySelectorAll(".tab").forEach(t => t.setAttribute("role", "tabpanel"));

/* ---------- Problem helper ---------- */
const partButtons = ids => {
  const available = new Set(partsForBike().map(p => p.id));
  return el("div", { className: "chips" }, ...ids.filter(id => available.has(id) && (diagram?.parts?.[id] || !renderer)).map(id => el("button", { type: "button", textContent: byId[id].name, onclick: () => select(id, true) })));
};
function problemsForBike() {
  if (bike?.type !== "scooter" && bike?.type !== "vespa") return PROBLEMS;
  return PROBLEMS.filter(f => f.title !== "Clutch slipping or hard gears").map(f => {
    if (f.title === "Chain noise or jerking") return {
      ...f, title:"CVT noise or jerking", words:["cvt","belt","shudder","jerk","transmission"],
      parts:["cvt"], checks:["Notice whether the shudder happens as you pull away.","Listen for belt squeal or rattling from the transmission cover.","Have the belt and rollers inspected if service is due."]
    };
    if (f.title === "Low mileage or weak pickup") return {
      ...f, checks:["Check tyre pressure.","Check whether a brake is dragging.","Check the air filter and have the CVT inspected if service is due."],
      parts:["airfilter","ftyre","rtyre","plug","cvt"]
    };
    return f;
  });
}
function renderProblemChips() {
  $("#chips").replaceChildren(...problemsForBike().map(f => el("button", { type:"button", textContent:f.title, onclick:() => showProblems([f]) })));
}
function problemLevel(f) {
  const u = f.urgency.toLowerCase();
  if (/do not|stop|urgent|before you ride|slow down|before highway/.test(u)) return { label: "Stop and check", cls: "urgent" };
  if (/soon|test|repair|adjust|fix|inspect/.test(u)) return { label: "Get it checked soon", cls: "soon" };
  return { label: "Plan a check", cls: "ok" };
}
function showProblems(found) {
  $("#answer").replaceChildren(...found.map(f => {
    const level = problemLevel(f);
    return el("div", { className: "result" },
      el("span", { className: "badge " + level.cls, textContent: level.label }),
      el("h3", { textContent: f.title }), el("p", { textContent: "Check these yourself:" }),
      el("ul", {}, ...f.checks.map(c => el("li", { textContent: c }))),
      el("p", {}, el("strong", { textContent: f.urgency })),
      el("p", { textContent: "Parts that may be involved:" }), partButtons(f.parts),
      el("button", { type: "button", textContent: "Ask Pangre", onclick: () => askProblem(f.title) }));
  }));
}
$("#askForm").onsubmit = async e => {
  e.preventDefault();
  const q = $("#question").value.trim(), out = $("#answer");
  if (!q) return;
  if (ASK_AI_URL) {
    out.textContent = "Asking…";
    try {
      const r = await fetch(ASK_AI_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bike: bike.name, question: q }) });
      if (!r.ok) throw new Error();
      out.textContent = (await r.json()).answer; return;
    } catch { /* fall back to the offline guide */ }
  }
  const words = q.toLowerCase();
  const found = problemsForBike().map(f => [f, f.words.filter(w => words.includes(w)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  if (found.length) showProblems(found);
  else out.replaceChildren(el("p", { textContent: "The offline guide doesn't recognise that. Pick the closest problem above, or describe the sound, light or behaviour to a mechanic." }));
};

/* ---------- Ride-ready check ---------- */
const checkupKey = () => "duipangre-checkup:" + bikeKey;
const allChecked = qs => qs.every(q => checkState[q.key]);
const CHECKUP_QUESTIONS = () => {
  const scooter = bike?.type === "vespa" || bike?.type === "scooter";
  return [
    { key:"tyres", title:"Tyre pressure", hint:"When did you last check it?",
      options:[
        { value:"good", label:"This week", score:100 },
        { value:"ok", label:"This month", score:65 },
        { value:"bad", label:"Not sure", score:20 }
      ],
      tips:{
        ok:{ title:"Check pressure weekly", text:"Slightly low tyres cost mileage and grip. Check both tyres when cold, before a ride.", part:"ftyre" },
        bad:{ title:"Start with tyre pressure", text:"You cannot feel a few PSI missing, but it affects grip, mileage and tyre life. Check both tyres today.", part:"ftyre" }
      } },
    { key:"drive", title:scooter ? "CVT belt" : "Chain", hint:scooter ? "Smooth take-off with no squeal?" : "Clean, lubricated and correctly tensioned?",
      options:scooter ? [
        { value:"good", label:"Smooth and quiet", score:100 },
        { value:"ok", label:"Not sure", score:50 },
        { value:"bad", label:"Squeal or shudder", score:30 }
      ] : [
        { value:"good", label:"Clean and adjusted", score:100 },
        { value:"ok", label:"Not sure", score:50 },
        { value:"bad", label:"Dry or loose", score:30 }
      ],
      tips:{
        bad:scooter
          ? { title:"Have the CVT inspected", text:"A squealing or shuddering scooter belt is usually worn or glazed. Ask for a belt and roller check.", part:"cvt" }
          : { title:"Clean and adjust the chain", text:"A dry or loose chain eats power and wears sprockets fast. Clean, lubricate and set the slack to the manual spec.", part:"chain" },
        ok:scooter
          ? { title:"Know your CVT", text:"A scooter belt wears gradually. Have it checked at the service interval, or sooner if take-off feels different.", part:"cvt" }
          : { title:"Know your chain", text:"Check slack at the middle of the lower run. Clean and lubricate it after rain and every few hundred kilometres.", part:"chain" }
      } },
    { key:"brakes", title:"Brakes", hint:"Firm lever and pedal, with no squeal?",
      options:[
        { value:"good", label:"Firm and quiet", score:100 },
        { value:"ok", label:"Not sure", score:45 },
        { value:"bad", label:"Soft or squeaky", score:15 }
      ],
      tips:{
        bad:{ title:"Get the brakes checked", text:"A soft lever, long pedal travel or grinding means the brakes need attention before you ride.", part:scooter ? null : "caliper", urgent:true },
        ok:{ title:"Test your brakes", text:"At walking pace, test each brake. The lever should feel firm and the bike should stop straight.", part:scooter ? null : "caliper" }
      } },
    { key:"air", title:"Air filter", hint:"Clean or replaced recently?",
      options:[
        { value:"good", label:"Recently serviced", score:100 },
        { value:"ok", label:"Not sure", score:55 },
        { value:"bad", label:"Not in a long time", score:40 }
      ],
      tips:{
        bad:{ title:"Let the engine breathe", text:"A clogged air filter richens the mixture, hurts pickup and wastes fuel. Clean or replace it.", part:scooter ? null : "airfilter" },
        ok:{ title:"Check the air filter", text:"On dusty roads it clogs faster. Ask for it to be checked at the next service.", part:scooter ? null : "airfilter" }
      } },
    { key:"service", title:"Service", hint:"Oil and general check-up on schedule?",
      options:[
        { value:"good", label:"On schedule", score:100 },
        { value:"ok", label:"Due soon", score:70 },
        { value:"bad", label:"Overdue", score:25 }
      ],
      tips:{
        bad:{ title:"Book a service", text:"Old oil and missed checks wear the engine quietly. Book a service before a long ride.", part:scooter ? "cvt" : "crankcase" },
        ok:{ title:"Plan the next service", text:"Put the date in your calendar. Fresh oil is the cheapest engine insurance.", part:scooter ? "cvt" : "crankcase" }
      } },
    { key:"riding", title:"How do you ride most often?", hint:"This changes the tips, not the score.",
      options:[
        { value:"city", label:"City traffic" },
        { value:"mixed", label:"A bit of everything" },
        { value:"highway", label:"Highway" },
        { value:"hills", label:"Hills" }
      ],
      tips:{
        city:{ title:"Smooth wins in traffic", text:"Roll on the throttle gently and brake early. It saves fuel, brakes and your nerves.", part:scooter ? "cvt" : "throttle" },
        mixed:{ title:"Keep a weekly rhythm", text:"Check tyres, the chain or belt and lights once a week. Small habits prevent most breakdowns.", part:"ftyre" },
        highway:{ title:"Set up for the open road", text:"Use the higher recommended tyre pressure for load and speed, and check the chain or belt before long runs.", part:scooter ? "cvt" : "chain" },
        hills:{ title:"Let the engine help", text:"Climb in a gear that keeps the engine happy, and use engine braking on descents instead of riding the brakes.", part:scooter ? "cvt" : "gear" }
      } },
    { key:"load", title:"Do you carry a pillion or goods?", hint:"Adjust the bike for the weight.",
      options:[
        { value:"solo", label:"Mostly solo" },
        { value:"pillion", label:"Pillion often" },
        { value:"goods", label:"Goods often" }
      ],
      tips:{
        pillion:{ title:"Set up for two", text:"Add a little rear preload and tyre pressure, and leave more braking room.", part:"monoshock" },
        goods:{ title:"Carry the load safely", text:"Keep weight low and secure, increase rear preload, and check tyre pressure before the trip.", part:"monoshock" }
      } }
  ];
};
function renderRideCheck() {
  checkState = store.get(checkupKey());
  const questions = CHECKUP_QUESTIONS();
  const form = el("div", { className:"checkup" });
  for (const q of questions) {
    const row = el("div", { className:"check-row" }, el("h3", { textContent:q.title }), el("p", { textContent:q.hint }));
    const opts = el("div", { className:"check-opts", role:"group", "aria-label":q.title });
    for (const o of q.options) {
      const b = el("button", { type:"button", textContent:o.label });
      b.setAttribute("aria-pressed", String(checkState[q.key] === o.value));
      b.onclick = () => {
        checkState[q.key] = o.value;
        store.set(checkupKey(), checkState);
        opts.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        syncCheck();
      };
      opts.append(b);
    }
    row.append(opts); form.append(row);
  }
  const run = el("button", { id:"checkRun", className:"primary", type:"button", textContent:"Get my score", disabled:!allChecked(questions) });
  const reset = el("button", { id:"checkReset", type:"button", textContent:"Reset" });
  run.onclick = () => runCheck();
  reset.onclick = () => resetCheck();
  $("#tab-ride").replaceChildren(
    el("h2", { textContent:"Ride-ready check" }),
    el("p", { className:"muted", textContent:"Seven quick taps. We'll score the basics and suggest what to improve for performance, safety and mileage." }),
    form,
    el("div", { className:"bar" }, run, reset),
    el("div", { id:"checkOut", "aria-live":"polite" }),
    el("details", { className:"check-basics" }, el("summary", { textContent:"Every-ride basics" }),
      ...TIPS.map(([t, d]) => el("div", { className:"fact care" }, el("h3", { textContent:t }), el("p", { textContent:d }))))
  );
  if (allChecked(questions)) runCheck();
}
function syncCheck() {
  const questions = CHECKUP_QUESTIONS(), run = $("#checkRun");
  if (run) run.disabled = !allChecked(questions);
  if (allChecked(questions) && $("#checkOut")?.childElementCount) runCheck();
}
function runCheck() {
  const questions = CHECKUP_QUESTIONS();
  if (!allChecked(questions)) return;
  const scored = questions.filter(q => q.options.some(o => typeof o.score === "number"));
  const total = scored.reduce((sum, q) => {
    const answer = q.options.find(o => o.value === checkState[q.key]);
    return sum + (answer?.score ?? 50);
  }, 0);
  const score = Math.round(total / scored.length);
  const band = score >= 85 ? ["Ride-ready", "good"] : score >= 60 ? ["Worth a look", "mid"] : ["Needs attention", "low"];
  const tips = questions.map(q => q.tips?.[checkState[q.key]]).filter(Boolean);
  tips.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  const fill = el("span"); fill.style.width = score + "%";
  const nodes = [
    el("div", { className:"score" }, el("strong", { textContent:score }), el("span", { textContent:"/ 100 · " + band[0] })),
    el("div", { className:"meter " + band[1] }, fill),
    el("p", { className:"muted", textContent:score >= 85 ? "The basics look good. Keep the weekly habit." : "Start with the highlighted checks; they give the biggest gain for the least effort." })
  ];
  if (!tips.length) nodes.push(el("p", { textContent:"Nothing urgent from these answers. Keep checking tyres, brakes and lights before rides." }));
  for (const t of tips) {
    const children = [el("strong", { textContent:t.title }), el("p", { textContent:t.text })];
    if (t.part && diagram?.parts?.[t.part]) children.push(el("button", { type:"button", textContent:"Show me", onclick:() => select(t.part, true) }));
    else if (t.urgent) children.push(el("button", { type:"button", textContent:"Find a workshop", onclick:() => openTab("shops") }));
    nodes.push(el("div", { className:"check-tip" + (t.urgent ? " urgent" : "") }, ...children));
  }
  nodes.push(el("p", { className:"muted", textContent:"General guidance only. Check your owner's manual for exact pressures, clearances and service intervals." }));
  $("#checkOut").replaceChildren(...nodes);
}
function resetCheck() {
  checkState = {};
  store.set(checkupKey(), checkState);
  renderRideCheck();
}

/* ---------- Used-bike buyer checklist ---------- */
const BUYER_CHECKS = [
  ["Paperwork matches", "RC, insurance, road tax and engine/frame numbers."],
  ["Cold start", "Starts without a struggle; no smoke, rattle or fuel smell."],
  ["Brakes", "Pads have life and the lever feels firm, not spongy."],
  ["Tyres", "Tread, sidewalls and manufacturing date; no cracks or bulges."],
  ["Lights and horn", "Headlight, tail light, indicators and brake light work."],
  ["Suspension and steering", "Bounce the bike; check for leaks, clicks or loose steering."],
  ["Drive", "Chain/sprockets or CVT belt checked; no rust, squeal or vibration."],
  ["Leaks", "Look under the engine and around the forks for fresh oil."],
  ["Electricals", "Battery, horn, switches and warning lights behave normally."],
  ["Test ride", "Ride slowly: straight line, smooth braking, no unusual noise."]
];
const buyerKey = "duipangre-buyer-checklist";
let buyerState = store.get(buyerKey);
if (!buyerState || typeof buyerState !== "object" || Array.isArray(buyerState)) buyerState = {};
function renderBuyerChecklist() {
  const list = $("#buyerList"), note = $("#buyerNote");
  if (!list || !note) return;
  const checked = BUYER_CHECKS.filter((_, i) => buyerState[i]).length;
  list.replaceChildren(...BUYER_CHECKS.map(([title, hint], i) => {
    const btn = el("button", { type: "button", textContent: buyerState[i] ? "✓" : "", "aria-label": (buyerState[i] ? "Uncheck " : "Check ") + title });
    btn.setAttribute("aria-pressed", String(!!buyerState[i]));
    btn.onclick = () => {
      if (buyerState[i]) delete buyerState[i]; else buyerState[i] = true;
      store.set(buyerKey, buyerState);
      renderBuyerChecklist();
    };
    return el("div", { className: "buyer-item" }, btn, el("div", {}, el("strong", { textContent: title }), el("span", { textContent: hint })));
  }));
  note.textContent = checked === BUYER_CHECKS.length ? "All 10 checks done. You are ready to look with confidence." : `${checked} of ${BUYER_CHECKS.length} checked.`;
  if (checked) {
    const reset = el("button", { type: "button", className: "buyer-reset", textContent: "Reset", onclick: () => { buyerState = {}; store.set(buyerKey, buyerState); renderBuyerChecklist(); } });
    note.append(" ", reset);
  }
}
function openBuyerChecklist() {
  endTour(); setSpin(false);
  $("#app").hidden = true; $("#start").hidden = false;
  $("#buyer").open = true;
  $("#buyer").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
}

/* ---------- Ask Pangre (offline assistant) ---------- */
const AI_STARTERS = () => {
  const scooter = bike?.type === "vespa" || bike?.type === "scooter";
  return scooter ? [
    "Why does my scooter shudder when pulling away?",
    "How often should the CVT be checked?",
    "What tyre pressure should I use?",
    "What should I check before a ride?",
    "How do I inspect a used scooter?"
  ] : [
    "How often should I lube the chain?",
    "Why is my bike losing mileage?",
    "What should I check before a long ride?",
    "What does the ECU do?",
    "How do I inspect a used bike?"
  ];
};
const SYMPTOMS = ["noise", "noisy", "shudder", "squeal", "squeak", "jerk", "weak", "hot", "smoke", "leak", "click", "vibrat", "wobble", "shake", "drag", "slip", "hard", "dim", "stall", "miss", "knock", "tick", "pull"];
const phraseScore = (q, phrases) => {
  const hits = new Set();
  for (const raw of phrases) {
    const p = String(raw).toLowerCase().trim();
    if (p.length >= 3 && q.includes(p)) hits.add(p);
  }
  return [...hits].reduce((n, p) => n + 1 + Math.min(p.split(/\s+/).length, 3) * .5, 0);
};
function aiTopics() {
  const scooter = bike?.type === "vespa" || bike?.type === "scooter";
  const topics = [
    { title: "Tyre pressure and wear", words: ["tyre pressure", "tire pressure", "psi", "air pressure", "pressure", "tyre", "tire", "tread", "puncture"], parts: ["ftyre", "rtyre"],
      text: ["Check pressures when the tyres are cold, before riding. Use the sticker or owner's manual value, and add a little for a pillion or luggage.", "Low pressure costs mileage and grip; worn tread, cracks or bulges mean the tyre should be replaced."] },
    { title: "Engine oil and service", words: ["engine oil", "oil change", "service interval", "service", "servicing", "oil"], parts: scooter ? ["cvt"] : ["crankcase"],
      text: ["Follow the owner's manual interval, and check the oil level regularly. Short, dusty or stop-start riding usually means servicing sooner.", "Also check the brake fluid, coolant (if fitted) and the chain or CVT belt at each service."] },
    { title: "Mileage and fuel economy", words: ["mileage", "average", "fuel economy", "economy", "fuel consumption", "range", "pickup"], parts: scooter ? ["ftyre", "rtyre", "cvt"] : ["ftyre", "rtyre", "airfilter", "chain"], problem: "Low mileage or weak pickup",
      text: ["Mileage drops first with low tyre pressure, a dragging brake, a dirty air filter or a worn drive belt/chain.", "Riding style matters too: hard acceleration and lots of idling burn more fuel than a steady throttle."] },
    { title: "Before a ride", words: ["before a ride", "pre ride", "pre-ride", "daily check", "check before", "pre ride check"], parts: ["ftyre", "battery", "headlamp", "mirrors"],
      text: ["Daily: tyres, brakes, lights, horn and a quick look for leaks. Weekly: chain or belt, oil level and fasteners.", "A two-minute check is cheaper than a breakdown. If something feels different, investigate before riding."] },
    { title: "Rain and wet roads", words: ["rain", "wet", "monsoon", "water", "slippery", "flood"], parts: ["ftyre", "rtyre"],
      text: ["Smooth inputs: ease off the throttle, brake earlier and avoid sudden steering. Increase the gap to the vehicle ahead.", "After water, check the air filter and brakes. On a motorcycle, lube the chain; on a scooter, listen for CVT squeal."] },
    { title: "Hills and load", words: ["hill", "slope", "uphill", "downhill", "climb", "pillion", "passenger", "load", "luggage"], parts: ["ftyre", "rtyre"],
      text: [scooter ? "On a scooter, ease on the throttle uphill and use both brakes smoothly on descents. Do not ride the brakes continuously." : "Use a lower gear uphill and let engine braking help downhill. Do not ride the brakes continuously.", "Add tyre pressure for a pillion or luggage as the manual advises, and allow more distance to stop. Keep the load balanced and secure."] },
    { title: "Warning lights", words: ["warning light", "engine light", "service light", "check light", "dashboard", "warning", "light on", "light is on"], parts: ["ecu"],
      text: ["A steady warning light usually means a stored fault; a flashing light means stop and check. Note what changed before it came on.", "Check the obvious first: fuel level, battery, oil level, loose wires. Do not keep riding if the engine is overheating or losing oil."] },
    { title: "Battery care", words: ["battery", "charging", "starter", "self start", "self-start", "horn dim"], parts: ["battery"], problem: "Battery draining or lights dim",
      text: ["Short rides may not replace the charge used at startup. Use a charger if the bike sits unused, and keep the terminals clean.", "Dim lights, a slow starter or a weak horn point to a low battery or a charging fault."] },
    { title: "Buying used", words: ["buy", "buying", "used", "second hand", "second-hand", "paperwork", "inspect before"], buyer: true,
      text: ["Start with paperwork, then check the bike cold: brakes, tyres, lights, leaks and a slow test ride.", "A service history and a trusted mechanic's inspection are worth more than a shiny paint job."] }
  ];
  if (!scooter) topics.push({ title: "Chain care", words: ["chain lube", "lubricate", "lube", "clean chain", "chain care", "chain maintenance", "slack", "tension"], parts: ["chain"], problem: "Chain noise or jerking",
    text: ["Clean, lube and check tension at the manual's interval, and more often in rain or dust. A dry or tight chain wears the sprockets quickly.", "Use the correct chain lube, not used engine oil, and check the master link and adjusters."] });
  if (scooter) topics.push({ title: "CVT care", words: ["cvt", "variator", "scooter belt", "belt squeal", "belt shudder", "belt", "shudder", "squeal", "jerk"], parts: ["cvt"], problem: "CVT noise or jerking",
    text: ["A CVT belt and rollers wear gradually. A shudder or squeal when pulling away usually means the belt or rollers need inspection.", "Keep the transmission cover clean and have the belt checked at the manual's interval."] });
  return topics;
}
function answerForPart(p, problems) {
  const related = problems.filter(x => x.f.parts.includes(p.id)).slice(0, 3).map(x => x.f.title);
  return { title: p.name, text: ["What it does: " + p.does, "Trouble signs: " + p.signs, "Care: " + p.care], parts: [p.id], related };
}
function answerForProblem(f) {
  const level = problemLevel(f);
  return { title: f.title, badge: level.label, badgeClass: level.cls, text: [f.urgency], bullets: f.checks, parts: f.parts, problem: f.title };
}
function answerForTopic(t) {
  return { title: t.title, text: t.text, parts: t.parts, problem: t.problem, buyer: t.buyer };
}
function offlineAnswer(question) {
  const q = " " + question.toLowerCase().replace(/[^\w\s-]/g, " ").replace(/\s+/g, " ") + " ";
  const scooter = bike?.type === "vespa" || bike?.type === "scooter";
  const asksDefinition = /^\s*(what|which)\b/.test(q) && /\b(is|are|does|do)\b/.test(q);
  const parts = partsForBike().map(p => ({ p, score: phraseScore(q, [p.id, ...p.name.toLowerCase().split(/[^a-z0-9]+/), ...p.aka.toLowerCase().split(/[^a-z0-9]+/)]) })).filter(x => x.score).sort((a, b) => b.score - a.score);
  const topics = aiTopics().map(t => ({ t, score: phraseScore(q, t.words) })).filter(x => x.score).sort((a, b) => b.score - a.score);
  const problems = problemsForBike().map(f => ({ f, score: phraseScore(q, [...f.words, ...f.title.toLowerCase().split(/[^a-z0-9]+/)]) })).filter(x => x.score).sort((a, b) => b.score - a.score);
  const hasSymptom = SYMPTOMS.some(s => q.includes(s));
  if (asksDefinition && parts.length) return answerForPart(parts[0].p, problems);
  if (problems.length && (problems[0].score >= 2 || hasSymptom)) return answerForProblem(problems[0].f);
  if (topics.length) return answerForTopic(topics[0].t);
  if (parts.length) return answerForPart(parts[0].p, problems);
  if (problems.length) return answerForProblem(problems[0].f);
  if (scooter && /\bchain/.test(q)) return { title: "This scooter uses a CVT belt", text: ["This Vespa-style scooter does not have a chain drive. Its CVT belt and rollers are inside the transmission cover.", "If you feel a shudder or hear a squeal when pulling away, have the belt and rollers inspected."], parts: ["cvt"] };
  if (!scooter && /\b(cvt|variator|scooter belt|belt)\b/.test(q)) return { title: "This bike uses a chain drive", text: ["The FZ uses a chain and sprockets, not a CVT. Clean, lubricate and adjust the chain as the manual advises.", "A dry, loose or tight chain can cause noise, jerking and rapid sprocket wear."], parts: ["chain"] };
  return null;
}
function renderAIAnswer(answer, fromServer = false) {
  const out = $("#aiAnswer");
  if (!answer) {
    out.replaceChildren(el("p", { className: "muted", textContent: "I could not match that to this prototype's data. Try a part name, symptom, maintenance task or ask about buying used." }),
      el("button", { type: "button", textContent: "Open Quick help", onclick: () => openTab("ask") }));
    return;
  }
  const card = el("div", { className: "ai-card" }, el("h3", { textContent: answer.title }));
  if (answer.badge) card.append(el("span", { className: "badge " + (answer.badgeClass || "ok"), textContent: answer.badge }));
  for (const t of answer.text || []) card.append(el("p", { textContent: t }));
  if (answer.bullets?.length) {
    card.append(el("p", { className: "muted", textContent: "Check these:" }));
    card.append(el("ul", {}, ...answer.bullets.map(b => el("li", { textContent: b }))));
  }
  if (answer.parts?.length) {
    const buttons = partButtons(answer.parts);
    if (buttons.childElementCount) { card.append(el("p", { className: "muted", textContent: "Parts:" })); card.append(buttons); }
  }
  if (answer.problem) card.append(el("button", { type: "button", textContent: "Open in Quick help", onclick: () => openProblem(answer.problem) }));
  if (answer.buyer) card.append(el("button", { type: "button", textContent: "Open buyer checklist", onclick: openBuyerChecklist }));
  if (answer.related?.length) {
    card.append(el("p", { className: "muted", textContent: "Related symptoms:" }));
    card.append(el("div", { className: "chips" }, ...answer.related.map(title => el("button", { type: "button", textContent: title, onclick: () => openProblem(title) }))));
  }
  card.append(el("p", { className: "muted", textContent: "Grounded in this prototype's parts, symptoms and care data. Check the owner's manual for exact specs." }));
  out.replaceChildren(el("p", { className: "eyebrow", textContent: fromServer ? "AI server answer" : "Offline prototype answer" }), card);
}
async function askAI(question) {
  const q = String(question || "").trim(), out = $("#aiAnswer"), button = $("#aiForm button");
  if (!q || !out) return;
  if (button) button.disabled = true;
  if (ASK_AI_URL) {
    out.replaceChildren(el("p", { className: "muted", textContent: "Asking the AI server…" }));
    try {
      const r = await fetch(ASK_AI_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bike: bike?.name, question: q }), signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error();
      const data = await r.json();
      out.replaceChildren(el("p", { className: "eyebrow", textContent: "AI server answer" }),
        el("div", { className: "ai-card" }, el("h3", { textContent: "Answer" }), el("p", { textContent: data.answer || "No answer returned." })));
      if (button) button.disabled = false;
      return;
    } catch { /* fall back to the offline guide */ }
  }
  renderAIAnswer(offlineAnswer(q), false);
  if (button) button.disabled = false;
}
function askProblem(title) {
  openTab("ai");
  const q = "What should I check for " + title.toLowerCase() + "?";
  $("#aiQuestion").value = q;
  askAI(q);
}
function openProblem(title) {
  const f = problemsForBike().find(x => x.title === title);
  openTab("ask");
  if (f) showProblems([f]);
}
function renderAIChips() {
  const chips = $("#aiChips"), status = $("#aiStatus"), foot = $("#aiFoot");
  if (!chips) return;
  chips.replaceChildren(...AI_STARTERS().map(q => el("button", { type: "button", textContent: q, onclick: () => { $("#aiQuestion").value = q; askAI(q); } })));
  if (status) status.textContent = ASK_AI_URL ? "AI server connected" : "Offline bike assistant";
  if (foot) foot.textContent = ASK_AI_URL ? "Questions are sent to your configured AI server. No API key is stored in this file." : "Offline prototype. Set ASK_AI_URL in js/app.js to route questions to your own AI server.";
}
$("#aiForm").onsubmit = e => { e.preventDefault(); askAI($("#aiQuestion").value); };

/* ---------- Workshops (OpenStreetMap) ---------- */
const km = (a, b, c, d) => {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
async function overpass(query) {
  for (const url of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
    try {
      const r = await fetch(url, { method: "POST", body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(20000) });
      if (r.ok) return (await r.json()).elements;
    } catch {}
  }
  throw new Error("unavailable");
}
const mapsLink = (text, lat, lon) => el("a", { target: "_blank", rel: "noopener", textContent: text,
  href: `https://www.google.com/maps/search/motorcycle+workshop/@${lat},${lon},15z` });
let searching = false;
function setWorkshopBusy(state) {
  const locate = $("#locate");
  const ktm = $("#ktm");
  if (!locate || !ktm) return;
  locate.disabled = state;
  ktm.disabled = state;
}
async function findShops(lat, lon) {
  if (searching) return;
  searching = true;
  setWorkshopBusy(true);
  const out = $("#shopList"); out.textContent = "Searching…";
  try {
    let items = [], radius;
    for (radius of [3000, 10000]) {
      const at = `(around:${radius},${lat},${lon})`;
      items = await overpass(`[out:json][timeout:18];(nwr["shop"="motorcycle_repair"]${at};nwr["craft"="motorcycle_repair"]${at};nwr["shop"="motorcycle"]${at};);out center 60;`);
      if (items.length >= 3) break;
    }
    const shops = items.map(i => {
      const la = i.lat ?? i.center.lat, lo = i.lon ?? i.center.lon, t = i.tags || {};
      return { la, lo, t, d: km(lat, lon, la, lo) };
    }).sort((a, b) => a.d - b.d).slice(0, 15);
    out.replaceChildren(el("p", { textContent: shops.length ? `${shops.length} nearest within ${radius / 1000} km:` : "OpenStreetMap lists no motorcycle shops nearby." }),
      ...shops.map(s => el("div", { className: "shop" },
        el("strong", { textContent: s.t.name || s.t["name:ne"] || "Unnamed shop" }),
        `${s.d.toFixed(1)} km, ${s.t.shop === "motorcycle" ? "dealer or shop" : "repair workshop"}`,
        s.t.phone ? `, ${s.t.phone}` : "", el("br"),
        el("a", { target: "_blank", rel: "noopener", textContent: "Directions", href: `https://www.google.com/maps/dir/?api=1&destination=${s.la},${s.lo}` }))),
      el("p", {}, mapsLink("Compare ratings on Google Maps", lat, lon)),
      el("p", { className: "muted", textContent: "Map data © OpenStreetMap contributors. Listing here is not a quality rating." }));
  } catch {
    out.replaceChildren(el("p", { textContent: "The map search did not respond. Try again in a minute, or " }), mapsLink("search Google Maps instead", lat, lon));
  } finally {
    searching = false;
    setWorkshopBusy(false);
  }
}
$("#locate").onclick = () => {
  const out = $("#shopList");
  if (searching) return;
  if (!navigator.geolocation) { out.textContent = "This browser can't share location. Use the Kathmandu search."; return; }
  setWorkshopBusy(true);
  out.textContent = "Waiting for your location…";
  navigator.geolocation.getCurrentPosition(p => findShops(p.coords.latitude, p.coords.longitude),
    err => {
      setWorkshopBusy(false);
      const byCode = {
        1: "Location permission was blocked. Allow location in browser settings, or use the Kathmandu search.",
        2: "Your location could not be detected. Try again, or use the Kathmandu search.",
        3: "Location timed out. Try again, or use the Kathmandu search."
      };
      out.textContent = byCode[err.code] || "Location was not shared. Allow it in your browser settings, or use the Kathmandu search.";
    }, { timeout: 15000, enableHighAccuracy: true, maximumAge: 60000 });
};
$("#ktm").onclick = () => findShops(27.7050, 85.3140);

renderList();
renderBuyerChecklist();
renderAIChips();

document.addEventListener("keydown", e => {
  const tag = document.activeElement?.tagName || "";
  const typing = /input|textarea|select/i.test(tag);
  if (e.key === "/" && !typing && !$("#app").hidden) { e.preventDefault(); $("#search").focus(); return; }
  if (e.key === "Escape") {
    if (tourSteps) endTour();
    else if (document.activeElement === $("#search")) { $("#search").value = ""; renderList(); }
    return;
  }
  if (tourSteps && !typing && e.key === "ArrowRight") nextTour();
});
