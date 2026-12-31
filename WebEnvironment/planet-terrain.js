const hash=(x,z,seed)=>{const n=Math.sin(x*127.1+z*311.7+seed*74.7)*43758.5453;return n-Math.floor(n)};
const smooth=t=>t*t*(3-2*t);
const noise=(x,z,seed)=>{const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz),a=hash(ix,iz,seed),b=hash(ix+1,iz,seed),c=hash(ix,iz+1,seed),d=hash(ix+1,iz+1,seed);return (a+(b-a)*fx)*(1-fz)+(c+(d-c)*fx)*fz;};
export function planetTerrainHeight(x,z,seed){
  if(![x,z,seed].every(Number.isFinite))throw new TypeError('Terrain coordinates and seed must be finite numbers');
  let value=0,amp=.58,freq=.004;
  for(let i=0;i<5;i++){value+=noise(x*freq,z*freq,seed+i*17)*2*amp-amp;freq*=2.05;amp*=.48}
  return value*42+Math.max(0,noise(x*.0015,z*.0015,seed+77))**2*24;
}
