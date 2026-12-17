import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Image as ImageIcon, Paintbrush, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useOS } from '../../os/kernel';
import { vfs } from '../../os/vfsStorage';

const PALETTE = ['#0F172A', '#FFFFFF', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6'];

export const PaintMediaApp: React.FC<{ initialFile?: string }> = ({ initialFile }) => {
  const { currentUser, vfsVersion, notify } = useOS();
  const [tab, setTab] = useState<'paint' | 'media'>(initialFile ? 'media' : 'paint');
  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#3B82F6');
  const [brushSize, setBrushSize] = useState(6);
  const [selectedMedia, setSelectedMedia] = useState<string>(
    initialFile || `${currentUser.homeDir}/Pictures/aether_emblem.svg`
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const historyRef = useRef<ImageData[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, []);

  const mediaFiles = useMemo(() => {
    void vfsVersion;
    return vfs.engine
      .listAllFiles()
      .filter((f) => /\.(png|jpg|jpeg|svg|webp)$/i.test(f.name));
  }, [vfsVersion]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle = tool === 'eraser' ? '#0F172A' : color;
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (historyRef.current.length > 25) historyRef.current.shift();
    }
  };

  const undo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  const savePngToVfs = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const filename = `artwork_${Date.now().toString().slice(-4)}.png`;
    const target = `${currentUser.homeDir}/Pictures/${filename}`;
    vfs.engine.writeFile(target, dataUrl, currentUser.username, 'dataurl');
    vfs.notifyMutation();
    setSelectedMedia(target);
    notify('Artwork Saved', `Saved ${target}`, 'success');
  };

  const mediaNode = mediaFiles.find((m) => m.path === selectedMedia) ?? mediaFiles[0];

  const mediaSrc = useMemo(() => {
    if (!mediaNode) return '';
    if (mediaNode.encoding === 'dataurl' && mediaNode.content) return mediaNode.content;
    if (mediaNode.name.endsWith('.svg') && mediaNode.content) {
      return `data:image/svg+xml;utf8,${encodeURIComponent(mediaNode.content)}`;
    }
    return '';
  }, [mediaNode]);

  return (
    <div className="flex flex-col h-full text-xs">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-white/10">
          <button
            type="button"
            onClick={() => setTab('paint')}
            className={`px-3 py-1 rounded-md font-medium ${tab === 'paint' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            Canvas Studio
          </button>
          <button
            type="button"
            onClick={() => setTab('media')}
            className={`px-3 py-1 rounded-md font-medium ${tab === 'media' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            Media Viewer ({mediaFiles.length})
          </button>
        </div>

        {tab === 'paint' && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={undo} aria-label="Undo stroke" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10">
              <RotateCcw size={14} />
            </button>
            <button type="button" onClick={clearCanvas} aria-label="Clear canvas" className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10">
              <Trash2 size={14} />
            </button>
            <button
              type="button"
              onClick={savePngToVfs}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              <Save size={12} />
              <span>Save PNG to VFS</span>
            </button>
          </div>
        )}
      </div>

      {tab === 'paint' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-white/10 gap-4 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTool('brush')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg ${tool === 'brush' ? 'bg-blue-600 text-white' : 'bg-slate-200/70 dark:bg-white/10'}`}
              >
                <Paintbrush size={12} />
                <span>Brush</span>
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg ${tool === 'eraser' ? 'bg-blue-600 text-white' : 'bg-slate-200/70 dark:bg-white/10'}`}
              >
                <Eraser size={12} />
                <span>Eraser</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Color ${c}`}
                  onClick={() => {
                    setColor(c);
                    setTool('brush');
                  }}
                  style={{ backgroundColor: c }}
                  className={`w-5 h-5 rounded-full border ${
                    color === c && tool === 'brush' ? 'ring-2 ring-blue-500 ring-offset-1 ring-offset-slate-900 border-white' : 'border-white/25'
                  }`}
                />
              ))}
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>Size {brushSize}px</span>
              <input
                type="range"
                min={2}
                max={28}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-24"
              />
            </label>
          </div>

          <div className="flex-1 flex items-center justify-center p-4 bg-slate-950/70 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={640}
              height={400}
              onPointerDown={startDraw}
              onPointerMove={moveDraw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="max-w-full max-h-full rounded-xl border border-white/15 cursor-crosshair touch-none shadow-2xl"
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex min-h-0">
          <aside className="w-48 border-r border-slate-200 dark:border-white/10 p-2 space-y-1 overflow-y-auto os-scroll">
            {mediaFiles.map((m) => (
              <button
                key={m.path}
                type="button"
                onClick={() => setSelectedMedia(m.path)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left ${
                  mediaNode?.path === m.path ? 'bg-blue-600 text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                }`}
              >
                <ImageIcon size={13} className="shrink-0" />
                <span className="truncate">{m.name}</span>
              </button>
            ))}
          </aside>
          <div className="flex-1 flex items-center justify-center p-6 bg-slate-950/80">
            {mediaSrc ? (
              <img
                src={mediaSrc}
                alt={mediaNode?.name || 'Media preview'}
                className="max-w-full max-h-full object-contain rounded-xl border border-white/10 shadow-xl"
              />
            ) : (
              <div className="text-slate-400">No image selected. Draw in Canvas Studio and save to Pictures!</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
