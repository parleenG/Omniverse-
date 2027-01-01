import * as THREE from 'three';

export function createEarthSkyDome(radius = 620): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      zenithColor: { value: new THREE.Color(0x183d60) },
      horizonColor: { value: new THREE.Color(0x9bc2d1) },
      lowerSkyColor: { value: new THREE.Color(0x526f77) },
      sunDirection: { value: new THREE.Vector3(-90, 125, 70).normalize() },
      sunColor: { value: new THREE.Color(0xffdfad) }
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
      varying vec3 vSkyDirection;
      void main() {
        float elevation = normalize(vSkyDirection).y;
        float horizon = smoothstep(-0.18, 0.34, elevation);
        vec3 sky = mix(lowerSkyColor, horizonColor, smoothstep(-0.24, 0.06, elevation));
        sky = mix(sky, zenithColor, pow(horizon, 1.25));
        float sunDot = max(dot(normalize(vSkyDirection), normalize(sunDirection)), 0.0);
        float disc = pow(sunDot, 420.0);
        float halo = pow(sunDot, 18.0) * 0.24;
        sky += sunColor * (disc * 2.1 + halo);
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
