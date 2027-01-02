import * as THREE from 'three';

export class MobileControls {
  move = new THREE.Vector2();
  yaw = 0;
  pitch = -0.16;
  private joy = document.querySelector<HTMLElement>('#joystick')!;
  private knob = this.joy.querySelector<HTMLElement>('.stick')!;
  private joyId: number | null = null;
  private lookId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private keys = new Set<string>();
  private jumpHeld = false;

  constructor() {
    const jumpButton = document.querySelector<HTMLElement>('#jump-button');
    jumpButton?.addEventListener('pointerdown', event => { event.preventDefault(); jumpButton.setPointerCapture(event.pointerId); this.jumpHeld = true; });
    const releaseJump = () => { this.jumpHeld = false; };
    jumpButton?.addEventListener('pointerup', releaseJump);
    jumpButton?.addEventListener('pointercancel', releaseJump);
    jumpButton?.addEventListener('lostpointercapture', releaseJump);
    this.joy.addEventListener('pointerdown', event => {
      this.joyId = event.pointerId;
      this.joy.setPointerCapture(event.pointerId);
      this.updateJoy(event);
    });
    this.joy.addEventListener('pointermove', event => {
      if (event.pointerId === this.joyId) this.updateJoy(event);
    });
    const end = (event: PointerEvent) => {
      if (event.pointerId === this.joyId) {
        this.joyId = null;
        this.move.set(0, 0);
        this.knob.style.transform = 'translate(0,0)';
      }
    };
    this.joy.addEventListener('pointerup', end);
    this.joy.addEventListener('pointercancel', end);
    window.addEventListener('pointerdown', event => {
      const target = event.target as HTMLElement;
      if (event.clientX > innerWidth * 0.42 && !target.closest('#joystick, #jump-button, .nav, .panel, .flight-controls, .surface-action')) {
        this.lookId = event.pointerId;
        this.lastX = event.clientX;
        this.lastY = event.clientY;
      }
    });
    window.addEventListener('pointermove', event => {
      if (event.pointerId !== this.lookId) return;
      this.yaw -= (event.clientX - this.lastX) * 0.004;
      this.pitch = THREE.MathUtils.clamp(this.pitch - (event.clientY - this.lastY) * 0.003, -0.9, 0.35);
      this.lastX = event.clientX;
      this.lastY = event.clientY;
    });
    const stop = (event: PointerEvent) => { if (event.pointerId === this.lookId) this.lookId = null; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', event => this.keys.add(event.key.toLowerCase()));
    window.addEventListener('keyup', event => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.jumpHeld = false; this.lookId = null; this.joyId = null; this.move.set(0, 0); this.knob.style.transform = 'translate(0,0)'; });
  }

  private updateJoy(event: PointerEvent) {
    const rect = this.joy.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(dx, dy);
    const scale = length > 34 ? 34 / length : 1;
    this.move.set(dx * scale / 34, -dy * scale / 34);
    this.knob.style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
  }

  getMovement() {
    return new THREE.Vector2(
      this.move.x + (this.keys.has('d') ? 1 : 0) - (this.keys.has('a') ? 1 : 0),
      this.move.y + (this.keys.has('w') ? 1 : 0) - (this.keys.has('s') ? 1 : 0)
    ).clampLength(0, 1);
  }

  get boosting() { return this.keys.has('shift'); }
  get braking() { return this.keys.has(' '); }
  get jumpPressed() { return this.jumpHeld || this.keys.has('j') || this.keys.has(' '); }
}
