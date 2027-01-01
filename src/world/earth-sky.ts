import * as THREE from 'three';

export function createEarthSkyDome(radius = 620): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenithColor: { value: new THREE.Color(0x183d60) },
      horizonColor: { value: new THREE.Color(0x9bc2d1) },
      lowerSkyColor: { value: new THREE.Color(0x526f77) },
      sunDirection: { value: new THREE.Vector3(-90, 125, 70).normalize() },
      sunColor: { value: new THREE.Color(0xffdfad) },
      weatherTime: { value: 0 },
      cloudCoverage: { value: 0.48 }
    },
    vertexShader: `
      varying vec3 vSkyDirection;
      void main() {
        vSkyDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 zenithColor;
      uniform vec3 horizonColor;
      uniform vec3 lowerSkyColor;
      uniform vec3 sunDirection;
      uniform vec3 sunColor;
      uniform float weatherTime;
      uniform float cloudCoverage;
      varying vec3 vSkyDirection;
      float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cloudNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float elevation = normalize(vSkyDirection).y;
        float horizon = smoothstep(-0.18, 0.34, elevation);
        vec3 sky = mix(lowerSkyColor, horizonColor, smoothstep(-0.24, 0.06, elevation));
        sky = mix(sky, zenithColor, pow(horizon, 1.25));
        float sunDot = max(dot(normalize(vSkyDirection), normalize(sunDirection)), 0.0);
        float disc = pow(sunDot, 420.0);
        float halo = pow(sunDot, 18.0) * 0.24;
        sky += sunColor * (disc * 2.1 + halo);
        vec3 direction = normalize(vSkyDirection);
        vec2 cloudUv = direction.xz / max(0.22, direction.y + 0.72);
        float broadClouds = cloudNoise(cloudUv * 3.2 + vec2(weatherTime * 0.004, weatherTime * 0.0015));
        float fineClouds = cloudNoise(cloudUv * 8.5 - vec2(weatherTime * 0.002, weatherTime * 0.003));
        float cloudField = broadClouds * 0.72 + fineClouds * 0.28;
        float cloudMask = smoothstep(0.62 - cloudCoverage * 0.32, 0.84 - cloudCoverage * 0.22, cloudField) * smoothstep(-0.08, 0.18, elevation);
        vec3 cloudColor = mix(vec3(0.34, 0.40, 0.43), vec3(0.91, 0.94, 0.92), smoothstep(0.45, 0.8, elevation));
        sky = mix(sky, cloudColor, cloudMask * 0.78);
        sky = mix(sky, sky * vec3(0.88, 0.92, 0.96), clamp(cloudCoverage * 0.12, 0.0, 0.12));
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), material);
  dome.name = 'EARTH ATMOSPHERIC SKY DOME';
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  return dome;
}


/** Drives the low-cost procedural cloud deck in the existing sky draw call. */
export function updateEarthWeather(sky: THREE.Mesh, elapsedSeconds: number, coverage = 0.48): void {
  if (!(sky.material instanceof THREE.ShaderMaterial)) return;
  const time = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const amount = Number.isFinite(coverage) ? THREE.MathUtils.clamp(coverage, 0, 1) : 0.48;
  sky.material.uniforms.weatherTime.value = time;
  sky.material.uniforms.cloudCoverage.value = amount;
}
