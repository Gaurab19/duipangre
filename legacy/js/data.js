// All bike content lives here. Add a bike by adding to BRANDS and BIKES.
const BRANDS = {
  "Yamaha": ["fz-v2"]
};

const BIKES = {
  "fz-v2": {
    name: "Yamaha FZ-S FI V2.0",
    specs: [
      ["Engine", "149 cc, single cylinder, air-cooled"],
      ["Fuel system", "Fuel injection"],
      ["Gearbox", "5 speed, chain drive"],
      ["Fuel tank", "12 litres"],
      ["Front tyre", "100/80-17"],
      ["Rear tyre", "140/60-17"],
      ["Model guide", "Interactive Yamaha FZ V2 learning model; positions are illustrative"]
    ]
  },
  "sport-150": {
    name: "Sport 150 — Faired",
    type: "sport",
    specs: [
      ["Style", "Fully faired sport bike (illustrative)"],
      ["Engine", "Around 150 cc single (illustrative)"],
      ["Drive", "Chain"],
      ["Seat", "Split rider and pillion"],
      ["Model guide", "Built-in learning model; shapes, colors and part positions are illustrative"]
    ]
  },
  "classic-350": {
    name: "Retro 350 — Classic roadster",
    type: "classic",
    specs: [
      ["Style", "Retro roadster with round headlamp"],
      ["Engine", "Around 350 cc single (illustrative)"],
      ["Drive", "Chain"],
      ["Seat", "Long flat seat"],
      ["Model guide", "Built-in learning model; shapes, colors and part positions are illustrative"]
    ]
  },
  "city-scooter": {
    name: "City scooter 125 — Step-through",
    type: "scooter",
    specs: [
      ["Style", "Step-through city scooter"],
      ["Engine", "Around 125 cc (illustrative)"],
      ["Drive", "CVT belt"],
      ["Body", "Built-in scooter learning model"],
      ["Model guide", "Shapes and part positions are illustrative"]
    ]
  },
  "vespa-obj": {
    name: "Vespa Scooter — Personal 3D Model",
    type: "vespa",
    specs: [
      ["Model source", "Your Vespa OBJ model from Downloads"],
      ["Files used", "Vespa.obj and supplied texture maps"],
      ["Model guide", "Loaded from your original 3D asset"]
    ]
  },
  "duke-stl": {
    name: "KTM Duke — Personal STL Model",
    type: "duke",
    specs: [
      ["Model source", "Your KTM Duke STL file from Downloads"],
      ["Files used", "duke.stl and 11 supplied images"],
      ["Mesh", "249,177 triangles; converted to binary STL for faster loading"],
      ["Model guide", "Loaded from your original 3D mesh; part regions are grouped by position"]
    ]
  }
};

// p(id, system, name, workshop words, what it does, signs of trouble, care)
const p = (id, system, name, aka, does, signs, care) => ({ id, system, name, aka, does, signs, care });

const PARTS = [
  p("head","Engine","Cylinder head","head, valve, tappet","Holds the valves that let air and fuel in and exhaust out.","Ticking noise, weak pickup, hard starting.","Have valve clearance checked at service."),
  p("cylinder","Engine","Cylinder block","block, bore, fins","The finned barrel the piston moves in. The fins shed heat to passing air.","Blue smoke, oil loss, loss of power.","Keep the fins free of caked mud."),
  p("piston","Engine","Piston and rings","piston, ring","Pushed down by burning fuel, which turns the crankshaft. It is inside the cylinder.","Blue smoke, knocking, weak compression.","Never run low on engine oil."),
  p("plug","Engine","Spark plug","plug, spark","Makes the spark that lights the fuel.","Won't start, misfire, rough idle, lower mileage.","Have it cleaned or replaced at service."),
  p("crankcase","Engine","Crankcase and engine oil","engine oil, mobil, sump, chamber","Houses the crankshaft and gears and holds the engine oil.","Oil drops under the bike, harsh engine sound.","Check the oil level with the bike upright on level ground."),
  p("airfilter","Fuel and air","Air filter","filter, air cleaner","Stops dust entering the engine.","Low mileage, sluggish pickup, black smoke.","Check more often on dusty roads."),
  p("throttle","Fuel and air","Throttle body and injector","injector, FI, throttle body","Meters air and sprays fuel into the engine.","Jerky running, stalling, unsteady idle.","Use clean fuel. Ask for FI cleaning only if there are symptoms."),
  p("tank","Fuel and air","Fuel tank and pump","tank, petrol, fuel pump","Stores petrol. The pump inside feeds the injector.","No pump hum with key on, stalling, petrol smell.","Avoid running the tank dry."),
  p("header","Exhaust","Exhaust pipe","bend pipe, header, O2","Carries hot gas from the engine. The oxygen sensor sits in the exhaust path.","Loud popping, soot at the joint.","Don't touch after riding. It stays hot."),
  p("muffler","Exhaust","Silencer","silencer, muffler","Quietens the exhaust.","Loud or rattling sound, rust holes.","Dry it after washing by running the engine."),
  p("clutch","Drive","Clutch plates","clutch, clutch plate","Connects and disconnects engine power to the gearbox. It sits inside the right engine cover.","Engine revs rise but speed does not, hard shifting.","Don't rest fingers on the clutch lever."),
  p("gear","Drive","Gear lever","gear, shifter","Your left foot changes gears with it.","Stiff or missed shifts, loose lever.","Press fully on each shift."),
  p("fsprocket","Drive","Front sprocket","chain set, small sprocket","Small toothed wheel on the gearbox that pulls the chain.","Hooked or sharp teeth, chain noise.","Replace together with chain and rear sprocket."),
  p("chain","Drive","Drive chain","chain, chain set","Carries power to the rear wheel.","Clanking, jerks, loose or very tight spots.","Clean and lubricate every few hundred km and after rain."),
  p("rsprocket","Drive","Rear sprocket","chain set, big sprocket","Large toothed wheel that turns the rear wheel.","Worn, bent or pointed teeth.","Inspect whenever the chain is adjusted."),
  p("fdisc","Brakes","Front brake disc","disc, rotor","Steel plate the pads squeeze to slow the front wheel.","Pulsing lever, deep grooves, squeal.","Keep oil and grease off it."),
  p("caliper","Brakes","Front caliper and pads","pad, caliper","Presses the brake pads against the disc.","Squeal, grinding, bike drags after braking.","Replace pads before the friction material runs out."),
  p("flever","Brakes","Front brake lever and fluid","brake fluid, master cylinder, lever","Pushes brake fluid to the caliper.","Spongy lever, lever touches the grip, dark or low fluid.","Check the fluid window. Treat a soft brake as urgent."),
  p("rbrake","Brakes","Rear brake (drum shown)","drum, shoe, liner","Slows the rear wheel. Some variants have a disc here instead.","Squeal, weak braking, long pedal travel.","Have shoes checked and free play adjusted."),
  p("pedal","Brakes","Rear brake pedal","brake pedal","Your right foot works the rear brake with it.","Too much free play or stiff return.","Adjust free play at service."),
  p("forks","Suspension and frame","Front forks","fork, front shocker, fork seal","Two tubes that soak up bumps and hold the front wheel.","Oil on the tubes, clunking, handle pulls to one side.","Wipe the tubes clean. Replace leaking seals."),
  p("monoshock","Suspension and frame","Rear monoshock","shocker, mono, suspension","Single spring and damper under the seat for the rear wheel.","Bouncing, bottoming out, oil leak.","Set preload to suit your load."),
  p("swingarm","Suspension and frame","Swingarm","swing arm, bush","Arm that holds the rear wheel and moves with the shock.","Rear feels wobbly, clicking from the pivot.","Have pivot play checked."),
  p("frame","Suspension and frame","Frame","chassis, body frame","The skeleton everything bolts to.","Cracks, rust, bike tracks crooked after a crash.","Have it inspected after any accident."),
  p("seat","Suspension and frame","Seat","seat, cover","Where rider and pillion sit. It also covers parts underneath.","Torn cover, hard or sagging foam, loose latch.","Keep the cover intact so foam does not soak up rain."),
  p("handle","Controls","Handlebar and grips","handle, accelerator, grip","Steering, with the throttle grip on the right.","Shaking, stiff steering, throttle not snapping shut.","Check the throttle returns freely."),
  p("clutchlever","Controls","Clutch lever and cable","clutch wire, clutch cable","Pulls the cable that releases the clutch.","Stiff pull, frayed cable, bike creeps in gear.","Lubricate the cable and keep correct free play."),
  p("stand","Controls","Side stand","stand","Props the bike up when parked.","Droops, weak spring.","Fold it fully before moving off."),
  p("ftyre","Wheels","Front tyre and wheel","tyre, tube, rim, alloy","Grips the road and steers.","Cracks, low tread, vibration, bent rim.","Check pressure weekly when tyres are cold."),
  p("rtyre","Wheels","Rear tyre and wheel","tyre, puncture, rim, alloy","Puts power on the road.","Flat middle, punctures, skidding on wet roads.","Replace when tread reaches the wear marks."),
  p("battery","Electrical","Battery","battery, self","Powers the starter, lights and fuel injection.","Weak self start, dim lights, clicking.","Keep terminals clean and tight."),
  p("ecu","Electrical","ECU (engine computer)","ECU, computer, sensor","Controls fuel injection and ignition from sensor readings.","Engine warning light, sudden poor running.","Don't pressure-wash near it. Have codes read with proper tools."),
  p("console","Electrical","Speedometer console","meter, speedometer","Shows speed, fuel and warning lights.","Blank screen, warning light stays on.","Note which warning light shows and tell the mechanic."),
  p("headlamp","Electrical","Headlamp","head light, bulb","Lights the road ahead.","Dim, flickering or dead beam.","Check high and low beam before night rides."),
  p("taillamp","Electrical","Tail and brake light","back light, brake light","Shows others you are there and braking.","No light when either brake is applied.","Test both brake switches."),
  p("indicators","Electrical","Turn indicators","indicator, side light, flasher","Signal your turns.","Not blinking or blinking unusually fast.","Check all four."),
  p("fairing","Bodywork","Front fairing and screen","fairing, cowl, screen, windscreen","Covers the front of a faired bike, protects the rider from wind and holds the headlamp.","Cracks, rattles, loose clips or broken mounts.","Check the clips and mounts after a tip-over; keep the screen clean.")
];

const SCOOTER_PART_IDS = ["head","cylinder","plug","crankcase","airfilter","tank","header","muffler","fdisc","caliper","rbrake","forks","monoshock","frame","seat","handle","stand","ftyre","rtyre","battery","ecu","console","headlamp","taillamp","indicators","mirrors"];
const SCOOTER_PARTS = [
  ...PARTS.filter(part => SCOOTER_PART_IDS.includes(part.id)),
  p("scooterbody","Bodywork","Front apron and body panels","apron, fairing, front cover, body","The outer panels protect components and guide air around the scooter.","Cracks, loose fasteners, rattling panels.","Check panel clips after a tip-over or repair."),
  p("floorboard","Frame","Floorboard","footboard, foot rest, step through","The flat foot area lets the rider step through and rest both feet.","Loose trim, cracks, slippery surface.","Keep it clear of loose objects."),
  p("cvt","Drive","CVT transmission housing","transmission, variator, belt cover, drive","The enclosed continuously variable transmission changes drive ratio as speed rises.","Belt squeal, shudder on takeoff, unusual case noise.","Have the belt and rollers inspected at the service interval."),
  p("mirrors","Controls","Mirrors","mirror, rear-view, side mirror","Let the rider check traffic behind without turning fully around.","Loose stalk, vibration, cloudy glass.","Adjust both mirrors before riding.")
];
const VESPA_PARTS = SCOOTER_PARTS.filter(part => ["scooterbody","ftyre","rtyre","seat","cvt","headlamp","mirrors","monoshock","muffler"].includes(part.id));
const DUKE_PART_IDS = ["frame","ftyre","rtyre","forks","tank","seat","headlamp","taillamp","mirrors","chain","muffler","swingarm","monoshock","cylinder","crankcase","battery","header"];
const DUKE_PARTS = PARTS.filter(part => DUKE_PART_IDS.includes(part.id));
const DUKE_IMAGES = [
  "05a938d3-c225-4d7e-ab90-b22eccfbb151.png",
  "215fe3b6-d5da-4f5e-9887-6ad2f93b1ae1.png",
  "2242641d-9525-497e-a338-d0520bef068e.png",
  "3039f3e5-7a6e-4be2-aac1-e69383aeb96b.png",
  "3fbeacaa-2115-4679-b055-46afb99412c6.png",
  "51d1ad42-4226-4a1b-9d3f-1c78318abc3a.png",
  "6ae70f76-419e-43ca-9339-a4011f55891a.png",
  "880bff6e-8cc3-4867-83ad-41440a40bb8e.png",
  "b5d716a8-7c93-4c9d-ac5e-36da0ae456fb.png",
  "d02206a1-20fa-4960-bc60-ae1666a853a7.png",
  "da761263-d72e-4428-8929-d057e7c2e8a3.png"
].map((file, index) => ({ thumb: "assets/duke/thumbs/" + file, full: "assets/duke/" + file, label: "Supplied image " + (index + 1) }));

// Offline symptom guide. Words include a few romanised Nepali phrases.
const PROBLEMS = [
  { title:"Engine won't start", words:["start","hudaina","self","crank"], parts:["battery","plug","tank","ecu"],
    checks:["Engine stop switch on RUN, side stand up, gear in neutral.","Fuel in the tank. Listen for the pump hum when you turn the key.","Dim lights or a clicking starter point to the battery."], urgency:"Stop pressing the starter after a few short tries." },
  { title:"Brakes weak, squealing or soft", words:["brake","squeal","spongy","lagdaina","pad"], parts:["caliper","fdisc","flever","rbrake"],
    checks:["Look at the front brake fluid level.","Look for oil on the disc.","Feel whether the lever or pedal travels further than usual."], urgency:"Do not ride with weak or soft brakes." },
  { title:"Chain noise or jerking", words:["chain","clank","jerk","sprocket"], parts:["chain","fsprocket","rsprocket"],
    checks:["See if the chain is dry, rusty or hanging loose.","Look for pointed or hooked sprocket teeth."], urgency:"Fix soon. A very loose chain can jump off and lock the wheel." },
  { title:"Low mileage or weak pickup", words:["mileage","average","pickup","power","petrol"], parts:["airfilter","ftyre","rtyre","plug","throttle","chain"],
    checks:["Check tyre pressure.","Check whether a brake is dragging.","Check the air filter and chain."], urgency:"Safe to ride gently to a service." },
  { title:"Smoke from the silencer", words:["smoke","dhuwa","black","blue","white"], parts:["airfilter","throttle","piston","cylinder"],
    checks:["Black smoke suggests too much fuel or a blocked filter.","Blue smoke suggests oil is burning.","Brief white vapour on a cold morning is usually water."], urgency:"Blue smoke: check oil level and see a mechanic soon." },
  { title:"Clutch slipping or hard gears", words:["clutch","gear","slip","shift"], parts:["clutch","clutchlever","gear","crankcase"],
    checks:["Check clutch lever free play.","Ask when the oil was last changed and which oil was used."], urgency:"Adjust or repair soon." },
  { title:"Handle shaking or wobbling", words:["shake","wobble","vibrat","handle","pull"], parts:["ftyre","forks","handle","rtyre","swingarm"],
    checks:["Check tyre pressure and look for bulges.","Look for a bent rim or leaking fork."], urgency:"Slow down and have it checked before highway riding." },
  { title:"Battery draining or lights dim", words:["battery","light","dim","horn"], parts:["battery","headlamp","taillamp","indicators"],
    checks:["Check the terminals are tight and clean.","Switch off added accessories and see if it improves."], urgency:"Have the charging system tested." },
  { title:"Engine very hot or noisy", words:["hot","heat","noise","knock","tick","awaj"], parts:["crankcase","cylinder","head","piston"],
    checks:["Stop and let it cool.","Check oil level once settled.","Clear mud from the cooling fins."], urgency:"Do not continue with low oil or loud knocking." }
];

const TIPS = [
  ["Before every ride","Check brakes, tyres, lights, horn and any oil drops under the bike."],
  ["Starting out","Let the engine settle briefly, then ride gently for the first few minutes."],
  ["Gears","Shift up before the engine strains or screams. Don't lug it in a high gear uphill."],
  ["Braking","Use both brakes smoothly, front doing most of the work on dry straight road. Be much gentler on gravel, wet paint and mud."],
  ["Hills","Go down in a low gear and let the engine help brake. Never coast in neutral."],
  ["Monsoon","Slow down early, avoid water you can't judge, then dry the brakes with light use and lube the chain."],
  ["Safety","Wear a strapped helmet, and gloves and shoes. Ride where drivers can see you."]
];
