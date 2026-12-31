import * as THREE from 'three';
import { loadFlightSave, persistFlightSave } from './flight-save.js';

const palette = { Terrestrial:0x6c9b70, Ocean:0x397fbd, Desert:0xc69b63, Ice:0xc7e3ee, Forest:0x367a51, Volcanic:0xa9573c, 'Gas Giant':0xc69b83, 'Super-Earth':0x8c8dbb };

export function createSpaceFlight(canvas, system, { onExit = () => {}, onScan = () => {}, onLand = () => {}, onTravel = () => {}, onUniverseTravel = () => {}, systems = [] } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:false, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020711);
  const camera = new THREE.PerspectiveCamera(64, (canvas.clientWidth || innerWidth) / (canvas.clientHeight || innerHeight), .1, 2400);
  const ambient = new THREE.HemisphereLight(0x8aa9c7,0x111522,1.05); scene.add(ambient);
  const starColor = ({'G-type':0xffe2a3,'K-type':0xffbd78,'M-type':0xff856d,'F-type':0xfff0d1,'A-type':0xd9e6ff,'Binary':0xc8d9ff})[system.starClass] || 0xffe2a3;
  const star = new THREE.Mesh(new THREE.SphereGeometry(13,32,24),new THREE.MeshBasicMaterial({color:starColor}));
  scene.add(star);
  const starLight = new THREE.PointLight(starColor,2600,1200,1.35);scene.add(starLight);
  const starGlow = new THREE.Mesh(new THREE.SphereGeometry(17,24,18),new THREE.MeshBasicMaterial({color:starColor,transparent:true,opacity:.12,side:THREE.BackSide}));scene.add(starGlow);
  const bodies=[];
  system.planets.forEach((planet,index)=>{
    const orbitRadius=62+index*34;
    const orbit=new THREE.Mesh(new THREE.RingGeometry(orbitRadius-.12,orbitRadius+.12,128),new THREE.MeshBasicMaterial({color:0x8ca8c4,transparent:true,opacity:.22,side:THREE.DoubleSide}));
    orbit.rotation.x=-Math.PI/2;scene.add(orbit);
    const radius=Math.max(5,Math.min(19,Math.log2(planet.radius+1)*5.2));
    const material=new THREE.MeshStandardMaterial({color:palette[planet.kind]||0x8997a4,roughness:planet.kind==='Ocean'?.28:.9,metalness:.02});
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,32,24),material);scene.add(mesh);
    const cloud=planet.kind==='Ocean'||planet.kind==='Terrestrial'?new THREE.Mesh(new THREE.SphereGeometry(radius*1.025,24,18),new THREE.MeshBasicMaterial({color:0xc8e3e8,transparent:true,opacity:.09,side:THREE.BackSide})):null;
    if(cloud){mesh.add(cloud)}
    bodies.push({planet,mesh,orbitRadius,radius,phase:index*1.37,speed:.018/Math.sqrt(index+1)});
  });
  const starPos=new Float32Array(2600*3);let seed=system.id.length*177+91;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<2600;i++){const r=500+rand()*1500,a=rand()*Math.PI*2,v=Math.acos(2*rand()-1);starPos.set([r*Math.sin(v)*Math.cos(a),r*Math.cos(v),r*Math.sin(v)*Math.sin(a)],i*3)}
  const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.BufferAttribute(starPos,3));scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xdce9f5,size:1.8,transparent:true,opacity:.86,depthWrite:false})));
  // A stylised survey craft: navigation and discovery only, with no weapon systems.
  const ship=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.ConeGeometry(3.2,12,5),new THREE.MeshStandardMaterial({color:0xc5d0d4,metalness:.72,roughness:.32}));hull.rotation.x=-Math.PI/2;ship.add(hull);
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(1.65,16,12),new THREE.MeshPhysicalMaterial({color:0x63b6c4,metalness:.45,roughness:.12,transparent:true,opacity:.86}));canopy.position.set(0,1.2,-.8);ship.add(canopy);
  const wingMat=new THREE.MeshStandardMaterial({color:0x526a7a,metalness:.62,roughness:.4});
  for(const side of [-1,1]){const wing=new THREE.Mesh(new THREE.BoxGeometry(8,.45,3.4),wingMat);wing.position.set(side*4.3,0,1.2);wing.rotation.z=side*.08;ship.add(wing)}
  const engineMat=new THREE.MeshBasicMaterial({color:0x66d7ed});for(const side of [-1,1]){const engine=new THREE.Mesh(new THREE.SphereGeometry(.65,10,8),engineMat);engine.position.set(side*1.5,0,6);ship.add(engine)}
  const saveKey='omniverse-flight-v1:'+system.id;
  const saveStorage=(()=>{try{return window.localStorage}catch{return null}})();
  const savedFlight=loadFlightSave(saveStorage,saveKey);
  const surveyed=new Set(savedFlight.surveyed);
  ship.position.fromArray(savedFlight.position);scene.add(ship);
  const persist=()=>persistFlightSave(saveStorage,saveKey,{position:ship.position.toArray(),surveyed:[...surveyed]});
  const held=new Set();const keyMap={ArrowUp:'forward',KeyW:'forward',ArrowDown:'back',KeyS:'back',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'rise',KeyE:'rise',KeyQ:'descend',ControlLeft:'descend',ShiftLeft:'boost'};
  const down=e=>{if(keyMap[e.code]){held.add(keyMap[e.code]);e.preventDefault()}};
  const up=e=>{if(keyMap[e.code])held.delete(keyMap[e.code])};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);
  const touchButtons=[...document.querySelectorAll('#flight-controls [data-flight]')];
  const touchStart=e=>{e.preventDefault();held.add(e.currentTarget.dataset.flight)};
  const touchEnd=e=>{e.preventDefault();held.delete(e.currentTarget.dataset.flight)};
  touchButtons.forEach(b=>{b.addEventListener('pointerdown',touchStart);b.addEventListener('pointerup',touchEnd);b.addEventListener('pointercancel',touchEnd);b.addEventListener('pointerleave',touchEnd)});
  let yaw=0,pitch=0,disposed=false,frame=0,last=performance.now(),saveElapsed=0;
  const velocity=new THREE.Vector3();
  const resize=()=>{if(disposed)return;const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;observer?.observe(canvas);window.addEventListener('resize',resize);
  const nearestBody=()=>bodies.map(b=>({...b,distance:ship.position.distanceTo(b.mesh.position)})).sort((a,b)=>a.distance-b.distance)[0];
  const scan=()=>{const nearest=nearestBody();if(!nearest)return;if(nearest.distance>nearest.radius+42){onScan('APPROACH REQUIRED · '+nearest.planet.name+' is '+Math.round(nearest.distance)+' units away');return}if(surveyed.has(nearest.planet.id)){onScan('ALREADY MAPPED · '+nearest.planet.name);return}surveyed.add(nearest.planet.id);nearest.mesh.userData.surveyed=true;persist();onScan('WORLD SURVEYED · '+nearest.planet.name+' · '+nearest.planet.kind+' · '+(nearest.planet.civilizationTier===null?'NO CIVILIZATION SIGNAL':'CIVILIZATION TIER '+nearest.planet.civilizationTier))};
  const landButton=document.querySelector('#flight-land');
  document.querySelector('#flight-scan').onclick=scan;
  landButton.onclick=()=>{const nearest=nearestBody();if(nearest&&nearest.distance<=nearest.radius+14)onLand(nearest.planet)};
  document.querySelector('#flight-exit').onclick=onExit;
  const destination=document.querySelector('#flight-destination'),jumpButton=document.querySelector('#flight-jump');
  const jump=()=>{const targetId=destination.value;if(!targetId)return;const target=systems.find(candidate=>candidate.id===targetId);if(target)onTravel(target)};
  jumpButton.onclick=jump;
  const wormholeButton=document.querySelector('#flight-wormhole');wormholeButton.onclick=()=>{if(!wormholeButton.disabled)onUniverseTravel()};
  const animate=now=>{if(disposed)return;frame=requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;
    const forward=(held.has('forward')?1:0)-(held.has('back')?1:0),turn=(held.has('right')?1:0)-(held.has('left')?1:0),vertical=(held.has('rise')?1:0)-(held.has('descend')?1:0);
    const speed=held.has('boost')?125:48;yaw+=turn*1.15*dt;pitch=THREE.MathUtils.clamp(pitch+vertical*.32*dt,-.65,.65);
    const direction=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    const target=direction.multiplyScalar(forward*speed);target.y+=vertical*speed*.72;velocity.lerp(target,1-Math.exp(-2.8*dt));ship.position.addScaledVector(velocity,dt);
    ship.rotation.set(-pitch,yaw,-turn*.12);
    const t=now*.00004;for(const b of bodies){const a=t/b.speed*0.000001+b.phase+now*.000008*b.speed;b.mesh.position.set(Math.cos(a)*b.orbitRadius,Math.sin(a*.37)*b.orbitRadius*.045,Math.sin(a)*b.orbitRadius);b.mesh.rotation.y+=dt*.08}
    const cameraOffset=new THREE.Vector3(0,12,31).applyEuler(new THREE.Euler(-pitch*.55,yaw*.55,0));camera.position.copy(ship.position).add(cameraOffset);camera.lookAt(ship.position.clone().add(new THREE.Vector3(0,0,-24).applyEuler(ship.rotation)));
    saveElapsed+=dt;if(saveElapsed>=2){persist();saveElapsed=0}
    const nearest=nearestBody();const label=(nearest?nearest.planet.name+' · '+nearest.planet.kind+' · '+Math.round(nearest.distance)+'u':'Deep space')+' · '+surveyed.size+'/'+bodies.length+' mapped';document.querySelector('#flight-target').textContent=label;const canLand=nearest&&nearest.planet.hasSurface&&nearest.distance<=nearest.radius+14;landButton.disabled=!canLand;landButton.textContent=canLand?'LAND ON '+nearest.planet.name.toUpperCase():'APPROACH A SOLID WORLD';
    renderer.render(scene,camera);
  };
  resize();frame=requestAnimationFrame(animate);
  return ()=>{persist();disposed=true;cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);jumpButton.onclick=null;wormholeButton.onclick=null;touchButtons.forEach(b=>{b.removeEventListener('pointerdown',touchStart);b.removeEventListener('pointerup',touchEnd);b.removeEventListener('pointercancel',touchEnd);b.removeEventListener('pointerleave',touchEnd)});scene.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()});renderer.dispose()};
}
