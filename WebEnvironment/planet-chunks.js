import * as THREE from 'three';
import { planetTerrainHeight } from './planet-terrain.js';

const palettes={Terrestrial:0x557d50,Ocean:0x397f87,Desert:0xb18c60,Ice:0xb8d0d7,Forest:0x426b48,Volcanic:0x76554d,'Super-Earth':0x777e9c};
const hash=(x,z,seed)=>{const n=Math.sin(x*127.1+z*311.7+seed*74.7)*43758.5453;return n-Math.floor(n)};
export function planetChunkCoordinates(x,z,chunkSize=260){
  if(![x,z,chunkSize].every(Number.isFinite)||chunkSize<=0)throw new TypeError('Chunk coordinates and size must be finite; size must be positive');
  return {x:Math.floor(x/chunkSize),z:Math.floor(z/chunkSize)};
}
export function createPlanetChunkStreamer(scene,seed,kind,collisionGrid,{isTouch=false,chunkSize=260,radius=isTouch?1:2}={}){
  const loaded=new Map(),segments=isTouch?18:24,treeCount=isTouch?5:12,rockCount=isTouch?5:10;
  const base=new THREE.Color(palettes[kind]||0x647a70),rockColor=new THREE.Color(0x77786f),snowColor=new THREE.Color(0xe1e9e7);
  let centerKey='',playerX=0,playerZ=0;
  const key=(cx,cz)=>cx+','+cz;
  const disposeGroup=group=>{scene.remove(group);group.traverse(object=>{object.geometry?.dispose();if(Array.isArray(object.material))object.material.forEach(material=>material.dispose());else object.material?.dispose()})};
  const build=(cx,cz)=>{
    const group=new THREE.Group();group.position.set(cx*chunkSize,0,cz*chunkSize);
    const geometry=new THREE.PlaneGeometry(chunkSize,chunkSize,segments,segments);geometry.rotateX(-Math.PI/2);
    const position=geometry.attributes.position,colors=[];
    for(let i=0;i<position.count;i++){const lx=position.getX(i),lz=position.getZ(i),wx=cx*chunkSize+lx,wz=cz*chunkSize+lz,h=planetTerrainHeight(wx,wz,seed);position.setY(i,h);const color=base.clone();if(h>38)color.lerp(snowColor,.72);else if(h>23)color.lerp(rockColor,.48);else if(hash(Math.floor(wx/12),Math.floor(wz/12),seed+11)<.2)color.lerp(rockColor,.16);colors.push(color.r,color.g,color.b)}
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    const terrain=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}));terrain.receiveShadow=true;group.add(terrain);
    const obstacles=[];
    const trunkGeo=new THREE.CylinderGeometry(.65,1,8,6),crownGeo=new THREE.ConeGeometry(5.1,13,7);
    const trunkMat=new THREE.MeshStandardMaterial({color:0x554333,roughness:1}),crownMat=new THREE.MeshStandardMaterial({color:kind==='Ice'?0x82979b:kind==='Desert'?0x85714e:0x315b3e,roughness:1});
    const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,treeCount),crowns=new THREE.InstancedMesh(crownGeo,crownMat,treeCount),dummy=new THREE.Object3D();let trees=0;
    for(let i=0;i<treeCount*4&&trees<treeCount&&!['Desert','Ice','Volcanic','Ocean'].includes(kind);i++){
      const lx=(hash(i,cx*31+cz,seed+3)-.5)*chunkSize,lz=(hash(cx*31+cz,i,seed+9)-.5)*chunkSize,wx=cx*chunkSize+lx,wz=cz*chunkSize+lz,h=planetTerrainHeight(wx,wz,seed);
      if(h>32||Math.hypot(wx,wz)<32||Math.hypot(wx-playerX,wz-playerZ)<36||hash(i,seed,seed+13)<.22)continue;
      const scale=.65+hash(i,4,seed+cx*7+cz)*.75;
      dummy.position.set(lx,h+4*scale,lz);dummy.rotation.y=hash(i,8,seed+cz)*Math.PI*2;dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(trees,dummy.matrix);
      dummy.position.y=h+10*scale;dummy.scale.set(1.15*scale,1.1*scale,1.15*scale);dummy.updateMatrix();crowns.setMatrixAt(trees,dummy.matrix);obstacles.push({x:wx,z:wz,radius:3.2*scale});trees++;
    }
    trunks.count=crowns.count=trees;group.add(trunks,crowns);
    const rockGeometry=new THREE.DodecahedronGeometry(1,1),rockMaterial=new THREE.MeshStandardMaterial({color:0x77766d,roughness:1}),rocks=new THREE.InstancedMesh(rockGeometry,rockMaterial,rockCount);let rocksPlaced=0;
    for(let i=0;i<rockCount*3&&rocksPlaced<rockCount;i++){
      const lx=(hash(i,cz*17+cx,seed+22)-.5)*chunkSize,lz=(hash(cz*17+cx,i,seed+31)-.5)*chunkSize,wx=cx*chunkSize+lx,wz=cz*chunkSize+lz,h=planetTerrainHeight(wx,wz,seed),scale=.8+hash(i,7,seed+cx+cz)*2.2;
      if(Math.hypot(wx-playerX,wz-playerZ)<28)continue;
      dummy.position.set(lx,h+scale*.35,lz);dummy.scale.set(scale,scale*.65,scale*.8);dummy.rotation.set(hash(i,3,seed),hash(i,5,seed)*6,0);dummy.updateMatrix();rocks.setMatrixAt(rocksPlaced,dummy.matrix);obstacles.push({x:wx,z:wz,radius:Math.max(2,scale*.75)});rocksPlaced++;
    }
    rocks.count=rocksPlaced;group.add(rocks);scene.add(group);loaded.set(key(cx,cz),{group,obstacles});
  };
  const update=(x,z)=>{
    playerX=x;playerZ=z;
    const center=planetChunkCoordinates(x,z,chunkSize),nextKey=key(center.x,center.z);if(nextKey===centerKey)return false;centerKey=nextKey;
    const desired=new Set();
    for(let ox=-radius;ox<=radius;ox++)for(let oz=-radius;oz<=radius;oz++){const cx=center.x+ox,cz=center.z+oz,k=key(cx,cz);desired.add(k);if(!loaded.has(k))build(cx,cz)}
    let changed=false;for(const [k,chunk] of loaded){if(!desired.has(k)){disposeGroup(chunk.group);loaded.delete(k);changed=true}}
    if(changed||loaded.size){collisionGrid.clear();for(const chunk of loaded.values())for(const obstacle of chunk.obstacles)collisionGrid.add(obstacle.x,obstacle.z,obstacle.radius)}
    return true;
  };
  const dispose=()=>{for(const chunk of loaded.values())disposeGroup(chunk.group);loaded.clear();collisionGrid.clear();centerKey=''};
  return {update,dispose,getLoadedChunkCount:()=>loaded.size};
}
