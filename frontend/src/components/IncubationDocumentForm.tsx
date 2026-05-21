import { useState, useEffect } from 'react';
import { FileText, Plus, Trash2, Download, Save, Send, Loader2, CheckCircle2, Clock } from 'lucide-react';
import { ScrollToSign, DocStatusBadge } from './ScrollToSign';
import { AgreementLetterTemplate } from './DocumentTemplates';
import { PdfProposalViewer } from './PdfProposalViewer';
import { saveDocument, submitDocument, signDocument, fetchPdfBlobUrl } from '@/services/incubationDocService';
import type { IncubationDocument, DocType } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import jsPDF from 'jspdf';


const DOC_LABELS: Record<DocType, string> = {
  detailed_proposal: 'Detailed Proposal',
  agreement_letter: 'Agreement Letter',
  budget_list: 'Budget List',
};

// ── Agreement Letter form (dynamic fields only) ────────────────────────────────

export function AgreementForm({ data, onChange }: { data: Record<string, unknown>; onChange: (k: string, v: unknown) => void }) {
  const coInnovators: string[] = Array.isArray(data.co_innovators) ? data.co_innovators as string[] : [];

  const addCoInnovator = () => onChange('co_innovators', [...coInnovators, '']);
  const removeCoInnovator = (i: number) => onChange('co_innovators', coInnovators.filter((_, idx) => idx !== i));
  const updateCoInnovator = (i: number, val: string) => {
    const rows = [...coInnovators];
    rows[i] = val;
    onChange('co_innovators', rows);
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Fill in the dynamic fields below. The full agreement text (Articles 1–12) is fixed and will appear in the document preview and PDF.
      </p>

      <div className="grid md:grid-cols-2 gap-4">
        {[
          { key: 'mentor_name', label: 'Project Mentor / Coach Name' },
          { key: 'project_title', label: 'Project Title' },
        ].map(f => (
          <div key={f.key}>
            <label className="block text-xs font-semibold text-foreground mb-1.5">{f.label}</label>
            <input
              type="text"
              value={String(data[f.key] || '')}
              onChange={e => onChange(f.key, e.target.value)}
              className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              placeholder={`Enter ${f.label.toLowerCase()}...`}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Lead Innovator Name</label>
        <input
          type="text"
          value={String(data.innovator_lead || '')}
          onChange={e => onChange('innovator_lead', e.target.value)}
          className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          placeholder="Enter lead innovator full name..."
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-foreground">Co-Innovators</label>
          <button onClick={addCoInnovator} className="flex items-center gap-1 text-xs text-primary font-medium hover:underline">
            <Plus className="w-3.5 h-3.5" /> Add Co-Innovator
          </button>
        </div>
        <div className="space-y-2">
          {coInnovators.length === 0 && (
            <p className="text-xs text-muted-foreground">No co-innovators added.</p>
          )}
          {coInnovators.map((name, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="text"
                value={name}
                onChange={e => updateCoInnovator(i, e.target.value)}
                className="flex-1 px-4 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                placeholder={`Co-innovator ${i + 1} full name...`}
              />
              <button onClick={() => removeCoInnovator(i)} className="text-red-400 hover:text-red-600 transition px-2">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Project Duration (months)</label>
          <input
            type="number"
            value={String(data.project_duration || '')}
            onChange={e => onChange('project_duration', e.target.value)}
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            placeholder="e.g. 6"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Approved Fund Amount (ETB)</label>
          <input
            type="number"
            value={String(data.fund_amount || '')}
            onChange={e => onChange('fund_amount', e.target.value)}
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            placeholder="e.g. 494500"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Agreement Signing Date</label>
        <input
          type="date"
          value={String(data.signing_date || '')}
          onChange={e => onChange('signing_date', e.target.value)}
          className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
        />
      </div>
    </div>
  );
}

// ── Budget List table ──────────────────────────────────────────────────────────

interface BudgetRow { item: string; quantity: string; unit_price: string; total: string; }
interface ServiceRow { service: string; provider: string; cost: string; purpose: string; }

function BudgetForm({ data, onChange }: { data: Record<string, unknown>; onChange: (k: string, v: unknown) => void }) {
  const materials: BudgetRow[] = Array.isArray(data.materials) ? data.materials as BudgetRow[] : [];
  const services: ServiceRow[] = Array.isArray(data.services) ? data.services as ServiceRow[] : [];

  const addMaterial = () => onChange('materials', [...materials, { item: '', quantity: '', unit_price: '', total: '' }]);
  const removeMaterial = (i: number) => onChange('materials', materials.filter((_, idx) => idx !== i));
  const updateMaterial = (i: number, key: keyof BudgetRow, val: string) => {
    const rows = [...materials];
    rows[i] = { ...rows[i], [key]: val };
    if (key === 'quantity' || key === 'unit_price') {
      const qty = parseFloat(key === 'quantity' ? val : rows[i].quantity) || 0;
      const price = parseFloat(key === 'unit_price' ? val : rows[i].unit_price) || 0;
      rows[i].total = (qty * price).toFixed(2);
    }
    onChange('materials', rows);
  };

  const addService = () => onChange('services', [...services, { service: '', provider: '', cost: '', purpose: '' }]);
  const removeService = (i: number) => onChange('services', services.filter((_, idx) => idx !== i));
  const updateService = (i: number, key: keyof ServiceRow, val: string) => {
    const rows = [...services];
    rows[i] = { ...rows[i], [key]: val };
    onChange('services', rows);
  };

  const totalMaterials = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  const totalServices = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-foreground">Material Budget</h4>
          <button onClick={addMaterial} className="flex items-center gap-1 text-xs text-primary font-medium hover:underline">
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>
                {['Item', 'Quantity', 'Unit Price (ETB)', 'Total (ETB)', ''].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {materials.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">No materials added.</td></tr>
              )}
              {materials.map((row, i) => (
                <tr key={i} className="bg-card">
                  {(['item', 'quantity', 'unit_price'] as const).map(k => (
                    <td key={k} className="px-2 py-1">
                      <input value={row[k]} onChange={e => updateMaterial(i, k, e.target.value)} type={k !== 'item' ? 'number' : 'text'}
                        className="w-full px-2 py-1 border border-border rounded-lg text-xs bg-background focus:border-primary transition" />
                    </td>
                  ))}
                  <td className="px-3 py-1 font-medium">{row.total || '0.00'}</td>
                  <td className="px-2 py-1">
                    <button onClick={() => removeMaterial(i)} className="text-red-400 hover:text-red-600 transition">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {materials.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={3} className="px-3 py-2 text-right">Total</td>
                  <td className="px-3 py-2 text-primary">{totalMaterials.toFixed(2)} ETB</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-bold text-foreground">Service Budget</h4>
          <button onClick={addService} className="flex items-center gap-1 text-xs text-primary font-medium hover:underline">
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>
                {['Service', 'Provider', 'Cost (ETB)', 'Purpose', ''].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">No services added.</td></tr>
              )}
              {services.map((row, i) => (
                <tr key={i} className="bg-card">
                  {(['service', 'provider', 'cost', 'purpose'] as const).map(k => (
                    <td key={k} className="px-2 py-1">
                      <input value={row[k]} onChange={e => updateService(i, k, e.target.value)} type={k === 'cost' ? 'number' : 'text'}
                        className="w-full px-2 py-1 border border-border rounded-lg text-xs bg-background focus:border-primary transition" />
                    </td>
                  ))}
                  <td className="px-2 py-1">
                    <button onClick={() => removeService(i)} className="text-red-400 hover:text-red-600 transition">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {services.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={2} className="px-3 py-2 text-right">Total</td>
                  <td className="px-3 py-2 text-primary">{totalServices.toFixed(2)} ETB</td>
                  <td colSpan={2} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(materials.length > 0 || services.length > 0) && (
        <div className="flex justify-end">
          <div className="bg-primary/10 border border-primary/20 rounded-xl px-5 py-3 text-right">
            <p className="text-xs text-muted-foreground">Grand Total</p>
            <p className="text-xl font-bold text-primary">{(totalMaterials + totalServices).toLocaleString()} ETB</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Budget List read-only view ─────────────────────────────────────────────────

function BudgetReadonlyView({ data }: { data: Record<string, unknown> }) {
  const materials: BudgetRow[] = Array.isArray(data.materials) ? data.materials as BudgetRow[] : [];
  const services: ServiceRow[] = Array.isArray(data.services) ? data.services as ServiceRow[] : [];
  const totalMaterials = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  const totalServices  = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
  const grandTotal = totalMaterials + totalServices;

  return (
    <div className="space-y-6">
      {/* Material Budget */}
      <div>
        <h4 className="text-sm font-bold text-foreground mb-3">Material Budget</h4>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>
                {['Item', 'Quantity', 'Unit Price (ETB)', 'Total (ETB)'].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {materials.length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">No materials.</td></tr>
              ) : materials.map((row, i) => (
                <tr key={i} className="bg-card">
                  <td className="px-3 py-2">{row.item || '—'}</td>
                  <td className="px-3 py-2">{row.quantity || '—'}</td>
                  <td className="px-3 py-2">{row.unit_price || '—'}</td>
                  <td className="px-3 py-2 font-medium">{row.total || '0.00'}</td>
                </tr>
              ))}
              {materials.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={3} className="px-3 py-2 text-right">Subtotal</td>
                  <td className="px-3 py-2 text-primary">{totalMaterials.toLocaleString()} ETB</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Service Budget */}
      <div>
        <h4 className="text-sm font-bold text-foreground mb-3">Service Budget</h4>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>
                {['Service', 'Provider', 'Cost (ETB)', 'Purpose'].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">No services.</td></tr>
              ) : services.map((row, i) => (
                <tr key={i} className="bg-card">
                  <td className="px-3 py-2">{row.service || '—'}</td>
                  <td className="px-3 py-2">{row.provider || '—'}</td>
                  <td className="px-3 py-2 font-medium">{row.cost || '0.00'}</td>
                  <td className="px-3 py-2">{row.purpose || '—'}</td>
                </tr>
              ))}
              {services.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={2} className="px-3 py-2 text-right">Subtotal</td>
                  <td className="px-3 py-2 text-primary">{totalServices.toLocaleString()} ETB</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grand Total */}
      {(materials.length > 0 || services.length > 0) && (
        <div className="flex justify-end">
          <div className="bg-primary/10 border border-primary/20 rounded-xl px-5 py-3 text-right">
            <p className="text-xs text-muted-foreground">Grand Total</p>
            <p className="text-xl font-bold text-primary">{grandTotal.toLocaleString()} ETB</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Budget List PDF export ─────────────────────────────────────────────────────

function exportBudgetToPdf(doc: IncubationDocument, data: Record<string, unknown>) {
  const pdf = new jsPDF();
  let y = 15;

  const addPage = () => { pdf.addPage(); y = 15; };
  const checkPage = (needed = 10) => { if (y + needed > 280) addPage(); };

  const heading = (text: string, size = 11) => {
    checkPage(8);
    pdf.setFontSize(size);
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(30, 58, 95);
    pdf.text(text, 14, y);
    y += size * 0.5 + 3;
    pdf.setTextColor(0, 0, 0);
  };

  const body = (text: string) => {
    if (!text) return;
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    const lines = pdf.splitTextToSize(String(text), 178);
    lines.forEach((line: string) => { checkPage(5); pdf.text(line, 14, y); y += 4.5; });
    y += 2;
  };

  const divider = () => {
    checkPage(4);
    pdf.setDrawColor(200, 200, 200);
    pdf.line(14, y, 196, y);
    y += 4;
  };

  heading('Budget List', 14);
  divider();

  const materials = Array.isArray(data.materials) ? data.materials as { item: string; quantity: string; unit_price: string; total: string }[] : [];
  const services = Array.isArray(data.services) ? data.services as { service: string; provider: string; cost: string; purpose: string }[] : [];

  heading('Material Budget');
  const matCols = ['Item', 'Quantity', 'Unit Price (ETB)', 'Total (ETB)'];
  const matWidths = [70, 30, 42, 40];
  checkPage(8);
  pdf.setFillColor(30, 58, 95); pdf.setTextColor(255, 255, 255); pdf.setFontSize(8); pdf.setFont('helvetica', 'bold');
  let x = 14;
  matWidths.forEach((w, i) => { pdf.rect(x, y - 3, w, 6, 'F'); pdf.text(matCols[i], x + 1, y + 0.5); x += w; });
  y += 5;
  pdf.setTextColor(0, 0, 0); pdf.setFont('helvetica', 'normal');
  materials.forEach((row, idx) => {
    checkPage(6); x = 14;
    if (idx % 2 === 0) { pdf.setFillColor(249, 250, 251); pdf.rect(14, y - 3, matWidths.reduce((a, b) => a + b, 0), 6, 'F'); }
    [row.item, row.quantity, row.unit_price, row.total].forEach((v, i) => { pdf.text(String(v || '').substring(0, 25), x + 1, y + 0.5); x += matWidths[i]; });
    y += 5;
  });
  const totalMat = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  body(`Materials Total: ${totalMat.toLocaleString()} ETB`);
  divider();

  heading('Service Budget');
  const svcCols = ['Service', 'Provider', 'Cost (ETB)', 'Purpose'];
  const svcWidths = [50, 50, 32, 50];
  checkPage(8);
  pdf.setFillColor(30, 58, 95); pdf.setTextColor(255, 255, 255); pdf.setFontSize(8); pdf.setFont('helvetica', 'bold');
  x = 14;
  svcWidths.forEach((w, i) => { pdf.rect(x, y - 3, w, 6, 'F'); pdf.text(svcCols[i], x + 1, y + 0.5); x += w; });
  y += 5;
  pdf.setTextColor(0, 0, 0); pdf.setFont('helvetica', 'normal');
  services.forEach((row, idx) => {
    checkPage(6); x = 14;
    if (idx % 2 === 0) { pdf.setFillColor(249, 250, 251); pdf.rect(14, y - 3, svcWidths.reduce((a, b) => a + b, 0), 6, 'F'); }
    [row.service, row.provider, row.cost, row.purpose].forEach((v, i) => { pdf.text(String(v || '').substring(0, 20), x + 1, y + 0.5); x += svcWidths[i]; });
    y += 5;
  });
  const totalSvc = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
  body(`Services Total: ${totalSvc.toLocaleString()} ETB`);
  divider();
  const grand = totalMat + totalSvc;
  heading(`Grand Total: ${grand.toLocaleString()} ETB`, 11);

  // Suppress unused doc warning
  void doc;

  pdf.save('Budget_List.pdf');
}

// ── Root component ─────────────────────────────────────────────────────────────

interface Props {
  startupId: string;
  documents: IncubationDocument[];
  onRefresh: () => void;
  readonly?: boolean;
  grantTotal?: number;
}

export function IncubationDocumentForm({ startupId, documents, onRefresh, readonly, grantTotal = 500000 }: Props) {
  const { user } = useAuth();
  const [activeDoc, setActiveDoc] = useState<DocType>('detailed_proposal');
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [agreementBlobUrl, setAgreementBlobUrl] = useState<string | null>(null);

  const doc = documents.find(d => d.doc_type === activeDoc);
  const agreementDoc = documents.find(d => d.doc_type === 'agreement_letter');

  useEffect(() => {
    if (doc) setFormData(doc.form_data || {});
  }, [activeDoc, doc?.id]);

  // Fetch agreement PDF as blob when available (avoids direct URL + token approach)
  useEffect(() => {
    if (!agreementDoc?.pdf_file_path) { setAgreementBlobUrl(null); return; }
    let blobUrl = '';
    fetchPdfBlobUrl(`/incubation/documents/${startupId}/agreement/pdf`)
      .then(url => { blobUrl = url; setAgreementBlobUrl(url); })
      .catch(() => setAgreementBlobUrl(null));
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startupId, agreementDoc?.pdf_file_path]);

  const role = user?.role;
  const isAdvisor = role === 'advisor';
  const isInnovator = role === 'innovator';
  const isFinallyApproved = doc?.status === 'mentor_approved' || doc?.status === 'approved';
  const canEdit = (isInnovator || isAdvisor) && !isFinallyApproved && !readonly;

  const handleFieldChange = (key: string, val: unknown) => setFormData(prev => ({ ...prev, [key]: val }));

  const handleSave = async () => {
    if (!doc || !canEdit) return;
    setSaving(true); setError('');
    try {
      await saveDocument(startupId, activeDoc, formData);
      onRefresh();
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to save.');
    } finally { setSaving(false); }
  };

  const handleSubmit = async () => {
    if (!doc) return;

    if (activeDoc === 'budget_list') {
      const materials = (formData.materials as BudgetRow[]) || [];
      const services  = (formData.services  as ServiceRow[]) || [];
      const totalMat = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
      const totalSvc = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
      if (totalMat + totalSvc > grantTotal) {
        setError(`Budget exceeds ${grantTotal.toLocaleString()} ETB limit. Please reduce your budget before submitting.`);
        return;
      }
    }

    setSubmitting(true); setError('');
    try {
      await saveDocument(startupId, activeDoc, formData);
      await submitDocument(startupId, activeDoc);
      onRefresh();
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to submit.');
    } finally { setSubmitting(false); }
  };

  const handleSign = async (signatureDataUrl: string) => {
    if (!doc) return;
    try {
      await signDocument(startupId, activeDoc, signatureDataUrl);
      onRefresh();
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to sign.');
    }
  };


  const agreementContent = (
    <AgreementLetterTemplate
      data={formData}
      innovatorSignature={doc?.innovator_signature_data}
      advisorSignature={doc?.advisor_signature_data}
      vpSignature={doc?.vp_signature_data}
      uilSignature={doc?.uil_signature_data}
    />
  );

  // Four-signatory agreement workflow — shown after mentor generates the letter
  const renderAgreementWorkflowSection = () => {
    if (!doc || !doc.mentor_id) return null;

    const { status, innovator_signed, advisor_signed, vp_signed, uil_signed } = doc;
    const allSigned = innovator_signed && advisor_signed && vp_signed && uil_signed;
    const signatories = [
      { key: 'innovator', label: 'Innovator',       signed: innovator_signed, sigData: doc.innovator_signature_data, canSign: isInnovator && !innovator_signed },
      { key: 'advisor',   label: 'Advisor',          signed: advisor_signed,   sigData: doc.advisor_signature_data,   canSign: isAdvisor  && !advisor_signed  },
      { key: 'vp',        label: 'VP (VPRTT)',       signed: vp_signed,        sigData: doc.vp_signature_data,        canSign: false },
      { key: 'uil',       label: 'UIL Directorate',  signed: uil_signed,       sigData: doc.uil_signature_data,       canSign: false },
    ] as { key: string; label: string; signed: boolean; sigData: string | null | undefined; canSign: boolean }[];

    const signedCount = signatories.filter(s => s.signed).length;
    const myEntry = signatories.find(s => s.canSign);

    return (
      <div className="space-y-4 pt-4 border-t border-border">

        {/* Completion banner */}
        {allSigned ? (
          <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-800">Agreement Letter Fully Executed</p>
              <p className="text-xs text-green-600 mt-0.5">All four parties have signed. The mentor will now issue the Award Letter.</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-xl">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-blue-800">Awaiting Signatures — {signedCount} of 4 signed</p>
              <div className="mt-2 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${(signedCount / 4) * 100}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* Four signatory status cards */}
        <div className="grid grid-cols-2 gap-3">
          {signatories.map(({ key, label, signed, sigData }) => (
            <div
              key={key}
              className={cn(
                'p-3 rounded-xl border text-xs',
                signed ? 'border-green-200 bg-green-50' : 'border-border bg-card'
              )}
            >
              <div className="flex items-center gap-1.5 mb-1">
                {signed
                  ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600 flex-shrink-0" />
                  : <div className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground/40 flex-shrink-0" />
                }
                <span className={cn('font-semibold', signed ? 'text-green-700' : 'text-muted-foreground')}>{label}</span>
              </div>
              {signed && sigData && (
                <img src={sigData} alt={`${label} signature`} className="mt-1 h-9 object-contain border border-green-200 rounded bg-white w-full" />
              )}
              {!signed && <p className="text-muted-foreground/70">Pending</p>}
            </div>
          ))}
        </div>

        {/* Sign button for current user (innovator or advisor only — VP/UIL use their own dashboards) */}
        {myEntry && status !== 'mentor_approved' && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Review the agreement document above, then add your signature below.
            </p>
            <ScrollToSign
              documentContent={agreementContent}
              signerLabel={`Sign as ${myEntry.label}`}
              existingSignature={myEntry.sigData}
              onSign={handleSign}
              disabled={myEntry.signed}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1">
        {(['detailed_proposal', 'budget_list', 'agreement_letter'] as DocType[]).map(type => {
          const d = documents.find(x => x.doc_type === type);
          return (
            <button
              key={type}
              onClick={() => setActiveDoc(type)}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors',
                activeDoc === type ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <FileText className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="hidden sm:inline">{DOC_LABELS[type]}</span>
              {d && <DocStatusBadge status={d.status} />}
            </button>
          );
        })}
      </div>

      {/* Active doc panel */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-bold text-foreground">{DOC_LABELS[activeDoc]}</h3>
            {doc && <DocStatusBadge status={doc.status} />}
            {doc?.mentor_comments && doc.status === 'revision_requested' && activeDoc !== 'detailed_proposal' && (
              <p className="text-xs text-amber-600 mt-1">Mentor note: {doc.mentor_comments}</p>
            )}
          </div>
          {/* Budget list PDF export */}
          {activeDoc === 'budget_list' && doc?.status === 'approved' && (
            <button
              onClick={() => doc && exportBudgetToPdf(doc, formData)}
              className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition"
            >
              <Download className="w-3.5 h-3.5" /> Export PDF
            </button>
          )}
        </div>

        {error && <p className="text-xs text-red-500 mb-3">{error}</p>}

        {/* ── Detailed Proposal: fully handled by PdfProposalViewer ── */}
        {activeDoc === 'detailed_proposal' && doc && (
          <PdfProposalViewer
            startupId={startupId}
            doc={doc}
            onRefresh={onRefresh}
          />
        )}

        {/* ── Agreement Letter ── */}
        {activeDoc === 'agreement_letter' && (
          <div className="space-y-6">
            {!doc?.mentor_id ? (
              /* Mentor hasn't generated the letter yet */
              <div className="flex items-center gap-4 p-5 bg-secondary/30 border border-border rounded-xl">
                <Clock className="w-6 h-6 text-muted-foreground flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-foreground">Awaiting Mentor</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    The Agreement Letter will be prepared by your mentor once both the Detailed Proposal and Budget List are approved. You will be notified when it is ready to sign.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Document — always rendered as styled HTML template (same as mentor view) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Agreement Document</p>
                    {agreementBlobUrl && (
                      <a
                        href={agreementBlobUrl}
                        download={agreementDoc?.pdf_original_name || 'AASTU_Agreement_Letter.pdf'}
                        className="flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
                      >
                        <Download className="w-3 h-3" /> Download PDF
                      </a>
                    )}
                  </div>

                  <div className="border border-border rounded-xl overflow-hidden bg-white">
                    <div className="overflow-y-auto p-5" style={{ maxHeight: 560 }}>
                      <AgreementLetterTemplate
                        data={doc?.form_data || {}}
                        innovatorSignature={doc?.innovator_signature_data}
                        advisorSignature={doc?.advisor_signature_data}
                        vpSignature={doc?.vp_signature_data}
                        uilSignature={doc?.uil_signature_data}
                      />
                    </div>
                  </div>
                </div>

                {/* Four-signatory workflow */}
                {renderAgreementWorkflowSection()}
              </>
            )}
          </div>
        )}

        {/* ── Budget List ── */}
        {activeDoc === 'budget_list' && canEdit && (
          <BudgetForm data={formData} onChange={handleFieldChange} />
        )}
        {activeDoc === 'budget_list' && !canEdit && (
          <BudgetReadonlyView data={doc?.form_data || {}} />
        )}

        {/* Action buttons — budget_list only (proposal uses PdfProposalViewer, agreement uses inline save above) */}
        {activeDoc === 'budget_list' && canEdit && doc?.status !== 'approved' && (
          <div className="flex flex-wrap gap-3 mt-6 pt-4 border-t border-border">
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition disabled:opacity-40">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Draft
            </button>
            {isInnovator && (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Submit for Review
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
