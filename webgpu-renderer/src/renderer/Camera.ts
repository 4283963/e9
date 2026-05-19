import { mat4, vec3 } from 'gl-matrix';

export class Camera {
  private position: vec3;
  private target: vec3;
  private up: vec3;
  private fov: number;
  private aspect: number;
  private near: number;
  private far: number;

  private yaw: number = 0;
  private pitch: number = 0.3;
  private distance: number = 400;

  private isDragging: boolean = false;
  private lastX: number = 0;
  private lastY: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.position = vec3.fromValues(0, -400, 200);
    this.target = vec3.fromValues(0, 0, 0);
    this.up = vec3.fromValues(0, 0, 1);
    this.fov = Math.PI / 4;
    this.aspect = canvas.width / canvas.height;
    this.near = 0.1;
    this.far = 2000;

    this.setupEventListeners(canvas);
  }

  private setupEventListeners(canvas: HTMLCanvasElement): void {
    canvas.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    canvas.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    canvas.addEventListener('mouseleave', () => {
      this.isDragging = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;

      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;

      this.yaw += dx * 0.005;
      this.pitch += dy * 0.005;
      this.pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.pitch));

      this.updatePosition();

      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.distance += e.deltaY * 0.5;
      this.distance = Math.max(50, Math.min(1000, this.distance));
      this.updatePosition();
    }, { passive: false });
  }

  private updatePosition(): void {
    const x = this.distance * Math.sin(this.yaw) * Math.cos(this.pitch);
    const y = this.distance * Math.cos(this.yaw) * Math.cos(this.pitch);
    const z = this.distance * Math.sin(this.pitch);

    vec3.set(this.position, x, y, z);
  }

  setPosition(x: number, y: number, z: number): void {
    vec3.set(this.position, x, y, z);
  }

  setTarget(x: number, y: number, z: number): void {
    vec3.set(this.target, x, y, z);
  }

  updateAspectRatio(aspect: number): void {
    this.aspect = aspect;
  }

  getViewProjection(): mat4 {
    const view = mat4.lookAt(mat4.create(), this.position, this.target, this.up);
    const projection = mat4.perspective(mat4.create(), this.fov, this.aspect, this.near, this.far);

    const vp = mat4.create();
    mat4.multiply(vp, projection, view);

    return vp;
  }

  getPosition(): vec3 {
    return this.position;
  }

  getTarget(): vec3 {
    return this.target;
  }
}
