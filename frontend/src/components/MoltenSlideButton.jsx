import { useEffect, useRef, useState } from 'react';

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

const ease = {
  inCubic: (t) => {
    const c = clamp(t, 0, 1);
    return c * c * c;
  },
};

class Spring {
  constructor(stiffness = 280, damping = 24) {
    this.pos = 0;
    this.vel = 0;
    this.target = 0;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    const force = (this.target - this.pos) * this.stiffness;
    this.vel = (this.vel + force * clampedDt) * Math.exp(-this.damping * clampedDt);
    this.pos += this.vel * clampedDt;

    if (Math.abs(this.target - this.pos) < 0.0005 && Math.abs(this.vel) < 0.0005) {
      this.pos = this.target;
      this.vel = 0;
    }
    return this.pos;
  }
}

const sdCapsuleH = (px, py, cx, cy, w, h) => {
  const r = h * 0.5;
  const halfSeg = Math.max(0, w * 0.5 - r);
  const dx = Math.abs(px - cx) - halfSeg;
  const dy = py - cy;
  return Math.hypot(Math.max(dx, 0), dy) + Math.min(Math.max(dx, Math.abs(dy)), 0) - r;
};

const sdCircle = (px, py, cx, cy, r) => Math.hypot(px - cx, py - cy) - r;

const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return b * (1 - h) + a * h - k * h * (1 - h);
};

class MoltenRubyRenderer {
  constructor(canvas, onProgressChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.progSpr = new Spring(280, 24);
    this.onProgressChange = onProgressChange;
    this.time = 0;
    this.dragging = false;
  }

  setTarget(val) {
    this.progSpr.target = clamp(val, 0, 1);
  }

  applyGlass(sdf, bounds) {
    const { width, height, CX, CY, w, r, p, frontX, bump, amp } = bounds;
    if (width <= 0 || height <= 0) return;

    const imgData = this.ctx.createImageData(width, height);
    const data = imgData.data;

    const tremorX = Math.sin(this.time * 62) * amp;
    const tremorY = Math.cos(this.time * 49) * amp * 0.55;
    const thumbX = clamp(frontX, CX - w * 0.5 + r, CX + w * 0.5 - r) + tremorX;
    const thumbY = CY + tremorY;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const d = sdf(px, py);
        const idx = (y * width + x) * 4;

        if (d > 1.2) {
          data[idx + 3] = 0;
          continue;
        }

        const edgeAlpha = clamp(1.2 - d, 0, 1);

        // Refractive surface normal from SDF gradient
        const nx = (sdf(px + 1, py) - sdf(px - 1, py)) * 0.5;
        const ny = (sdf(px, py + 1) - sdf(px, py - 1)) * 0.5;
        const rimFactor = clamp(1 - Math.abs(d) / 7, 0, 1);
        const fresnel = Math.pow(rimFactor, 2.2);

        const topLight = clamp(-ny * 0.85 - nx * 0.35, 0, 1) * fresnel;
        const bottomBounce = clamp(ny * 0.75 + nx * 0.25, 0, 1) * fresnel;

        // Molten ruby liquid fill up to caustic wavefront
        const fillSigned = px - (frontX + bump * 0.35);
        const fillMask = clamp(0.5 - fillSigned / 3.5, 0, 1) * (p > 0.005 ? 1 : 0);

        // Caustic meniscus intensity right at the wave crest
        const meniscusDist = Math.abs(px - frontX);
        const caustic = Math.exp(-(meniscusDist * meniscusDist) / 48) * (0.45 + p * 0.85);

        // Base dark obsidian glass (#12121a)
        let red = 18;
        let green = 18;
        let blue = 26;

        // Blend molten ruby (#ff1e56 -> #ff3366 -> #ff7a00)
        if (fillMask > 0) {
          const gradT = clamp((px - (CX - w * 0.5)) / Math.max(1, w), 0, 1);
          const rubyR = 255;
          const rubyG = 32 + gradT * 90;
          const rubyB = 92 - gradT * 68;

          red = red * (1 - fillMask) + rubyR * fillMask;
          green = green * (1 - fillMask) + rubyG * fillMask;
          blue = blue * (1 - fillMask) + rubyB * fillMask;
        }

        // Caustic shimmer & specular rim highlights
        red += caustic * 135 + topLight * 110 + bottomBounce * 95;
        green += caustic * 42 + topLight * 105 + bottomBounce * 35;
        blue += caustic * 68 + topLight * 120 + bottomBounce * 55;

        // Glass thumb puck refraction
        const dThumb = sdCircle(px, py, thumbX, thumbY, r - 4);
        if (dThumb < 1.2) {
          const thumbAlpha = clamp(1.2 - dThumb, 0, 1);
          const thumbRim = clamp(1 - Math.abs(dThumb) / 4.5, 0, 1);
          const puckR = 255;
          const puckG = 245 - p * 40;
          const puckB = 248 - p * 30;

          red = red * (1 - thumbAlpha * 0.92) + (puckR - thumbRim * 25) * thumbAlpha * 0.92;
          green = green * (1 - thumbAlpha * 0.92) + (puckG - thumbRim * 45) * thumbAlpha * 0.92;
          blue = blue * (1 - thumbAlpha * 0.92) + (puckB - thumbRim * 35) * thumbAlpha * 0.92;
        }

        data[idx] = clamp(red, 0, 255);
        data[idx + 1] = clamp(green, 0, 255);
        data[idx + 2] = clamp(blue, 0, 255);
        data[idx + 3] = Math.round(edgeAlpha * 242);
      }
    }

    this.ctx.putImageData(imgData, 0, 0);
  }

  render(dt) {
    this.time += dt;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const CX = width * 0.5;
    const CY = height * 0.5;
    const w = width - 16;
    const h = height - 12;
    const r = h * 0.5;

    // Molten ruby caustic meniscus & micro-tremor
    const p = clamp(this.progSpr.step(dt));
    const amp = ease.inCubic((p - 0.52) / 0.48) * 2.1;
    const frontX = CX - w * 0.5 + w * p;
    const bump = Math.sin(p * Math.PI) * 5.8;

    const sdf = (px, py) => {
      const pill = sdCapsuleH(px, py, CX, CY, w, h);
      const wave = sdCircle(px, py, frontX, CY, r + bump);
      return smin(pill, wave, 22);
    };

    const bounds = { width, height, CX, CY, w, h, r, p, frontX, bump, amp };
    this.applyGlass(sdf, bounds);

    if (this.onProgressChange) {
      this.onProgressChange(p);
    }

    return p;
  }
}

export default function MoltenSlideButton({
  label = 'Slide to Proceed to Pay',
  completedText = 'Opening Pay...',
  compact = false,
  disabled = false,
  resetSignal = 0,
  onComplete,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const completedRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);

  // Reset slider when modal closes or timer expires
  useEffect(() => {
    completedRef.current = false;
    setCompleted(false);
    setProgress(0);
    if (rendererRef.current) {
      rendererRef.current.dragging = false;
      rendererRef.current.setTarget(0);
    }
  }, [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(compact ? 200 : 240, Math.round(rect.width));
      canvas.height = Math.max(compact ? 44 : 54, Math.round(rect.height));
    };

    syncSize();
    const renderer = new MoltenRubyRenderer(canvas, (p) => {
      setProgress(p);
    });
    rendererRef.current = renderer;

    const observer = new ResizeObserver(syncSize);
    observer.observe(container);

    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      renderer.render(dt);
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    window.addEventListener('resize', syncSize);

    return () => {
      cancelAnimationFrame(animId);
      observer.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [compact]);

  const updateDragFromClientX = (clientX) => {
    const container = containerRef.current;
    const renderer = rendererRef.current;
    if (!container || !renderer) return;

    const rect = container.getBoundingClientRect();
    const pad = rect.height * 0.5;
    const usableWidth = Math.max(1, rect.width - pad * 2);
    const raw = (clientX - rect.left - pad) / usableWidth;
    renderer.setTarget(clamp(raw, 0, 1));
  };

  const handlePointerDown = (e) => {
    if (disabled || completedRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (rendererRef.current) {
      rendererRef.current.dragging = true;
    }
    updateDragFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!rendererRef.current?.dragging || disabled || completedRef.current) return;
    updateDragFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    const renderer = rendererRef.current;
    if (!renderer || !renderer.dragging) return;
    renderer.dragging = false;

    if (renderer.progSpr.target >= 0.88 && !completedRef.current) {
      completedRef.current = true;
      setCompleted(true);
      renderer.setTarget(1);
      setTimeout(() => {
        if (onComplete) onComplete();
      }, 220);
    } else if (!completedRef.current) {
      renderer.setTarget(0);
    }
  };

  const thumbPercent = clamp(progress, 0, 1);
  const padPx = compact ? 22 : 28;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative ${
        compact ? 'w-56 sm:w-64 h-11' : 'w-72 sm:w-80 h-14'
      } select-none touch-none rounded-full overflow-hidden ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      {/* Glass & Molten Ruby Caustic Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />

      {/* Center Instruction Label */}
      <div
        className={`absolute inset-0 flex items-center justify-center pointer-events-none ${
          compact ? 'px-9' : 'px-12'
        } transition-opacity duration-150`}
        style={{ opacity: clamp(1 - progress * 1.45, 0, 1) }}
      >
        <span
          className={`${
            compact ? 'text-[10px] tracking-[0.16em]' : 'text-[11px] tracking-[0.2em]'
          } font-black uppercase text-white/90 drop-shadow`}
        >
          {label}
        </span>
      </div>

      {/* Confirmed Label */}
      {completed && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-xs font-black uppercase tracking-[0.25em] text-white drop-shadow">
            {completedText}
          </span>
        </div>
      )}

      {/* Puck Chevron Indicator */}
      <div
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none text-[#ff1e56] font-black text-sm"
        style={{
          left: `calc(${padPx}px + (100% - ${padPx * 2}px) * ${thumbPercent})`,
        }}
      >
        {completed ? '✓' : '»'}
      </div>
    </div>
  );
}