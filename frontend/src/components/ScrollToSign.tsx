import { useRef, useState, useEffect, useCallback } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { CheckCircle2, PenLine, Eraser, Download } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  documentContent: React.ReactNode;
  signerLabel?: string;
  existingSignature?: string | null;
  onSign: (signatureDataUrl: string) => void;
  disabled?: boolean;
}

export function ScrollToSign({ documentContent, signerLabel = 'Sign Document', existingSignature, onSign, disabled }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sigCanvasRef = useRef<SignatureCanvas>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [showPad, setShowPad] = useState(false);
  const [signed, setSigned] = useState(!!existingSignature);
  const [canvasWidth, setCanvasWidth] = useState(500);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 10;
    if (atBottom) setScrolledToBottom(true);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.addEventListener('scroll', handleScroll);
    return () => { if (el) el.removeEventListener('scroll', handleScroll); };
  }, [handleScroll]);

  // If content is short enough that there's no scroll, allow signing immediately
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 10) setScrolledToBottom(true);
  }, []);

  // Keep canvas internal width in sync with its rendered width to prevent stroke offset
  useEffect(() => {
    const el = canvasContainerRef.current;
    if (!el) return;
    const measure = () => setCanvasWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showPad]);

  const handleConfirmSignature = () => {
    if (!sigCanvasRef.current || sigCanvasRef.current.isEmpty()) return;
    const dataUrl = sigCanvasRef.current.toDataURL('image/png');
    onSign(dataUrl);
    setSigned(true);
    setShowPad(false);
  };

  const handleClear = () => sigCanvasRef.current?.clear();

  const handleDownload = () => {
    const canvas = sigCanvasRef.current?.getCanvas();
    if (!canvas) return;
    const off = document.createElement('canvas');
    off.width = canvas.width;
    off.height = canvas.height;
    const ctx = off.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, off.width, off.height);
    ctx.drawImage(canvas, 0, 0);
    const a = document.createElement('a');
    a.download = 'esignature.png';
    a.href = off.toDataURL('image/png');
    a.click();
  };

  if (signed || existingSignature) {
    return (
      <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-green-700 dark:text-green-300">Document Signed</p>
          {existingSignature && (
            <img
              src={existingSignature}
              alt="Signature"
              className="mt-2 h-12 object-contain border border-green-200 rounded bg-white"
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Scrollable document */}
      <div
        ref={scrollRef}
        className="h-64 overflow-y-auto border border-border rounded-xl p-4 bg-white text-sm leading-relaxed"
      >
        {documentContent}
        <div className="h-4" />
      </div>

      {!scrolledToBottom && (
        <p className="text-xs text-muted-foreground text-center">Scroll to the bottom to enable signing.</p>
      )}

      {scrolledToBottom && !showPad && (
        <button
          onClick={() => setShowPad(true)}
          disabled={disabled}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:opacity-90 transition disabled:opacity-40"
        >
          <PenLine className="w-4 h-4" /> {signerLabel}
        </button>
      )}

      {showPad && (
        <div className="border border-border rounded-xl p-4 space-y-3 bg-card">
          <p className="text-sm font-medium text-foreground">Draw your signature below:</p>
          <div ref={canvasContainerRef} className="border border-border rounded-lg overflow-hidden bg-white">
            <SignatureCanvas
              ref={sigCanvasRef}
              penColor="#1e3a5f"
              canvasProps={{ width: canvasWidth, height: 140, style: { width: '100%', display: 'block', touchAction: 'none' } }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleClear}
              className="flex items-center gap-1.5 px-4 py-2 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition"
            >
              <Eraser className="w-3.5 h-3.5" /> Clear
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-4 py-2 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition"
            >
              <Download className="w-3.5 h-3.5" /> Download PNG
            </button>
            <button
              onClick={handleConfirmSignature}
              className="flex items-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Confirm Signature
            </button>
            <button
              onClick={() => setShowPad(false)}
              className="ml-auto px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper badge for doc status
export function DocStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft:                'bg-gray-100 text-gray-600',
    submitted:            'bg-blue-100 text-blue-700',
    submitted_to_advisor: 'bg-blue-100 text-blue-700',
    revision_requested:   'bg-amber-100 text-amber-700',
    advisor_signed:       'bg-indigo-100 text-indigo-700',
    advisor_approved:     'bg-indigo-100 text-indigo-700',
    sent_to_mentor:       'bg-purple-100 text-purple-700',
    approved:             'bg-green-100 text-green-700',
    mentor_approved:      'bg-green-100 text-green-700',
    rejected:             'bg-red-100 text-red-700',
  };
  const label: Record<string, string> = {
    draft:                'Draft',
    submitted:            'Submitted',
    submitted_to_advisor: 'Submitted to Advisor',
    revision_requested:   'Revision Needed',
    advisor_signed:       'Advisor Approved',
    advisor_approved:     'Advisor Approved',
    sent_to_mentor:       'Sent to Mentor',
    approved:             'Mentor Approved',
    mentor_approved:      'Mentor Approved',
    rejected:             'Rejected',
  };
  return (
    <span className={cn('inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide', map[status] || map.draft)}>
      {label[status] || status}
    </span>
  );
}
