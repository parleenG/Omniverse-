import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { landmarkData, getStoryStage } from './world-data.js';
import { SpatialCollisionGrid } from './world-collision.js';
import { generateMultiverseCatalog, generateUniverseSector, civilizationLabel } from './world-cosmos.js';
import { createSystemPreview } from './space-preview.js';
import { createSpaceFlight } from './space-flight.js';
import { createPlanetSurface } from './planet-surface.js';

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
// Distant mountain silhouettes frame the playable valley; a star dome gives night exploration a second mood.
const mountainGroup=new THREE.Group();scene.add(mountainGroup);const mountainMats=[0x71827b,0x63766f,0x53675f].map(color=>new THREE.MeshStandardMaterial({color,roughness:1,fog:true}));
for(let i=0;i<13;i++){const a=i/13*Math.PI*2,r=2150+(i%3)*180,h=360+(i*97%520),rad=210+(i*31%150);const peak=new THREE.Mesh(new THREE.ConeGeometry(rad,h,7),mountainMats[i%3]);peak.position.set(Math.cos(a)*r,h*.5-35,Math.sin(a)*r);peak.rotation.y=i*.37;mountainGroup.add(peak)}
const starPositions=new Float32Array(900*3);for(let i=0;i<900;i++){const a=Math.random()*Math.PI*2,v=Math.acos(2*Math.random()-1),r=3000;starPositions[i*3]=r*Math.sin(v)*Math.cos(a);starPositions[i*3+1]=r*Math.cos(v)+1200;starPositions[i*3+2]=r*Math.sin(v)*Math.sin(a)}
const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.BufferAttribute(starPositions,3));const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xe8f0f2,size:3,transparent:true,opacity:.8,depthWrite:false}));stars.visible=false;scene.add(stars);
const moon=new THREE.Mesh(new THREE.SphereGeometry(34,20,16),new THREE.MeshBasicMaterial({color:0xd8e5e5}));moon.position.set(-1650,1380,-1850);scene.add(moon);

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
function terrainColor(x,z,h){const slope=Math.abs(heightAt(x+2,z)-heightAt(x-2,z))+Math.abs(heightAt(x,z+2)-heightAt(x,z-2));const moisture=fbm(x*.003,z*.003);let c=new THREE.Color();if(h>115)c.set(0xd9ddd6);else if(h>82)c.set(0x77776b);else if(h< -4)c.set(0x887c60);else if(moisture<-.22)c.set(0x9b936c);else c.set(0x456747);if(slope>7)c.lerp(new THREE.Color(0x77766e),Math.min(.85,slope*.045));const riverDist=Math.abs(z-riverZ(x));if(riverDist<48)c.lerp(new THREE.Color(0x647653),1-riverDist/48);return c}
const geo=new THREE.PlaneGeometry(WORLD,WORLD,SEG,SEG);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position,colors=[];
for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),h=heightAt(x,z);pos.setY(i,h);const c=terrainColor(x,z,h);colors.push(c.r,c.g,c.b)}
geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
const terrainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0});
const detailCanvas=document.createElement('canvas');detailCanvas.width=detailCanvas.height=256;const detailCtx=detailCanvas.getContext('2d');const detailPixels=detailCtx.createImageData(256,256);
for(let i=0;i<detailPixels.data.length;i+=4){const n=150+Math.floor(Math.random()*76);detailPixels.data[i]=n;detailPixels.data[i+1]=n;detailPixels.data[i+2]=n;detailPixels.data[i+3]=255}
detailCtx.putImageData(detailPixels,0,0);const detailTexture=new THREE.CanvasTexture(detailCanvas);detailTexture.wrapS=detailTexture.wrapT=THREE.RepeatWrapping;detailTexture.repeat.set(44,44);detailTexture.colorSpace=THREE.SRGBColorSpace;terrainMaterial.map=detailTexture;terrainMaterial.bumpMap=detailTexture;terrainMaterial.bumpScale=.24;
const terrain=new THREE.Mesh(geo,terrainMaterial);terrain.receiveShadow=true;scene.add(terrain);

// A compact, shader-animated river ribbon follows the carved drainage valley.
const riverPoints=[];for(let i=0;i<=320;i++){const x=-HALF+i/320*WORLD;riverPoints.push(new THREE.Vector3(x,heightAt(x,riverZ(x))+1.3,riverZ(x)))}
const riverCurve=new THREE.CatmullRomCurve3(riverPoints);const riverSamples=riverCurve.getPoints(700),riverVertices=[],riverUvs=[],riverIndices=[];
for(let i=0;i<riverSamples.length;i++){const p=riverSamples[i],t=riverCurve.getTangent(i/(riverSamples.length-1)),side=new THREE.Vector3(-t.z,0,t.x).normalize();for(const sign of [-1,1]){const v=p.clone().addScaledVector(side,sign*12);riverVertices.push(v.x,v.y,v.z);riverUvs.push(i/riverSamples.length,sign>0?1:0)}if(i<riverSamples.length-1){const a=i*2;riverIndices.push(a,a+1,a+2,a+1,a+3,a+2)}}
const riverGeo=new THREE.BufferGeometry();riverGeo.setAttribute('position',new THREE.Float32BufferAttribute(riverVertices,3));riverGeo.setAttribute('uv',new THREE.Float32BufferAttribute(riverUvs,2));riverGeo.setIndex(riverIndices);riverGeo.computeVertexNormals();
const waterMat=new THREE.MeshPhysicalMaterial({color:0x4d8990,roughness:.16,metalness:.06,transparent:true,opacity:.88,clearcoat:1,clearcoatRoughness:.08,side:THREE.DoubleSide});
waterMat.onBeforeCompile=shader=>{shader.uniforms.uRiverTime={value:0};shader.vertexShader='uniform float uRiverTime;\\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\ntransformed.y += sin(position.x * 0.75 + uRiverTime * 1.7) * 0.055 + cos(position.z * 1.2 + uRiverTime) * 0.035;');waterMat.userData.shader=shader};
const river=new THREE.Mesh(riverGeo,waterMat);scene.add(river);
const banks=new THREE.Group();for(let side of [-1,1]){const points=[];for(let i=0;i<=320;i++){const x=-HALF+i/320*WORLD,z=riverZ(x)+side*13;points.push(new THREE.Vector3(x,heightAt(x,z)+.8,z))}const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),450,1.7,5,false),new THREE.MeshStandardMaterial({color:0x8b8767,roughness:1}));banks.add(m)}scene.add(banks);

// Tree geometry is instanced; optional scanned GLB assets can replace the fallback without changing scatter logic.
const treeGroup=new THREE.Group();scene.add(treeGroup);
const trunkGeo=new THREE.CylinderGeometry(.7,1.25,12,7);const crownGeo=new THREE.IcosahedronGeometry(6.8,1);
const trunkMat=new THREE.MeshStandardMaterial({color:0x554333,roughness:1});
const crownMats=[0x294c37,0x345b3c,0x456846].map(color=>new THREE.MeshStandardMaterial({color,roughness:.92}));

// Deterministic broad-phase collision grid keeps the explorer inside the authored environment.
const obstacleGrid=new SpatialCollisionGrid(48);
const addObstacle=(x,z,radius)=>obstacleGrid.add(x,z,radius);
const blockedAt=(x,z)=>obstacleGrid.isBlocked(x,z,2.1);

const treeCount=isTouch?700:1600;
const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,treeCount);const crowns=crownMats.map(m=>new THREE.InstancedMesh(crownGeo,m,treeCount));trunks.castShadow=!isTouch;trunks.receiveShadow=true;crowns.forEach(c=>{c.castShadow=!isTouch;c.receiveShadow=true});
const dummy=new THREE.Object3D();let placed=0,attempt=0;const crownCounts=[0,0,0];
while(placed<treeCount&&attempt<treeCount*8){attempt++;const x=(hash(attempt,seed)-.5)*WORLD,z=(hash(seed,attempt)-.5)*WORLD;const h=heightAt(x,z),d=Math.abs(z-riverZ(x));const slope=Math.abs(heightAt(x+4,z)-heightAt(x-4,z));if(h< -5||h>83||d<35||slope>13||hash(x|0,z|0)<.23)continue;const scale=.72+hash(attempt*3,seed)*.75;const y=h;dummy.position.set(x,y+6*scale,z);dummy.rotation.set(0,hash(attempt,3)*Math.PI*2,0);dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(placed,dummy.matrix);dummy.position.y=y+13*scale;dummy.scale.set(1.1*scale,1.25*scale,1.1*scale);dummy.updateMatrix();const crownIndex=Math.floor(hash(attempt,77)*3);crowns[crownIndex].setMatrixAt(crownCounts[crownIndex]++,dummy.matrix);addObstacle(x,z,3.6*scale);placed++}
trunks.count=placed;crowns.forEach((c,i)=>c.count=crownCounts[i]);treeGroup.add(trunks,...crowns);

// Ground cover and rocks are low-cost instanced meshes, density deliberately scales down on touch devices.
const rockGeo=new THREE.DodecahedronGeometry(1,1),rockMat=new THREE.MeshStandardMaterial({color:0x77776f,roughness:1});const rocks=new THREE.InstancedMesh(rockGeo,rockMat,isTouch?450:1000);let rockN=0;
for(let i=0;i<rocks.count;i++){const x=(hash(i,33)-.5)*WORLD,z=(hash(33,i)-.5)*WORLD,h=heightAt(x,z);if(Math.abs(z-riverZ(x))<24)continue;dummy.position.set(x,h+.7,z);dummy.rotation.set(hash(i,2),hash(i,5)*6,hash(i,7));const s=.8+hash(i,9)*3;dummy.scale.set(s*.9,s*.55,s);dummy.updateMatrix();rocks.setMatrixAt(rockN++,dummy.matrix);addObstacle(x,z,Math.max(2,s*.72))}rocks.count=rockN;scene.add(rocks);
// Layered low-poly ground cover adds near-field scale without per-blade draw calls.
const grassGeo=new THREE.ConeGeometry(.42,2.8,3);grassGeo.translate(0,1.4,0);
const grassMats=[0x536b3e,0x647a45,0x7a8050].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
const grassCount=isTouch?1800:5200,grassBatches=grassMats.map(m=>new THREE.InstancedMesh(grassGeo,m,grassCount));
const grassCounts=[0,0,0];for(let i=0;i<grassCount*3;i++){const x=(hash(i,121)-.5)*WORLD,z=(hash(121,i)-.5)*WORLD,h=heightAt(x,z),dist=Math.abs(z-riverZ(x)),slope=Math.abs(heightAt(x+3,z)-heightAt(x-3,z));if(h< -4||h>82||dist<19||slope>10||hash(i,19)<.36)continue;const batch=Math.floor(hash(i,71)*3),n=grassCounts[batch];if(n>=grassCount)continue;dummy.position.set(x,h,z);dummy.rotation.set(0,hash(i,7)*Math.PI*2,0);const scale=.55+hash(i,3)*.95;dummy.scale.set(scale,scale,scale);dummy.updateMatrix();grassBatches[batch].setMatrixAt(n,dummy.matrix);grassCounts[batch]++}grassBatches.forEach((m,i)=>{m.count=grassCounts[i];m.receiveShadow=true;scene.add(m)});

// The optional GLB pipeline uses project-local licensed assets; no external runtime download is required.
const gltfLoader=new GLTFLoader();
async function loadOptionalAsset(path,group){try{const gltf=await gltfLoader.loadAsync(path);gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=!isTouch;o.receiveShadow=true}});group.add(gltf.scene);return true}catch{return false}}
const assetGroup=new THREE.Group();scene.add(assetGroup);
const optionalAssets=['/assets/environment/tree_01.glb','/assets/environment/rock_01.glb'];
Promise.all(optionalAssets.map(p=>loadOptionalAsset(p,assetGroup)));

// Third-person explorer, camera follow, collision against generated height field.
const player=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.15,3.0,4,8),new THREE.MeshStandardMaterial({color:0x354b55,roughness:.78}));body.position.y=3.1;body.castShadow=!isTouch;player.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.88,12,10),new THREE.MeshStandardMaterial({color:0xc69e7e,roughness:.85}));head.position.y=5.6;player.add(head);const pack=new THREE.Mesh(new THREE.BoxGeometry(1.6,2,.7),new THREE.MeshStandardMaterial({color:0x8b7454,roughness:1}));pack.position.set(0,3.4,-.85);player.add(pack);scene.add(player);
// Authored-feeling landmarks, environmental mysteries and collectible story fragments.
const landmarkRoot=new THREE.Group();scene.add(landmarkRoot);const discoveryMarkers=[];
const stoneMat=new THREE.MeshStandardMaterial({color:0x77786f,roughness:.95}),agedMat=new THREE.MeshStandardMaterial({color:0x4c5149,roughness:.94}),metalMat=new THREE.MeshStandardMaterial({color:0x46545a,metalness:.62,roughness:.5}),glowMat=new THREE.MeshStandardMaterial({color:0x8ed8c8,emissive:0x2c9b8c,emissiveIntensity:1.8,roughness:.28});
function box(parent,x,y,z,sx,sy,sz,mat,ry=0){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=!isTouch;m.receiveShadow=true;parent.add(m);return m}
function cylinder(parent,x,y,z,rt,rb,h,mat,segments=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,segments),mat);m.position.set(x,y,z);m.castShadow=!isTouch;parent.add(m);return m}
for(const data of landmarkData){const root=new THREE.Group();const baseY=heightAt(data.x,data.z);root.position.set(data.x,baseY,data.z);landmarkRoot.add(root);
if(data.type==='archive'){cylinder(root,0,.7,0,25,29,1.4,agedMat,12);for(let i=0;i<7;i++){const a=i/7*Math.PI*2;const x=Math.cos(a)*22,z=Math.sin(a)*22;cylinder(root,x,8,z,2.2,3.3,16,stoneMat,7);box(root,x,15,z,4,1.1,4,agedMat, a)}const ring=new THREE.Mesh(new THREE.TorusGeometry(17,.45,6,48),glowMat);ring.rotation.x=Math.PI/2;ring.position.y=2;root.add(ring);cylinder(root,0,5,0,2,2,10,glowMat,6)}
if(data.type==='relay'){box(root,0,5,0,25,10,20,agedMat);box(root,0,10,-7,22,1,12,stoneMat);cylinder(root,0,36,0,.9,1.6,52,metalMat,8);for(let y of [22,34,46]){const a=box(root,0,y,0,17,.65,.65,metalMat);a.rotation.z=.18}const dish=new THREE.Mesh(new THREE.SphereGeometry(9,16,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x83999a,metalness:.45,roughness:.48,side:THREE.DoubleSide}));dish.position.set(4,39,1);dish.rotation.x=Math.PI;root.add(dish);cylinder(root,-17,1,8,4,5,2,stoneMat)}
if(data.type==='bridge'){for(let x of [-35,-18,18,35]){box(root,x,5,0,6,10,17,stoneMat)}for(let z of [-7,0,7]){box(root,0,10,z,92,1.5,5,agedMat)}for(let x of [-40,40]){box(root,x,13,0,3,7,3,stoneMat)}}
if(data.type==='city'){for(let i=0;i<4;i++){const x=(i-1.5)*17;box(root,x,9,-15,11,18,3,agedMat);box(root,x,19,-15,13,2,5,stoneMat);box(root,x,3,-13,3,6,1,stoneMat);box(root,x+5,5,-13,2,10,1,stoneMat)}box(root,0,1,8,70,1,45,stoneMat);cylinder(root,0,11,8,8,10,20,metalMat,12);const clock=new THREE.Mesh(new THREE.CircleGeometry(5,24),new THREE.MeshBasicMaterial({color:0xd9c99c}));clock.position.set(0,11, -3.7);root.add(clock)}
if(data.type==='cascade'){const cliff=new THREE.Mesh(new THREE.DodecahedronGeometry(22,1),agedMat);cliff.scale.set(1.1,1.6,.8);cliff.position.set(0,14,0);root.add(cliff);const pool=new THREE.Mesh(new THREE.CircleGeometry(17,32),new THREE.MeshPhysicalMaterial({color:0x4e9da4,roughness:.12,metalness:.08,transparent:true,opacity:.8,clearcoat:1}));pool.rotation.x=-Math.PI/2;pool.position.set(0,1,18);root.add(pool);const falls=new THREE.Mesh(new THREE.PlaneGeometry(11,17,8,16),new THREE.MeshPhysicalMaterial({color:0x78c4cc,roughness:.12,transparent:true,opacity:.76,side:THREE.DoubleSide,clearcoat:1}));falls.position.set(0,9,12);root.add(falls);for(let i=0;i<5;i++){const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(1.8+i%2),glowMat);crystal.position.set(-12+i*6,3+(i%3)*2,10+i%2*4);root.add(crystal)}}
if(data.type==='observatory'){cylinder(root,0,1,0,23,26,2.2,stoneMat,24);const dome=new THREE.Mesh(new THREE.SphereGeometry(19,24,14,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x657a7b,metalness:.25,roughness:.42}));dome.position.y=2;root.add(dome);box(root,0,19,0,4,2,42,metalMat,.32);const scope=cylinder(root,0,23,0,2.4,2.4,22,metalMat,12);scope.rotation.z=-.72;scope.position.set(0,23,-3);cylinder(root,0,2,0,3,4,4,glowMat,8)}
if(data.type==='greenhouse'){const glass=new THREE.MeshPhysicalMaterial({color:0x9bc9bd,transparent:true,opacity:.24,roughness:.12,metalness:.08,side:THREE.DoubleSide});box(root,0,1,0,44,2,32,stoneMat);for(const x of [-21,0,21]){for(const z of [-15,15])cylinder(root,x,12,z,.7,.9,22,metalMat,6);box(root,x,23,0,1,1,31,metalMat)}for(const z of [-15,15])box(root,0,23,z,43,1,1,metalMat);for(const x of [-21,21]){const pane=new THREE.Mesh(new THREE.PlaneGeometry(30,20),glass);pane.position.set(x,12,0);pane.rotation.y=Math.PI/2;root.add(pane)}for(let i=0;i<6;i++){const plant=new THREE.Mesh(new THREE.SphereGeometry(2.3,8,6),new THREE.MeshStandardMaterial({color:i%2?0x557b4a:0x78945a,roughness:1}));plant.scale.set(.7,1.7,.7);plant.position.set(-16+i*6,3,(i%2)*9-4);root.add(plant)}}
if(data.type==='station'){box(root,0,7,0,38,14,22,agedMat);box(root,0,15,0,42,2,26,stoneMat);for(const x of [-12,0,12])box(root,x,6,-11,3,10,2,stoneMat);box(root,0,1,18,70,1,8,metalMat);for(const x of [-22,22]){box(root,x,1,0,2,1,66,metalMat);for(let z=-30;z<35;z+=6)box(root,x,0,z,5,.5,1.1,agedMat)}cylinder(root,0,22,0,2,2,18,metalMat,8);box(root,0,31,0,20,1,2,glowMat)}
const marker=new THREE.Group();marker.position.set(data.x,baseY+19,data.z);landmarkRoot.add(marker);const halo=new THREE.Mesh(new THREE.TorusGeometry(5,.42,8,32),glowMat);halo.rotation.x=Math.PI/2;marker.add(halo);const core=new THREE.Mesh(new THREE.OctahedronGeometry(2.3),glowMat);core.position.y=3;marker.add(core);const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,24,8,1,true),new THREE.MeshBasicMaterial({color:0x91e2d0,transparent:true,opacity:.12,depthWrite:false}));beam.position.y=-11;marker.add(beam);discoveryMarkers.push({data,marker,core,found:false});}
// Landmark footprints prevent walking through major structures while keeping their approach paths open.
for(const data of landmarkData)addObstacle(data.x,data.z,data.type==='city'?13:data.type==='bridge'?5:10);
const saved={version:1,found:[]};try{const raw=localStorage.getItem('omniverse-earth-save-v1');if(raw){const parsed=JSON.parse(raw);if(parsed&&parsed.version===1&&Array.isArray(parsed.found))saved.found=parsed.found}}catch{}
const discovered=new Set(saved.found);for(const marker of discoveryMarkers)marker.found=discovered.has(marker.data.id);
const journal=document.querySelector('#journal'),journalEntries=document.querySelector('#journal-entries'),discoveryPrompt=document.querySelector('#discovery-prompt'),toast=document.querySelector('#toast');let nearbyDiscovery=null,toastTimer=0;
let offworldDiscoveries=[];try{const savedOffworld=JSON.parse(localStorage.getItem('omniverse-offworld-discoveries-v1')||'[]');if(Array.isArray(savedOffworld))offworldDiscoveries=savedOffworld.filter(item=>item&&typeof item.id==='string'&&typeof item.site==='string'&&typeof item.planet==='string'&&typeof item.detail==='string')}catch{}
let worldEchoes=discovered.size+offworldDiscoveries.length;
function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2800)}
function recordOffworldDiscovery(entry){if(!entry||typeof entry.id!=='string'||offworldDiscoveries.some(item=>item.id===entry.id))return;offworldDiscoveries.push(entry);worldEchoes++;try{localStorage.setItem('omniverse-offworld-discoveries-v1',JSON.stringify(offworldDiscoveries))}catch{}showToast('OFF-WORLD DISCOVERY · '+entry.planet+' · '+entry.site);const total=discovered.size+offworldDiscoveries.length;const stage=getStoryStage(4+offworldDiscoveries.length);document.querySelector('#quest-title').textContent=stage.title;document.querySelector('#quest-objective').textContent=stage.objective+' '+total+' discoveries now recorded across worlds.';renderJournal()}

const cosmosPanel=document.querySelector('#cosmos-panel');
const cosmosSectorList=document.querySelector('#cosmos-sector-list');
const cosmosUniverseList=document.querySelector('#cosmos-universe-list');
const cosmosDetail=document.querySelector('#cosmos-detail');
const multiverseCatalog=generateMultiverseCatalog({seed:1847,radius:1},16);
let savedChartedSectors={};try{const parsed=JSON.parse(localStorage.getItem('omniverse-charted-sectors-v1')||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){for(const [universeId,coordinates] of Object.entries(parsed)){if(Array.isArray(coordinates))savedChartedSectors[universeId]=coordinates.filter(c=>c&&Number.isInteger(c.x)&&Number.isInteger(c.y)&&Number.isInteger(c.z)&&Math.abs(c.x)<=100000&&Math.abs(c.y)<=100000&&Math.abs(c.z)<=100000).slice(-250)}}}catch{}
function persistChartedSector(universeId,coordinate){const list=savedChartedSectors[universeId]||[];if(list.some(c=>c.x===coordinate.x&&c.y===coordinate.y&&c.z===coordinate.z))return;list.push(coordinate);savedChartedSectors[universeId]=list.slice(-250);try{localStorage.setItem('omniverse-charted-sectors-v1',JSON.stringify(savedChartedSectors))}catch{}}
let savedUniverseId='',savedActiveSectors={};try{savedUniverseId=localStorage.getItem('omniverse-active-universe-v1')||'';const parsed=JSON.parse(localStorage.getItem('omniverse-active-sectors-v1')||'{}');if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))savedActiveSectors=Object.fromEntries(Object.entries(parsed).filter(([,value])=>typeof value==='string'))}catch{}
let activeUniverse=multiverseCatalog.find(universe=>universe.id===savedUniverseId)||multiverseCatalog[0];
let disposeSystemPreview=null;
let activeCosmosSector=null;
let disposeSpaceFlight=null;
let disposePlanetSurface=null;
let activeFlightSystem=null;
const surfacePanel=document.querySelector('#surface-panel');
function launchPlanetSurface(planet){
  if(!activeFlightSystem)return;
  closeSpaceFlight();
  surfacePanel.classList.add('open');surfacePanel.setAttribute('aria-hidden','false');
  document.querySelector('#surface-planet-name').textContent=planet.name+' · '+planet.kind+(planet.civilizationTier===null?' · UNCLASSIFIED': ' · '+civilizationLabel(planet.civilizationTier)+' CIVILIZATION');
  const surfaceCanvas=document.querySelector('#surface-canvas');
  if(disposePlanetSurface){disposePlanetSurface();disposePlanetSurface=null}
  disposePlanetSurface=createPlanetSurface(surfaceCanvas,planet,{onReturn:()=>{closePlanetSurface();launchSpaceFlight(activeFlightSystem)},onDiscover:recordOffworldDiscovery});
}
function closePlanetSurface(){if(disposePlanetSurface){disposePlanetSurface();disposePlanetSurface=null}surfacePanel.classList.remove('open');surfacePanel.setAttribute('aria-hidden','true')}
const flightPanel=document.querySelector('#spaceflight-panel');
function launchSpaceFlight(system){
  activeFlightSystem=system;
  if(disposeSystemPreview){disposeSystemPreview();disposeSystemPreview=null}
  closeCosmos();
  flightPanel.classList.add('open');flightPanel.setAttribute('aria-hidden','false');
  document.querySelector('#flight-system-name').textContent=system.name+' · '+system.starClass;
  const wormholeButton=document.querySelector('#flight-wormhole');const hasWormhole=Boolean(activeCosmosSector?.anomalies?.some(anomaly=>anomaly.type==='Wormhole'));wormholeButton.disabled=!hasWormhole;wormholeButton.textContent=hasWormhole?'TRANSIT WORMHOLE':'NO WORMHOLE IN SECTOR';
  const destination=document.querySelector('#flight-destination');destination.replaceChildren();
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Select destination system';destination.appendChild(placeholder);
  const flightGalaxies=activeUniverse.galaxies.slice(-60);if(activeCosmosSector&&!flightGalaxies.some(galaxy=>galaxy.id===activeCosmosSector.id))flightGalaxies.push(activeCosmosSector);const flightDestinations=flightGalaxies.flatMap(galaxy=>galaxy.systems.map(candidate=>({...candidate,galaxyId:galaxy.id,galaxyName:galaxy.name,sector:galaxy.sector})));for(const candidate of flightDestinations){if(candidate.id===system.id)continue;const option=document.createElement('option');option.value=candidate.id;option.textContent=candidate.name+' · '+candidate.galaxyName;destination.appendChild(option)}
  destination.disabled=destination.options.length<2;document.querySelector('#flight-jump').disabled=true;
  destination.onchange=()=>{document.querySelector('#flight-jump').disabled=!destination.value};
  const flightCanvas=document.querySelector('#spaceflight-canvas');
  if(disposeSpaceFlight){disposeSpaceFlight();disposeSpaceFlight=null}
  disposeSpaceFlight=createSpaceFlight(flightCanvas,system,{onExit:closeSpaceFlight,onScan:message=>showToast(message),onLand:launchPlanetSurface,onTravel:nextSystem=>{activeCosmosSector=activeUniverse.galaxies.find(galaxy=>galaxy.id===nextSystem.galaxyId)||activeCosmosSector;cosmosSectorList.querySelectorAll('.cosmos-sector').forEach(el=>el.classList.toggle('active',el.dataset.galaxyId===activeCosmosSector?.id));closeSpaceFlight();launchSpaceFlight(nextSystem)},systems:flightDestinations,onUniverseTravel:()=>{const currentIndex=multiverseCatalog.findIndex(universe=>universe.id===activeUniverse.id);const targetUniverse=multiverseCatalog[(currentIndex+1)%multiverseCatalog.length];const universeButton=[...cosmosUniverseList.querySelectorAll('button')].find(button=>button.dataset.universeId===targetUniverse.id);closeSpaceFlight();selectUniverse(targetUniverse,universeButton);const targetGalaxy=activeCosmosSector||targetUniverse.galaxies[0];const targetSystem=targetGalaxy.systems[0];showToast('WORMHOLE TRANSIT · '+targetUniverse.name);launchSpaceFlight(targetSystem)}});
}
function closeSpaceFlight(){
  if(disposeSpaceFlight){disposeSpaceFlight();disposeSpaceFlight=null}
  flightPanel.classList.remove('open');flightPanel.setAttribute('aria-hidden','true');
}
function appendText(parent,tag,className,value){const el=document.createElement(tag);if(className)el.className=className;el.textContent=value;parent.appendChild(el);return el}
function renderCosmosSector(sector,button){
  try{savedActiveSectors[activeUniverse.id]=sector.id;localStorage.setItem('omniverse-active-sectors-v1',JSON.stringify(savedActiveSectors))}catch{}
  cosmosSectorList.querySelectorAll('.cosmos-sector').forEach(el=>el.classList.toggle('active',el===button));
  activeCosmosSector=sector;
  if(disposeSystemPreview){disposeSystemPreview();disposeSystemPreview=null}
  cosmosDetail.replaceChildren();
  appendText(cosmosDetail,'span','eyebrow',sector.type.toUpperCase()+' GALAXY · SECTOR '+[sector.sector.x,sector.sector.y,sector.sector.z].join(', '));
  appendText(cosmosDetail,'h3','',sector.name);
  appendText(cosmosDetail,'p','',sector.systems.length+' star systems catalogued · '+sector.systems.reduce((n,sys)=>n+sys.planets.length,0)+' planetary bodies indexed');
  const previewSlot=appendText(cosmosDetail,'div','system-preview-slot','');
  const launchButton=appendText(cosmosDetail,'button','launch-flight','LAUNCH SURVEY CRAFT');
  launchButton.type='button';launchButton.disabled=true;
  let selectedSystem=null;
  launchButton.addEventListener('click',()=>{if(selectedSystem)launchSpaceFlight(selectedSystem)});
  const showSystemPreview=system=>{
    if(disposeSystemPreview){disposeSystemPreview();disposeSystemPreview=null}
    const canvas=document.createElement('canvas');canvas.className='system-preview';canvas.setAttribute('aria-label','Animated 3D preview of '+system.name);
    previewSlot.replaceChildren(canvas);
    disposeSystemPreview=createSystemPreview(canvas,system,sector.anomalies||[]);
  };
  for(const system of sector.systems){
    const card=appendText(cosmosDetail,'article','cosmos-system','');
    card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label','Preview '+system.name);
    const chooseSystem=()=>{cosmosDetail.querySelectorAll('.cosmos-system').forEach(el=>el.classList.toggle('selected',el===card));selectedSystem=system;launchButton.disabled=false;showSystemPreview(system)};
    card.addEventListener('click',chooseSystem);card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();chooseSystem()}});
    appendText(card,'strong','',system.name+' · '+system.starClass);
    appendText(card,'p','',system.planets.length+' orbiting worlds · stellar luminosity '+system.luminosity+' L☉');
    const tags=appendText(card,'div','cosmos-tags','');
    for(const planet of system.planets){
      const label=planet.name+' · '+planet.kind+(planet.civilizationTier===null?'':' · '+civilizationLabel(planet.civilizationTier));
      appendText(tags,'span','',label);
    }
  }
  const firstSystem=cosmosDetail.querySelector('.cosmos-system');if(firstSystem)firstSystem.click();
  if(sector.anomalies.length){
    appendText(cosmosDetail,'h4','', 'SPACETIME ANOMALIES');
    const tags=appendText(cosmosDetail,'div','cosmos-tags','');
    for(const anomaly of sector.anomalies)appendText(tags,'span','',anomaly.type+(anomaly.stability===undefined?'':' · stability '+Math.round(anomaly.stability*100)+'%'));
  }
}
function appendGalaxyButton(universe,galaxy){
  const sectorButton=appendText(cosmosSectorList,'button','cosmos-sector','');
  sectorButton.type='button';sectorButton.dataset.galaxyId=galaxy.id;
  appendText(sectorButton,'strong','',galaxy.name);
  appendText(sectorButton,'small','',galaxy.type+' · '+galaxy.systems.length+' systems · '+galaxy.sector.x+','+galaxy.sector.y+','+galaxy.sector.z);
  sectorButton.addEventListener('click',()=>renderCosmosSector(galaxy,sectorButton));
  return sectorButton;
}
function selectUniverse(universe,button){
  activeUniverse=universe;activeCosmosSector=null;try{localStorage.setItem('omniverse-active-universe-v1',universe.id)}catch{}
  const knownSectors=new Set(universe.galaxies.map(galaxy=>galaxy.id));
  for(const coordinate of savedChartedSectors[universe.id]||[]){const galaxy=generateUniverseSector({seed:universe.seed,x:coordinate.x,y:coordinate.y,z:coordinate.z,rules:universe.rules});if(!knownSectors.has(galaxy.id)){knownSectors.add(galaxy.id);universe.galaxies.push(galaxy)}}
  const universeCountLabel=button?.querySelector('small');if(universeCountLabel)universeCountLabel.textContent=universe.galaxies.length+' charted galaxy sectors · seed '+universe.seed;
  cosmosUniverseList.querySelectorAll('.cosmos-sector').forEach(el=>el.classList.toggle('active',el===button));
  cosmosSectorList.replaceChildren();
  cosmosDetail.replaceChildren();
  appendText(cosmosDetail,'span','eyebrow','UNIVERSE PROFILE');
  appendText(cosmosDetail,'h3','',universe.name);
  appendText(cosmosDetail,'p','',universe.laws);
  const profile=appendText(cosmosDetail,'div','cosmos-tags','');
  appendText(profile,'span','','Gravity · '+universe.gravity);
  appendText(profile,'span','','Spacetime · '+universe.spacetime);
  const chartButton=appendText(cosmosSectorList,'button','cosmos-sector chart-nearby','');
  chartButton.type='button';
  appendText(chartButton,'strong','','CHART NEARBY SECTORS');
  appendText(chartButton,'small','','Generate the 26 adjacent galaxy sectors around the selected sector');
  chartButton.addEventListener('click',()=>{
    const center=activeCosmosSector?.sector||{x:0,y:0,z:0};
    const known=new Set(universe.galaxies.map(galaxy=>galaxy.id));let added=0;const newCoordinates=[];
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
      if(dx===0&&dy===0&&dz===0)continue;
      const galaxy=generateUniverseSector({seed:universe.seed,x:center.x+dx,y:center.y+dy,z:center.z+dz,rules:universe.rules});
      if(known.has(galaxy.id))continue;
      known.add(galaxy.id);universe.galaxies.push(galaxy);appendGalaxyButton(universe,galaxy);newCoordinates.push({x:galaxy.sector.x,y:galaxy.sector.y,z:galaxy.sector.z});added++;
    }
    for(const coordinate of newCoordinates)persistChartedSector(universe.id,coordinate);const countLabel=button?.querySelector('small');if(countLabel)countLabel.textContent=universe.galaxies.length+' charted galaxy sectors · seed '+universe.seed;
    showToast(added?'CHART UPDATED · '+added+' NEW GALAXY SECTORS':'NEARBY SECTORS ALREADY CHARTED');
  });
  for(const galaxy of universe.galaxies)appendGalaxyButton(universe,galaxy);
  const savedSectorId=savedActiveSectors[universe.id];const sectorButtons=[...cosmosSectorList.querySelectorAll('.cosmos-sector:not(.chart-nearby)')];const first=sectorButtons.find(el=>el.dataset.galaxyId===savedSectorId)||sectorButtons[0];if(first)first.click();
}
function openCosmos(){
  cosmosPanel.classList.add('open');cosmosPanel.setAttribute('aria-hidden','false');
  if(!cosmosUniverseList.childElementCount){
    for(const universe of multiverseCatalog){
      const button=appendText(cosmosUniverseList,'button','cosmos-sector','');
      button.type='button';button.dataset.universeId=universe.id;
      appendText(button,'strong','',universe.name);
      appendText(button,'small','',universe.galaxies.length+' galaxies · seed '+universe.seed);
      button.addEventListener('click',()=>selectUniverse(universe,button));
    }
    const universeButtons=[...cosmosUniverseList.querySelectorAll('button')];const first=universeButtons.find(el=>el.dataset.universeId===activeUniverse.id)||universeButtons[0];if(first)first.click();
  } else {
    const activeSectorButton=cosmosSectorList.querySelector('.cosmos-sector.active');
    if(activeSectorButton)activeSectorButton.click();
  }
}
function closeCosmos(){
  cosmosPanel.classList.remove('open');cosmosPanel.setAttribute('aria-hidden','true');
  if(disposeSystemPreview){disposeSystemPreview();disposeSystemPreview=null}
}
document.querySelector('#cosmos-toggle').addEventListener('click',openCosmos);
document.querySelector('#cosmos-close').addEventListener('click',closeCosmos);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&cosmosPanel.classList.contains('open'))closeCosmos();else if(event.key==='Escape'&&flightPanel.classList.contains('open'))closeSpaceFlight();else if(event.key==='Escape'&&surfacePanel.classList.contains('open'))closePlanetSurface()});

function renderJournal(){const entries=landmarkData.filter(d=>discovered.has(d.id));document.querySelector('#discovery-count').textContent=entries.length+offworldDiscoveries.length;document.querySelector('#world-events').textContent=worldEchoes;journalEntries.replaceChildren();if(!entries.length&&!offworldDiscoveries.length){const empty=document.createElement('p');empty.textContent='Your field notes will appear here as you explore. Look for the floating green signals.';journalEntries.appendChild(empty);return}const addEntry=(title,body,meta)=>{const article=document.createElement('article');article.className='journal-entry';const heading=document.createElement('strong');heading.textContent=title;const detail=document.createElement('p');detail.textContent=body;const label=document.createElement('small');label.textContent=meta;article.append(heading,detail,label);journalEntries.appendChild(article)};for(const d of entries)addEntry(d.title,d.text,d.name.toUpperCase());for(const d of offworldDiscoveries)addEntry(d.site,d.detail,d.planet.toUpperCase()+' · OFF-WORLD SURVEY')}
function investigate(){if(!nearbyDiscovery)return;const data=nearbyDiscovery.data;if(discovered.has(data.id))return;discovered.add(data.id);nearbyDiscovery.found=true;try{localStorage.setItem('omniverse-earth-save-v1',JSON.stringify({version:1,found:[...discovered]}))}catch{}worldEchoes++;showToast('DISCOVERY LOGGED · '+data.name);const stage=(offworldDiscoveries.length?getStoryStage(4+offworldDiscoveries.length):getStoryStage(discovered.size));document.querySelector('#quest-title').textContent=stage.title;document.querySelector('#quest-objective').textContent=discovered.size===landmarkData.length?'All local signals are mapped. A new lead is forming beyond the valley.':stage.objective;document.querySelector('#quest-progress').style.width=(discovered.size/landmarkData.length*100)+'%';discoveryPrompt.classList.remove('visible');nearbyDiscovery=null;renderJournal();setTimeout(()=>showToast(data.event),1300)}
document.querySelector('#discover-button').addEventListener('click',investigate);
document.querySelector('#journal-toggle').addEventListener('click',()=>{renderJournal();journal.classList.toggle('open');journal.setAttribute('aria-hidden',String(!journal.classList.contains('open')))});
document.querySelector('#journal-close').addEventListener('click',()=>{journal.classList.remove('open');journal.setAttribute('aria-hidden','true')});
renderJournal();document.querySelector('#quest-progress').style.width=(discovered.size/landmarkData.length*100)+'%';if(discovered.size||offworldDiscoveries.length){const stage=(offworldDiscoveries.length?getStoryStage(4+offworldDiscoveries.length):getStoryStage(discovered.size));document.querySelector('#quest-title').textContent=stage.title;document.querySelector('#quest-objective').textContent=stage.objective}
const radarCanvas=document.querySelector('#radar'),radarCtx=radarCanvas.getContext('2d');
function drawRadar(){const w=radarCanvas.width,h=radarCanvas.height,cx=w/2,cy=h/2,r=64;radarCtx.clearRect(0,0,w,h);radarCtx.fillStyle='rgba(15,30,23,.78)';radarCtx.beginPath();radarCtx.arc(cx,cy,r+7,0,Math.PI*2);radarCtx.fill();radarCtx.strokeStyle='rgba(220,232,215,.28)';radarCtx.lineWidth=1;for(const rr of [22,43,64]){radarCtx.beginPath();radarCtx.arc(cx,cy,rr,0,Math.PI*2);radarCtx.stroke()}radarCtx.strokeStyle='rgba(220,232,215,.18)';radarCtx.beginPath();radarCtx.moveTo(cx,cy-r);radarCtx.lineTo(cx,cy+r);radarCtx.moveTo(cx-r,cy);radarCtx.lineTo(cx+r,cy);radarCtx.stroke();for(const item of discoveryMarkers){const dx=item.data.x-state.x,dz=item.data.z-state.z,dist=Math.hypot(dx,dz);if(dist>500)continue;const px=cx+dx/500*r,py=cy+dz/500*r;radarCtx.fillStyle=item.found?'#9ba99b':'#d8c38e';radarCtx.beginPath();radarCtx.arc(px,py,item.found?2.4:3.8,0,Math.PI*2);radarCtx.fill()}radarCtx.save();radarCtx.translate(cx,cy);radarCtx.rotate(state.yaw);radarCtx.fillStyle='#f4f0dc';radarCtx.beginPath();radarCtx.moveTo(0,-8);radarCtx.lineTo(5,6);radarCtx.lineTo(0,3);radarCtx.lineTo(-5,6);radarCtx.closePath();radarCtx.fill();radarCtx.restore();radarCtx.fillStyle='#e7d8ae';radarCtx.font='bold 9px sans-serif';radarCtx.fillText('N',cx-3,12)}
const wildlife=new THREE.Group();scene.add(wildlife);const deerUnits=[];
const deerBodyMat=new THREE.MeshStandardMaterial({color:0x80694c,roughness:.96}),deerLightMat=new THREE.MeshStandardMaterial({color:0xb29b73,roughness:1});
for(let i=0;i<(isTouch?2:4);i++){const deer=new THREE.Group();const torso=new THREE.Mesh(new THREE.SphereGeometry(2.3,10,8),deerBodyMat);torso.scale.set(1.5,.72,.75);torso.position.y=4.5;deer.add(torso);const neck=new THREE.Mesh(new THREE.CapsuleGeometry(.65,2.3,3,6),deerBodyMat);neck.position.set(2,5.8,0);neck.rotation.z=-.45;deer.add(neck);const head=new THREE.Mesh(new THREE.SphereGeometry(.8,8,7),deerLightMat);head.position.set(3.2,7.1,0);deer.add(head);for(let l=0;l<4;l++){const leg=new THREE.Mesh(new THREE.CylinderGeometry(.18,.24,3.5,6),deerBodyMat);leg.position.set(l<2?1.2:-1.1,1.8,l%2?.55:-.55);deer.add(leg)}deerUnits.push({group:deer,x:-220+i*145,z:330+(i%2)*95,phase:i*1.7});wildlife.add(deer)}
const state={x:0,z:210,y:0,vY:0,yaw:Math.PI,pitch:.22,moveX:0,moveZ:0,lookX:0,lookY:0,grounded:false,paused:false,weather:0,time:8};
const keys=new Set();addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE')investigate();if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()});addEventListener('keyup',e=>keys.delete(e.code));
let pointer=null;canvas.addEventListener('pointerdown',e=>{if(!isTouch){pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}});canvas.addEventListener('pointermove',e=>{if(pointer?.id===e.pointerId){state.yaw-=(e.clientX-pointer.x)*.004;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-pointer.y)*.003,-.05,.72);pointer.x=e.clientX;pointer.y=e.clientY}});canvas.addEventListener('pointerup',()=>pointer=null);
const stickZone=document.querySelector('#stick-zone'),stick=document.querySelector('#stick');let stickPointer=null;
stickZone.addEventListener('pointerdown',e=>{stickPointer=e.pointerId;stickZone.setPointerCapture(e.pointerId);moveStick(e)});stickZone.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)moveStick(e)});function moveStick(e){const r=stickZone.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.min(34,Math.hypot(dx,dy)),a=Math.atan2(dy,dx);state.moveX=Math.cos(a)*len/34;state.moveZ=Math.sin(a)*len/34;stick.style.transform=`translate(${state.moveX*30}px,${state.moveZ*30}px)`}function releaseStick(){stickPointer=null;state.moveX=state.moveZ=0;stick.style.transform=''}stickZone.addEventListener('pointerup',releaseStick);stickZone.addEventListener('pointercancel',releaseStick);
const lookZone=document.querySelector('#look-zone');let lookPointer=null,lastLook=null;lookZone.addEventListener('pointerdown',e=>{lookPointer=e.pointerId;lookZone.setPointerCapture(e.pointerId);lastLook={x:e.clientX,y:e.clientY}});lookZone.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;state.yaw-=(e.clientX-lastLook.x)*.006;state.pitch=THREE.MathUtils.clamp(state.pitch+(e.clientY-lastLook.y)*.004,-.05,.72);lastLook={x:e.clientX,y:e.clientY}});lookZone.addEventListener('pointerup',()=>lookPointer=null);
function jump(){if(state.grounded){state.vY=12.5;state.grounded=false}}document.querySelector('#jump').addEventListener('pointerdown',jump);addEventListener('keydown',e=>{if(e.code==='Space')jump()});

document.querySelector('#weather-toggle').addEventListener('click',()=>{state.weather=(state.weather+1)%4;const names=['CLEAR','OVERCAST','RAIN','MIST'];weatherLabel.textContent=names[state.weather];document.querySelector('#weather-toggle').textContent='WEATHER: '+names[state.weather];scene.fog.density=[.00072,.00105,.00145,.0021][state.weather];hemi.intensity=[1.35,1.05,.82,.72][state.weather];cloudMat.opacity=[.18,.42,.58,.62][state.weather];cloudGroup.visible=state.weather!==0;rain.visible=state.weather===2});cloudGroup.visible=false;cloudMat.opacity=.18;
document.querySelector('#time-toggle').addEventListener('click',e=>{state.paused=!state.paused;e.currentTarget.textContent='TIME: '+(state.paused?'PAUSED':'RUNNING')});
function updateSun(){const a=(state.time/24)*Math.PI*2-Math.PI/2;sun.position.set(Math.cos(a)*1300,Math.sin(a)*1500,600);const daylight=Math.max(0,Math.sin(a));sun.intensity=Math.max(.08,daylight*3.1)*[1,.58,.72,.42][state.weather];sun.color.setHSL(.105+Math.max(0,-Math.sin(a))*.055,.72,.72);scene.background.setHSL(.56,.24,.19+daylight*.43);scene.fog.color.copy(scene.background);stars.visible=daylight<.12;stars.material.opacity=THREE.MathUtils.clamp((.12-daylight)*5,0,.8);moon.visible=daylight<.35;clockLabel.textContent=String(Math.floor(state.time)).padStart(2,'0')+':'+String(Math.floor((state.time%1)*60)).padStart(2,'0')}
const clock=new THREE.Clock();let frames=0,fpsTime=0,slowWindows=0,fastWindows=0,qualityScale=1,radarElapsed=0;
function animate(){requestAnimationFrame(animate);if(flightPanel.classList.contains('open')||surfacePanel.classList.contains('open'))return;const dt=Math.min(clock.getDelta(),.04);frames++;fpsTime+=dt;if(fpsTime>=1){const measuredFps=Math.round(frames/fpsTime);fpsLabel.textContent=measuredFps+' FPS';if(isTouch){if(measuredFps<27){slowWindows++;fastWindows=0}else if(measuredFps>48){fastWindows++;slowWindows=0}else{slowWindows=0;fastWindows=0}if(slowWindows>=3&&qualityScale>.72){qualityScale=Math.max(.72,qualityScale-.1);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35)*qualityScale);renderer.setSize(innerWidth,innerHeight,false);slowWindows=0}else if(fastWindows>=9&&qualityScale<1){qualityScale=Math.min(1,qualityScale+.05);renderer.setPixelRatio(Math.min(devicePixelRatio,1.35)*qualityScale);renderer.setSize(innerWidth,innerHeight,false);fastWindows=0}}frames=0;fpsTime=0}
if(!state.paused)state.time=(state.time+dt*.025)%24;updateSun();waterTime+=dt;if(waterMat.userData.shader)waterMat.userData.shader.uniforms.uRiverTime.value=waterTime;cloudGroup.position.x=(cloudGroup.position.x+dt*1.7)%900;
if(rain.visible){const p=rainGeo.attributes.position;for(let i=0;i<rainCount;i++){let y=p.getY(i)-dt*115;if(y<0){y=180+Math.random()*65;p.setX(i,(Math.random()-.5)*850)}p.setY(i,y);p.setZ(i,p.getZ(i)+dt*9)}p.needsUpdate=true}
let mx=state.moveX,mz=state.moveZ;if(!isTouch){mx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);mz=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)}
const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len}radarElapsed+=dt;if(radarElapsed>.15){drawRadar();radarElapsed=0}const forwardX=Math.sin(state.yaw),forwardZ=Math.cos(state.yaw),rightX=Math.cos(state.yaw),rightZ=-Math.sin(state.yaw);const speed=24;
const moveDX=(forwardX*(-mz)+rightX*mx)*speed*dt,moveDZ=(forwardZ*(-mz)+rightZ*mx)*speed*dt;
const nextX=THREE.MathUtils.clamp(state.x+moveDX,-HALF+20,HALF-20),nextZ=THREE.MathUtils.clamp(state.z+moveDZ,-HALF+20,HALF-20);
// Axis-separated resolution allows the player to slide naturally along trees, rocks and structures.
if(!blockedAt(nextX,state.z))state.x=nextX;
if(!blockedAt(state.x,nextZ))state.z=nextZ;
const ground=heightAt(state.x,state.z);state.vY-=28*dt;state.y+=state.vY*dt;if(state.y<=ground){state.y=ground;state.vY=0;state.grounded=true}
player.position.set(state.x,state.y,state.z);if(len>.05)player.rotation.y=Math.atan2(-forwardX*(-mz)-rightX*mx,-(forwardZ*(-mz)-rightZ*mx));
// Discovery range, landmark animation and nearby wildlife update.
let nearest=null,nearestDistance=Infinity;for(const item of discoveryMarkers){const d=Math.hypot(item.data.x-state.x,item.data.z-state.z);item.marker.position.y=heightAt(item.data.x,item.data.z)+19+Math.sin(clock.elapsedTime*1.5+item.data.x)*1.4;item.marker.rotation.y=clock.elapsedTime*.55;item.core.rotation.x=clock.elapsedTime*.8;item.core.rotation.y=clock.elapsedTime*1.1;item.marker.visible=!item.found;if(!item.found&&d<nearestDistance){nearest=item;nearestDistance=d}}
if(nearest&&nearestDistance<34){nearbyDiscovery=nearest;document.querySelector('#discovery-name').textContent=nearest.data.name;discoveryPrompt.classList.add('visible')}else{nearbyDiscovery=null;discoveryPrompt.classList.remove('visible')}
for(const deer of deerUnits){const t=clock.elapsedTime*.12+deer.phase;const dx=deer.x+Math.sin(t)*24,dz=deer.z+Math.cos(t*.8)*16;deer.group.position.set(dx,heightAt(dx,dz),dz);deer.group.rotation.y=Math.atan2(Math.cos(t)*24,-Math.sin(t*.8)*13)}
const target=new THREE.Vector3(state.x,state.y+4.3,state.z);const dist=19;const cp=Math.cos(state.pitch);camera.position.set(state.x+Math.sin(state.yaw)*dist*cp,state.y+9+Math.sin(state.pitch)*dist,state.z+Math.cos(state.yaw)*dist*cp);camera.lookAt(target);
const camOffset=camera.position.clone().sub(target);const rayOrigin=target.clone();const rayDir=camOffset.normalize();const probe=new THREE.Raycaster(rayOrigin,rayDir,0,dist);const hit=probe.intersectObject(terrain,false)[0];if(hit&&hit.distance<dist){camera.position.copy(hit.point).addScaledVector(rayDir,-1.2)}
renderer.render(scene,camera)}
animate();setTimeout(()=>loading.classList.add('done'),900);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,isTouch?1.35:1.8));renderer.setSize(innerWidth,innerHeight,false)});
