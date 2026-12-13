import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const smoothstep = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

class Spring {
  constructor(stiffness = 260, damping = 20) {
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

    if (Math.abs(this.target - this.pos) < 0.0008 && Math.abs(this.vel) < 0.0008) {
      this.pos = this.target;
      this.vel = 0;
    }
    return this.pos;
  }

  isSettled() {
    return this.pos === this.target && this.vel === 0;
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

class RadialOpticalRenderer {
  constructor(canvas, onLayoutUpdate) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onLayoutUpdate = onLayoutUpdate;

    this.width = canvas.width;
    this.height = canvas.height;
    this.CX = this.width * 0.5;
    this.PILL_Y = this.height - 14;
    this.w = 88;
    this.BASE_H = 26;

    // 3 compact radial optical satellite lenses budding upward
    this.orbs = [
      {
        id: 'whatsapp',
        ax: this.CX - 34,
        ay: this.PILL_Y - 34,
        r: 12,
        spr: new Spring(250, 19),
        hoverSpr: new Spring(320, 22),
        p: 0,
        ox: this.CX,
        oy: this.PILL_Y,
        k: 24,
        tint: [37, 211, 102],
      },
      {
        id: 'copy',
        ax: this.CX,
        ay: this.PILL_Y - 44,
        r: 12,
        spr: new Spring(265, 19),
        hoverSpr: new Spring(320, 22),
        p: 0,
        ox: this.CX,
        oy: this.PILL_Y,
        k: 24,
        tint: [255, 122, 0],
      },
      {
        id: 'native',
        ax: this.CX + 34,
        ay: this.PILL_Y - 34,
        r: 12,
        spr: new Spring(250, 19),
        hoverSpr: new Spring(320, 22),
        p: 0,
        ox: this.CX,
        oy: this.PILL_Y,
        k: 24,
        tint: [255, 51, 102],
      },
    ];

    this.pillHoverSpr = new Spring(300, 24);
    this.staggerTimers = [];
  }

  setOpen(isOpen) {
    this.staggerTimers.forEach((id) => clearTimeout(id));
    this.staggerTimers = [];

    if (isOpen) {
      this.orbs.forEach((orb, idx) => {
        const timer = setTimeout(() => {
          orb.spr.target = 1;
        }, idx * 40);
        this.staggerTimers.push(timer);
      });
    } else {
      this.orbs.forEach((orb) => {
        orb.spr.target = 0;
        orb.hoverSpr.target = 0;
      });
    }
  }

  setHoveredOrb(orbId) {
    this.orbs.forEach((orb) => {
      orb.hoverSpr.target = orb.id === orbId ? -2.5 : 0;
    });
  }

  setPillHovered(hovered) {
    this.pillHoverSpr.target = hovered ? 1 : 0;
  }

  isSettled() {
    return (
      this.pillHoverSpr.isSettled() &&
      this.orbs.every((o) => o.spr.isSettled() && o.hoverSpr.isSettled())
    );
  }

  applyGlass(sdf, bounds) {
    const { width, height, orbs, pillHover } = bounds;
    const imgData = this.ctx.createImageData(width, height);
    const data = imgData.data;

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

        const nx = (sdf(px + 1, py) - sdf(px - 1, py)) * 0.5;
        const ny = (sdf(px, py + 1) - sdf(px, py - 1)) * 0.5;
        const rimFactor = clamp(1 - Math.abs(d) / 5.2, 0, 1);
        const fresnel = Math.pow(rimFactor, 2.1);

        const topSpec = clamp(-ny * 0.85 - nx * 0.35, 0, 1) * fresnel;
        const bottomRim = clamp(ny * 0.75 + nx * 0.25, 0, 1) * fresnel;

        let red = 22 + pillHover * 8;
        let green = 22 + pillHover * 6;
        let blue = 34 + pillHover * 10;

        for (const o of orbs) {
          if (o.p <= 0.03) continue;
          const distOrb = Math.hypot(px - o.ox, py - o.oy);
          const lensGlow = Math.exp(-(distOrb * distOrb) / (o.r * o.r * 1.15)) * o.p;
          red += lensGlow * o.tint[0] * 0.3;
          green += lensGlow * o.tint[1] * 0.3;
          blue += lensGlow * o.tint[2] * 0.3;
        }

        red += topSpec * 135 + bottomRim * 95;
        green += topSpec * 130 + bottomRim * 45;
        blue += topSpec * 155 + bottomRim * 75;

        data[idx] = clamp(red, 0, 255);
        data[idx + 1] = clamp(green, 0, 255);
        data[idx + 2] = clamp(blue, 0, 255);
        data[idx + 3] = Math.round(edgeAlpha * 238);
      }
    }

    this.ctx.putImageData(imgData, 0, 0);
  }

  render(dt) {
    const { CX, PILL_Y, w, BASE_H, orbs } = this;
    const pillHover = this.pillHoverSpr.step(dt);

    for (const orb of orbs) {
      const p = clamp(orb.spr.step(dt), 0, 1.04);
      const hoverLift = orb.hoverSpr.step(dt);

      // Radial optical satellite lenses budding out
      const ox = lerp(CX, orb.ax, p);
      const oy = lerp(PILL_Y, orb.ay + hoverLift, p);
      const k = lerp(24, 7, smoothstep(seg(p, 0.45, 0.85)));

      orb.p = p;
      orb.ox = ox;
      orb.oy = oy;
      orb.k = k;
    }

    const sdf = (px, py) => {
      let d = sdCapsuleH(px, py, CX, PILL_Y, w, BASE_H);
      for (const o of orbs) {
        if (o.p > 0.03) {
          d = smin(d, sdCircle(px, py, o.ox, o.oy, o.r), o.k);
        }
      }
      return d;
    };

    const bounds = {
      width: this.width,
      height: this.height,
      CX,
      PILL_Y,
      w,
      BASE_H,
      orbs,
      pillHover,
    };
    this.applyGlass(sdf, bounds);

    if (this.onLayoutUpdate) {
      this.onLayoutUpdate(
        orbs.map((o) => ({
          id: o.id,
          ox: o.ox,
          oy: o.oy,
          p: o.p,
        }))
      );
    }
  }
}

export default function RadialShareButton({ ticket }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const animIdRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [orbStates, setOrbStates] = useState([]);

  const startLoop = () => {
    if (animIdRef.current) return;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      const renderer = rendererRef.current;
      if (!renderer) return;

      renderer.render(dt);

      if (!renderer.isSettled()) {
        animIdRef.current = requestAnimationFrame(tick);
      } else {
        animIdRef.current = null;
      }
    };

    animIdRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 156;
    canvas.height = 82;

    const renderer = new RadialOpticalRenderer(canvas, (states) => {
      setOrbStates(states);
    });
    rendererRef.current = renderer;
    renderer.render(0.016);

    return () => {
      if (animIdRef.current) cancelAnimationFrame(animIdRef.current);
      animIdRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
        if (rendererRef.current) {
          rendererRef.current.setOpen(false);
          startLoop();
        }
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, [isOpen]);

  const toggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (rendererRef.current) {
      rendererRef.current.setOpen(next);
      startLoop();
    }
  };

  const buildShareText = () => {
    const title = ticket.movie?.title || 'CinePulse Movie';
    const screen = ticket.screen ? ` • ${ticket.screen}` : '';
    const date = ticket.date ? `${ticket.date} at ` : '';
    const seats = Array.isArray(ticket.seats) ? ticket.seats.join(', ') : '';
    const passId = ticket._id.slice(-8).toUpperCase();

    return [
      `🎬 *CinePulse Movie Pass*`,
      `Movie: ${title}`,
      `Show: ${date}${ticket.showtime}${screen}`,
      `Seats: ${seats}`,
      `Pass ID: #${passId}`,
      `Book yours: ${window.location.origin}`,
    ].join('\n');
  };

  const handleOrbAction = async (orbId) => {
    const shareText = buildShareText();

    setIsOpen(false);
    if (rendererRef.current) {
      rendererRef.current.setOpen(false);
      startLoop();
    }

    if (orbId === 'whatsapp') {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(shareText)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    if (orbId === 'copy') {
      try {
        await navigator.clipboard.writeText(shareText);
        toast.success('Ticket pass copied to clipboard!');
      } catch {
        toast.error('Unable to copy ticket pass.');
      }
      return;
    }

    if (orbId === 'native') {
      if (navigator.share) {
        try {
          await navigator.share({
            title: `CinePulse Pass — ${ticket.movie?.title || 'Movie Ticket'}`,
            text: shareText,
          });
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(shareText);
        toast.success('Pass copied—ready to paste & share!');
      } catch {
        toast.error('Share not supported on this browser.');
      }
    }
  };

  const renderOrbIcon = (id) => {
    if (id === 'whatsapp') {
      return (
        <svg className="w-3 h-3 text-emerald-400" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z" />
        </svg>
      );
    }
    if (id === 'copy') {
      return (
        <svg
          className="w-3 h-3 text-[#ff7a00]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    }
    return (
      <svg
        className="w-3 h-3 text-[#ff3366]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      >
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
    );
  };

  const orbTitles = {
    whatsapp: 'Share via WhatsApp',
    copy: 'Copy Ticket Pass',
    native: 'More Share Options',
  };

  return (
    /* Compact 88x26 layout footprint so it never stretches the ticket card */
    <div ref={wrapperRef} className="relative w-[88px] h-[26px] select-none shrink-0 overflow-visible">
      {/* Floating Optical Stage anchored at the pill so budding lenses rise above the card */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[156px] h-[82px] pointer-events-none z-20">
        <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />

        {/* Satellite Orb Interactive Targets */}
        {orbStates.map((orb) => {
          const visible = orb.p > 0.55;
          return (
            <button
              key={orb.id}
              type="button"
              title={orbTitles[orb.id]}
              disabled={!visible}
              onMouseEnter={() => {
                if (!rendererRef.current) return;
                rendererRef.current.setHoveredOrb(orb.id);
                startLoop();
              }}
              onMouseLeave={() => {
                if (!rendererRef.current) return;
                rendererRef.current.setHoveredOrb(null);
                startLoop();
              }}
              onClick={() => handleOrbAction(orb.id)}
              style={{
                left: `${orb.ox}px`,
                top: `${orb.oy}px`,
                opacity: clamp((orb.p - 0.5) * 2.2, 0, 1),
                transform: `translate(-50%, -50%) scale(${0.7 + orb.p * 0.3})`,
              }}
              className={`absolute w-6 h-6 rounded-full flex items-center justify-center ${
                visible ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              {renderOrbIcon(orb.id)}
            </button>
          );
        })}

        {/* Compact Base Capsule Trigger */}
        <button
          type="button"
          onClick={toggleOpen}
          onMouseEnter={() => {
            if (!rendererRef.current) return;
            rendererRef.current.setPillHovered(true);
            startLoop();
          }}
          onMouseLeave={() => {
            if (!rendererRef.current) return;
            rendererRef.current.setPillHovered(false);
            startLoop();
          }}
          style={{
            left: '78px',
            top: '68px',
            width: '88px',
            height: '26px',
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-white cursor-pointer pointer-events-auto"
        >
          <svg
            className="w-3 h-3 text-[#ff3366]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
          >
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          <span>{isOpen ? 'Close' : 'Share'}</span>
        </button>
      </div>
    </div>
  );
}