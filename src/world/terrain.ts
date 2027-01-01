import * as THREE from 'three';
const fract=(n:number)=>n-Math.floor(n);function hash(x:number,z:number){return fract(Math.sin(x*127.1+z*311.7)*43758.5453)}function noise(x:number,z:number){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iz),hash(ix+1,iz),u),THREE.MathUtils.lerp(hash(ix,iz+1),hash(ix+1,iz+1),u),v)*2-1}
export function heightAt(x:number,z:number){const broad=noise(x*.012,z*.012)*13,ridge=Math.pow(1-Math.abs(noise(x*.035+20,z*.035-8)),2)*10,detail=noise(x*.11,z*.11)*1.8,valley=Math.max(0,1-Math.abs(x+z*.22)/34);return broad+ridge+detail-valley*5}
function groundTexture(){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!,img=ctx.createImageData(512,512);for(let y=0;y<512;y++)for(let x=0;x<512;x++){const n=hash(x*.7,y*.7),i=(y*512+x)*4,s=65+n*42;img.data[i]=s*.72;img.data[i+1]=s*1.08;img.data[i+2]=s*.68;img.data[i+3]=255}ctx.putImageData(img,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.colorSpace=THREE.SRGBColorSpace;return t}
export function createTerrain(scene:THREE.Group){
  const worldSize=420,tilesPerAxis=4,tileSize=worldSize/tilesPerAxis,segments=55;
  const texture=groundTexture();texture.repeat.set(1.25,1.25);
  const material=new THREE.MeshStandardMaterial({map:texture,vertexColors:true,roughness:.94});
  const terrain=new THREE.Group();terrain.name='EARTH TERRAIN STREAMING CELLS';
  // Split the frontier into bounded cells so the renderer can frustum-cull terrain
  // outside the third-person camera view instead of submitting one world-sized mesh.
  for(let row=0;row<tilesPerAxis;row++)for(let column=0;column<tilesPerAxis;column++){
    const centerX=-worldSize/2+tileSize*(column+.5),centerZ=-worldSize/2+tileSize*(row+.5);
    const geo=new THREE.PlaneGeometry(tileSize,tileSize,segments,segments);geo.rotateX(-Math.PI/2);
    const p=geo.attributes.position as THREE.BufferAttribute,colors:number[]=[];const c=new THREE.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+centerX,z=p.getZ(i)+centerZ,h=heightAt(x,z),a=THREE.MathUtils.clamp((h+3)/27,0,1);
      p.setY(i,h);c.setRGB(.19+a*.25,.29+a*.22,.17+a*.17);colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,material);mesh.position.set(centerX,0,centerZ);mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.name='Frontier terrain cell '+row+'-'+column;terrain.add(mesh);
  }
  scene.add(terrain);return terrain;
}
export function createWater(scene:THREE.Group){const geo=new THREE.PlaneGeometry(300,90);geo.rotateX(-Math.PI/2);const m=new THREE.MeshPhysicalMaterial({color:0x3d8990,metalness:.12,roughness:.19,transparent:true,opacity:.83,clearcoat:1,clearcoatRoughness:.12});const water=new THREE.Mesh(geo,m);water.position.set(8,1.25,-30);water.name='Frontier lake';scene.add(water)}
export function createFoliage(scene:THREE.Group){const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.25,3.2,6),new THREE.MeshStandardMaterial({color:0x594332,roughness:1}),420),leaf=new THREE.InstancedMesh(new THREE.ConeGeometry(1.45,5.2,7),new THREE.MeshStandardMaterial({color:0x315b43,roughness:.92}),420),o=new THREE.Object3D();let n=0;for(let x=-190;x<190&&n<420;x+=9)for(let z=-190;z<190&&n<420;z+=9){const px=x+(hash(x,z)-.5)*7,pz=z+(hash(z,x)-.5)*7,h=heightAt(px,pz);if(h<2||Math.abs(px+pz*.22)<30||hash(px,pz)<.28)continue;const s=.65+hash(pz,px)*.9;o.position.set(px,h+1.5*s,pz);o.scale.setScalar(s);o.rotation.y=hash(px+3,pz)*Math.PI*2;o.updateMatrix();trunk.setMatrixAt(n,o.matrix);o.position.y=h+4.1*s;o.updateMatrix();leaf.setMatrixAt(n,o.matrix);n++}trunk.count=leaf.count=n;trunk.castShadow=leaf.castShadow=true;scene.add(trunk,leaf)}
