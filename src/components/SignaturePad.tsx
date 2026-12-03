import React, { useRef, useState, useEffect } from 'react';
import { Eraser, Check, RotateCcw } from 'lucide-react';

interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
  initialDataUrl?: string;
  width?: number;
  height?: number;
}

export const SignaturePad: React.FC<SignaturePadProps> = ({
  onSave,
  initialDataUrl,
  width = 340,
  height = 160
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [penThicknessPercent, setPenThicknessPercent] = useState<number>(100);
  const penThicknessRef = useRef<number>(100);

  useEffect(() => {
    penThicknessRef.current = penThicknessPercent;
  }, [penThicknessPercent]);

  const getLineWidth = () => Number((5.5 * (penThicknessRef.current / 100)).toFixed(2));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set bold, high-contrast line styles for clear printing
    ctx.lineWidth = getLineWidth();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#020617';

    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        setHasDrawn(true);
      };
      img.src = initialDataUrl;
    } else {
      clearCanvas();
    }
  }, [initialDataUrl, width, height]);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const applyInkStyle = (ctx: CanvasRenderingContext2D) => {
    ctx.lineWidth = getLineWidth();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#020617';
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setIsDrawing(true);
    setHasDrawn(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    applyInkStyle(ctx);

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo((clientX - rect.left) * scaleX, (clientY - rect.top) * scaleY);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    applyInkStyle(ctx);

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo((clientX - rect.left) * scaleX, (clientY - rect.top) * scaleY);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSave(dataUrl);
  };

  return (
    <div className="flex flex-col items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-700">Ketebalan Pena:</span>
          <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-slate-800 text-white tabular-nums">
            {penThicknessPercent}%
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="range"
            min={50}
            max={180}
            step={10}
            value={penThicknessPercent}
            onChange={(e) => setPenThicknessPercent(Number(e.target.value))}
            className="w-24 accent-blue-600 cursor-pointer"
            aria-label="Persentase ketebalan pena tanda tangan"
          />
          <div className="flex items-center gap-1">
            {[70, 100, 140, 180].map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setPenThicknessPercent(pct)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                  penThicknessPercent === pct
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative border border-slate-300 rounded-lg bg-white overflow-hidden shadow-inner cursor-crosshair touch-none">
        {/* Visual guide line (not drawn onto saved signature PNG) */}
        <div
          className="pointer-events-none absolute left-5 right-5 border-b border-dashed border-slate-200"
          style={{ bottom: '24px' }}
        />
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="relative z-10 w-full h-auto"
        />
        {!hasDrawn && (
          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none text-slate-400 text-xs font-medium">
            Tanda tangan di sini menggunakan jari atau mouse
          </div>
        )}
      </div>

      <div className="flex gap-2 w-full justify-between items-center px-1">
        <button
          type="button"
          onClick={clearCanvas}
          className="flex items-center gap-1.5 text-xs text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition"
        >
          <Eraser className="w-3.5 h-3.5" />
          Hapus Tanda Tangan
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={!hasDrawn}
          className="flex items-center gap-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 px-4 py-1.5 rounded-lg shadow-sm transition"
        >
          <Check className="w-3.5 h-3.5" />
          Gunakan Tanda Tangan
        </button>
      </div>
    </div>
  );
};
