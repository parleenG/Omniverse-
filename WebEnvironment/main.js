import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas=document.querySelector('#world');
const loading=document.querySelector('#loading');
const fpsLabel=document.querySelector('#fps');
const clockLabel=document.querySelector('#clock');
const weatherLabel=document.querySelector('#weather');
const isTouch=matchMedia('(pointer:coarse)').matches;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9bb9c8);
scene.fog=new THREE.FogExp2(0xb9c9c2,0.00072);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,9000);
const renderer=new THREE.WebGLRenderer({canvas,antialias:!isTouch,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,isTouch?1.35:1.8));
renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled=!isTouch;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;

const hemi=new THREE.HemisphereLight(0xd9edff,0x596044,1.35);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffedcf,3.0);sun.position.set(-900,1500,700);sun.castShadow=!isTouch;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-450;sun.shadow.camera.right=450;sun.shadow.camera.top=450;sun.shadow.camera.bottom=-450;scene.add(sun);
const fill=new THREE.DirectionalLight(0xb1d3e5,.55);fill.position.set(600,500,-900);scene.add(fill);

// Procedural cloud bank and lightweight rain particles; both remain bounded for mobile GPUs.
const cloudGroup=new THREE.Group();scene.add(cloudGroup);
const cloudGeo=new THREE.SphereGeometry(1,8,6);
const cloudMat=new THREE.MeshStandardMaterial({color:0xf3f5f1,roughness:1,transparent:true,opacity:.34,depthWrite:false});
const cloudPuffs=new THREE.InstancedMesh(cloudGeo,cloudMat,isTouch?70:150);const cloudDummy=new THREE.Object3D();
for(let i=0;i<cloudPuffs.count;i++){const x=(Math.sin(i*91.7)*.5+.5)*2600-1300,z=(Math.sin(i*17.3+5)*.5+.5)*2200-1100;cloudDummy.position.set(x,145+(i%5)*5,z);cloudDummy.scale.set(28+(i%7)*8,7+(i%3)*2,18+(i%6)*5);cloudDummy.rotation.y=i*.7;cloudDummy.updateMatrix();cloudPuffs.setMatrixAt(i,cloudDummy.matrix)}cloudGroup.add(cloudPuffs);
const rainPositions=new Float32Array((isTouch?450:1100)*3);const rainCount=rainPositions.length/3;
for(let i=0;i<rainCount;i++){rainPositions[i*3]=(Math.random()-.5)*850;rainPositions[i*3+1]=Math.random()*240;rainPositions[i*3+2]=(Math.random()-.5)*850}
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0xd9e7ed,size:isTouch?1.0:1.25,transparent:true,opacity:.42,depthWrite:false}));rain.visible=false;scene.add(rain);
let waterTime=0;

const WORLD=1600,SEG=256,HALF=WORLD/2,seed=1847;
function hash(x,z){let n=Math.sin(x*127.1+z*311.7+seed*74.7)*43758.5453;return n-Math.floor(n)}
function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);const a=hash(ix,iz),b=hash(ix+1,iz),c=hash(ix,iz+1),d=hash(ix+1,iz+1);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,u),THREE.MathUtils.lerp(c,d,u),v)*2-1}
function fbm(x,z){let n=0,a=.55,f=1;for(let i=0;i<5;i++){n+=noise(x*f,z*f)*a;f*=2.03;a*=.48}return n}
function riverZ(x){return Math.sin(x*.0031)*150+Math.sin(x*.0087+1.2)*48}
function heightAt(x,z){const continent=fbm(x*.0013,z*.0013),ridge=1-Math.abs(fbm(x*.0042+7,z*.0042-2));const hills=continent*36+Math.pow(Math.max(0,ridge-.23),1.65)*95+fbm(x*.018,z*.018)*3.8;const dist=Math.abs(z-riverZ(x));const valley=Math.max(0,1-dist/125);return hills-valley*24}
function terrainColor(x,z,h){const slope=Math.abs(heightAt(x+2,z)-heightAt(x-2,z))+Math.abs(heightAt(x,z+2)-heightAt(x,z-2));const moisture=fbm(x*.003,z*.003);let c=new THREE.Color();if(h>82)c.set(0x77776b);else if(h< -4)c.set(0x887c60);else if(moisture<-.22)c.set(0x9b936c);else c.set(0x456747);if(slope>7)c.lerp(new THREE.Color(0x77766e),Math.min(.85,slope*.045));const riverDist=Math.abs(z-riverZ(x));if(riverDist<48)c.lerp(new THREE.Color(0x647653),1-riverDist/48);return c}
const geo=new THREE.PlaneGeometry(WORLD,WORLD,SEG,SEG);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position,colors=[];
for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),h=heightAt(x,z);pos.setY(i,h);const c=terrainColor(x,z,h);colors.push(c.r,c.g,c.b)}
geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
const terrain=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0}));terrain.receiveShadow=true;scene.add(terrain);

// A compact, shader-animated river ribbon follows the carved drainage valley.
const riverPoints=[];for(let i=0;i<=320;i++){const x=-HALF+i/320*WORLD;riverPoints.push(new THREE.Vector3(x,heightAt(x,riverZ(x))+1.3,riverZ(x)))}
const riverCurve=new THREE.CatmullRomCurve3(riverPoints);const riverGeo=new THREE.BufferGeometry().setFromPoints(riverCurve.getPoints(700));
const waterMat=new THREE.MeshPhysicalMaterial({color:0x4d8990,roughness:.16,metalness:.06,transparent:true,opacity:.88,clearcoat:1,clearcoatRoughness:.08});
waterMat.onBeforeCompile=shader=>{shader.uniforms.uRiverTime={value:0};shader.vertexShader='uniform float uRiverTime;\\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\ntransformed.y += sin(position.x * 0.75 + uRiverTime * 1.7) * 0.055 + cos(position.y * 1.2 + uRiverTime) * 0.035;');waterMat.userData.shader=shader};
const river=new THREE.Mesh(new THREE.TubeGeometry(riverCurve,700,5.8,8,false),waterMat);scene.add(river);
const banks=new THREE.Group();for(let side of [-1,1]){const points=[];for(let i=0;i<=320;i++){const x=-HALF+i/320*WORLD,z=riverZ(x)+side*13;points.push(new THREE.Vector3(x,heightAt(x,z)+.8,z))}const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),450,1.7,5,false),new THREE.MeshStandardMaterial({color:0x8b8767,roughness:1}));banks.add(m)}scene.add(banks);

// Tree geometry is instanced; optional scanned GLB assets can replace the fallback without changing scatter logic.
const treeGroup=new THREE.Group();scene.add(treeGroup);
const trunkGeo=new THREE.CylinderGeometry(.7,1.25,12,7);const crownGeo=new THREE.IcosahedronGeometry(6.8,1);
const trunkMat=new THREE.MeshStandardMaterial({color:0x554333,roughness:1});
const crownMats=[0x294c37,0x345b3c,0x456846].map(color=>new THREE.MeshStandardMaterial({color,roughness:.92}));
const treeCount=isTouch?700:1600;
const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,treeCount);const crowns=crownMats.map(m=>new THREE.InstancedMesh(crownGeo,m,treeCount));trunks.castShadow=!isTouch;trunks.receiveShadow=true;crowns.forEach(c=>{c.castShadow=!isTouch;c.receiveShadow=true});
const dummy=new THREE.Object3D();let placed=0,attempt=0;const crownCounts=[0,0,0];
while(placed<treeCount&&attempt<treeCount*8){attempt++;const x=(hash(attempt,seed)-.5)*WORLD,z=(hash(seed,attempt)-.5)*WORLD;const h=heightAt(x,z),d=Math.abs(z-riverZ(x));const slope=Math.abs(heightAt(x+4,z)-heightAt(x-4,z));if(h< -5||h>83||d<35||slope>13||hash(x|0,z|0)<.23)continue;const scale=.72+hash(attempt*3,seed)*.75;const y=h;dummy.position.set(x,y+6*scale,z);dummy.rotation.set(0,hash(attempt,3)*Math.PI*2,0);dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(placed,dummy.matrix);dummy.position.y=y+13*scale;dummy.scale.set(1.1*scale,1.25*scale,1.1*scale);dummy.updateMatrix();const crownIndex=Math.floor(hash(attempt,77)*3);crowns[crownIndex].setMatrixAt(crownCounts[crownIndex]++,dummy.matrix);placed++}
trunks.count=placed;crowns.forEach((c,i)=>c.count=crownCounts[i]);treeGroup.add(trunks,...crowns);

// Ground cover and rocks are low-cost instanced meshes, density deliberately scales down on touch devices.
const rockGeo=new THREE.DodecahedronGeometry(1,1),rockMat=new THREE.MeshStandardMaterial({color:0x77776f,roughness:1});const rocks=new THREE.InstancedMesh(rockGeo,rockMat,isTouch?450:1000);let rockN=0;
for(let i=0;i<rocks.count;i++){const x=(hash(i,33)-.5)*WORLD,z=(hash(33,i)-.5)*WORLD,h=heightAt(x,z);if(Math.abs(z-riverZ(x))<24)continue;dummy.position.set(x,h+.7,z);dummy.rotation.set(hash(i,2),hash(i,5)*6,hash(i,7));const s=.8+hash(i,9)*3;dummy.scale.set(s*.9,s*.55,s);dummy.updateMatrix();rocks.setMatrixAt(rockN++,dummy.matrix)}rocks.count=rockN;scene.add(rocks);

// The optional GLB pipeline uses project-local licensed assets; no external runtime download is required.
const gltfLoader=new GLTFLoader();
async function loadOptionalAsset(path,group){try{const gltf=await gltfLoader.loadAsync(path);gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=!isTouch;o.receiveShadow=true}});group.add(gltf.scene);return true}catch{return false}}
const assetGroup=new THREE.Group();scene.add(assetGroup);
const optionalAssets=['/assets/environment/tree_01.glb','/assets/environment/rock_01.glb'];
Promise.all(optionalAssets.map(p=>loadOptionalAsset(p,assetGroup)));

// Third-person explorer, camera follow, collision against generated height field.
const player=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.15,3.0,4,8),new THREE.MeshStandardMaterial({color:0x354b55,roughness:.78}));body.position.y=3.1;body.castShadow=!isTouch;player.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.88,12,10),new THREE.MeshStandardMaterial({color:0xc69e7e,roughness:.85}));head.position.y=5.6;player.add(head);const pack=new THREE.Mesh(new THREE.BoxGeometry(1.6,2,.7),new THREE.MeshStandardMaterial({color:0x8b7454,roughness:1}));pack.position.set(0,3.4,-.85);player.add(pack);scene.add(player);
const state={x:0,z:210,y:0,vY:0,yaw:Math.PI,pitch:.22,moveX:0,moveZ:0,lookX:0,lookY:0,grounded:false,paused:false,weather:0,time:8};
const keys=new Set();addEventListener('keydown',e=>{keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()});addEventListener('keyup',e=>keys.delete(e.code));
let pointer=null;canvas.addEventListener('pointerdown',e=>{if(!isTouch){pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}});canvas.addEventListener('pointermove',e=>{if(pointer?.id===e.pointerId){state.yaw-=(e.clientX-pointer.x)*.004;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-pointer.y)*.003,-.05,.72);pointer.x=e.clientX;pointer.y=e.clientY}});canvas.addEventListener('pointerup',()=>pointer=null);
const stickZone=document.querySelector('#stick-zone'),stick=document.querySelector('#stick');let stickPointer=null;
stickZone.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stickZone.setPointerCapture(e.pointerId);moveStick(e)});stickZone.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)moveStick(e)});function moveStick(e){const r=stickZone.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.min(34,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);state.moveX=Math.cos(a)*len/34;state.moveZ=Math.sin(a)*len/34;stick.style.transform=`translate(${state.moveX*30}px,${state.moveZ*30}px)`}function releaseStick(){stickPointer=null;state.moveX=state.moveZ=0;stick.style.transform=''}stickZone.addEventListener('pointerup',releaseStick);stickZone.addEventListener('pointercancel',releaseStick);
const lookZone=document.querySelector('#look-zone');let lookPointer=null,lastLook=null;lookZone.addEventListener('pointerdown',e=>{lookPointer=e.pointerId;lookZone.setPointerCapture(e.pointerId);lastLook={x:e.clientX,y:e.clientY}});lookZone.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;state.yaw-=(e.clientX-lastLook.x)*.006;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-lastLook.y)*.004,-.05,.72);lastLook={x:e.clientX,y:e.clientY}});lookZone.addEventListener('pointerup',()=>lookPointer=null);
function jump(){if(state.grounded){state.vY=12.5;state.grounded=false}}document.querySelector('#jump').addEventListener('pointerdown',jump);addEventListener('keydown',e=>{if(e.code==='Space')jump()});

document.querySelector('#weather-toggle').addEventListener('click',()=>{state.weather=(state.weather+1)%3;const names=['CLEAR','OVERCAST','RAIN'];weatherLabel.textContent=names[state.weather];document.querySelector('#weather-toggle').textContent='WEATHER: '+names[state.weather];scene.fog.density=[.00072,.00105,.00145][state.weather];hemi.intensity=[1.35,1.05,.82][state.weather];sun.intensity=[3,1.6,.95][state.weather];cloudMat.opacity=[.18,.42,.58][state.weather];cloudGroup.visible=state.weather>0;rain.visible=state.weather===2});cloudGroup.visible=false;cloudMat.opacity=.18;
document.querySelector('#time-toggle').addEventListener('click',e=>{state.paused=!state.paused;e.currentTarget.textContent='TIME: '+(state.paused?'PAUSED':'RUNNING')});
function updateSun(){const a=(state.time/24)*Math.PI*2-Math.PI/2;sun.position.set(Math.cos(a)*1300,Math.sin(a)*1500,600);sun.intensity=Math.max(.12,Math.sin(a)*3.1);sun.color.setHSL(.105+Math.max(0,-Math.sin(a))*.055,.72,.72);scene.background.setHSL(.56,.24,.38+Math.max(0,Math.sin(a))*.22);scene.fog.color.copy(scene.background);clockLabel.textContent=String(Math.floor(state.time)).padStart(2,'0')+':'+String(Math.floor((state.time%1)*60)).padStart(2,'0')}
const clock=new THREE.Clock();let frames=0,fpsTime=0;
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);frames++;fpsTime+=dt;if(fpsTime>=1){fpsLabel.textContent=Math.round(frames/fpsTime)+' FPS';frames=0;fpsTime=0}
if(!state.paused)state.time=(state.time+dt*.025)%24;updateSun();waterTime+=dt;if(waterMat.userData.shader)waterMat.userData.shader.uniforms.uRiverTime.value=waterTime;cloudGroup.position.x=(cloudGroup.position.x+dt*1.7)%900;
if(rain.visible){const p=rainGeo.attributes.position;for(let i=0;i<rainCount;i++){let y=p.getY(i)-dt*115;if(y<0){y=180+Math.random()*65;p.setX(i,(Math.random()-.5)*850)}p.setY(i,y);p.setZ(i,p.getZ(i)+dt*9)}p.needsUpdate=true}
let mx=state.moveX,mz=state.moveZ;if(!isTouch){mx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);mz=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)}
const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len}const forwardX=Math.sin(state.yaw),forwardZ=Math.cos(state.yaw),rightX=Math.cos(state.yaw),rightZ=-Math.sin(state.yaw);const speed=24;
state.x+=(forwardX*(-mz)+rightX*mx)*speed*dt;state.z+=(forwardZ*(-mz)+rightZ*mx)*speed*dt;state.x=THREE.MathUtils.clamp(state.x,-HALF+20,HALF-20);state.z=THREE.MathUtils.clamp(state.z,-HALF+20,HALF-20);
const ground=heightAt(state.x,state.z);state.vY-=28*dt;state.y+=state.vY*dt;if(state.y<=ground){state.y=ground;state.vY=0;state.grounded=true}
player.position.set(state.x,state.y,state.z);if(len>.05)player.rotation.y=Math.atan2(-forwardX*(-mz)-rightX*mx,-(forwardZ*(-mz)-rightZ*mx));
const target=new THREE.Vector3(state.x,state.y+4.3,state.z);const dist=19;const cp=Math.cos(state.pitch);camera.position.set(state.x+Math.sin(state.yaw)*dist*cp,state.y+9+Math.sin(state.pitch)*dist,state.z+Math.cos(state.yaw)*dist*cp);camera.lookAt(target);
const camOffset=camera.position.clone().sub(target);const rayOrigin=target.clone();const rayDir=camOffset.normalize();const probe=new THREE.Raycaster(rayOrigin,rayDir,0,dist);const hit=probe.intersectObject(terrain,false)[0];if(hit&&hit.distance<dist){camera.position.copy(hit.point).addScaledVector(rayDir,-1.2)}
renderer.render(scene,camera)}
animate();setTimeout(()=>loading.classList.add('done'),900);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,isTouch?1.35:1.8));renderer.setSize(innerWidth,innerHeight,false)});
