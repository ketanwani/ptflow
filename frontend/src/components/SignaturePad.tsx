import { useRef, useEffect, useState, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';

interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
  onSkip: () => void;
  clientName: string;
}

export default function SignaturePad({ onSave, onSkip, clientName }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  // Set canvas resolution to match display size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const getPos = (canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startDraw = useCallback((x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    setDrawing(true);
    setIsEmpty(false);
    lastPos.current = { x, y };
    ctx.beginPath();
    ctx.arc(x, y, 1, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  const draw = useCallback((x: number, y: number) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    if (!lastPos.current) return;
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    lastPos.current = { x, y };
  }, [drawing]);

  const stopDraw = useCallback(() => {
    setDrawing(false);
    lastPos.current = null;
  }, []);

  // Mouse events
  const onMouseDown = (e: React.MouseEvent) => {
    const pos = getPos(canvasRef.current!, e.nativeEvent);
    startDraw(pos.x, pos.y);
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!drawing) return;
    const pos = getPos(canvasRef.current!, e.nativeEvent);
    draw(pos.x, pos.y);
  };

  // Touch events
  const onTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    const pos = getPos(canvasRef.current!, e.touches[0]);
    startDraw(pos.x, pos.y);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    const pos = getPos(canvasRef.current!, e.touches[0]);
    draw(pos.x, pos.y);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width / window.devicePixelRatio, canvas.height / window.devicePixelRatio);
    setIsEmpty(true);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'));
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-5 pb-3">
          <h3 className="font-bold text-gray-900 text-lg">Client Signature</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            Please have <span className="font-medium text-gray-700">{clientName}</span> sign below to confirm this session.
          </p>
        </div>

        {/* Signature area */}
        <div className="mx-4 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 relative">
          <canvas
            ref={canvasRef}
            className="w-full touch-none"
            style={{ height: '180px', display: 'block', cursor: 'crosshair' }}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={stopDraw}
            onMouseLeave={stopDraw}
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={stopDraw}
          />
          {isEmpty && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className="text-sm text-gray-400">Sign here</p>
            </div>
          )}
          {/* Clear button */}
          {!isEmpty && (
            <button
              onClick={clear}
              className="absolute top-2 right-2 p-1.5 bg-white border border-gray-200 rounded-lg text-gray-400 hover:text-gray-600 shadow-sm"
              aria-label="Clear signature"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Signature line label */}
        <div className="mx-4 mt-1 mb-4 flex items-center gap-2">
          <div className="flex-1 border-b border-gray-300" />
          <span className="text-xs text-gray-400">Client signature</span>
          <div className="flex-1 border-b border-gray-300" />
        </div>

        {/* Actions */}
        <div className="px-4 pb-5 flex gap-3">
          <button
            onClick={onSkip}
            className="flex-1 py-2.5 border border-gray-300 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-50"
          >
            Skip
          </button>
          <button
            onClick={handleSave}
            disabled={isEmpty}
            className="flex-1 py-2.5 bg-gray-900 hover:bg-gray-800 disabled:bg-gray-300 text-white rounded-xl text-sm font-semibold transition-colors"
          >
            Confirm & Sign
          </button>
        </div>
      </div>
    </div>
  );
}
