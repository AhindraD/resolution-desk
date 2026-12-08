"use client";

import { useEffect, useRef } from "react";

import { createComparatorWebGL } from "./comparator-webgl";
import styles from "./settlement-comparator.module.css";

const WIDTH = 960;
const HEIGHT = 610;

function plate(ctx: CanvasRenderingContext2D, side: -1 | 1, gap: number, light: number) {
  const depth = side * 175;
  const near = side * gap * 90;
  const color = side < 0 ? "#a388ff" : "#ffb371";
  ctx.save();
  ctx.translate(528, 305 + near);
  ctx.rotate(-0.13);
  ctx.transform(1, 0, side * 0.27, 1, 0, 0);

  // The beveled face and its exposed inner edge share the collision axis.
  const face = new Path2D();
  face.moveTo(-316, 0);
  face.lineTo(310, 0);
  face.lineTo(357, depth * 0.34);
  face.lineTo(290, depth);
  face.lineTo(-258, depth);
  face.lineTo(-343, depth * 0.48);
  face.closePath();

  const metal = ctx.createLinearGradient(-345, 0, 285, depth);
  metal.addColorStop(0, "#171527");
  metal.addColorStop(0.27, "#39364a");
  metal.addColorStop(0.54, "#252338");
  metal.addColorStop(0.77, "#4d465c");
  metal.addColorStop(1, "#1c192c");
  ctx.fillStyle = metal;
  ctx.fill(face);

  ctx.save();
  ctx.clip(face);
  const reflection = ctx.createRadialGradient(light * 295, depth * 0.25, 0, light * 295, depth * 0.25, 270);
  reflection.addColorStop(0, side < 0 ? "#9173ec55" : "#fc9d6555");
  reflection.addColorStop(1, "#0000");
  ctx.fillStyle = reflection;
  ctx.fillRect(-360, -180, 730, 360);

  for (let line = 1; line < 51; line++) {
    const y = line * depth / 51;
    ctx.fillStyle = line % 3 === 0 ? "#fff1" : "#0002";
    ctx.fillRect(-350, y, 710, 1);
  }
  ctx.font = "650 44px ui-monospace, monospace";
  ctx.fillStyle = "#100d1c";
  const label = side < 0 ? "EVIDENCE" : "SETTLEMENT";
  const baseline = side < 0 ? -60 : 103;
  ctx.fillText(label, -179, baseline + 2);
  ctx.fillStyle = side < 0 ? "#ded5ff" : "#ffdfc5";
  ctx.fillText(label, -179, baseline);
  ctx.restore();

  ctx.strokeStyle = "#9891aa75";
  ctx.lineWidth = 1.5;
  ctx.stroke(face);

  const edge = ctx.createLinearGradient(-316, 0, 310, 0);
  edge.addColorStop(0, "#34233c");
  edge.addColorStop(0.56, color);
  edge.addColorStop(1, "#fce9d4");
  ctx.fillStyle = edge;
  ctx.fillRect(-316, side < 0 ? -6 : 0, 626, 6);
  ctx.restore();
}

function render(ctx: CanvasRenderingContext2D, gap: number, light: number, impactAge: number, force: number) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  ctx.setTransform(scale, 0, 0, scale, (width - WIDTH * scale) / 2, (height - HEIGHT * scale) / 2);

  const glow = ctx.createRadialGradient(565 + light * 90, 303, 30, 565 + light * 90, 303, 420);
  glow.addColorStop(0, "#382457");
  glow.addColorStop(0.57, "#191027");
  glow.addColorStop(1, "#0e0a14");
  ctx.fillStyle = glow;
  ctx.fillRect(-WIDTH, -HEIGHT, WIDTH * 3, HEIGHT * 3);

  plate(ctx, -1, gap, light);
  plate(ctx, 1, gap, light);
  if (impactAge >= 1.45) return;

  ctx.save();
  ctx.translate(528, 305);
  ctx.rotate(-0.13);
  ctx.globalCompositeOperation = "screen";

  // Hot vapor expands away from the seam, curls upward and dissipates.
  const vapor = Math.sin(Math.PI * Math.min(1, impactAge / 1.45)) * force;
  for (let plume = 0; plume < 17; plume++) {
    const spread = plume * 73 % 523 - 262;
    const drift = Math.sin(plume * 2.7 + impactAge * 4) * impactAge * 31;
    const x = spread + drift + light * 21 * impactAge;
    const y = -(31 + plume % 7 * 13) * impactAge;
    const radius = 9 + impactAge * (33 + plume % 4 * 13);
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, radius);
    cloud.addColorStop(0, plume % 4 === 0 ? "#ffd0a090" : "#a775ef65");
    cloud.addColorStop(0.55, "#74529140");
    cloud.addColorStop(1, "#0000");
    ctx.globalAlpha = vapor * (0.16 + plume % 4 * 0.045);
    ctx.fillStyle = cloud;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const intensity = Math.exp(-impactAge * 5) * force;
  ctx.globalAlpha = intensity;
  const seam = ctx.createLinearGradient(-315, 0, 310, 0);
  seam.addColorStop(0, "#a776ff00");
  seam.addColorStop(0.42, "#ffa55d");
  seam.addColorStop(0.66, "#fff0c4");
  seam.addColorStop(1, "#ffa25c00");
  ctx.fillStyle = seam;
  ctx.shadowColor = "#ffab65";
  ctx.shadowBlur = 24;
  ctx.fillRect(-315, -2, 625, 4);
  ctx.shadowBlur = 0;

  for (let particle = 0; particle < 36; particle++) {
    const direction = particle % 2 ? 1 : -1;
    const life = 0.32 + (particle % 9) * 0.068;
    if (impactAge >= life) continue;
    const speed = 35 + particle % 7 * 21;
    const startX = (particle * 67 % 565) - 280;
    const travel = (time: number) => {
      const drag = (1 - Math.exp(-time * 2.5)) / 2.5;
      return [
        startX + drag * speed * direction * 1.6,
        -drag * speed * (0.4 + particle % 5 * 0.23) + 108 * time ** 2,
      ] as const;
    };
    const [x, y] = travel(impactAge);
    const [tailX, tailY] = travel(Math.max(0, impactAge - 0.075));
    const streak = ctx.createLinearGradient(tailX, tailY, x, y);
    streak.addColorStop(0, "#f8763200");
    streak.addColorStop(0.7, particle % 6 === 0 ? "#bd9dff" : "#ff9250");
    streak.addColorStop(1, "#fff4ce");
    ctx.globalAlpha = (1 - impactAge / life) * force;
    ctx.strokeStyle = streak;
    ctx.lineWidth = 0.75 + particle % 5 * 0.31;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function ComparatorScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const surface = surfaceRef.current;
    const ctx = canvas?.getContext("2d");
    const hero = canvas?.closest("section");
    const badge = canvas?.closest("figure")?.querySelector("figcaption");
    if (!canvas || !surface || !ctx || !hero) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastDraw = 0;
    let webgl = createComparatorWebGL(surface);
    let visible = false;
    let previous = 0;
    let gap = reducedMotion.matches ? 0 : 1.35;
    let velocity = 0;
    let targetGap = -0.045;
    let light = 0;
    let lightTarget = 0;
    let impactAge = 2;
    let force = 0;
    let collisions = 0;

    const paint = () => {
      const gpu = webgl?.draw(gap, light, impactAge, force) ?? false;
      if (gpu) {
        if (canvas.dataset.renderer !== "webgl") {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      } else {
        render(ctx, gap, light, impactAge, force);
      }
      surface.toggleAttribute("data-ready", gpu);
      canvas.dataset.renderer = gpu ? "webgl" : "canvas";
      canvas.dataset.gap = gap.toFixed(3);
      canvas.dataset.light = light.toFixed(3);
      canvas.dataset.collisions = String(collisions);
      const impact = impactAge < 0.24;
      canvas.toggleAttribute("data-impact", impact);
      badge?.toggleAttribute("data-impact", impact);
    };

    const wake = () => {
      if (visible && !frame && !reducedMotion.matches) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    function tick(now: number) {
      frame = 0;
      const dt = Math.min(0.075, Math.max(0.001, (now - previous) / 1000));
      previous = now;
      light += (lightTarget - light) * (1 - Math.exp(-7 * dt));
      // Integrate at short substeps so contact behaves consistently across frame rates.
      const steps = Math.ceil(dt * 120);
      const step = dt / steps;
      for (let iteration = 0; iteration < steps; iteration++) {
        velocity += ((targetGap - gap) * 31 - velocity * 6.1) * step;
        gap += velocity * step;
        impactAge += step;

        if (gap < 0) {
          if (velocity < -0.34) {
            force = Math.min(1, -velocity * 0.68);
            impactAge = 0;
            collisions++;
          }
          gap = 0;
          velocity = -velocity * 0.27;
        }
      }
      const moving = gap > 0 || targetGap > 0;
      const unsettled = Math.abs(velocity) > 0.01 && moving;
      const active = unsettled || (moving && Math.abs(gap - Math.max(0, targetGap)) > 0.003)
        || Math.abs(light - lightTarget) > 0.003 || impactAge < 1.7;
      if (!webgl || !active || now - lastDraw >= 1000 / 30 - 1) {
        paint();
        lastDraw = now;
      }
      if (active) frame = requestAnimationFrame(tick);
    }

    const move = (event: PointerEvent) => {
      if (reducedMotion.matches || event.pointerType === "touch") return;
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      lightTarget = Math.min(1, Math.max(-1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1));
      const vertical = Math.min(1, Math.abs(((event.clientY - bounds.top) / bounds.height) * 2 - 1));
      targetGap = vertical * 0.93 - 0.12;
      wake();
    };

    const recenter = () => {
      targetGap = -0.045;
      lightTarget = 0;
      wake();
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const density = Math.min(1.5, window.devicePixelRatio);
      canvas.width = Math.max(1, Math.round(bounds.width * density));
      canvas.height = Math.max(1, Math.round(bounds.height * density));
      const scale = Math.min(0.84, 850 / Math.max(1, bounds.width));
      surface.width = Math.max(1, Math.round(bounds.width * scale));
      surface.height = Math.max(1, Math.round(bounds.height * scale));
      paint();
      canvas.toggleAttribute("data-ready", true);
    };

    const motionChanged = () => {
      if (!reducedMotion.matches) {
        wake();
        return;
      }
      cancelAnimationFrame(frame);
      frame = 0;
      gap = velocity = light = lightTarget = 0;
      targetGap = -0.045;
      impactAge = 2;
      paint();
    };

    const contextLost = (event: Event) => {
      event.preventDefault();
      webgl = null;
      paint();
    };

    const contextRestored = () => {
      webgl = createComparatorWebGL(surface);
      paint();
    };

    const size = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      if (visible) wake();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    size.observe(canvas);
    surface.addEventListener("webglcontextlost", contextLost);
    surface.addEventListener("webglcontextrestored", contextRestored);
    visibility.observe(canvas);
    reducedMotion.addEventListener("change", motionChanged);
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", recenter);
    resize();

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      reducedMotion.removeEventListener("change", motionChanged);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", recenter);
      surface.removeEventListener("webglcontextlost", contextLost);
      surface.removeEventListener("webglcontextrestored", contextRestored);
      webgl?.dispose();
      badge?.removeAttribute("data-impact");
    };
  }, []);

  return (
    <>
      <canvas className={styles.scene} ref={surfaceRef} aria-hidden="true" />
      <canvas className={styles.scene} ref={canvasRef} role="img" aria-label="Graphite Evidence and Settlement plates meet along a glowing seam" />
    </>
  );
}
