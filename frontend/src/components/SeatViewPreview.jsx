import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

export default function SeatViewPreview({ preview }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);
  const renderViewRef = useRef(null);
  const resizeHandlerRef = useRef(null);
  const requestIdRef = useRef(0);
  const [status, setStatus] = useState('idle');

  useEffect(() => () => {
    if (resizeHandlerRef.current) {
      window.removeEventListener('resize', resizeHandlerRef.current);
      resizeHandlerRef.current = null;
    }
    if (!viewRef.current) return;

    viewRef.current.scene.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    });
    viewRef.current.renderer.dispose();
    viewRef.current = null;
    renderViewRef.current = null;
  }, []);

  useEffect(() => {
    if (!preview?.seatId) return undefined;

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (viewRef.current) {
      renderViewRef.current(viewRef.current, preview.seatId);
      setStatus('ready');
      return undefined;
    }

    let cancelled = false;
    setStatus('loading');

    import('./auditoriumScene')
      .then(({ createAuditorium, renderSeatView }) => {
        if (
          cancelled ||
          requestId !== requestIdRef.current ||
          !containerRef.current ||
          !preview.seatId
        ) {
          return;
        }

        renderViewRef.current = renderSeatView;
        const view = createAuditorium(containerRef.current, preview.seatId);
        viewRef.current = view;

        const resizeRenderer = () => {
          const container = containerRef.current;
          if (!container || !viewRef.current) return;
          const width = container.clientWidth;
          const height = container.clientHeight;
          viewRef.current.camera.aspect = width / height;
          viewRef.current.camera.updateProjectionMatrix();
          viewRef.current.renderer.setSize(width, height);
          viewRef.current.renderer.render(viewRef.current.scene, viewRef.current.camera);
        };
        resizeHandlerRef.current = resizeRenderer;
        window.addEventListener('resize', resizeRenderer);
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        console.error('Failed to load 3D seat preview:', error);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [preview?.seatId]);

  const width = preview?.width || Math.min(320, window.innerWidth - 24);

  return (
    <div
      className={`fixed z-[45] overflow-hidden rounded-xl border border-white/15 bg-[#10131d] text-white shadow-2xl shadow-black/60 pointer-events-none transition-opacity duration-100 ${
        preview ? 'visible opacity-100' : 'invisible opacity-0'
      }`}
      style={{
        left: preview?.left ?? 12,
        top: preview?.top ?? 12,
        width,
        height: 248,
      }}
      role="tooltip"
      aria-hidden={!preview}
      aria-label={preview ? `3D view from seat ${preview.seatId}` : undefined}
    >
      <div className="flex h-9 items-center justify-between border-b border-white/10 px-3">
        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#ff7a00]">
          Seat View
        </span>
        <span className="text-xs font-bold text-white">{preview?.seatId || ''}</span>
      </div>
      <div className="relative h-[188px] w-full overflow-hidden bg-[#080b13]">
        <div ref={containerRef} className="h-full w-full" aria-hidden="true" />
        {status !== 'ready' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#080b13]/90 px-4 text-center text-xs text-slate-300">
            {status === 'error'
              ? '3D preview could not be loaded.'
              : 'Loading 3D seat view...'}
          </div>
        )}
      </div>
      <div className="flex h-[21px] items-center justify-center text-[9px] uppercase tracking-[0.2em] text-slate-400">
        Screen perspective
      </div>
    </div>
  );
}

SeatViewPreview.propTypes = {
  preview: PropTypes.shape({
    seatId: PropTypes.string.isRequired,
    left: PropTypes.number.isRequired,
    top: PropTypes.number.isRequired,
    width: PropTypes.number.isRequired,
  }),
};
