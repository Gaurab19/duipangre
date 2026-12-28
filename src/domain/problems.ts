import type { VehicleType } from "./types";

export type Urgency = "stop" | "soon" | "plan";

export interface Problem {
  id: string;
  title: string;
  /** Matching words, including a few romanised Nepali phrases. */
  words: string[];
  components: string[];
  checks: string[];
  advice: string;
  urgency: Urgency;
  only?: VehicleType;
}

export const URGENCY_LABEL: Record<Urgency, string> = {
  stop: "Stop and check",
  soon: "Get it checked soon",
  plan: "Plan a check",
};

export const PROBLEMS: Problem[] = [
  {
    id: "no-start", title: "Engine won't start",
    words: ["start", "hudaina", "self", "kick", "crank", "won't start", "chaldaina", "fuel pump"],
    components: ["battery", "spark-plug", "fuel-tank", "ecu"],
    checks: ["Engine stop switch on RUN, side stand up, gear in neutral.", "Fuel in the tank — listen for the pump hum at key-on (FI bikes).", "Dim lights or a clicking starter point to the battery."],
    advice: "Stop pressing the starter after a few short tries to protect the battery and starter.", urgency: "soon",
  },
  {
    id: "brakes", title: "Brakes weak, squealing or spongy",
    words: ["brake", "squeal", "spongy", "lagdaina", "pad", "brake lagdaina", "grinding"],
    components: ["front-brake", "brake-master", "rear-brake"],
    checks: ["Look at the brake fluid window.", "Look for oil or grease on the disc.", "Does the lever or pedal travel further than usual?"],
    advice: "Do not ride with weak or soft brakes.", urgency: "stop",
  },
  {
    id: "chain", title: "Chain noise or jerking", only: "motorcycle",
    words: ["chain", "chain set", "chainset", "clank", "jerk", "sprocket", "katkat"],
    components: ["chain", "front-sprocket", "rear-sprocket"],
    checks: ["Is the chain dry, rusty or hanging loose?", "Are sprocket teeth pointed or hooked?"],
    advice: "Fix soon — a very loose chain can jump off and lock the wheel.", urgency: "soon",
  },
  {
    id: "cvt", title: "Shudder or squeal when pulling away", only: "scooter",
    words: ["cvt", "belt", "shudder", "jerk", "squeal", "transmission", "pickup"],
    components: ["cvt", "centrifugal-clutch"],
    checks: ["Does it happen only when pulling away?", "Any squeal or rattle from the transmission cover?", "Is the CVT service due?"],
    advice: "Have the belt, rollers and clutch inspected.", urgency: "soon",
  },
  {
    id: "mileage", title: "Low mileage or weak pickup",
    words: ["mileage", "average", "pickup", "power", "petrol", "fuel economy"],
    components: ["air-filter", "front-wheel", "rear-wheel", "spark-plug", "fuel-injector"],
    checks: ["Check tyre pressure (cold).", "Spin each wheel — is a brake dragging?", "When was the air filter last cleaned?"],
    advice: "Safe to ride gently to a service.", urgency: "plan",
  },
  {
    id: "smoke", title: "Smoke from the silencer",
    words: ["smoke", "dhuwa", "black smoke", "blue smoke", "white smoke"],
    components: ["air-filter", "fuel-injector", "piston", "cylinder"],
    checks: ["Black smoke: too much fuel or a blocked filter.", "Blue smoke: oil is burning.", "Thin white vapour on a cold morning is usually water."],
    advice: "With blue smoke, check the oil level and see a mechanic soon.", urgency: "soon",
  },
  {
    id: "clutch", title: "Clutch slipping or hard gears", only: "motorcycle",
    words: ["clutch", "clutch plate", "gear", "slip", "shift", "gear lagdaina"],
    components: ["clutch", "levers", "gear-lever", "gearbox"],
    checks: ["Check clutch lever free play.", "When was the oil last changed, and with which grade?"],
    advice: "Adjust or repair soon.", urgency: "soon",
  },
  {
    id: "wobble", title: "Handle shaking or wobbling",
    words: ["shake", "wobble", "vibrat", "handle", "pull", "kaapcha", "cone set", "coneset", "ball racer"],
    components: ["front-wheel", "front-forks", "steering-head", "handlebar", "rear-wheel"],
    checks: ["Check tyre pressure and look for bulges.", "Look for a bent rim or leaking fork.", "With the front lifted, do the bars move freely without notches?"],
    advice: "Slow down and have it checked before highway riding.", urgency: "stop",
  },
  {
    id: "battery", title: "Battery draining or lights dim",
    words: ["battery", "light", "dim", "horn", "charge", "battery down"],
    components: ["battery", "regulator", "stator", "headlamp"],
    checks: ["Are the terminals tight and clean?", "Switch off added accessories and see if it improves."],
    advice: "Have the charging system tested.", urgency: "soon",
  },
  {
    id: "overheat", title: "Engine very hot or noisy",
    words: ["hot", "heat", "noise", "knock", "tick", "tappet", "awaj", "taato", "overheat", "coolant", "radiator"],
    components: ["crankcase", "cylinder", "cylinder-head", "radiator", "piston"],
    checks: ["Stop and let it cool.", "Check oil level (and coolant if liquid-cooled) once cool.", "Clear mud from fins or radiator."],
    advice: "Do not continue with low oil or loud knocking.", urgency: "stop",
  },
  {
    id: "fork-leak", title: "Oil on the front fork",
    words: ["fork oil", "fork leak", "seal", "shocker leak", "oil on fork"],
    components: ["front-forks", "front-brake"],
    checks: ["Wipe the fork tube and ride briefly — does oil return?", "Check whether oil has reached the brake disc or pads."],
    advice: "Fix soon. If oil reaches the brake, do not ride.", urgency: "soon",
  },
  {
    id: "warning-light", title: "Engine or ABS warning light on",
    words: ["warning light", "engine light", "check light", "abs light", "mil"],
    components: ["ecu", "abs", "instrument-cluster"],
    checks: ["Is the light steady or flashing?", "Note what changed before it appeared (fuel, wash, crash)."],
    advice: "Flashing or with poor running: stop. Steady: get codes read soon.", urgency: "soon",
  },
];

export function problemsFor(type: VehicleType) {
  return PROBLEMS.filter((p) => !p.only || p.only === type);
}

export const RIDING_TIPS: { title: string; text: string }[] = [
  { title: "Before every ride", text: "Brakes, tyres, lights, horn — and a glance under the bike for drips." },
  { title: "Monsoon roads", text: "Brake earlier and smoother, avoid painted lines and water you can't judge, then dry the brakes with gentle use." },
  { title: "Hills & ghats", text: "Descend in a low gear and let engine braking help. Never coast downhill in neutral." },
  { title: "Dust", text: "Kathmandu dust clogs air filters fast — check it more often than the manual's normal interval." },
  { title: "Carrying a pillion", text: "Add tyre pressure and rear preload as your manual says, and leave more stopping distance." },
  { title: "Gear choice", text: "Don't lug the engine in high gear uphill; downshift before it struggles." },
  { title: "Gear for you", text: "A strapped, certified helmet, gloves, closed shoes and a bright jacket." },
];
