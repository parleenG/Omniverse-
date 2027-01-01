import type { EarthQualityProfile } from './earth-quality';
import * as THREE from 'three';
import { applyPolyHavenForestGround } from './photoreal-ground.ts';
const fract=(n:number)=>n-Math.floor(n);function hash(x:number,z:number){return fract(Math.sin(x*127.1+z*311.7)*43758.5453)}function noise(x:number,z:number){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz),hash(ix+1,iz),u),THREE.MathUtils.lerp(hash(ix,iz+1),hash(ix+1,iz+1),u),v)*2-1}
export function heightAt(x:number,z:number){const broad=noise(x*.012,z*.012)*13,ridge=Math.pow(1-Math.abs(noise(x*.035+20,z*.035-8)),2)*10,detail=noise(x*.11,z*.11)*1.8,valley=Math.max(0,1-Math.abs(x+z*.22)/34);return broad+ridge+detail-valley*5}

/** Returns a deterministic grass/dryland/rock/alpine vertex tint from local elevation and slope. */
export function earthTerrainColorAt(height:number,slope:number):THREE.Color{
  const grass=new THREE.Color(0x456b42),dryGrass=new THREE.Color(0x8a8056),rock=new THREE.Color(0x77776c),alpine=new THREE.Color(0xb9c6c4);
  const dry=THREE.MathUtils.smoothstep(height,5,20)*.55;
  const high=THREE.MathUtils.smoothstep(height,20,34);
  return grass.lerp(dryGrass,dry).lerp(rock,THREE.MathUtils.clamp(slope*.9,0,.88)).lerp(alpine,high*.82);
}

/** Creates the shared Earth ground material with a bounded procedural cloud-shadow cue. */
export function createEarthTerrainMaterial(texture:THREE.Texture,normalMap:THREE.Texture):THREE.MeshStandardMaterial{
  const material=new THREE.MeshStandardMaterial({map:texture,normalMap,normalScale:new THREE.Vector2(.42,.42),vertexColors:true,roughness:.88});
  material.userData.cloudShadowTime=0;
  material.onBeforeCompile=(shader)=>{
    shader.uniforms.uEarthCloudTime={value:material.userData.cloudShadowTime as number};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\\nvarying vec2 vEarthWorldXZ;\\nvarying float vEarthRockBlend;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\\nvEarthWorldXZ=(modelMatrix*vec4(transformed,1.0)).xz;\\nvec3 earthWorldNormal=normalize(mat3(modelMatrix)*normal);\\nvEarthRockBlend=smoothstep(0.28,0.78,1.0-abs(earthWorldNormal.y));');
    const fallbackRock = new THREE.DataTexture(new Uint8Array([118, 116, 108, 255]), 1, 1, THREE.RGBAFormat);
    fallbackRock.colorSpace = THREE.SRGBColorSpace;
    fallbackRock.needsUpdate = true;
    const fallbackRoughness = new THREE.DataTexture(new Uint8Array([232, 232, 232, 255]), 1, 1, THREE.RGBAFormat);
    fallbackRoughness.needsUpdate = true;
    shader.uniforms.uEarthRockMap = { value: (material.userData.earthRockAlbedo as THREE.Texture | undefined) ?? fallbackRock };
    shader.uniforms.uEarthRockRoughnessMap = { value: (material.userData.earthRockRoughness as THREE.Texture | undefined) ?? fallbackRoughness };
    material.userData.earthRockAlbedoUniform = shader.uniforms.uEarthRockMap;
    material.userData.earthRockRoughnessUniform = shader.uniforms.uEarthRockRoughnessMap;
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\\nuniform float uEarthCloudTime;\\nuniform sampler2D uEarthRockMap;\\nuniform sampler2D uEarthRockRoughnessMap;\\nvarying vec2 vEarthWorldXZ;\\nvarying float vEarthRockBlend;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 earthRockUv=vEarthWorldXZ*0.35;
      vec4 earthRockSample=texture2D(uEarthRockMap,earthRockUv);
      diffuseColor.rgb=mix(diffuseColor.rgb,earthRockSample.rgb,vEarthRockBlend*.92);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float earthRockRoughness=texture2D(uEarthRockRoughnessMap,vEarthWorldXZ*0.35).r;
      roughnessFactor=mix(roughnessFactor,earthRockRoughness,vEarthRockBlend*.92);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float cloudShadowPattern=sin(vEarthWorldXZ.x*.013+sin(vEarthWorldXZ.y*.021+uEarthCloudTime*.012))*cos(vEarthWorldXZ.y*.018+sin(vEarthWorldXZ.x*.009-uEarthCloudTime*.008));
      float cloudShadowMask=smoothstep(-.18,.58,cloudShadowPattern);
      diffuseColor.rgb*=1.0-cloudShadowMask*.105;`);
    material.userData.cloudShadowUniform=shader.uniforms.uEarthCloudTime;
  };
  return material;
}
function groundTexture(anisotropy=4){
  const size=512,c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d')!,img=ctx.createImageData(size,size);
  const grass=new THREE.Color(0x456b42),dryGrass=new THREE.Color(0x8a8056),soil=new THREE.Color(0x62513b),stone=new THREE.Color(0x77776c),color=new THREE.Color();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const broad=noise(x*.012,y*.012)*.5+.5,medium=noise(x*.045,y*.045)*.5+.5,fine=noise(x*.17,y*.17)*.5+.5;
    const ridge=Math.pow(Math.max(0,Math.abs(noise(x*.026+17,y*.026-9))-.52)*2.1,1.4);
    color.copy(grass).lerp(dryGrass,THREE.MathUtils.clamp((broad-.48)*1.35,0,.62));
    color.lerp(soil,THREE.MathUtils.clamp((medium-.58)*.85,0,.42));
    color.lerp(stone,THREE.MathUtils.clamp(ridge*.56,0,.58));
    color.multiplyScalar(.82+fine*.28);
    const i=(y*size+x)*4;
    img.data[i]=Math.round(color.r*255);img.data[i+1]=Math.round(color.g*255);img.data[i+2]=Math.round(color.b*255);img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1.25,1.25);texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.anisotropy=anisotropy;return texture;
}
function groundNormalTexture(anisotropy=4){
  const size=256,c=document.createElement('canvas');c.width=c.height=size;
  const ctx=c.getContext('2d')!,img=ctx.createImageData(size,size);
  const height=(x:number,y:number)=>noise(x*.035,y*.035)*.52+noise(x*.11,y*.11)*.3+noise(x*.31,y*.31)*.18;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const nx=(height(x-1,y)-height(x+1,y))*2.2,ny=(height(x,y-1)-height(x,y+1))*2.2,len=Math.sqrt(nx*nx+ny*ny+1),i=(y*size+x)*4;
    img.data[i]=Math.round((nx/len*.5+.5)*255);img.data[i+1]=Math.round((ny/len*.5+.5)*255);img.data[i+2]=Math.round((1/len*.5+.5)*255);img.data[i+3]=255;
  }
  ctx.putImageData(img,0,0);
  const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(5,5);texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.anisotropy=anisotropy;return texture;
}
export function createTerrain(scene:THREE.Group,quality?:EarthQualityProfile){
  const worldSize=420,tilesPerAxis=4,tileSize=worldSize/tilesPerAxis,segments=quality?.terrainSegments??55;
  const texture=groundTexture(quality?.anisotropy??4);
  const normalMap=groundNormalTexture(quality?.anisotropy??4);
  const material=createEarthTerrainMaterial(texture,normalMap);
  void applyPolyHavenForestGround(material,quality?.anisotropy??2);
  const terrain=new THREE.Group();terrain.name='EARTH TERRAIN CULLING CELLS';
  // Split the frontier into bounded cells so the renderer can frustum-cull terrain
  // outside the third-person camera view instead of submitting one world-sized mesh.
  for(let row=0;row<tilesPerAxis;row++)for(let column=0;column<tilesPerAxis;column++){
    const centerX=-worldSize/2+tileSize*(column+.5),centerZ=-worldSize/2+tileSize*(row+.5);
    const geo=new THREE.PlaneGeometry(tileSize,tileSize,segments,segments);geo.rotateX(-Math.PI/2);
    const p=geo.attributes.position as THREE.BufferAttribute,colors:number[]=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+centerX,z=p.getZ(i)+centerZ,h=heightAt(x,z);
      const slope=Math.min(1,Math.hypot(heightAt(x+1,z)-heightAt(x-1,z),heightAt(x,z+1)-heightAt(x,z-1))*.16);
      const c=earthTerrainColorAt(h,slope);
      p.setY(i,h);colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,material);mesh.position.set(centerX,0,centerZ);mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.name='Frontier terrain cell '+row+'-'+column;terrain.add(mesh);
  }
  scene.add(terrain);return terrain;
}
/** Advances the subtle procedural cloud-shadow breakup on the shared terrain material. */
export function updateEarthCloudShadows(terrain:THREE.Group,elapsedSeconds:number):void{
  const first=terrain.children[0];
  if(!(first instanceof THREE.Mesh) || !(first.material instanceof THREE.MeshStandardMaterial))return;
  const time=Number.isFinite(elapsedSeconds)?Math.max(0,elapsedSeconds):0;
  first.material.userData.cloudShadowTime=time;
  const uniform=first.material.userData.cloudShadowUniform as {value:number}|undefined;
  if(uniform)uniform.value=time;
  const reflection = water.userData.reflectionCapture as EarthWaterReflectionState | undefined;
  if (reflection && renderer && scene) {
    reflection.frame += 1;
    if (reflection.frame >= reflection.intervalFrames) {
      reflection.frame = 0;
      const wasVisible = water.visible;
      water.visible = false;
      try {
        reflection.camera.position.copy(water.getWorldPosition(new THREE.Vector3()));
        reflection.camera.position.y += 0.18;
        reflection.camera.update(renderer, scene);
      } finally {
        water.visible = wasVisible;
      }
    }
  }
}

export function createWater(scene:THREE.Group){
  const size=128,pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*Math.PI*2,v=y/size*Math.PI*2;
    const nx=Math.sin(u*3+Math.sin(v*2)*.7)*.22+Math.cos(v*5)*.08;
    const ny=Math.cos(v*4+Math.sin(u*2)*.6)*.2+Math.sin(u*6)*.07;
    const length=Math.sqrt(nx*nx+ny*ny+1),i=(y*size+x)*4;
    pixels[i]=Math.round((nx/length*.5+.5)*255);pixels[i+1]=Math.round((ny/length*.5+.5)*255);pixels[i+2]=Math.round((1/length*.5+.5)*255);pixels[i+3]=255;
  }
  const normalMap=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;normalMap.repeat.set(5,3);normalMap.generateMipmaps=true;normalMap.minFilter=THREE.LinearMipmapLinearFilter;normalMap.needsUpdate=true;
  const geo=new THREE.PlaneGeometry(300,90,128,48);geo.rotateX(-Math.PI/2);
  const positions=geo.attributes.position as THREE.BufferAttribute;
  const uv=geo.attributes.uv as THREE.BufferAttribute;
  const shallow=new THREE.Color(0x78b7ae),deep=new THREE.Color(0x164c68),vertexColor=new THREE.Color(),colors:number[]=[];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i),u=uv.getX(i),v=uv.getY(i);
    positions.setY(i,Math.sin(x*.055+z*.031)*.045+Math.cos(z*.09-x*.018)*.025);
    const edgeDistance=Math.min(u,1-u,v,1-v);
    const shelf=1-THREE.MathUtils.smoothstep(edgeDistance,.018,.22);
    vertexColor.copy(deep).lerp(shallow,shelf*.92);
    colors.push(vertexColor.r,vertexColor.g,vertexColor.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const material=new THREE.MeshPhysicalMaterial({
    color:0xffffff,vertexColors:true,metalness:.08,roughness:.14,normalMap,normalScale:new THREE.Vector2(.32,.32),
    transparent:true,opacity:.9,clearcoat:1,clearcoatRoughness:.07,ior:1.333,reflectivity:.86
  });
  material.userData.waterTime=0;
  material.onBeforeCompile=(shader)=>{
    shader.uniforms.uWaterTime={value:material.userData.waterTime as number};
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\\nuniform float uWaterTime;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float shoreEdge=min(min(vUv.x,1.0-vUv.x),min(vUv.y,1.0-vUv.y));
      float shoreNoise=sin(vUv.x*190.0+uWaterTime*.7)*sin(vUv.y*145.0-uWaterTime*.5);
      float shoreFoam=(1.0-smoothstep(.006,.032,shoreEdge))*smoothstep(-.2,.5,shoreNoise);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.86,.82),shoreFoam*.42);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`float waterFresnel=pow(1.0-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.0,1.0),5.0);
      outgoingLight=mix(outgoingLight,vec3(.48,.68,.73),waterFresnel*.2);
      #include <output_fragment>`);
    material.userData.waterTimeUniform=shader.uniforms.uWaterTime;
  };
  const water=new THREE.Mesh(geo,material);water.position.set(8,1.25,-30);water.name='Frontier lake';water.receiveShadow=true;scene.add(water);
  enableEarthWaterReflections(water);
  return water;
}

type EarthWaterReflectionState = {
  camera: THREE.CubeCamera;
  target: THREE.WebGLCubeRenderTarget;
  intervalFrames: number;
  frame: number;
};

/** Creates a small, throttled local reflection probe; the HDRI remains the fallback between captures. */
export function enableEarthWaterReflections(
  water: THREE.Mesh,
  resolution = 64,
  intervalFrames = 90
): void {
  if (!(water.material instanceof THREE.MeshPhysicalMaterial)) return;
  const target = new THREE.WebGLCubeRenderTarget(Math.max(32, resolution), {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    colorSpace: THREE.SRGBColorSpace
  });
  const camera = new THREE.CubeCamera(0.1, 420, target);
  water.material.envMap = target.texture;
  water.material.envMapIntensity = 0.58;
  water.material.needsUpdate = true;
  water.userData.reflectionCapture = {
    camera,
    target,
    intervalFrames: Math.max(30, Math.floor(intervalFrames)),
    frame: 0
  } satisfies EarthWaterReflectionState;
}

/** Updates lake flow and refreshes a 64px local reflection probe at a mobile-safe interval. */
export function updateWater(
  water: THREE.Mesh,
  elapsedSeconds: number,
  renderer?: THREE.WebGLRenderer,
  scene?: THREE.Scene
): void {
  if (!(water.material instanceof THREE.MeshPhysicalMaterial) || !water.material.normalMap) return;
  const time = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  water.material.normalMap.offset.set((time * 0.006) % 1, (time * 0.0028) % 1);
  water.material.userData.waterTime=time;
  const uniform=water.material.userData.waterTimeUniform as {value:number}|undefined;
  if(uniform)uniform.value=time;
  const reflection = water.userData.reflectionCapture as EarthWaterReflectionState | undefined;
  if (reflection && renderer && scene) {
    reflection.frame += 1;
    if (reflection.frame >= reflection.intervalFrames) {
      reflection.frame = 0;
      const wasVisible = water.visible;
      water.visible = false;
      try {
        reflection.camera.position.copy(water.getWorldPosition(new THREE.Vector3()));
        reflection.camera.position.y += 0.18;
        reflection.camera.update(renderer, scene);
      } finally {
        water.visible = wasVisible;
      }
    }
  }
}
function createBroadleafCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    [0, 1.2, 0, 1.12, 1.42, 1.02],
    [-0.78, 0.82, 0.16, 0.82, 1.05, 0.82],
    [0.76, 0.92, -0.18, 0.86, 1.12, 0.84],
    [0.05, 2.02, -0.08, 0.68, 0.92, 0.7],
    [-0.34, 1.54, 0.62, 0.7, 0.82, 0.68]
  ].map(([x, y, z, sx, sy, sz]) => {
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    geometry.scale(sx, sy, sz);
    geometry.translate(x, y, z);
    return geometry;
  });
  const positions: number[] = [];
  const normals: number[] = [];
  for (const geometry of parts) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

function createBranchingTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.14, 0.26, 4.1, 7)
  ];
  const branches = [
    [-0.52, 2.15, 0.02, -0.72, 0.05],
    [0.48, 2.45, -0.12, 0.62, -0.08],
    [-0.12, 2.82, 0.45, -0.2, 0.68],
    [0.18, 1.92, -0.48, 0.25, -0.62]
  ];
  for (const [x, y, z, rz, rx] of branches) {
    const branch = new THREE.CylinderGeometry(0.045, 0.095, 1.65, 5);
    branch.rotateZ(rz);
    branch.rotateX(rx);
    branch.translate(x, y, z);
    parts.push(branch);
  }
  // Merge without importing an additional utility into the runtime path.
  const positions: number[] = [];
  const normals: number[] = [];
  for (const geometry of parts) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

export function createFoliage(scene:THREE.Group,quality?:EarthQualityProfile):THREE.Group{
  const instanceLimit=quality?.foliageInstances??420;
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'EARTH VEGETATION · FAR LOD';
  const trunkMaterial = new THREE.MeshStandardMaterial({color:0x594332,roughness:1});
  const trunk=new THREE.InstancedMesh(createBranchingTrunkGeometry(),trunkMaterial,instanceLimit);
  const foliageMaterial=new THREE.MeshStandardMaterial({color:0x315b43,roughness:.92});
  foliageMaterial.userData.windTime=0;
  foliageMaterial.onBeforeCompile=(shader)=>{
    shader.uniforms.uFoliageWindTime={value:foliageMaterial.userData.windTime as number};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uFoliageWindTime;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n#ifdef USE_INSTANCING\n  float foliagePhase = instanceMatrix[3].x * 0.035 + instanceMatrix[3].z * 0.027;\n#else\n  float foliagePhase = 0.0;\n#endif\n  float foliageSway = sin(uFoliageWindTime * 1.15 + foliagePhase + position.y * 0.32);\n  transformed.x += foliageSway * 0.045 * max(position.y, 0.0);\n  transformed.z += cos(uFoliageWindTime * 0.82 + foliagePhase) * 0.018 * max(position.y, 0.0);`);
    foliageMaterial.userData.windUniform=shader.uniforms.uFoliageWindTime;
  };
  const leaf=new THREE.InstancedMesh(createBroadleafCanopyGeometry(),foliageMaterial,instanceLimit),o=new THREE.Object3D();
  const candidates:Array<{x:number;z:number;h:number;priority:number}>=[];
  for(let x=-190;x<190;x+=9)for(let z=-190;z<190;z+=9){
    const px=x+(hash(x,z)-.5)*7,pz=z+(hash(z,x)-.5)*7,h=heightAt(px,pz);
    if(h<2||Math.abs(px+pz*.22)<30||hash(px,pz)<.28)continue;
    candidates.push({x:px,z:pz,h,priority:hash(px+19,pz-31)});
  }
  candidates.sort((a,b)=>a.priority-b.priority);
  let n=0;
  for(const candidate of candidates.slice(0,instanceLimit)){
    const {x:px,z:pz,h}=candidate;
    const scale=.65+hash(pz,px)*.9;
    o.position.set(px,h+2.05*scale,pz);o.scale.setScalar(scale);o.rotation.y=hash(px+3,pz)*Math.PI*2;o.updateMatrix();
    trunk.setMatrixAt(n,o.matrix);trunk.setColorAt(n,new THREE.Color().setHSL(.075+hash(px,pz)*.035,.28,.22+hash(pz,px)*.12));
    o.position.y=h+3.05*scale;o.updateMatrix();leaf.setMatrixAt(n,o.matrix);
    leaf.setColorAt(n,new THREE.Color().setHSL(.27+hash(px+7,pz)*.1,.34+hash(pz,px+9)*.28,.2+hash(px,pz+11)*.2));n++;
  }
  trunk.count=leaf.count=n;trunk.castShadow=leaf.castShadow=true;
  trunk.name='Far LOD branching trunks';leaf.name='Far LOD clustered canopies';
  foliageGroup.add(trunk,leaf);scene.add(foliageGroup);return foliageGroup;
}

/** Updates shader uniforms for every vegetation LOD without per-tree CPU updates. */
export function updateFoliageWind(foliage:THREE.Object3D,elapsedSeconds:number):void{
  const time=Number.isFinite(elapsedSeconds)?Math.max(0,elapsedSeconds):0;
  foliage.traverse((object)=>{
    if(!(object instanceof THREE.InstancedMesh))return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    for(const material of materials){
      if(!(material instanceof THREE.MeshStandardMaterial))continue;
      material.userData.windTime=time;
      const uniform=material.userData.windUniform as {value:number}|undefined;
      if(uniform)uniform.value=time;
    }
  });
}

