// Builds a simplified naked-motorcycle diagram from basic shapes.
// +x is the front, +y is up, +z is the rider's right. Units are metres.
function buildDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const C = { metal:0x9aa5b1, dark:0x2b313a, black:0x17191d, body:0x1f5fa8, red:0xc3102f, light:0xe9f2ff, amber:0xe08a00, brass:0xb98b45 };

  function part(id, explode) {
    const g = new THREE.Group();
    g.userData = { partId: id, explode: V(...explode) };
    parts[id] = g; root.add(g); return g;
  }
  function add(g, geo, color, pos) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .55 }));
    if (pos) m.position.copy(pos);
    g.add(m); return m;
  }
  const box = (g, x, y, z, color, pos, rz = 0) => { const m = add(g, new THREE.BoxGeometry(x, y, z), color, pos); m.rotation.z = rz; return m; };
  const ball = (g, r, color, pos, s = [1,1,1]) => { const m = add(g, new THREE.SphereGeometry(r, 24, 16), color, pos); m.scale.set(...s); return m; };
  function rod(g, a, b, r, color) {
    const d = b.clone().sub(a);
    const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 16), color, a.clone().add(b).multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); return m;
  }
  // disc facing sideways (axis along z)
  const puck = (g, r, w, color, pos) => { const m = add(g, new THREE.CylinderGeometry(r, r, w, 40), color, pos); m.rotation.x = Math.PI/2; return m; };
  const ring = (g, r, t, color, pos) => add(g, new THREE.TorusGeometry(r, t, 14, 56), color, pos);
  const tube = (g, pts, r, color) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 10), color);
  function profile(g, pts, depth, color) {
    const s = new THREE.Shape();
    pts.forEach(([x,y], i) => i ? s.lineTo(x,y) : s.moveTo(x,y));
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelThickness:.025, bevelSize:.025, bevelSegments:3 });
    geo.translate(0, 0, -depth/2); return add(g, geo, color);
  }

  const R = V(-.67,.31), F = V(.67,.31);
  function wheel(g, c, tyre) {
    ring(g, .31 - tyre, tyre, C.black, c);
    ring(g, .31 - 2*tyre - .005, .014, C.metal, c);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI/3;
      rod(g, c, c.clone().add(V(Math.cos(a), Math.sin(a)).multiplyScalar(.31 - 2*tyre)), .012, C.dark);
    }
    puck(g, .045, .13, C.dark, c);
  }
  wheel(part("ftyre",[.45,0,0]), F, .052);
  wheel(part("rtyre",[-.45,0,0]), R, .068);

  const forks = part("forks",[.3,.15,0]);
  [-.095,.095].forEach(z => { rod(forks, V(.67,.31,z), V(.55,.62,z), .027, C.dark); rod(forks, V(.55,.62,z), V(.43,.93,z), .02, C.metal); });
  box(forks, .07,.03,.24, C.dark, V(.45,.89), .38);
  profile(forks, [[.50,.66],[.60,.71],[.73,.70],[.84,.60],[.81,.59],[.71,.655],[.60,.665],[.52,.63]], .12, C.body);

  const frame = part("frame",[0,.12,-.55]);
  [-.075,.075].forEach(z => {
    tube(frame, [V(.45,.84,z*.4), V(.18,.82,z), V(-.12,.70,z), V(-.38,.70,z), V(-.74,.77,z*.6)], .018, C.dark);
    tube(frame, [V(.45,.82,z*.4), V(.33,.55,z*1.4), V(.27,.31,z*1.4), V(-.05,.22,z*1.4), V(-.22,.36,z), V(-.14,.68,z)], .016, C.dark);
  });

  const swing = part("swingarm",[-.15,-.3,0]);
  [-.09,.09].forEach(z => rod(swing, V(-.2,.37,z), V(-.67,.31,z), .024, C.metal));
  rod(swing, V(-.2,.37,-.1), V(-.2,.37,.1), .025, C.dark);

  const shock = part("monoshock",[0,.4,-.75]);
  const s0 = V(-.34,.37), s1 = V(-.22,.67);
  rod(shock, s0, s1, .018, C.metal);
  for (let i = 1; i < 9; i++) {
    const m = ring(shock, .038, .008, C.amber, s0.clone().lerp(s1, i/10));
    m.quaternion.setFromUnitVectors(V(0,0,1), s1.clone().sub(s0).normalize());
  }

  const tank = part("tank",[0,.55,0]);
  profile(tank, [[-.1,.75],[.0,.88],[.17,.95],[.31,.90],[.37,.80],[.18,.74]], .2, C.body);
  puck(tank, .03, .02, C.metal, V(.14,.975)).rotation.x = 0;

  const head = part("head",[.15,.32,.45]);
  box(head, .17,.085,.17, C.metal, V(.17,.58), -.2);
  const cyl = part("cylinder",[.32,0,.5]);
  for (let i = 0; i < 6; i++) box(cyl, .2,.014,.2, C.metal, V(.11 + i*.0095, .405 + i*.026), -.2);
  rod(cyl, V(.10,.39), V(.16,.54), .062, C.dark);
  const piston = part("piston",[.55,.3,.2]);
  rod(piston, V(.123,.455), V(.14,.498), .048, C.amber);
  rod(piston, V(.07,.32), V(.13,.47), .012, C.amber);

  const plug = part("plug",[.25,.25,-.55]);
  rod(plug, V(.19,.575,-.085), V(.22,.585,-.13), .014, C.light);
  rod(plug, V(.22,.585,-.13), V(.25,.60,-.15), .011, C.black);

  const crank = part("crankcase",[0,-.28,0]);
  puck(crank, .13, .18, C.dark, V(.055,.32)); puck(crank, .09, .17, C.dark, V(-.08,.335));
  box(crank, .2,.1,.17, C.dark, V(-.01,.31));
  puck(crank, .085, .025, C.metal, V(.07,.32,-.103));

  const clutch = part("clutch",[0,0,.75]);
  for (let i = 0; i < 4; i++) puck(clutch, .08, .008, i % 2 ? C.metal : C.brass, V(-.035,.325,.098 + i*.012));
  puck(clutch, .03, .02, C.dark, V(-.035,.325,.145));

  const air = part("airfilter",[-.1,.45,.55]);
  box(air, .16,.12,.15, C.black, V(-.09,.62));
  const thr = part("throttle",[.05,.2,.65]);
  rod(thr, V(-.01,.62), V(.11,.59), .028, C.metal);
  rod(thr, V(.07,.61), V(.07,.68,.02), .013, C.brass);

  const header = part("header",[.25,-.3,.4]);
  tube(header, [V(.22,.55,.05), V(.34,.48,.09), V(.33,.32,.12), V(.2,.2,.13), V(-.1,.21,.14), V(-.29,.26,.15)], .024, C.metal);
  const muf = part("muffler",[-.2,-.15,.55]);
  rod(muf, V(-.28,.26,.155), V(-.74,.40,.17), .062, C.dark);
  rod(muf, V(-.74,.40,.17), V(-.80,.418,.172), .035, C.metal);

  const bat = part("battery",[-.15,.5,-.5]);
  box(bat, .11,.1,.12, C.black, V(-.26,.62));
  [-.03,.03].forEach(z => rod(bat, V(-.26,.67,z), V(-.26,.695,z), .01, z > 0 ? C.red : C.metal));
  const ecu = part("ecu",[-.3,.65,.2]);
  box(ecu, .1,.035,.1, C.metal, V(-.43,.70));

  const seatG = part("seat",[0,.7,0]);
  profile(seatG, [[-.63,.80],[-.60,.86],[-.38,.80],[-.22,.77],[-.11,.80],[-.10,.75],[-.4,.73]], .15, C.black);
  const tail = part("taillamp",[-.55,.25,0]);
  profile(tail, [[-.86,.83],[-.72,.84],[-.63,.79],[-.76,.77]], .08, C.red);
  rod(tail, V(-.72,.77), V(-.93,.55), .014, C.black);

  const lamp = part("headlamp",[.6,.2,0]);
  ball(lamp, .095, C.dark, V(.54,.84), [.8,1,1.15]); ball(lamp, .07, C.light, V(.588,.84), [.5,.9,1.1]);
  const ind = part("indicators",[0,.1,-.85]);
  [[.52,.78,.17],[.52,.78,-.17],[-.75,.72,.13],[-.75,.72,-.13]].forEach(([x,y,z]) => { rod(ind, V(x,y,0), V(x,y,z), .008, C.black); ball(ind, .028, C.amber, V(x,y,z)); });
  const con = part("console",[.2,.55,0]);
  box(con, .07,.025,.13, C.black, V(.46,.955), .5); box(con, .045,.005,.09, 0x6fd3c0, V(.453,.969), .5);

  const handle = part("handle",[-.1,.75,0]);
  tube(handle, [V(.34,1.03,-.33), V(.37,1.02,-.2), V(.43,.93,-.07), V(.43,.93,.07), V(.37,1.02,.2), V(.34,1.03,.33)], .014, C.metal);
  [-1,1].forEach(s => rod(handle, V(.34,1.03,s*.24), V(.34,1.031,s*.34), .022, C.black));
  const flever = part("flever",[.4,.55,.45]);
  box(flever, .05,.045,.05, C.dark, V(.38,1.035,.2));
  tube(flever, [V(.39,1.035,.2), V(.43,1.03,.25), V(.41,1.025,.34)], .007, C.metal);
  const clever = part("clutchlever",[.4,.55,-.45]);
  tube(clever, [V(.39,1.035,-.2), V(.43,1.03,-.25), V(.41,1.025,-.34)], .007, C.metal);
  tube(clever, [V(.39,1.03,-.2), V(.52,.9,-.13), V(.35,.65,-.13), V(.08,.42,-.12)], .006, C.black);

  const disc = part("fdisc",[.45,0,.5]);
  ring(disc, .125, .013, C.metal, V(.67,.31,.078));
  for (let i = 0; i < 5; i++) { const a = i*Math.PI*.4; rod(disc, V(.67,.31,.075), V(.67+Math.cos(a)*.12, .31+Math.sin(a)*.12, .078), .008, C.dark); }
  const cal = part("caliper",[.55,.3,.7]);
  box(cal, .06,.11,.05, C.red, V(.555,.35,.095), .35);
  tube(cal, [V(.55,.39,.12), V(.49,.65,.14), V(.5,.9,.17), V(.38,1.03,.2)], .006, C.black);

  const rb = part("rbrake",[-.45,0,.65]);
  puck(rb, .095, .05, C.metal, V(-.67,.31,.085)); puck(rb, .035, .02, C.dark, V(-.67,.31,.12));
  rod(rb, V(-.64,.33,.12), V(-.15,.24,.17), .006, C.dark);
  const pedal = part("pedal",[.15,-.2,.65]);
  rod(pedal, V(-.15,.24,.18), V(.2,.23,.19), .012, C.metal); box(pedal, .06,.02,.05, C.black, V(.22,.23,.2));

  const fs = part("fsprocket",[0,-.1,-.75]);
  const rs = part("rsprocket",[-.35,-.1,-.65]);
  function sprocket(g, x, y, r, n) {
    puck(g, r, .012, C.dark, V(x,y,-.115)); puck(g, r*.35, .02, C.metal, V(x,y,-.115));
    for (let i = 0; i < n; i++) { const a = i/n*Math.PI*2; box(g, .016,.012,.01, C.dark, V(x+Math.cos(a)*r, y+Math.sin(a)*r, -.115), a); }
  }
  sprocket(fs, -.12,.335,.045,14); sprocket(rs, -.67,.31,.105,32);
  const chain = part("chain",[-.1,-.4,-.6]);
  const loop = [V(-.12,.383,-.128), V(-.4,.40,-.128), V(-.67,.42,-.128), V(-.755,.385,-.128), V(-.78,.31,-.128), V(-.755,.235,-.128), V(-.67,.20,-.128), V(-.4,.24,-.128), V(-.12,.287,-.128), V(-.07,.335,-.128)];
  add(chain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 120, .011, 8, true), C.brass);
  const gear = part("gear",[.15,-.2,-.7]);
  rod(gear, V(-.04,.27,-.15), V(.15,.25,-.17), .011, C.metal); rod(gear, V(.15,.25,-.14), V(.15,.25,-.21), .016, C.black);
  const stand = part("stand",[0,-.45,-.35]);
  rod(stand, V(-.18,.27,-.12), V(-.36,.07,-.24), .016, C.dark); box(stand, .08,.015,.06, C.dark, V(-.37,.065,-.245));

  return { root, parts };
}

// Generic step-through scooter learning model. +x is the front, +y is up, +z is the rider's right.
function buildScooterDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x,y,z=0) => new THREE.Vector3(x,y,z);
  const C = { body:0x78b7a1, bodyLight:0x93cbb2, black:0x171a1c, rubber:0x111315, metal:0xbfc7c5, dark:0x34383a, red:0xc94338, lamp:0xfff0cc, amber:0xe3a344, seat:0x252726, chrome:0xd1d5d0 };
  function part(id, explode=[0,0,0]) { const g=new THREE.Group(); g.userData={partId:id,explode:V(...explode)}; parts[id]=g; root.add(g); return g; }
  function add(g,geo,color,pos) { const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,metalness:.32,roughness:.42})); if(pos)m.position.copy(pos); g.add(m); return m; }
  const box=(g,x,y,z,color,pos,rz=0)=>{const m=add(g,new THREE.BoxGeometry(x,y,z),color,pos);m.rotation.z=rz;return m;};
  const ball=(g,r,color,pos,s=[1,1,1])=>{const m=add(g,new THREE.SphereGeometry(r,28,20),color,pos);m.scale.set(...s);return m;};
  function rod(g,a,b,r,color){const d=b.clone().sub(a),m=add(g,new THREE.CylinderGeometry(r,r,d.length(),18),color,a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(V(0,1),d.normalize());return m;}
  const puck=(g,r,w,color,pos)=>{const m=add(g,new THREE.CylinderGeometry(r,r,w,36),color,pos);m.rotation.x=Math.PI/2;return m;};
  const ring=(g,r,t,color,pos)=>add(g,new THREE.TorusGeometry(r,t,14,56),color,pos);
  const line=(g,pts,r,color)=>add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>V(x,y,z))),36,r,8,false),color);
  function profile(g,pts,depth,color){const s=new THREE.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));const geo=new THREE.ExtrudeGeometry(s,{depth,bevelThickness:.035,bevelSize:.025,bevelSegments:4,curveSegments:12});geo.translate(0,0,-depth/2);return add(g,geo,color);}
  function smoothProfile(g,draw,depth,color){const s=new THREE.Shape();draw(s);const geo=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:.035,bevelSize:.025,bevelSegments:5,curveSegments:24});geo.translate(0,0,-depth/2);return add(g,geo,color);}
  function wheel(g,c,tyre){
    ring(g,.255,tyre,C.rubber,c);ring(g,.255-tyre-.018,.018,C.chrome,c);
    ring(g,.255-tyre-.045,.008,C.metal,c);
    for(let i=0;i<12;i++){const a=i*Math.PI/6;rod(g,c,c.clone().add(V(Math.cos(a),Math.sin(a)).multiplyScalar(.205)),.006,C.metal);}
    puck(g,.065,.12,C.dark,c);puck(g,.029,.14,C.chrome,c);
  }
  const F=V(.69,.31),R=V(-.69,.31);
  wheel(part("ftyre",[.28,0,0]),F,.052);wheel(part("rtyre",[-.28,0,0]),R,.058);

  const forks=part("forks",[.3,.16,0]);
  [-.075,.075].forEach(z=>{rod(forks,V(.68,.34,z),V(.50,.67,z),.025,C.metal);rod(forks,V(.50,.67,z),V(.36,.88,z),.018,C.dark);});
  box(forks,.12,.035,.2,C.dark,V(.37,.87),.36);

  const body=part("scooterbody",[0,.48,.48]);
  smoothProfile(body,s=>{s.moveTo(.17,.42);s.quadraticCurveTo(.12,.47,.13,.61);s.lineTo(.13,.81);s.quadraticCurveTo(.13,.92,.25,.94);s.quadraticCurveTo(.40,.93,.42,.81);s.lineTo(.41,.59);s.quadraticCurveTo(.45,.47,.35,.42);s.closePath();},.31,C.body);
  smoothProfile(body,s=>{s.moveTo(-.61,.54);s.quadraticCurveTo(-.62,.70,-.49,.77);s.quadraticCurveTo(-.32,.83,-.18,.75);s.quadraticCurveTo(-.07,.68,-.10,.51);s.quadraticCurveTo(-.17,.40,-.50,.42);s.quadraticCurveTo(-.61,.44,-.61,.54);s.closePath();},.33,C.bodyLight);
  // Center footwell and low step-through floorboard.
  const floor=part("floorboard",[0,-.28,0]);
  box(floor,.47,.085,.36,C.dark,V(.025,.40));box(floor,.39,.025,.32,C.black,V(.025,.448));
  for(let i=0;i<7;i++)box(floor,.012,.008,.25,C.metal,V(-.17+i*.05,.465));
  const fenders=body;
  for(const center of [F,R])for(const side of [-1,1]){const pts=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI;pts.push(V(center.x+Math.cos(a)*.30,center.y+Math.sin(a)*.30,side*.18));}add(fenders,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,.035,10,false),C.body);}
  const trim=body;
  line(trim,[[.17,.47,.17],[.30,.445,.17],[.39,.49,.17],[.37,.67,.17],[.37,.80,.17]],.008,C.chrome);
  line(trim,[[-.55,.51,.17],[-.43,.46,.17],[-.22,.47,.17],[-.12,.54,.17]],.008,C.chrome);
  line(trim,[[.20,.51,-.17],[.31,.49,-.17],[.39,.54,-.17],[.38,.71,-.17]],.006,C.chrome);
  puck(body,.035,.012,C.chrome,V(-.38,.62,.175));
  for(let i=0;i<4;i++)line(body,[[-.52,.60+i*.025,.174],[-.45,.59+i*.025,.174],[-.39,.60+i*.025,.174]],.004,C.dark);
  for(const side of [-1,1]){
    const z=side*.164;
    line(body,[[.255,.55,z],[.27,.59,z],[.27,.64,z],[.255,.68,z]],.004,C.chrome);
    line(body,[[.31,.55,z],[.325,.59,z],[.325,.64,z],[.31,.68,z]],.004,C.chrome);
    line(body,[[.365,.55,z],[.38,.59,z],[.38,.64,z],[.365,.68,z]],.004,C.chrome);
  }

  const frame=part("frame",[0,.16,-.45]);
  [-.07,.07].forEach(z=>{rod(frame,V(.32,.51,z),V(.12,.48,z),.025,C.dark);rod(frame,V(.12,.48,z),V(-.22,.54,z),.024,C.dark);rod(frame,V(-.22,.54,z),V(-.49,.62,z*.6),.023,C.dark);});
  rod(frame,V(.38,.48,-.12),V(.38,.48,.12),.03,C.metal);
  const seat=part("seat",[-.05,.58,0]);
  smoothProfile(seat,s=>{s.moveTo(-.55,.77);s.quadraticCurveTo(-.56,.84,-.46,.88);s.quadraticCurveTo(-.27,.92,-.08,.87);s.quadraticCurveTo(.08,.84,.14,.79);s.quadraticCurveTo(.15,.75,.05,.74);s.lineTo(-.43,.74);s.quadraticCurveTo(-.54,.74,-.55,.77);s.closePath();},.30,C.seat);
  line(seat,[[-.47,.82,.16],[-.34,.85,.16],[-.15,.84,.16],[.04,.80,.16]],.004,C.chrome);
  const cvt=part("cvt",[-.36,-.04,.30]);
  ball(cvt,.18,C.dark,V(-.34,.38,.10),[1.65,.72,.65]);
  ball(cvt,.12,C.metal,V(-.37,.385,.14),[1.35,.63,.4]);
  puck(cvt,.075,.02,C.chrome,V(-.39,.39,.19));
  for(let i=0;i<5;i++)line(cvt,[[-.48,.31+i*.03,.18],[-.38,.30+i*.03,.19],[-.28,.32+i*.03,.18]],.006,C.metal);
  box(cvt,.22,.045,.07,C.black,V(-.28,.22,.15),-.12);
  [-.48,-.25].forEach(x=>ball(cvt,.009,C.chrome,V(x,.38,.19)));

  const cyl=part("cylinder",[.28,.14,-.4]);
  ball(cyl,.085,C.dark,V(-.12,.49,-.04),[.8,1.1,1]);
  for(let i=0;i<5;i++)box(cyl,.15,.012,.14,C.metal,V(-.12,.48+i*.025,-.04),-.18);
  const head=part("head",[.36,.35,.42]);ball(head,.052,C.metal,V(-.115,.56,-.05));
  const plug=part("plug",[.2,.35,-.5]);rod(plug,V(-.06,.56,-.08),V(-.02,.59,-.08),.012,C.lamp);
  const crank=part("crankcase",[0,-.1,.42]);ball(crank,.11,C.dark,V(-.03,.34,.1),[1.3,.78,.7]);
  const air=part("airfilter",[-.12,.18,-.4]);box(air,.17,.12,.15,C.black,V(-.38,.61,-.05),-.12);
  const tank=part("tank",[-.32,.46,-.35]);ball(tank,.13,C.dark,V(-.38,.68,-.04),[1.15,.53,.7]);

  const exhaust=part("header",[-.24,-.12,.35]);
  rod(exhaust,V(-.04,.39,.08),V(-.20,.31,.12),.025,C.metal);rod(exhaust,V(-.20,.31,.12),V(-.50,.31,.12),.023,C.metal);
  const muff=part("muffler",[-.18,-.08,.58]);
  const muffler=rod(muff,V(-.28,.25,.16),V(-.64,.37,.16),.052,C.dark);muffler.rotation.z=-.32;
  rod(muff,V(-.64,.37,.16),V(-.69,.39,.16),.034,C.metal);
  const shock=part("monoshock",[-.04,.36,.64]);
  rod(shock,V(-.48,.37,.13),V(-.31,.65,.13),.018,C.metal);
  for(let i=0;i<7;i++)ring(shock,.035,.007,C.red,V(-.47+i*.022,.39+i*.035,.13));

  const bars=part("handle",[.07,.58,0]);
  rod(bars,V(.36,.88,-.27),V(.40,.92,-.13),.016,C.metal);rod(bars,V(.40,.92,-.13),V(.40,.92,.13),.016,C.metal);rod(bars,V(.40,.92,.13),V(.36,.88,.27),.016,C.metal);
  [-1,1].forEach(s=>rod(bars,V(.36,.88,s*.22),V(.36,.88,s*.29),.023,C.black));
  const mirrors=part("mirrors",[.02,.55,0]);
  [-1,1].forEach(s=>{rod(mirrors,V(.38,.91,s*.20),V(.36,1.06,s*.28),.008,C.chrome);ball(mirrors,.045,C.dark,V(.35,1.08,s*.29),[.65,.82,1.1]);ball(mirrors,.035,C.chrome,V(.367,1.083,s*.29),[.25,.7,.9]);});
  const rack=mirrors;
  line(rack,[[-.50,.83,-.14],[-.65,.86,-.14],[-.72,.81,-.14],[-.62,.78,-.14]],.012,C.chrome);
  const console=part("console",[.1,.65,0]);box(console,.09,.035,.13,C.black,V(.31,.94),.45);box(console,.055,.006,.095,0x86d7ca,V(.306,.961),.45);
  const lamp=part("headlamp",[.34,.2,0]);
  ball(lamp,.105,C.chrome,V(.29,.925),[.70,.70,1.12]);ball(lamp,.083,C.lamp,V(.318,.925),[.70,.70,1.08]);
  const bezel=ring(lamp,.087,.009,C.dark,V(.322,.925));bezel.rotation.y=Math.PI/2;
  const brake=part("fdisc",[.18,0,.45]);ring(brake,.14,.014,C.metal,V(.69,.31,.075));
  const cal=part("caliper",[.2,.10,.56]);box(cal,.065,.12,.065,C.red,V(.60,.39,.09),.28);
  const rear=part("rbrake",[-.27,0,.43]);puck(rear,.09,.07,C.metal,V(-.69,.31,.07));puck(rear,.035,.08,C.dark,V(-.69,.31,.115));
  const battery=part("battery",[-.36,.45,-.32]);box(battery,.12,.12,.11,C.black,V(-.34,.62,-.05));
  const ecu=part("ecu",[-.42,.52,-.3]);box(ecu,.09,.035,.08,C.metal,V(-.43,.65,-.05));
  const tail=part("taillamp",[-.55,.25,0]);ball(tail,.045,C.red,V(-.55,.75),[1.3,.48,1]);ball(tail,.025,C.lamp,V(-.56,.75,.025),[.6,.42,.8]);
  const indicators=part("indicators",[0,.14,.72]);
  [[.38,.72,.18],[-.58,.70,.14]].forEach(([x,y,z])=>{[-1,1].forEach(s=>{rod(indicators,V(x,y,0),V(x,y,s*z),.007,C.black);ball(indicators,.025,C.amber,V(x,y,s*z));});});
  const stand=part("stand",[0,-.4,-.25]);rod(stand,V(-.08,.30,-.12),V(-.22,.08,-.18),.014,C.dark);box(stand,.08,.015,.04,C.dark,V(-.24,.075,-.18));
  return {root,parts};
}

// Two more built-in motorcycle styles so the picker has a small showroom.
// They reuse the naked-bike diagram, then add style-specific bodywork.
function buildStyledMotorcycle(kind = "sport") {
  const { root, parts } = buildDiagram();
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const palettes = {
    sport: { body: 0xd52a3d, accent: 0xf2f4f3, dark: 0x15181c, chrome: 0xcdd5d8, seat: 0x191b1f },
    classic: { body: 0x2f5d4a, accent: 0xd9c9a7, dark: 0x24221f, chrome: 0xd4d8d2, seat: 0x5a3b2b }
  };
  const C = palettes[kind] || palettes.sport;
  const add = (g, geo, color, pos, opts = {}) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color, metalness: opts.metalness ?? .35, roughness: opts.roughness ?? .5,
      transparent: !!opts.transparent, opacity: opts.opacity ?? 1
    }));
    if (pos) m.position.copy(pos);
    if (opts.rot) m.rotation.set(...opts.rot);
    g.add(m); return m;
  };
  const box = (g, x, y, z, color, pos, rz = 0) => { const m = add(g, new THREE.BoxGeometry(x, y, z), color, pos); m.rotation.z = rz; return m; };
  const rod = (g, a, b, r, color) => {
    const d = b.clone().sub(a), m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 16), color, a.clone().add(b).multiplyScalar(.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  };
  const panel = (g, draw, depth, color, opts = {}) => {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelSegments: 4, curveSegments: 24 });
    geo.translate(0, 0, -depth / 2); return add(g, geo, color, opts.pos || null, opts);
  };
  const arc = (g, cx, cy, r, from, to, z, color, tr = .02) => {
    const pts = [], n = 26;
    for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n; pts.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 42, tr, 8, false), color);
  };
  root.traverse(m => {
    if (m.isMesh && m.material.color.getHex() === 0x1f5fa8) {
      m.material.color.setHex(C.body); m.material.metalness = .45; m.material.roughness = .34;
    }
  });

  if (kind === "sport") {
    root.scale.set(1.03, .98, 1.04);
    const fairing = new THREE.Group();
    fairing.userData = { partId: "fairing", explode: V(.42, .48, .58) };
    parts.fairing = fairing; root.add(fairing);
    panel(fairing, s => {
      s.moveTo(.23, .63); s.quadraticCurveTo(.22, .80, .36, .91);
      s.quadraticCurveTo(.52, .99, .67, .93); s.quadraticCurveTo(.80, .86, .82, .72);
      s.quadraticCurveTo(.79, .64, .66, .62); s.quadraticCurveTo(.43, .59, .23, .63);
      s.closePath();
    }, .38, C.body);
    [-1, 1].forEach(side => panel(fairing, s => {
      s.moveTo(.27, .60); s.quadraticCurveTo(.25, .48, .33, .39); s.lineTo(.51, .37);
      s.quadraticCurveTo(.57, .45, .54, .58); s.closePath();
    }, .035, C.body, { pos: V(0, 0, side * .145) }));
    panel(fairing, s => {
      s.moveTo(-.02, .40); s.lineTo(.07, .27); s.quadraticCurveTo(.22, .18, .38, .22);
      s.lineTo(.47, .34); s.quadraticCurveTo(.29, .43, 0, .43); s.closePath();
    }, .22, C.dark);
    const screen = add(fairing, new THREE.BoxGeometry(.016, .20, .28), 0xa8d8e5, V(.69, .99), { transparent: true, opacity: .42, metalness: .05, roughness: .18 });
    screen.rotation.z = -.42;
    [-1, 1].forEach(s => add(fairing, new THREE.SphereGeometry(.045, 18, 12), 0xf7f3dc, V(.81, .76, s * .09), { metalness: .05, roughness: .25 }));
    box(fairing, .02, .06, .16, C.dark, V(.825, .69));
    panel(parts.seat, s => {
      s.moveTo(-.78, .79); s.quadraticCurveTo(-.72, .94, -.53, .95);
      s.quadraticCurveTo(-.34, .94, -.25, .82); s.quadraticCurveTo(-.38, .77, -.60, .77);
      s.closePath();
    }, .17, C.body);
    [-1, 1].forEach(s => box(parts.tank, .30, .012, .006, C.accent, V(.14, .86, s * .106), -.03));
    [["ftyre", .67], ["rtyre", -.67]].forEach(([id, x]) => [-1, 1].forEach(s => {
      add(parts[id], new THREE.TorusGeometry(.205, .006, 8, 48), C.accent, V(x, .31, s * .073));
    }));
  } else {
    root.scale.set(1.02, 1.01, 1.0);
    parts.seat.traverse(m => { if (m.isMesh) m.material.color.setHex(C.seat); });
    parts.muffler.traverse(m => { if (m.isMesh) { m.material.color.setHex(C.chrome); m.material.metalness = .8; m.material.roughness = .24; } });
    [-1, 1].forEach(s => {
      box(parts.tank, .32, .012, .005, C.accent, V(.13, .86, s * .105), -.03);
      box(parts.tank, .12, .09, .008, 0x2a2520, V(.14, .82, s * .107));
    });
    const bezel = add(parts.headlamp, new THREE.TorusGeometry(.105, .009, 10, 48), C.chrome, V(.62, .84));
    bezel.rotation.y = Math.PI / 2;
    [0, .065, -.065].forEach((z, i) => {
      arc(parts.forks, .67, .31, .355, Math.PI * .18, Math.PI * .82, z, C.chrome, i ? .011 : .022);
      arc(parts.swingarm, -.67, .31, .365, Math.PI * .12, Math.PI * .88, z, C.chrome, i ? .011 : .022);
    });
    [["ftyre", .67], ["rtyre", -.67]].forEach(([id, x]) => [-1, 1].forEach(side => {
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6 + .26;
        rod(parts[id], V(x, .31, side * .072), V(x + Math.cos(a) * .245, .31 + Math.sin(a) * .245, side * .072), .0035, C.chrome);
      }
    }));
    [-1, 1].forEach(s => {
      rod(parts.handle, V(.34, 1.03, s * .23), V(.29, 1.15, s * .28), .008, C.chrome);
      const mirror = add(parts.handle, new THREE.SphereGeometry(.045, 18, 12), C.dark, V(.285, 1.16, s * .285));
      mirror.scale.set(.7, .85, 1.1);
    });
    [-1, 1].forEach(s => {
      rod(parts.seat, V(-.52, .84, s * .12), V(-.92, .89, s * .12), .011, C.chrome);
      rod(parts.seat, V(-.92, .89, s * .12), V(-.98, .80, s * .12), .011, C.chrome);
    });
    rod(parts.seat, V(-.96, .80, -.12), V(-.96, .80, .12), .011, C.chrome);
  }
  return { root, parts };
}

// Make the additional builders explicit for the app script as well as the global script scope.
globalThis.buildScooterDiagram = buildScooterDiagram;
globalThis.buildStyledMotorcycle = buildStyledMotorcycle;

function buildRoyalEnfieldDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const C = { body: 0x2d2d2d, chrome: 0xc5b35b, dark: 0x1a1a1a, red: 0xc3102f, gold: 0xd4af37, black: 0x17191d, silver: 0xbcbcbc, glass: 0x87ceeb, metal: 0x9aa5b1 };

  function part(id, explode) {
    const g = new THREE.Group();
    g.userData = { partId: id, explode: V(...explode) };
    parts[id] = g; root.add(g); return g;
  }
  function add(m, geo, color, pos) {
    const msh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: .25, roughness: .4 }));
    if (pos) msh.position.copy(pos);
    m.add(msh); return msh;
  }
  const box = (g, x, y, z, color, pos) => add(g, new THREE.BoxGeometry(x, y, z), color, pos);
  const sphere = (g, r, color, pos) => add(g, new THREE.SphereGeometry(r, 24, 16), color, pos);
  const cylinder = (g, r, h, color, pos) => add(g, new THREE.CylinderGeometry(r, r, h, 16), color, pos);
  const torus = (g, r, t, color, pos) => add(g, new THREE.TorusGeometry(r, t, 16, 32), color, pos);

  // Twin exhaust pipes characteristic of Royal Enfield
  const header = part("header", [-.2, -.1, .4]);
  cylinder(header, .04, 1.2, C.dark, V(-.3, .1, .6));
  cylinder(header, .03, .8, C.gold, V(-.3, .1, 1.4));
  cylinder(header, .04, 1.2, C.dark, V(.3, .1, .6));
  cylinder(header, .03, .8, C.gold, V(.3, .1, 1.4));

  // Classic round headlamp
  const headlamp = part("headlamp", [0, .6, .9]);
  sphere(headlamp, .12, C.glass, V(0, .5, .95));
  cylinder(headlamp, .08, .5, C.body, V(0, .2, 1.3));

  // Spoked wheels
  const wheel = (g, c, rimRad, tyreRad) => {
    torus(g, .3, .08, C.silver, c);
    torus(g, .31 - tyreRad, .02, C.dark, c);
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI * 2 / 16;
      cylinder(g, .012, .35, C.dark, V(c.x + Math.cos(a) * .32, c.y, c.z + Math.sin(a) * .32));
    }
    sphere(g, .05, C.dark, V(c.x, c.y - .31 + .05, c.z));
    sphere(g, .05, C.dark, V(c.x, c.y + .31 - .05, c.z));
  };
  wheel(part("ftyre", [.7, 0, 0]), V(.71, .31, 0), .06, .052);
  wheel(part("rtyre", [-.7, 0, 0]), V(-.71, .31, 0), .06, .068);

  // Chrome fuel tank with classic bulge
  const tank = part("tank", [0, .5, 0]);
  box(tank, .6, .5, .35, C.body, V(0, .55, .05));
  box(tank, .4, .3, .3, C.chrome, V(0, .35, .05));

  // Classic single seat
  const seat = part("seat", [0, .75, 0]);
  sphere(seat, .12, C.body, V(0, .82, 0));

  // Upswept muffler ends
  const muffler = part("muffler", [0, -.1, .6]);
  cylinder(muffler, .05, .6, C.dark, V(-.4, -.1, .2));
  sphere(muffler, .06, C.gold, V(-.4, -.1, 1.0));
  cylinder(muffler, .05, .6, C.dark, V(.4, -.1, .2));
  sphere(muffler, .06, C.gold, V(.4, -.1, 1.0));

  // Frame with classic cradle design
  const frame = part("frame", [0, .1, -.4]);
  cylinder(frame, .015, 1.2, C.dark, V(0, .05, 0));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    cylinder(frame, .012, .4, C.dark, V(Math.cos(a) * .4, .05, Math.sin(a) * .4));
  }

  // Handlebars
  const handle = part("handle", [0, 1.1, 0]);
  cylinder(handle, .03, 1.3, C.chrome, V(0, .1, 0));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    cylinder(handle, .025, .2, C.dark, V(Math.cos(a) * .35, 1.05, Math.sin(a) * .35));
  }

  // Battery
  const battery = part("battery", [-.4, .6, -.3]);
  box(battery, .12, .1, .08, C.black, V(-.3, .65, -.2));
  // ECU
  const ecu = part("ecu", [.4, .65, -.2]);
  box(ecu, .1, .05, .06, C.metal, V(.4, .70, -.1));

  return { root, parts };
}

function buildPulsarDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const C = { metal: 0x9aa5b1, dark: 0x2b313a, black: 0x17191d, body: 0x4a3d2a, red: 0xc3102f, orange: 0xe75b3b, white: 0xfffcfa, grey: 0x5a5a5a, light: 0xe9f2ff, amber: 0xe08a00, brass: 0xb98b45 };

  function part(id, explode) {
    const g = new THREE.Group();
    g.userData = { partId: id, explode: V(...explode) };
    parts[id] = g; root.add(g); return g;
  }
  function add(m, geo, color, pos) {
    const msh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .55 }));
    if (pos) msh.position.copy(pos);
    m.add(msh); return msh;
  }
  const box = (g, x, y, z, color, pos, rz = 0) => { const m = add(g, new THREE.BoxGeometry(x, y, z), color, pos); m.rotation.z = rz; return m; };
  const ball = (g, r, color, pos, s = [1,1,1]) => { const m = add(g, new THREE.SphereGeometry(r, 24, 16), color, pos); m.scale.set(...s); return m; };
  const rod = (g, a, b, r, color) => { const d = b.clone().sub(a); const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 16), color, a.clone().add(b).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0,1,0), d.normalize()); return m; };
  const puck = (g, r, w, color, pos) => { const m = add(g, new THREE.CylinderGeometry(r, r, w, 40), color, pos); m.rotation.x = Math.PI/2; return m; };
  const ring = (g, r, t, color, pos) => add(g, new THREE.TorusGeometry(r, t, 14, 56), color, pos);
  const tube = (g, pts, r, color) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 10), color);
  function profile(g, pts, depth, color) {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelThickness: .025, bevelSize: .025, bevelSegments: 3 });
    geo.translate(0, 0, -depth / 2); return add(g, geo, color);
  }
  function wheel(g, c, tyre) {
    ring(g, .31 - tyre, tyre, C.black, c);
    ring(g, .31 - 2 * tyre - .005, .014, C.metal, c);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      rod(g, c, c.clone().add(V(Math.cos(a), Math.sin(a)).multiplyScalar(.31 - 2 * tyre)), .012, C.dark);
    }
    puck(g, .045, .13, C.dark, c);
  }

  const F = V(.67,.31), R = V(-.67,.31);
  wheel(part("ftyre", [.45,0,0]), F, .052);
  wheel(part("rtyre", [-.45,0,0]), R, .068);

  const forks = part("forks", [.3,.15,0]);
  [-.095,.095].forEach(z => { rod(forks, V(.67,.31,z), V(.55,.62,z), .027, C.dark); rod(forks, V(.55,.62,z), V(.43,.93,z), .02, C.metal); });
  box(forks, .07,.03,.24, C.dark, V(.45,.89), .38);
  profile(forks, [[.50,.66],[.60,.71],[.73,.70],[.84,.60],[.81,.59],[.71,.655],[.60,.665],[.52,.63]], .12, C.body);

  const frame = part("frame", [0,.12,-.55]);
  [-.075,.075].forEach(z => {
    tube(frame, [V(.45,.84,z*.4), V(.18,.82,z), V(-.12,.70,z), V(-.38,.70,z), V(-.74,.77,z*.6)], .018, C.dark);
    tube(frame, [V(.45,.82,z*.4), V(.33,.55,z*1.4), V(.27,.31,z*1.4), V(-.05,.22,z*1.4), V(-.22,.36,z), V(-.14,.68,z)], .016, C.dark);
  });

  const swing = part("swingarm", [-.15,-.3,0]);
  [-.09,.09].forEach(z => rod(swing, V(-.2,.37,z), V(-.67,.31,z), .024, C.metal));
  rod(swing, V(-.2,.37,-.1), V(-.2,.37,.1), .025, C.dark);

  const shock = part("monoshock", [0,.4,-.75]);
  const s0 = V(-.34,.37), s1 = V(-.22,.67);
  rod(shock, s0, s1, .018, C.metal);
  for (let i = 1; i < 9; i++) {
    const m = ring(shock, .038, .008, C.amber, s0.clone().lerp(s1, i/10));
    m.quaternion.setFromUnitVectors(V(0,0,1), s1.clone().sub(s0).normalize());
  }

  const tank = part("tank", [0,.55,0]);
  profile(tank, [[-.1,.75],[.0,.88],[.17,.95],[.31,.90],[.37,.80],[.18,.74]], .2, C.body);
  puck(tank, .03, .02, C.metal, V(.14,.975)).rotation.x = 0;

  const head = part("head", [.15,.32,.45]);
  box(head, .17,.085,.17, C.metal, V(.17,.58), -.2);
  const cyl = part("cylinder", [.32,0,.5]);
  for (let i = 0; i < 6; i++) box(cyl, .2,.014,.2, C.metal, V(.11 + i*.0095, .405 + i*.026), -.2);
  rod(cyl, V(.10,.39), V(.16,.54), .062, C.dark);
  const piston = part("piston", [.55,.3,.2]);
  rod(piston, V(.123,.455), V(.14,.498), .048, C.amber);
  rod(piston, V(.07,.32), V(.13,.47), .012, C.amber);

  const plug = part("plug", [.25,.25,-.55]);
  rod(plug, V(.19,.575,-.085), V(.22,.585,-.13), .014, C.light);
  rod(plug, V(.22,.585,-.13), V(.25,.60,-.15), .011, C.black);

  const crank = part("crankcase", [0,-.28,0]);
  puck(crank, .13, .18, C.dark, V(.055,.32)); puck(crank, .09, .17, C.dark, V(-.08,.335));
  box(crank, .2,.1,.17, C.dark, V(-.01,.31));
  puck(crank, .085, .025, C.metal, V(.07,.32,-.103));

  const clutch = part("clutch", [0,0,.75]);
  for (let i = 0; i < 4; i++) puck(clutch, .08, .008, i % 2 ? C.metal : C.brass, V(-.035,.325,.098 + i*.012));
  puck(clutch, .03, .02, C.dark, V(-.035,.325,.145));

  const air = part("airfilter", [-.1,.45,.55]);
  box(air, .16,.12,.15, C.black, V(-.09,.62));
  const thr = part("throttle", [.05,.2,.65]);
  rod(thr, V(-.01,.62), V(.11,.59), .028, C.metal);
  rod(thr, V(.07,.61), V(.07,.68,.02), .013, C.brass);

  const header = part("header", [.25,-.3,.4]);
  tube(header, [V(.22,.55,.05), V(.34,.48,.09), V(.33,.32,.12), V(.2,.2,.13), V(-.1,.21,.14), V(-.29,.26,.15)], .024, C.metal);
  const muf = part("muffler", [-.2,-.15,.55]);
  rod(muf, V(-.28,.26,.155), V(-.74,.40,.17), .062, C.dark);
  rod(muf, V(-.74,.40,.17), V(-.80,.418,.172), .035, C.metal);

  const bat = part("battery", [-.15,.5,-.5]);
  box(bat, .11,.1,.12, C.black, V(-.26,.62));
  [-.03,.03].forEach(z => rod(bat, V(-.26,.67,z), V(-.26,.695,z), .01, z > 0 ? C.red : C.metal));
  const ecu = part("ecu", [-.3,.65,.2]);
  box(ecu, .1,.035,.1, C.metal, V(-.43,.70));

  const seatG = part("seat", [0,.7,0]);
  profile(seatG, [[-.63,.80],[-.60,.86],[-.38,.80],[-.22,.77],[-.11,.80],[-.10,.75],[-.4,.73]], .15, C.black);
  const tail = part("taillamp", [-.55,.25,0]);
  profile(tail, [[-.86,.83],[-.72,.84],[-.63,.79],[-.76,.77]], .08, C.red);
  rod(tail, V(-.72,.77), V(-.93,.55), .014, C.black);

  const lamp = part("headlamp", [.6,.2,0]);
  ball(lamp, .095, C.dark, V(.54,.84), [.8,1,1.15]); ball(lamp, .07, C.light, V(.588,.84), [.5,.9,1.1]);
  const ind = part("indicators", [0,.1,-.85]);
  [[.52,.78,.17],[.52,.78,-.17],[-.75,.72,.13],[-.75,.72,-.13]].forEach(([x,y,z]) => { rod(ind, V(x,y,0), V(x,y,z), .008, C.black); ball(ind, .028, C.amber, V(x,y,z)); });
  const con = part("console", [.2,.55,0]);
  box(con, .07,.025,.13, C.black, V(.46,.955), .5); box(con, .045,.005,.09, 0x6fd3c0, V(.453,.969), .5);

  const handle = part("handle", [-.1,.75,0]);
  tube(handle, [V(.34,1.03,-.33), V(.37,1.02,-.2), V(.43,.93,-.07), V(.43,.93,.07), V(.37,1.02,.2), V(.34,1.03,.33)], .014, C.metal);
  [-1,1].forEach(s => rod(handle, V(.34,1.03,s*.24), V(.34,1.031,s*.34), .022, C.black));
  const flever = part("flever", [.4,.55,.45]);
  box(flever, .05,.045,.05, C.dark, V(.38,1.035,.2));
  tube(flever, [V(.39,1.035,.2), V(.43,1.03,.25), V(.41,1.025,.34)], .007, C.metal);
  const clever = part("clutchlever", [.4,.55,-.45]);
  tube(clever, [V(.39,1.035,-.2), V(.43,1.03,-.25), V(.41,1.025,-.34)], .007, C.metal);
  tube(clever, [V(.39,1.03,-.2), V(.52,.9,-.13), V(.35,.65,-.13), V(.08,.42,-.12)], .006, C.black);

  const fs = part("fsprocket", [0,-.1,-.75]);
  const rs = part("rsprocket", [-.35,-.1,-.65]);
  function sprocket(g, x, y, r, n) {
    puck(g, r, .012, C.dark, V(x,y,-.115)); puck(g, r*.35, .02, C.metal, V(x,y,-.115));
    for (let i = 0; i < n; i++) { const a = i/n*Math.PI*2; box(g, .016,.012,.01, C.dark, V(x+Math.cos(a)*r, y+Math.sin(a)*r, -.115), a); }
  }
  sprocket(fs, -.12,.335,.045,14); sprocket(rs, -.67,.31,.105,32);
  const chain = part("chain", [-.1,-.4,-.6]);
  const loop = [V(-.12,.383,-.128), V(-.4,.40,-.128), V(-.67,.42,-.128), V(-.755,.385,-.128), V(-.78,.31,-.128), V(-.755,.235,-.128), V(-.67,.20,-.128), V(-.4,.24,-.128), V(-.12,.287,-.128), V(-.07,.335,-.128)];
  add(chain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 120, .011, 8, true), C.brass);
  const gear = part("gear", [.15,-.2,-.7]);
  rod(gear, V(-.04,.27,-.15), V(.15,.25,-.17), .011, C.metal); rod(gear, V(.15,.25,-.14), V(.15,.25,-.21), .016, C.black);
  const stand = part("stand", [0,-.45,-.35]);
  rod(stand, V(-.18,.27,-.12), V(-.36,.07,-.24), .016, C.dark); box(stand, .08,.015,.06, C.dark, V(-.37,.065,-.245));

  return { root, parts };
}

// Build a scooter diagram variant for Honda Activa
function buildActivaDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x,y,z=0) => new THREE.Vector3(x,y,z);
  const C = { body: 0x78b7a1, bodyLight: 0x93cbb2, black: 0x171a1c, rubber: 0x111315, metal: 0xbfc7c5, dark: 0x34383a, red: 0xc94338, lamp: 0xfff0cc, amber: 0xe3a344, seat: 0x252726, chrome: 0xd1d5d0 };

  function part(id, explode) { const g = new THREE.Group(); g.userData = { partId: id, explode: V(...explode) }; parts[id] = g; root.add(g); return g; }
  function add(g, geo, color, pos) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: .32, roughness: .42 })); if (pos) m.position.copy(pos); g.add(m); return m; }
  const box = (g, x, y, z, color, pos, rz = 0) => { const m = add(g, new THREE.BoxGeometry(x, y, z), color, pos); m.rotation.z = rz; return m; };
  const ball = (g, r, color, pos, s = [1,1,1]) => { const m = add(g, new THREE.SphereGeometry(r, 28, 20), color, pos); m.scale.set(...s); return m; };
  const rod = (g, a, b, r, color) => { const d = b.clone().sub(a); const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 18), color, a.clone().add(b).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0,1), d.normalize()); return m; };
  const puck = (g, r, w, color, pos) => { const m = add(g, new THREE.CylinderGeometry(r, r, w, 36), color, pos); m.rotation.x = Math.PI/2; return m; };
  const ring = (g, r, t, color, pos) => add(g, new THREE.TorusGeometry(r, t, 14, 56), color, pos);
  const line = (g, pts, r, color) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), 36, r, 8, false), color);
  function smoothProfile(g, draw, depth, color) {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 5, curveSegments: 24 });
    geo.translate(0, 0, -depth / 2); return add(g, geo, color);
  }
  function wheel(g, c, tyre) {
    ring(g, .255, tyre, C.black, c); ring(g, .255 - tyre - .018, .018, C.chrome, c);
    ring(g, .255 - tyre - .045, .008, C.metal, c);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rod(g, c, c.clone().add(V(Math.cos(a), Math.sin(a)).multiplyScalar(.205)), .006, C.metal); }
    puck(g, .065, .12, C.dark, c); puck(g, .029, .14, C.chrome, c);
  }

  const F = V(.69,.31), R = V(-.69,.31);
  wheel(part("ftyre", [.28,0,0]), F, .052); wheel(part("rtyre", [-.28,0,0]), R, .058);

  const forks = part("forks", [.3,.16,0]);
  [-.075,.075].forEach(z => { rod(forks, V(.68,.34,z), V(.50,.67,z), .025, C.metal); rod(forks, V(.50,.67,z), V(.36,.88,z), .018, C.dark); });
  box(forks, .12,.035,.2, C.dark, V(.37,.87), .36);

  const body = part("scooterbody", [0,.48,.48]);
  smoothProfile(body, s => { s.moveTo(.17,.42); s.quadraticCurveTo(.12,.47,.13,.61); s.lineTo(.13,.81); s.quadraticCurveTo(.13,.92,.25,.94); s.quadraticCurveTo(.40,.93,.42,.81); s.lineTo(.41,.59); s.quadraticCurveTo(.45,.47,.35,.42); s.closePath(); }, .31, C.body);
  smoothProfile(body, s => { s.moveTo(-.61,.54); s.quadraticCurveTo(-.62,.70,-.49,.77); s.quadraticCurveTo(-.32,.83,-.18,.75); s.quadraticCurveTo(-.07,.68,-.10,.51); s.quadraticCurveTo(-.17,.40,-.50,.42); s.quadraticCurveTo(-.61,.44,-.61,.54); s.closePath(); }, .33, C.bodyLight);

  const floor = part("floorboard", [0,-.28,0]);
  box(floor, .47, .085, .36, C.dark, V(.025, .40)); box(floor, .39, .025, .32, C.black, V(.025, .448));
  for (let i = 0; i < 7; i++) box(floor, .012, .008, .25, C.metal, V(-.17 + i * .05, .465));

  const fenders = body;
  for (const center of [F, R]) for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; pts.push(V(center.x + Math.cos(a) * .30, center.y + Math.sin(a) * .30, side * .18)); }
    add(fenders, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .035, 10, false), C.body);
  }

  const trim = body;
  line(trim, [[.17, .47, .17], [.30, .445, .17], [.39, .49, .17], [.37, .67, .17], [.37, .80, .17]], .008, C.chrome);
  line(trim, [[-.55, .51, .17], [-.43, .46, .17], [-.22, .47, .17], [-.12, .54, .17]], .008, C.chrome);
  line(trim, [[.20, .51, -.17], [.31, .49, -.17], [.39, .54, -.17], [.38, .71, -.17]], .006, C.chrome);
  puck(body, .035, .012, C.chrome, V(-.38, .62, .175));
  for (let i = 0; i < 4; i++) line(body, [[-.52, .60 + i * .025, .174], [-.45, .59 + i * .025, .174], [-.39, .60 + i * .025, .174]], .004, C.dark);
  for (const side of [-1, 1]) {
    const z = side * .164;
    line(body, [[.255, .55, z], [.27, .59, z], [.27, .64, z], [.255, .68, z]], .004, C.chrome);
    line(body, [[.31, .55, z], [.325, .59, z], [.325, .64, z], [.31, .68, z]], .004, C.chrome);
    line(body, [[.365, .55, z], [.38, .59, z], [.38, .64, z], [.365, .68, z]], .004, C.chrome);
  }

  const frame = part("frame", [0, .16, -.45]);
  [-.07, .07].forEach(z => { rod(frame, V(.32, .51, z), V(.12, .48, z), .025, C.dark); rod(frame, V(.12, .48, z), V(-.22, .54, z), .024, C.dark); rod(frame, V(-.22, .54, z), V(-.49, .62, z * .6), .023, C.dark); });
  rod(frame, V(.38, .48, -.12), V(.38, .48, .12), .03, C.metal);

  const seat = part("seat", [-.05, .58, 0]);
  smoothProfile(seat, s => { s.moveTo(-.55, .77); s.quadraticCurveTo(-.56, .84, -.46, .88); s.quadraticCurveTo(-.27, .92, -.08, .87); s.quadraticCurveTo(.08, .84, .15, .79); s.lineTo(-.43, .74); s.quadraticCurveTo(-.54, .74, -.55, .77); s.closePath(); }, .30, C.seat);
  line(seat, [[-.47, .82, .16], [-.34, .85, .16], [-.15, .84, .16], [.04, .80, .16]], .004, C.chrome);

  const cvt = part("cvt", [-.36, -.04, .30]);
  ball(cvt, .18, C.dark, V(-.34, .38, .10), [1.65, .72, .65]);
  ball(cvt, .12, C.metal, V(-.37, .385, .14), [1.35, .63, .4]);
  puck(cvt, .075, .02, C.chrome, V(-.39, .39, .19));
  for (let i = 0; i < 5; i++) line(cvt, [[-.48, .31 + i * .03, .18], [-.38, .30 + i * .03, .19], [-.28, .32 + i * .03, .18]], .006, C.metal);
  box(cvt, .22, .045, .07, C.black, V(-.28, .22, .15), -.12);
  [-.48, -.25].forEach(x => ball(cvt, .009, C.chrome, V(x, .38, .19)));

  const head = part("head", [.36, .35, .42]); ball(head, .052, C.metal, V(-.115, .56, -.05));
  const plug = part("plug", [.2, .35, -.5]); rod(plug, V(-.06, .56, -.08), V(-.02, .59, -.08), .012, C.lamp);
  const crank = part("crankcase", [0, -.1, .42]); ball(crank, .11, C.dark, V(-.03, .34, .1), [1.3, .78, .7]);
  const air = part("airfilter", [-.12, .18, -.4]); box(air, .17, .12, .15, C.black, V(-.38, .61, -.05), -.12);
  const tank = part("tank", [-.32, .46, -.35]); ball(tank, .13, C.dark, V(-.38, .68, -.04), [1.15, .53, .7]);

  const exhaust = part("header", [-.24, -.12, .35]);
  rod(exhaust, V(-.04, .39, .08), V(-.20, .31, .12), .025, C.metal); rod(exhaust, V(-.20, .31, .12), V(-.50, .31, .12), .023, C.metal);
  const muff = part("muffler", [-.18, -.08, .58]);
  const muffler = rod(muff, V(-.28, .25, .16), V(-.64, .37, .16), .052, C.dark); muffler.rotation.z = -.32;
  rod(muff, V(-.64, .37, .16), V(-.69, .39, .16), .034, C.metal);

  const bars = part("handle", [.07, .58, 0]);
  rod(bars, V(.36, .88, -.27), V(.40, .92, -.13), .016, C.metal); rod(bars, V(.40, .92, -.13), V(.40, .92, .13), .016, C.metal); rod(bars, V(.40, .92, .13), V(.36, .88, .27), .016, C.metal);
  [-1, 1].forEach(s => rod(bars, V(.36, .88, s * .22), V(.36, .88, s * .29), .023, C.black));

  const mirrors = part("mirrors", [.02, .55, 0]);
  [-1, 1].forEach(s => { rod(mirrors, V(.38, .91, s * .20), V(.36, 1.06, s * .28), .008, C.chrome); ball(mirrors, .045, C.dark, V(.35, 1.08, s * .29), [.65, .82, 1.1]); ball(mirrors, .035, C.chrome, V(.367, 1.083, s * .29), [.25, .7, .9]); });

  const console = part("console", [.1, .65, 0]); box(console, .09, .035, .13, C.black, V(.31, .94), .45); box(console, .055, .006, .095, 0x86d7ca, V(.306, .961), .45);
  const lamp = part("headlamp", [.34, .2, 0]); ball(lamp, .105, C.chrome, V(.29, .925), [.70, .70, 1.12]); ball(lamp, .083, C.lamp, V(.318, .925), [.70, .70, 1.08]);
  const bezel = ring(lamp, .087, .009, C.dark, V(.322, .925)); bezel.rotation.y = Math.PI / 2;
  const brake = part("fdisc", [.18, 0, .45]); ring(brake, .14, .014, C.metal, V(.69, .31, .075));
  const cal = part("caliper", [.2, .10, .56]); box(cal, .065, .12, .065, C.red, V(.60, .39, .09), .28);
  const rear = part("rbrake", [-.27, 0, .43]); puck(rear, .09, .07, C.metal, V(-.69, .31, .07)); puck(rear, .035, .08, C.dark, V(-.69, .31, .115));
  const battery = part("battery", [-.36, .45, -.32]); box(battery, .12, .12, .11, C.black, V(-.34, .62, -.05));
  const ecu = part("ecu", [-.42, .52, -.3]); box(ecu, .09, .035, .08, C.metal, V(-.43, .65, -.05));
  const tail = part("taillamp", [-.55, .25, 0]); ball(tail, .045, C.red, V(-.55, .75), [1.3, .48, 1]); ball(tail, .025, C.lamp, V(-.56, .75, .025), [.6, .42, .8]);
  const indicators = part("indicators", [0, .14, .72]);
  [[.38, .72, .18], [-.58, .70, .14]].forEach(([x, y, z]) => { [-1, 1].forEach(s => { rod(indicators, V(x, y, 0), V(x, y, s * z), .007, C.black); ball(indicators, .025, C.amber, V(x, y, s * z)); }); });
  const stand = part("stand", [0, -.4, -.25]); rod(stand, V(-.08, .30, -.12), V(-.22, .08, -.18), .014, C.dark); box(stand, .08, .015, .04, C.dark, V(-.24, .075, -.18));

  return { root, parts };
}

// Build a scooter diagram variant for TVS Jupiter
function buildTvsJupiterDiagram() {
  const root = new THREE.Group(), parts = {};
  const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const C = { body: 0x78b7a1, bodyLight: 0x93cbb2, black: 0x171a1c, rubber: 0x111315, metal: 0xbfc7c5, dark: 0x34383a, red: 0xc94338, lamp: 0xfff0cc, amber: 0xe3a344, seat: 0x252726, chrome: 0xd1d5d0 };

  function part(id, explode) { const g = new THREE.Group(); g.userData = { partId: id, explode: V(...explode) }; parts[id] = g; root.add(g); return g; }
  function add(g, geo, color, pos) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: .32, roughness: .42 })); if (pos) m.position.copy(pos); g.add(m); return m; }
  const box = (g, x, y, z, color, pos, rz = 0) => { const m = add(g, new THREE.BoxGeometry(x, y, z), color, pos); m.rotation.z = rz; return m; };
  const ball = (g, r, color, pos, s = [1,1,1]) => { const m = add(g, new THREE.SphereGeometry(r, 28, 20), color, pos); m.scale.set(...s); return m; };
  const rod = (g, a, b, r, color) => { const d = b.clone().sub(a); const m = add(g, new THREE.CylinderGeometry(r, r, d.length(), 18), color, a.clone().add(b).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(V(0,1), d.normalize()); return m; };
  const puck = (g, r, w, color, pos) => { const m = add(g, new THREE.CylinderGeometry(r, r, w, 36), color, pos); m.rotation.x = Math.PI/2; return m; };
  const ring = (g, r, t, color, pos) => add(g, new THREE.TorusGeometry(r, t, 14, 56), color, pos);
  const line = (g, pts, r, color) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), 36, r, 8, false), color);
  function smoothProfile(g, draw, depth, color) {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelSegments: 5, curveSegments: 24 });
    geo.translate(0, 0, -depth / 2); return add(g, geo, color);
  }
  function wheel(g, c, tyre) {
    ring(g, .255, tyre, C.black, c); ring(g, .255 - tyre - .018, .018, C.chrome, c);
    ring(g, .255 - tyre - .045, .008, C.metal, c);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rod(g, c, c.clone().add(V(Math.cos(a), Math.sin(a)).multiplyScalar(.205)), .006, C.metal); }
    puck(g, .065, .12, C.dark, c); puck(g, .029, .14, C.chrome, c);
  }

  const F = V(.69,.31), R = V(-.69,.31);
  wheel(part("ftyre", [.28,0,0]), F, .052); wheel(part("rtyre", [-.28,0,0]), R, .058);

  const forks = part("forks", [.3,.16,0]);
  [-.075,.075].forEach(z => { rod(forks, V(.68,.34,z), V(.50,.67,z), .025, C.metal); rod(forks, V(.50,.67,z), V(.36,.88,z), .018, C.dark); });
  box(forks, .12,.035,.2, C.dark, V(.37,.87), .36);

  const body = part("scooterbody", [0,.48,.48]);
  smoothProfile(body, s => { s.moveTo(.18,.43); s.quadraticCurveTo(.14,.48,.16,.62); s.lineTo(.14,.82); s.quadraticCurveTo(.22,.93,.36,.88); s.quadraticCurveTo(.41,.94,.44,.82); s.lineTo(.42,.58); s.quadraticCurveTo(.46,.47,.36,.42); s.closePath(); }, .32, C.body);
  smoothProfile(body, s => { s.moveTo(-.58,.55); s.quadraticCurveTo(-.60,.72,-.48,.78); s.quadraticCurveTo(-.30,.85,-.12,.76); s.quadraticCurveTo(-.15,.58,-.52,.55); s.quadraticCurveTo(-.58,.44,-.58,.55); s.closePath(); }, .34, C.bodyLight);

  const floor = part("floorboard", [0,-.28,0]);
  box(floor, .46, .082, .34, C.dark, V(.02, .38)); box(floor, .40, .022, .30, C.black, V(.02, .42));
  for (let i = 0; i < 7; i++) box(floor, .01, .006, .22, C.metal, V(-.16 + i * .048, .455));

  const fenders = body;
  for (const center of [F, R]) for (const side of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; pts.push(V(center.x + Math.cos(a) * .28, center.y + Math.sin(a) * .32, side * .16)); }
    add(fenders, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .033, 10, false), C.body);
  }

  const trim = body;
  line(trim, [[.18, .48, .18], [.32, .455, .18], [.40, .50, .18], [.38, .66, .18], [.38, .81, .18]], .008, C.chrome);
  line(trim, [[-.52, .52, .18], [-.40, .44, .18], [-.20, .46, .18], [-.10, .53, .18]], .008, C.chrome);
  line(trim, [[.22, .52, -.18], [.33, .50, -.18], [.41, .55, -.18], [.40, .68, -.18]], .006, C.chrome);
  puck(body, .03, .01, C.chrome, V(-.35, .60, .17));
  for (let i = 0; i < 4; i++) line(body, [[-.48, .58 + i * .022, .172], [-.42, .57 + i * .022, .172], [-.38, .58 + i * .022, .172]], .003, C.dark);
  for (const side of [-1, 1]) {
    const z = side * .152;
    line(body, [[.24, .56, z], [.26, .59, z], [.26, .63, z], [.24, .67, z]], .003, C.chrome);
    line(body, [[.28, .56, z], [.295, .59, z], [.295, .63, z], [.28, .67, z]], .003, C.chrome);
    line(body, [[.34, .56, z], [.37, .59, z], [.37, .63, z], [.34, .67, z]], .003, C.chrome);
  }

  const frame = part("frame", [0, .14, -.42]);
  [-.06, .06].forEach(z => { rod(frame, V(.30, .48, z), V(.10, .46, z), .022, C.dark); rod(frame, V(.10, .46, z), V(-.20, .52, z), .021, C.dark); rod(frame, V(-.20, .52, z), V(-.45, .58, z * .55), .02, C.dark); });
  rod(frame, V(.35, .46, -.1), V(.35, .46, .1), .028, C.metal);

  const seat = part("seat", [-.03, .57, 0]);
  smoothProfile(seat, s => { s.moveTo(-.52, .76); s.quadraticCurveTo(-.53, .83, -.36, .87); s.quadraticCurveTo(.05, .82, .12, .78); s.lineTo(-.40, .73); s.quadraticCurveTo(-.51, .73, -.52, .76); s.closePath(); }, .28, C.seat);
  line(seat, [[-.44, .79, .14], [-.31, .82, .14], [-.12, .81, .14], [.02, .77, .14]], .003, C.chrome);

  const cvt = part("cvt", [-.34, -.02, .28]);
  ball(cvt, .17, C.dark, V(-.32, .37, .11), [1.55, .68, .58]);
  ball(cvt, .11, C.metal, V(-.35, .375, .13), [1.25, .58, .38]);
  puck(cvt, .07, .018, C.chrome, V(-.37, .38, .17));
  for (let i = 0; i < 5; i++) line(cvt, [[-.46, .29 + i * .028, .17], [-.36, .28 + i * .028, .18], [-.26, .31 + i * .028, .17]], .005, C.metal);
  box(cvt, .20, .04, .06, C.black, V(-.26, .21, .13), -.10);
  [-.44, -.22].forEach(x => ball(cvt, .008, C.chrome, V(x, .37, .17)));

  const head = part("head", [.35, .33, .40]); ball(head, .05, C.metal, V(-.11, .55, -.04));
  const plug = part("plug", [.18, .33, -.48]); rod(plug, V(-.05, .55, -.06), V(-.01, .58, -.06), .01, C.lamp);
  const crank = part("crankcase", [0, -.08, .38]); ball(crank, .10, C.dark, V(-.02, .32, .08), [1.2, .72, .65]);
  const air = part("airfilter", [-.10, .15, -.38]); box(air, .15, .11, .13, C.black, V(-.35, .58, -.04), -.08);
  const tank = part("tank", [-.28, .44, -.32]); ball(tank, .12, C.dark, V(-.34, .66, -.03), [1.1, .48, .68]);

  const exhaust = part("header", [-.22, -.10, .32]);
  rod(exhaust, V(-.03, .37, .07), V(-.18, .29, .11), .022, C.metal); rod(exhaust, V(-.18, .29, .11), V(-.48, .29, .11), .02, C.metal);
  const muff = part("muffler", [-.16, -.06, .55]);
  const muffler = rod(muff, V(-.26, .24, .14), V(-.58, .36, .14), .048, C.dark); muffler.rotation.z = -.28;
  rod(muff, V(-.58, .36, .14), V(-.63, .38, .14), .032, C.metal);

  const bars = part("handle", [.05, .57, 0]);
  rod(bars, V(.34, .86, -.25), V(.38, .90, -.11), .014, C.metal); rod(bars, V(.38, .90, -.11), V(.38, .90, .11), .014, C.metal); rod(bars, V(.38, .90, .11), V(.34, .86, .25), .014, C.metal);
  [-1, 1].forEach(s => rod(bars, V(.34, .86, s * .2), V(.29, .93, s * .24), .02, C.black));

  const mirrors = part("mirrors", [.02, .54, 0]);
  [-1, 1].forEach(s => { rod(mirrors, V(.36, .88, s * .18), V(.34, 1.04, s * .26), .007, C.chrome); ball(mirrors, .042, C.dark, V(.33, 1.06, s * .27), [.62, .78, 1.05]); ball(mirrors, .038, C.chrome, V(.355, 1.073, s * .27), [.22, .68, .95]); });

  const console = part("console", [.09, .63, 0]); box(console, .08, .03, .11, C.black, V(.28, .91), .42); box(console, .05, .005, .085, 0x86d7ca, V(.276, .948), .4);
  const lamp = part("headlamp", [.32, .18, 0]); ball(lamp, .095, C.chrome, V(.26, .885), [.68, .68, 1.1]); ball(lamp, .075, C.lamp, V(.288, .885), [.68, .68, 1.05]);
  const bezel = ring(lamp, .08, .008, C.dark, V(.308, .885)); bezel.rotation.y = Math.PI / 2;
  const brake = part("fdisc", [.16, 0, .42]); ring(brake, .12, .013, C.metal, V(.67, .31, .07));
  const cal = part("caliper", [.18, .09, .52]); box(cal, .055, .10, .05, C.red, V(.58, .37, .07), .25);
  const rear = part("rbrake", [-.25, 0, .40]); puck(rear, .08, .06, C.metal, V(-.67, .31, .06)); puck(rear, .03, .07, C.dark, V(-.67, .31, .095));
  const battery = part("battery", [-.32, .42, -.28]); box(battery, .10, .09, .09, C.black, V(-.30, .58, -.03));
  const ecu = part("ecu", [-.38, .50, -.26]); box(ecu, .08, .03, .07, C.metal, V(-.39, .58, -.02));
  const tail = part("taillamp", [-.53, .23, 0]); ball(tail, .04, C.red, V(-.53, .72), [1.2, .4, .85]); ball(tail, .02, C.lamp, V(-.54, .72, .02), [.55, .38, .78]);
  const indicators = part("indicators", [0, .12, .68]);
  [[.35, .68, .16], [-.55, .66, .14]].forEach(([x, y, z]) => { [-1, 1].forEach(s => { rod(indicators, V(x, y, 0), V(x, y, s * z), .006, C.black); ball(indicators, .02, C.amber, V(x, y, s * z)); }); });
  const stand = part("stand", [0, -.35, -.2]); rod(stand, V(-.06, .25, -.1), V(-.18, .07, -.16), .012, C.dark); box(stand, .07, .012, .03, C.dark, V(-.24, .065, -.17));

  return { root, parts };
}

globalThis.buildRoyalEnfieldDiagram = buildRoyalEnfieldDiagram;
globalThis.buildPulsarDiagram = buildPulsarDiagram;
globalThis.buildActivaDiagram = buildActivaDiagram;
globalThis.buildTvsJupiterDiagram = buildTvsJupiterDiagram;
