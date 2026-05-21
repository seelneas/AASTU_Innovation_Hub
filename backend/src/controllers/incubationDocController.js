const db = require('../config/db');
const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const { createNotificationInternal } = require('./notificationController');
const { mentorWorkspaceLink } = require('../utils/mentorNotificationLinks');
const { resolveUploadPath, fileExistsOnDisk, BACKEND_ROOT } = require('../utils/uploadPaths');

function proposalPdfMissingResponse(res) {
  return res.status(400).json({
    success: false,
    error: {
      code: 'PDF_FILE_MISSING',
      message:
        'The proposal PDF file is missing on the server (it may have been removed or never uploaded on this machine). Please upload your proposal PDF again, then sign and submit.',
    },
  });
}

// ── PDF generation helpers ────────────────────────────────────────────────────

function sigBuffer(dataUrl) {
  if (!dataUrl) return null;
  try {
    const base64 = dataUrl.replace(/^data:image\/[a-z]+;base64,/, '');
    return Buffer.from(base64, 'base64');
  } catch { return null; }
}

async function generateAgreementPdfBuffer(formData, innovatorSig, advisorSig, startupName, vpSig, uilSig) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const BLUE = '#1e3a5f', GRAY = '#374151', LGRAY = '#6b7280';

    // ── Header ────────────────────────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(13).fillColor(BLUE)
       .text('ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY', { align: 'center' });
    doc.font('Helvetica').fontSize(10).fillColor(GRAY)
       .text('Office of University-Industry Linkage and Technology Transfer', { align: 'center' });
    doc.moveDown(0.3);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(BLUE)
       .text('INTERNAL INNOVATION FUND AGREEMENT CONTRACT', { align: 'center' });
    const lineY = doc.y + 4;
    doc.moveTo(50, lineY).lineTo(545, lineY).strokeColor(BLUE).lineWidth(1.5).stroke();
    doc.y = lineY + 12;

    // ── Project details ───────────────────────────────────────────────────────
    const fields = [
      ['Startup / Project Name', startupName],
      ['Project Title', formData.project_title || '—'],
      ['Lead Innovator', formData.innovator_lead || '—'],
      ['Co-Innovators', Array.isArray(formData.co_innovators) && formData.co_innovators.length ? formData.co_innovators.join(', ') : '—'],
      ['Project Mentor', formData.mentor_name || '—'],
      ['Project Duration', formData.project_duration ? `${formData.project_duration} months` : '—'],
      ['Approved Fund Amount', formData.fund_amount ? `ETB ${Number(formData.fund_amount).toLocaleString()}` : '—'],
      ['Signing Date', formData.signing_date || '—'],
    ];
    fields.forEach(([label, value]) => {
      doc.font('Helvetica-Bold').fontSize(10).fillColor(BLUE).text(label + ': ', { continued: true });
      doc.font('Helvetica').fontSize(10).fillColor(GRAY).text(String(value));
      doc.moveDown(0.3);
    });

    // ── Section divider ───────────────────────────────────────────────────────
    doc.moveDown(0.8);
    const divY = doc.y;
    doc.moveTo(50, divY).lineTo(545, divY).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
    doc.y = divY + 12;

    doc.font('Helvetica-Bold').fontSize(11).fillColor(BLUE).text('Signatures');
    doc.moveDown(0.6);

    // ── Helper to draw a single signature box ────────────────────────────────
    function drawSigBox(x, y, w, h, roleLabel, nameLabel, sigData) {
      // Role label
      doc.font('Helvetica-Bold').fontSize(8).fillColor(BLUE).text(roleLabel, x, y, { width: w, lineBreak: false });
      // Box
      const boxY = y + 13;
      doc.rect(x, boxY, w, h).strokeColor('#d1d5db').lineWidth(0.5).stroke();
      // Signature image or placeholder
      const buf = sigBuffer(sigData);
      if (buf) {
        try { doc.image(buf, x + 3, boxY + 3, { fit: [w - 6, h - 6] }); } catch {}
      } else {
        doc.font('Helvetica-Oblique').fontSize(8).fillColor('#9ca3af')
           .text('Pending', x, boxY + h / 2 - 5, { width: w, align: 'center', lineBreak: false });
      }
      // Underline
      const lineY2 = boxY + h + 5;
      doc.moveTo(x, lineY2).lineTo(x + w, lineY2).strokeColor('#9ca3af').lineWidth(0.3).stroke();
      // Name / role label below
      if (nameLabel) {
        doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
           .text(nameLabel, x, lineY2 + 3, { width: w, lineBreak: false });
      }
    }

    // ── Row 1: VP (VPRTT), UIL Directorate, Advisor/Project Mentor ──────────
    const BOX_W3 = 155, BOX_H = 62;
    const GAP3 = 12;
    const ROW1_Y = doc.y;
    const x1 = 50, x2 = x1 + BOX_W3 + GAP3, x3 = x2 + BOX_W3 + GAP3;

    drawSigBox(x1, ROW1_Y, BOX_W3, BOX_H, 'VP (VPRTT Office)', 'Signature & Date', vpSig);
    drawSigBox(x2, ROW1_Y, BOX_W3, BOX_H, 'UIL and TT Directorate', 'Signature & Date', uilSig);
    drawSigBox(x3, ROW1_Y, BOX_W3, BOX_H, 'Project Mentor / Coach (Advisor)', 'Signature & Date', advisorSig);

    // ── Row 2: Lead Innovator ─────────────────────────────────────────────────
    const ROW2_Y = ROW1_Y + BOX_H + 28;
    const BOX_W2 = 240;

    drawSigBox(50, ROW2_Y, BOX_W2, BOX_H,
      'Lead Innovator',
      String(formData.innovator_lead || 'Innovator'),
      innovatorSig
    );

    // Co-innovators (physical sign placeholders)
    const coInnovators = Array.isArray(formData.co_innovators) ? formData.co_innovators : [];
    coInnovators.forEach((name, i) => {
      const coX = 50 + (BOX_W2 + 12) * (i + 1);
      if (coX + BOX_W2 > 545) return; // don't overflow page width
      drawSigBox(coX, ROW2_Y, BOX_W2, BOX_H,
        `Co-Innovator ${i + 1}`,
        String(name || ''),
        null
      );
    });

    doc.end();
  });
}

function etbToWords(amount) {
  const n = Math.floor(Number(amount));
  if (!n || n <= 0) return 'Zero';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven',
                 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
                 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function below1000(x) {
    if (x === 0) return '';
    if (x < 20) return ones[x];
    if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? '-' + ones[x % 10] : '');
    return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + below1000(x % 100) : '');
  }
  const parts = [];
  if (n >= 1000000) parts.push(below1000(Math.floor(n / 1000000)) + ' Million');
  if (Math.floor(n / 1000) % 1000 !== 0) parts.push(below1000(Math.floor(n / 1000) % 1000) + ' Thousand');
  if (n % 1000 !== 0) parts.push(below1000(n % 1000));
  return parts.join(' ');
}

async function generateAwardLetterPdfBuffer(formData, startupName) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ margin: 72, size: 'A4' });
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const BLUE = '#1e3a5f', GRAY = '#374151', LGRAY = '#6b7280';
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const titlePart = String(formData.recipient_title || '').trim();
    const namePart  = String(formData.recipient_name  || '').trim();
    const recipientFull = [titlePart, namePart].filter(Boolean).join(' ') || '___________';
    const fundWords  = String(formData.fund_amount_words || etbToWords(formData.fund_amount || 0));
    const fundNum    = formData.fund_amount ? Number(formData.fund_amount).toLocaleString('en-US') : '___________';
    const projectTitle = String(formData.project_title || startupName || '___________');
    const codeNo     = String(formData.code_no || '___________');
    const refNo      = String(formData.ref_no  || '___________');
    const dateVal    = String(formData.date    || today);

    // ── Letterhead ────────────────────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(13).fillColor(BLUE)
       .text('ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY', { align: 'center' });
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
       .text(
         'Document No.: VPRT/RD/OF/007  |  Award Letter for Internal Innovation Grant  |  Issue No.: 1  |  Page 1 of 1',
         { align: 'center' }
       );

    const lineY = doc.y + 8;
    doc.moveTo(72, lineY).lineTo(523, lineY).strokeColor(BLUE).lineWidth(1.5).stroke();
    doc.y = lineY + 14;

    // ── Ref.No. / Date row (two separate absolute-positioned blocks) ──────────
    const rowY = doc.y;

    // Left block: Ref.No.
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRAY)
       .text('Ref.No.: ', 72, rowY, { continued: true, lineBreak: false })
       .font('Helvetica').fillColor(GRAY)
       .text(refNo, { lineBreak: false });

    // Right block: Date  (absolute position, new text call — no continued)
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRAY)
       .text('Date: ', 360, rowY, { continued: true, lineBreak: false })
       .font('Helvetica').fillColor(GRAY)
       .text(dateVal, { lineBreak: false });

    doc.y = rowY + 26;
    doc.x = 72; // reset x cursor after absolute-positioned Date text

    // ── To block ──────────────────────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRAY)
       .text('To: ', { continued: true, lineBreak: false })
       .font('Helvetica')
       .text(`${recipientFull} (Mentor/Coach)`);
    doc.font('Helvetica').fontSize(10).fillColor(GRAY)
       .text('AASTU', { indent: 28 });
    doc.moveDown(0.8);

    // ── Subject ───────────────────────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRAY)
       .text('Subject: ', { continued: true, lineBreak: false })
       .font('Helvetica-Oblique').fillColor(GRAY)
       .text('Letter of Award for Internal Innovation Grant');
    doc.moveDown(0.8);

    // ── Salutation ────────────────────────────────────────────────────────────
    doc.font('Helvetica').fontSize(10).fillColor(GRAY)
       .text(`Dear ${recipientFull},`);
    doc.moveDown(0.6);

    // ── Body paragraph 1 ─────────────────────────────────────────────────────
    doc.font('Helvetica').fontSize(10).fillColor(GRAY).text(
      `The Office of The Vice President for Research and Technology Transfer is pleased to inform you that your innovation project proposal application for internal grant entitled: "${projectTitle}" (Code No. is ${codeNo}) has been accepted with the grant award of Ethiopian Birr (ETB) ${fundWords} (${fundNum}.00 ETB). This grant is payable only according to the Innovation Project proposal and the progress you have made from the date of agreement of the project. You and the Innovators are expected to settle all financial matters before the final due date of your project.`,
      { lineGap: 3, align: 'justify' }
    );
    doc.moveDown(0.8);

    // ── Body paragraph 2 ─────────────────────────────────────────────────────
    doc.font('Helvetica').fontSize(10).fillColor(GRAY).text(
      'Meanwhile, you are required to sign the Innovation Grant Agreement enclosed with this letter. Please note that the grant will not start to effect unless the agreement is duly signed. The Office of VPRTT extends best wishes for the success of your project undertakings.',
      { lineGap: 3, align: 'justify' }
    );
    doc.moveDown(2);

    doc.font('Helvetica').fontSize(10).fillColor(GRAY).text('Sincerely Yours,');
    doc.moveDown(3);

    // ── CC section ────────────────────────────────────────────────────────────
    const divY = doc.y;
    doc.moveTo(72, divY).lineTo(523, divY).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
    doc.y = divY + 8;

    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRAY).text('Cc.');
    [
      'President Office',
      'RTT Vice President Office',
      'UiLTT Directorate Office',
      'IIC-IPR Coordination office',
      'Finance Directorate',
      'Procurement Administration Directorate',
      'Construction Quality and Technology CoE',
      'College of Engineering',
      'Innovators (2)',
    ].forEach(item => {
      doc.font('Helvetica').fontSize(9).fillColor(GRAY).text(`- ${item}`);
    });

    // ── Footer ────────────────────────────────────────────────────────────────
    doc.moveDown(1);
    const footY = doc.y;
    doc.moveTo(72, footY).lineTo(523, footY).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
    doc.y = footY + 6;
    doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
       .text(
         'AASTU  |  P.O.Box 16417, Addis Ababa, Ethiopia  |  Tel. +251-118-120-509  |  www.aastu.edu.et',
         { align: 'center' }
       );

    doc.end();
  });
}

// ── Proposal PDF generation from form_data ────────────────────────────────────
async function generateProposalPdfBuffer(formData, innovatorSig, advisorSig) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({ margin: 50, size: 'A4', autoFirstPage: true });
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const BLUE = '#1e3a5f', GRAY = '#374151', LGRAY = '#6b7280';
    const fd = formData || {};

    // ── Header ──────────────────────────────────────────────────────────────
    doc.font('Helvetica-Bold').fontSize(13).fillColor(BLUE)
       .text('ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY', { align: 'center' });
    doc.font('Helvetica').fontSize(10).fillColor(GRAY)
       .text('Innovation Incubation Grant Proposal Application Form', { align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
       .text('Document No.: VPRT/LTT/OF/002  |  Issue No.: 1', { align: 'center' });
    const lineY = doc.y + 6;
    doc.moveTo(50, lineY).lineTo(545, lineY).strokeColor(BLUE).lineWidth(1.5).stroke();
    doc.y = lineY + 12;

    function sectionHeader(text) {
      if (doc.y > 700) doc.addPage();
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(9).fillColor(BLUE)
         .text(text, { characterSpacing: 0.2 });
      doc.moveDown(0.2);
    }

    function sectionText(text, fallback = '—') {
      const content = text && String(text).trim() ? String(text) : fallback;
      doc.font('Helvetica').fontSize(10).fillColor(GRAY).text(content, { lineGap: 2 });
    }

    // ── Section 1: Team Members ──────────────────────────────────────────────
    sectionHeader('1. LEAD APPLICANT & TEAM MEMBERS');
    const members = Array.isArray(fd.team_members) ? fd.team_members : [];
    if (members.length === 0) {
      doc.font('Helvetica-Oblique').fontSize(10).fillColor(LGRAY).text('No team members listed.');
    } else {
      const cols = [28, 130, 150, 110, 100];
      const headers = ['No.', 'Full Name', 'Email', 'Phone', 'Role'];
      const tableY = doc.y;
      let x = 50;
      headers.forEach((h, i) => {
        doc.rect(x, tableY, cols[i], 16).fillColor(BLUE).fill();
        doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8)
           .text(h, x + 3, tableY + 4, { width: cols[i] - 6, lineBreak: false });
        x += cols[i];
      });
      doc.y = tableY + 16;
      members.forEach((m, idx) => {
        const rowY = doc.y;
        const rowBg = idx % 2 === 0 ? '#f9fafb' : '#ffffff';
        const totalW = cols.reduce((a, b) => a + b, 0);
        doc.rect(50, rowY, totalW, 16).fillColor(rowBg).fill();
        const cells = [String(idx + 1), m.name || '—', m.email || '—', m.phone || '—', m.role || '—'];
        x = 50;
        cells.forEach((c, i) => {
          doc.fillColor(GRAY).font('Helvetica').fontSize(8)
             .text(c, x + 3, rowY + 4, { width: cols[i] - 6, lineBreak: false });
          x += cols[i];
        });
        doc.y = rowY + 16;
      });
    }

    // ── Sections 2–20: text fields ──────────────────────────────────────────
    const textSections = [
      ['2. NAME / TITLE OF THE INNOVATION INCUBATION PROJECT', 'project_title'],
      ['3. THEMATIC AREA', 'thematic_area'],
      ['4. SUMMARY BACKGROUND CONTEXT (Max. 150 words)', 'summary_background'],
      ['5. BRIEF DESCRIPTION — OBJECTIVES, CORE FUNCTIONS, MAIN COMPONENTS (Max. 600 words)', 'description_objectives'],
      ['6. WHAT MAKES THIS INNOVATION NEW AND INNOVATIVE? (Max. 100 words)', 'innovation_novelty'],
      ['7. WHERE WILL THE PRODUCT / SERVICE BE PILOTED AND COMMERCIALIZED? (Max. 100 words)', 'pilot_plan'],
      ['8. SIMILAR PRODUCTS / SERVICES IN THE MARKET? (Max. 100 words)', 'market_comparison'],
      ['9. TECHNICAL AND ECONOMIC FEASIBILITY (Max. 100 words)', 'feasibility'],
      ['10. EXPECTED RESULTS (Max. 100 words)', 'expected_results'],
      ['11. TARGET BENEFICIARIES', 'target_beneficiaries'],
      ['12. HOW DOES THE PRODUCT / SERVICE ADDRESS BENEFICIARY NEEDS? (Max. 100 words)', 'beneficiary_needs'],
      ['13. SOCIAL, ECONOMIC AND DEVELOPMENT OUTCOMES (Max. 100 words)', 'social_economic_outcomes'],
      ['14. EXPECTED OUTPUTS AND LONG-TERM IMPACT (Max. 200 words)', 'expected_outputs'],
      ['15. HOW WILL YOU MEASURE SUCCESS?', 'success_measurement'],
      ['16. UNANTICIPATED CHALLENGES AND MITIGATION STRATEGIES (Max. 100 words)', 'challenges_mitigation'],
      ['17. ADDITIONAL INFORMATION (Max. 100 words)', 'additional_info'],
      ['18. BUDGET ESTIMATE SUMMARY', 'budget_estimate'],
      ['19. SCHEDULE OF ACTIVITIES / TIMETABLE', 'schedule'],
      ['20. REFERENCES', 'references'],
    ];
    for (const [header, key] of textSections) {
      sectionHeader(header);
      sectionText(fd[key]);
    }

    // ── Section 21: Declaration ──────────────────────────────────────────────
    sectionHeader('21. DECLARATION OF APPLICANTS');
    doc.font('Helvetica-Oblique').fontSize(9).fillColor(GRAY)
       .text(
         'We declare that the information presented in this form and accompanying documents is true and verifiable. ' +
         "We further understand that there is no legal recourse possible against the evaluation panel's decision, " +
         'including in the event of non-selection or rejection; or, if an award is made but we do not complete ' +
         'the detailed work plan within the specified time-frame or it is considered of insufficient quality as ' +
         'determined by the University.',
         { lineGap: 2 }
       );
    doc.moveDown(1.2);

    // ── Signature boxes at end ───────────────────────────────────────────────
    // Ensure signatures fit on the same page
    const sigH = 80;
    if (doc.y + sigH + 40 > doc.page.height - doc.page.margins.bottom) doc.addPage();

    const sigBaseY = doc.y;
    const BOX_W = 220, BOX_H = 70;
    const LEFT = 50, RIGHT = 310;

    // Innovator box
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRAY).text('LEAD INNOVATOR / APPLICANT', LEFT, sigBaseY);
    doc.rect(LEFT, sigBaseY + 14, BOX_W, BOX_H).strokeColor('#d1d5db').lineWidth(0.5).stroke();
    const inBuf = sigBuffer(innovatorSig);
    if (inBuf) {
      try { doc.image(inBuf, LEFT + 4, sigBaseY + 16, { fit: [BOX_W - 8, BOX_H - 4] }); } catch {}
    }
    doc.moveTo(LEFT, sigBaseY + 14 + BOX_H + 6).lineTo(LEFT + BOX_W, sigBaseY + 14 + BOX_H + 6)
       .strokeColor('#9ca3af').lineWidth(0.3).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
       .text('Signature & Date', LEFT, sigBaseY + 14 + BOX_H + 9);

    // Advisor box
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRAY).text('ADVISOR / SUPERVISOR', RIGHT, sigBaseY);
    doc.rect(RIGHT, sigBaseY + 14, BOX_W, BOX_H).strokeColor('#d1d5db').lineWidth(0.5).stroke();
    const adBuf = sigBuffer(advisorSig);
    if (adBuf) {
      try { doc.image(adBuf, RIGHT + 4, sigBaseY + 16, { fit: [BOX_W - 8, BOX_H - 4] }); } catch {}
    }
    doc.moveTo(RIGHT, sigBaseY + 14 + BOX_H + 6).lineTo(RIGHT + BOX_W, sigBaseY + 14 + BOX_H + 6)
       .strokeColor('#9ca3af').lineWidth(0.3).stroke();
    doc.font('Helvetica').fontSize(8).fillColor(LGRAY)
       .text('Signature & Date', RIGHT, sigBaseY + 14 + BOX_H + 9);

    doc.end();
  });
}

// Helper: verify access to a startup's docs
async function resolveStartup(req, startupId) {
  const role = req.user.role;
  const userId = req.user.id;

  const startupRow = await db.query(`SELECT * FROM startups WHERE id = $1`, [startupId]);
  if (startupRow.rows.length === 0) return null;
  const startup = startupRow.rows[0];

  if (role === 'STU' && startup.user_id !== userId) return null;
  if (role === 'MTR') {
    const check = await db.query(
      `SELECT 1 FROM mentor_assignments ma
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       WHERE s.id = $1 AND ma.mentor_id = $2 AND ma.is_active = TRUE`,
      [startupId, userId]
    );
    if (check.rows.length === 0) return null;
  }
  if (role === 'ADV') {
    const check = await db.query(
      `SELECT 1 FROM advisor_connections WHERE startup_id = $1 AND advisor_id = $2 AND status = 'accepted'`,
      [startupId, userId]
    );
    if (check.rows.length === 0) return null;
  }
  return startup;
}

/**
 * GET /api/v1/incubation/documents/:startupId
 * All 3 documents for a startup (creates stubs if missing)
 */
exports.getDocuments = async (req, res) => {
  try {
    const { startupId } = req.params;
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const existing = await db.query(
      `SELECT * FROM incubation_documents WHERE startup_id = $1 ORDER BY doc_type`,
      [startupId]
    );

    const docTypes = ['detailed_proposal', 'agreement_letter', 'budget_list'];
    const docs = {};
    for (const d of existing.rows) docs[d.doc_type] = d;

    const toCreate = docTypes.filter(t => !docs[t]);
    for (const docType of toCreate) {
      const created = await db.query(
        `INSERT INTO incubation_documents (startup_id, doc_type, form_data)
         VALUES ($1, $2, '{}') ON CONFLICT (startup_id, doc_type) DO NOTHING RETURNING *`,
        [startupId, docType]
      );
      if (created.rows.length > 0) docs[docType] = created.rows[0];
    }

    const final = await db.query(
      `SELECT d.*, u.full_name AS mentor_name
       FROM incubation_documents d
       LEFT JOIN users u ON u.id = d.mentor_id
       WHERE d.startup_id = $1 ORDER BY d.doc_type`,
      [startupId]
    );

    res.json({ success: true, data: final.rows });
  } catch (err) {
    console.error('Get documents error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch documents.' } });
  }
};

/**
 * PUT /api/v1/incubation/documents/:startupId/:docType
 * Save/update form data (draft). Used for agreement_letter and budget_list.
 */
exports.saveDocument = async (req, res) => {
  try {
    const { startupId, docType } = req.params;
    const { form_data } = req.body;

    if (!['detailed_proposal', 'agreement_letter', 'budget_list'].includes(docType)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid doc_type.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const result = await db.query(
      `INSERT INTO incubation_documents (startup_id, doc_type, form_data)
       VALUES ($1, $2, $3)
       ON CONFLICT (startup_id, doc_type) DO UPDATE SET
         form_data = EXCLUDED.form_data,
         status = CASE WHEN incubation_documents.status IN ('mentor_approved', 'approved') THEN incubation_documents.status ELSE 'draft' END,
         updated_at = NOW()
       RETURNING *`,
      [startupId, docType, JSON.stringify(form_data || {})]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Save document error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save document.' } });
  }
};

/**
 * POST /api/v1/incubation/documents/:startupId/agreement/upload-pdf
 * Innovator uploads a client-generated PDF of the filled agreement letter.
 * Stored in uploads/agreements/ and the path recorded on the document row.
 */
exports.uploadAgreementPdf = async (req, res) => {
  try {
    const { startupId } = req.params;

    if (req.user.role !== 'STU') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only innovators can upload the agreement letter PDF.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'No PDF file uploaded.' } });
    }

    // Remove previous PDF if one exists
    const existing = await db.query(
      `SELECT pdf_file_path FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'agreement_letter'`,
      [startupId]
    );
    if (existing.rows[0]?.pdf_file_path) {
      const oldPath = resolveUploadPath(existing.rows[0].pdf_file_path);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    const relativePath = `uploads/agreements/${req.file.filename}`;

    const result = await db.query(
      `UPDATE incubation_documents SET
         pdf_file_path = $2,
         pdf_original_name = $3,
         updated_at = NOW()
       WHERE startup_id = $1 AND doc_type = 'agreement_letter'
       RETURNING *`,
      [startupId, relativePath, req.file.originalname]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Agreement letter document not found.' } });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Upload agreement PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to upload agreement PDF.' } });
  }
};

/**
 * GET /api/v1/incubation/documents/:startupId/agreement/pdf
 * Stream the stored agreement letter PDF to the client.
 */
exports.getAgreementPdf = async (req, res) => {
  try {
    const { startupId } = req.params;

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const row = await db.query(
      `SELECT pdf_file_path, pdf_original_name FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'agreement_letter'`,
      [startupId]
    );

    if (row.rows.length === 0 || !row.rows[0].pdf_file_path) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No agreement letter PDF has been generated yet.' } });
    }

    const filePath = resolveUploadPath(row.rows[0].pdf_file_path);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'PDF file not found on server.' } });
    }

    const originalName = row.rows[0].pdf_original_name || 'agreement_letter.pdf';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${originalName}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('Get agreement PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to serve agreement PDF.' } });
  }
};

/**
 * GET /api/v1/incubation/template/proposal
 * Serve the blank AASTU proposal template PDF for download.
 */
exports.getProposalTemplate = async (_req, res) => {
  const templatePath = path.join(__dirname, '../../public/templates/proposal_template.pdf');
  if (!fs.existsSync(templatePath)) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Template PDF not found. Please contact the coordinator.' } });
  }
  res.setHeader('Content-Disposition', 'attachment; filename="AASTU_Proposal_Template.pdf"');
  res.setHeader('Content-Type', 'application/pdf');
  fs.createReadStream(templatePath).pipe(res);
};

/**
 * GET /api/v1/incubation/template/award-letter
 * Serve the blank AASTU award letter template PDF for download.
 */
exports.getAwardLetterTemplate = async (_req, res) => {
  const templatePath = path.join(__dirname, '../../public/templates/award_letter_template.pdf');
  if (!fs.existsSync(templatePath)) {
    return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Award letter template PDF not found.' } });
  }
  res.setHeader('Content-Disposition', 'attachment; filename="AASTU_Award_Letter_Template.pdf"');
  res.setHeader('Content-Type', 'application/pdf');
  fs.createReadStream(templatePath).pipe(res);
};

/**
 * POST /api/v1/incubation/documents/:startupId/proposal/upload
 * Innovator uploads their completed proposal PDF.
 * Handled by multer middleware in routes — req.file is populated.
 */
exports.uploadProposalPdf = async (req, res) => {
  try {
    const { startupId } = req.params;

    if (req.user.role !== 'STU') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only innovators can upload a proposal PDF.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    if (!startup.is_competition_winner) {
      return res.status(403).json({ success: false, error: { code: 'WINNERS_ONLY', message: 'Proposal submission is available to competition winners only.' } });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'No PDF file uploaded.' } });
    }

    // Remove old PDF if replacing
    const existing = await db.query(
      `SELECT pdf_file_path, pdf_version, original_signed_pdf_file_path FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'detailed_proposal'`,
      [startupId]
    );
    if (existing.rows.length > 0 && existing.rows[0].pdf_file_path) {
      const oldPdfPath = existing.rows[0].pdf_file_path;
      const originalSignedPath = existing.rows[0].original_signed_pdf_file_path;
      // Never delete the originally-signed PDF — it's the immutable sign-off record.
      if (oldPdfPath !== originalSignedPath) {
        const absOldPath = resolveUploadPath(oldPdfPath);
        if (fs.existsSync(absOldPath)) fs.unlinkSync(absOldPath);
      }
    }

    const newVersion = existing.rows.length > 0 ? (existing.rows[0].pdf_version || 1) + 1 : 1;
    const relativePath = `uploads/proposals/${req.file.filename}`;
    const absNewPath = resolveUploadPath(relativePath);
    if (!absNewPath || !fs.existsSync(absNewPath)) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'UPLOAD_FAILED',
          message:
            'The PDF could not be saved on the server. Please try uploading again. If this persists, restart the backend after confirming uploads/proposals exists.',
        },
      });
    }

    const result = await db.query(
      `INSERT INTO incubation_documents (startup_id, doc_type, form_data, pdf_file_path, pdf_original_name, pdf_version, status)
       VALUES ($1, 'detailed_proposal', '{}', $2, $3, $4, 'draft')
       ON CONFLICT (startup_id, doc_type) DO UPDATE SET
         pdf_file_path = EXCLUDED.pdf_file_path,
         pdf_original_name = EXCLUDED.pdf_original_name,
         pdf_version = $4,
         status = CASE WHEN incubation_documents.status IN ('mentor_approved', 'approved') THEN incubation_documents.status ELSE 'draft' END,
         advisor_pdf_comments = '[]',
         updated_at = NOW()
       RETURNING *`,
      [startupId, relativePath, req.file.originalname, newVersion]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Upload proposal PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to upload proposal.' } });
  }
};

/**
 * GET /api/v1/incubation/documents/:startupId/proposal/pdf
 * Generate a PDF on-the-fly from the proposal's form_data, including any signatures.
 */
exports.getProposalPdf = async (req, res) => {
  try {
    const { startupId } = req.params;

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const row = await db.query(
      `SELECT form_data, innovator_signature_data, advisor_signature_data
       FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'detailed_proposal'`,
      [startupId]
    );

    if (row.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No proposal found.' } });
    }

    const { form_data, innovator_signature_data, advisor_signature_data, pdf_file_path, pdf_original_name } = row.rows[0];

    // If a stored signed PDF exists on disk (generated when advisor signed), serve it directly.
    if (pdf_file_path) {
      const absPath = resolveUploadPath(pdf_file_path);
      if (absPath && fs.existsSync(absPath)) {
        const name = pdf_original_name || 'AASTU_Detailed_Proposal.pdf';
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${name}"`);
        return fs.createReadStream(absPath).pipe(res);
      }
    }

    // Fall back: generate on-the-fly from form_data + signatures.
    const pdfBuffer = await generateProposalPdfBuffer(form_data || {}, innovator_signature_data, advisor_signature_data);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="AASTU_Detailed_Proposal_${startupId}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Get proposal PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to serve PDF.' } });
  }
};

/**
 * POST /api/v1/incubation/documents/:startupId/proposal/submit-to-advisor
 * Innovator submits their uploaded PDF to the connected advisor for review.
 */
exports.submitProposalToAdvisor = async (req, res) => {
  try {
    const { startupId } = req.params;

    if (req.user.role !== 'STU') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the innovator can submit.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    if (!startup.is_competition_winner) {
      return res.status(403).json({ success: false, error: { code: 'WINNERS_ONLY', message: 'Proposal submission is available to competition winners only.' } });
    }

    const docRow = await db.query(
      `SELECT * FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'detailed_proposal'`,
      [startupId]
    );

    const docData = docRow.rows[0];
    if (!docData) {
      return res.status(400).json({ success: false, error: { code: 'NOT_FOUND', message: 'Proposal document not found.' } });
    }

    const fd = docData.form_data || {};
    if (!fd.project_title && !fd.description_objectives && !fd.summary_background) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Complete the proposal form before submitting. At minimum fill in the project title and description.' } });
    }

    if (!docData.innovator_signed) {
      return res.status(400).json({ success: false, error: { code: 'SIGNATURE_REQUIRED', message: 'You must sign the proposal in the "Preview & Sign" tab before submitting it to your advisor.' } });
    }

    // Find connected advisor
    const advisorRow = await db.query(
      `SELECT ac.advisor_id FROM advisor_connections ac WHERE ac.startup_id = $1 AND ac.status = 'accepted' LIMIT 1`,
      [startupId]
    );

    if (advisorRow.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'NO_ADVISOR', message: 'No accepted advisor connection found. Connect with an advisor first.' } });
    }

    const advisorId = advisorRow.rows[0].advisor_id;

    const result = await db.query(
      `UPDATE incubation_documents SET
         status = 'submitted_to_advisor',
         submitted_to = 'advisor',
         advisor_pdf_comments = '[]',
         advisor_signed = FALSE,
         submitted_at = NOW(),
         updated_at = NOW()
       WHERE startup_id = $1 AND doc_type = 'detailed_proposal'
       RETURNING *`,
      [startupId]
    );

    await createNotificationInternal(
      advisorId, 'info',
      'Proposal Submitted for Review',
      `"${startup.name}" has submitted their Detailed Proposal for your review.`,
      '/dashboard/advisor?tab=documents'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Submit proposal to advisor error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit proposal.' } });
  }
};

/**
 * PATCH /api/v1/incubation/documents/:startupId/proposal/comments
 * Advisor saves section comments and sends the proposal back to the innovator.
 */
exports.saveAdvisorComments = async (req, res) => {
  try {
    const { startupId } = req.params;
    const { comments } = req.body; // Array of { section, text }

    if (req.user.role !== 'ADV') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only advisors can add comments.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    if (!Array.isArray(comments) || comments.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'comments must be a non-empty array.' } });
    }

    const stamped = comments.map(c => ({
      id: require('crypto').randomUUID(),
      section: c.section,
      text: c.text,
      created_at: new Date().toISOString(),
    }));

    const result = await db.query(
      `UPDATE incubation_documents SET
         advisor_pdf_comments = $1,
         status = 'revision_requested',
         submitted_to = NULL,
         updated_at = NOW()
       WHERE startup_id = $2 AND doc_type = 'detailed_proposal'
       RETURNING *`,
      [JSON.stringify(stamped), startupId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Document not found.' } });
    }

    // Notify innovator
    await createNotificationInternal(
      startup.user_id, 'warning',
      'Proposal Returned with Comments',
      `Your advisor has reviewed your Detailed Proposal and left ${stamped.length} comment(s). Please revise and resubmit.`,
      '/dashboard/innovator?tab=incubation'
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Save advisor comments error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save comments.' } });
  }
};

/**
 * POST /api/v1/incubation/documents/:startupId/:docType/submit
 * Innovator submits doc for mentor review (detailed_proposal requires both signatures first).
 */
exports.submitDocument = async (req, res) => {
  try {
    const { startupId, docType } = req.params;

    const startup = await resolveStartup(req, startupId);
    if (!startup || req.user.role !== 'STU') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only the innovator can submit documents.' } });
    }

    if (!startup.is_competition_winner) {
      return res.status(403).json({ success: false, error: { code: 'WINNERS_ONLY', message: 'Incubation document submission is available to competition winners only.' } });
    }

    const docRow = await db.query(
      `SELECT * FROM incubation_documents WHERE startup_id = $1 AND doc_type = $2`,
      [startupId, docType]
    );
    if (docRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Document not found.' } });
    }
    const doc = docRow.rows[0];

    if (docType === 'detailed_proposal') {
      if (!doc.pdf_file_path) {
        return res.status(400).json({ success: false, error: { code: 'PDF_REQUIRED', message: 'Upload a proposal PDF before submission.' } });
      }
      if (!fileExistsOnDisk(doc.pdf_file_path)) {
        return proposalPdfMissingResponse(res);
      }
      if (!doc.innovator_signed) {
        return res.status(400).json({ success: false, error: { code: 'SIGNATURE_REQUIRED', message: 'You must sign the proposal before it can be submitted.' } });
      }
      if (!doc.advisor_signed) {
        return res.status(400).json({ success: false, error: { code: 'ADVISOR_APPROVAL_REQUIRED', message: 'The proposal must be approved and signed by your advisor first.' } });
      }
    }

    if (docType === 'agreement_letter') {
      return res.status(400).json({ success: false, error: { code: 'AUTO_SUBMITTED', message: 'Agreement letters are automatically submitted to the mentor after the advisor signs. No manual submission is needed.' } });
    }

    if (docType === 'budget_list') {
      const budgetData = doc.form_data || {};
      const materials = Array.isArray(budgetData.materials) ? budgetData.materials : [];
      const services = Array.isArray(budgetData.services) ? budgetData.services : [];
      const totalMat = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
      const totalSvc = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
      const startupLimitRow = await db.query(`SELECT grant_total FROM startups WHERE id = $1`, [startupId]);
      const grantLimit = parseFloat(startupLimitRow.rows[0]?.grant_total || 500000);
      if (totalMat + totalSvc > grantLimit) {
        return res.status(400).json({ success: false, error: { code: 'BUDGET_EXCEEDED', message: `Budget exceeds ${grantLimit.toLocaleString()} ETB limit set by the coordinator. Please reduce your budget before submitting.` } });
      }
    }

    const mentorRow = await db.query(
      `SELECT ma.mentor_id FROM mentor_assignments ma
       JOIN innovation_applications ia ON ia.id = ma.application_id
       JOIN startups s ON s.application_id = ia.id
       WHERE s.id = $1 AND ma.is_active = TRUE LIMIT 1`,
      [startupId]
    );

    const result = await db.query(
      `UPDATE incubation_documents SET
         status = 'sent_to_mentor',
         submitted_to = 'mentor',
         submitted_at = NOW(),
         mentor_id = $3,
         updated_at = NOW()
       WHERE startup_id = $1 AND doc_type = $2
       RETURNING *`,
      [startupId, docType, mentorRow.rows[0]?.mentor_id || null]
    );

    if (mentorRow.rows.length > 0) {
      const docLabel = { detailed_proposal: 'Detailed Proposal', agreement_letter: 'Agreement Letter', budget_list: 'Budget List' }[docType];
      await createNotificationInternal(
        mentorRow.rows[0].mentor_id, 'info',
        `Document review — ${startup.name}`,
        `${startup.name} submitted ${docLabel} for review. Open Documents to approve or request changes.`,
        mentorWorkspaceLink(startupId, 'documents')
      );
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Submit document error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to submit document.' } });
  }
};

/**
 * PATCH /api/v1/incubation/documents/:startupId/:docType/sign
 * Record digital signature (advisor or innovator).
 * For detailed_proposal: advisor signing sets status to 'advisor_signed' and notifies innovator.
 */
exports.signDocument = async (req, res) => {
  try {
    const { startupId, docType } = req.params;
    const { signature_data } = req.body;
    const role = req.user.role;

    if (!['ADV', 'STU', 'VP', 'UIL'].includes(role)) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You are not permitted to sign documents.' } });
    }

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    let updateClause, params;

    if (role === 'ADV') {
      if (docType === 'agreement_letter') {
        // Advisor signs — no longer auto-submits to mentor.
        // All four parties (innovator, advisor, VP, UIL) sign in parallel after mentor generates.
        updateClause = `advisor_signed = TRUE, advisor_signature_data = $3, updated_at = NOW()`;
        params = [startupId, docType, signature_data || ''];
      } else if (docType === 'detailed_proposal') {
        // Advisor approving the proposal — auto-route directly to mentor (no innovator co-sign step).
        const dpMentorRow = await db.query(
          `SELECT ma.mentor_id FROM mentor_assignments ma
           JOIN innovation_applications ia ON ia.id = ma.application_id
           JOIN startups s ON s.application_id = ia.id
           WHERE s.id = $1 AND ma.is_active = TRUE LIMIT 1`,
          [startupId]
        );
        const dpMentorId = dpMentorRow.rows[0]?.mentor_id || null;
        updateClause = `advisor_signed = TRUE, advisor_signature_data = $3,
          status = 'sent_to_mentor', submitted_to = 'mentor',
          submitted_at = NOW(), mentor_id = $4, updated_at = NOW()`;
        params = [startupId, docType, signature_data || '', dpMentorId];
      } else {
        updateClause = `advisor_signed = TRUE, advisor_signature_data = $3, updated_at = NOW()`;
        params = [startupId, docType, signature_data || ''];
      }
    } else if (role === 'VP') {
      updateClause = `vp_signed = TRUE, vp_signature_data = $3, updated_at = NOW()`;
      params = [startupId, docType, signature_data || ''];
    } else if (role === 'UIL') {
      updateClause = `uil_signed = TRUE, uil_signature_data = $3, updated_at = NOW()`;
      params = [startupId, docType, signature_data || ''];
    } else {
      updateClause = `innovator_signed = TRUE, innovator_signature_data = $3, updated_at = NOW()`;
      params = [startupId, docType, signature_data || ''];
    }

    const result = await db.query(
      `UPDATE incubation_documents SET ${updateClause}
       WHERE startup_id = $1 AND doc_type = $2 RETURNING *`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Document not found.' } });
    }

    const updatedDoc = result.rows[0];

    // ── Agreement Letter post-sign notifications ─────────────────────────────
    if (docType === 'agreement_letter') {
      const signerLabels = { STU: 'Innovator', ADV: 'Advisor', VP: 'VP (VPRTT)', UIL: 'UIL Directorate' };
      const signerLabel = signerLabels[role] || role;

      // Notify mentor that this party has signed
      if (updatedDoc.mentor_id) {
        await createNotificationInternal(
          updatedDoc.mentor_id, 'info',
          `Agreement Letter Signed by ${signerLabel}`,
          `The ${signerLabel} has signed the Agreement Letter for "${startup.name}".`,
          mentorWorkspaceLink(startupId, 'documents')
        );
      }

      // Notify advisor when innovator signs (so they know it's their turn)
      if (role === 'STU') {
        const advisorRow = await db.query(
          `SELECT ac.advisor_id FROM advisor_connections ac
           WHERE ac.startup_id = $1 AND ac.status = 'accepted' LIMIT 1`,
          [startupId]
        );
        if (advisorRow.rows.length > 0) {
          await createNotificationInternal(
            advisorRow.rows[0].advisor_id, 'info',
            'Agreement Letter Signed by Innovator',
            `"${startup.name}" has signed the Agreement Letter. Please add your signature.`,
            '/dashboard/advisor?tab=documents'
          );
        }
      }

      // Check if all four parties have now signed → mark fully executed
      const freshDoc = await db.query(
        `SELECT innovator_signed, advisor_signed, vp_signed, uil_signed, mentor_id,
                form_data, innovator_signature_data, advisor_signature_data,
                vp_signature_data, uil_signature_data
         FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'agreement_letter'`,
        [startupId]
      );
      const fd = freshDoc.rows[0];
      if (fd && fd.innovator_signed && fd.advisor_signed && fd.vp_signed && fd.uil_signed) {
        await db.query(
          `UPDATE incubation_documents SET
             status = 'mentor_approved', approved_at = NOW(), updated_at = NOW()
           WHERE startup_id = $1 AND doc_type = 'agreement_letter'`,
          [startupId]
        );

        // Notify mentor: fully executed
        if (fd.mentor_id) {
          await createNotificationInternal(
            fd.mentor_id, 'success',
            'Agreement Letter Fully Executed',
            `The Agreement Letter for "${startup.name}" has been signed by all parties (Innovator, Advisor, VP, and UIL Directorate). You may now issue the Award Letter.`,
            mentorWorkspaceLink(startupId, 'award-letters')
          );
        }

        // Notify innovator: complete
        await createNotificationInternal(
          startup.user_id, 'success',
          'Agreement Letter Fully Executed',
          'All parties have signed your Agreement Letter. Your mentor will now issue the Award Letter.',
          '/dashboard/innovator?tab=incubation'
        );

        // Auto-generate signed PDF with all four signatures (non-fatal)
        try {
          const pdfBuf = await generateAgreementPdfBuffer(
            fd.form_data || {},
            fd.innovator_signature_data,
            fd.advisor_signature_data,
            startup.name,
            fd.vp_signature_data,
            fd.uil_signature_data
          );
          const filename = `${Date.now()}-agreement-${startupId}.pdf`;
          const relPath = `uploads/agreements/${filename}`;
          const absPath = resolveUploadPath(relPath);
          fs.mkdirSync(path.dirname(absPath), { recursive: true });
          fs.writeFileSync(absPath, pdfBuf);
          const safeName = `agreement_letter_${startup.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
          await db.query(
            `UPDATE incubation_documents SET pdf_file_path = $1, pdf_original_name = $2, updated_at = NOW()
             WHERE startup_id = $3 AND doc_type = 'agreement_letter'`,
            [relPath, safeName, startupId]
          );
        } catch (pdfErr) {
          console.error('Auto-generate agreement PDF (non-fatal):', pdfErr);
        }
      }
    }

    // ── Detailed Proposal post-sign: generate signed PDF + notifications ────
    if (role === 'ADV' && docType === 'detailed_proposal') {
      // Auto-generate signed PDF with both signatures so mentor receives the authoritative document.
      try {
        const proposalRow = await db.query(
          `SELECT form_data, innovator_signature_data, advisor_signature_data
           FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'detailed_proposal'`,
          [startupId]
        );
        const pr = proposalRow.rows[0];
        if (pr) {
          const pdfBuf = await generateProposalPdfBuffer(
            pr.form_data || {},
            pr.innovator_signature_data,
            pr.advisor_signature_data
          );
          const safeName = `${startup.name.replace(/[^a-zA-Z0-9]/g, '_')}_Proposal_Signed.pdf`;
          const filename = `${Date.now()}-proposal-${startupId}.pdf`;
          const relPath = `uploads/proposals/${filename}`;
          const absPath = resolveUploadPath(relPath);
          fs.mkdirSync(path.dirname(absPath), { recursive: true });
          fs.writeFileSync(absPath, pdfBuf);
          await db.query(
            `UPDATE incubation_documents SET
               pdf_file_path = $1, pdf_original_name = $2, updated_at = NOW()
             WHERE startup_id = $3 AND doc_type = 'detailed_proposal'`,
            [relPath, safeName, startupId]
          );
        }
      } catch (pdfErr) {
        console.error('Auto-generate signed proposal PDF (non-fatal):', pdfErr);
      }

      // Notify mentor the proposal arrived; notify innovator it was auto-sent.
      if (updatedDoc.mentor_id) {
        await createNotificationInternal(
          updatedDoc.mentor_id, 'info',
          'Detailed Proposal Submitted for Review',
          `"${startup.name}"'s Detailed Proposal has been signed by both the innovator and advisor and is ready for your review.`,
          mentorWorkspaceLink(startupId, 'documents')
        );
      }
      await createNotificationInternal(
        startup.user_id, 'success',
        'Proposal Approved by Advisor',
        'Your advisor has approved and signed the Detailed Proposal. It has been automatically submitted to your mentor for review.',
        '/dashboard/innovator?tab=incubation'
      );
    }

    res.json({ success: true, data: updatedDoc });
  } catch (err) {
    console.error('Sign document error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to sign document.' } });
  }
};

const MAX_MENTOR_REVISIONS = 15;

/**
 * Called after any document reaches mentor_approved.
 * If all 3 docs for the startup are now approved, advance pipeline_stage 4 → 5.
 * The WHERE pipeline_stage = 4 guard makes this idempotent.
 */
async function checkAndAdvanceStartup(startupId, startupName, startupUserId) {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS cnt FROM incubation_documents
     WHERE startup_id = $1 AND status IN ('approved', 'mentor_approved')`,
    [startupId]
  );
  if (parseInt(rows[0].cnt) < 3) return;

  // All docs approved — notify innovator and coordinator; graduation is a manual coordinator action
  await createNotificationInternal(
    startupUserId, 'success',
    'All Incubation Documents Approved!',
    `All 3 incubation documents for "${startupName}" have been approved. You are now eligible for graduation — your coordinator will review and advance you.`,
    '/dashboard/innovator?tab=incubation'
  );

  const coordRow = await db.query(`SELECT id FROM users WHERE role = 'CRD' LIMIT 1`);
  if (coordRow.rows.length > 0) {
    await createNotificationInternal(
      coordRow.rows[0].id, 'info',
      'Startup Ready for Graduation',
      `"${startupName}" has had all 3 incubation documents approved and is ready to be graduated. Review and advance them from the Pipeline tab.`,
      '/dashboard/coordinator?tab=pipeline'
    );
  }
}

/**
 * PATCH /api/v1/incubation/documents/:id/review
 * Mentor approves or requests revision on a submitted document.
 *
 * For detailed_proposal revision requests:
 *   - Enforces a 15-cycle resubmission limit (auto-rejects at limit).
 *   - Resets both advisor and innovator signatures so the document must go
 *     through advisor → innovator → mentor again.
 *   - Notifies BOTH the innovator AND their connected advisor.
 *   - Clears advisor PDF comments so the advisor starts fresh next cycle.
 */
exports.reviewDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, mentor_comments } = req.body;

    if (!['approved', 'revision_requested', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'status must be approved, revision_requested, or rejected.' } });
    }
    // Map the API value 'approved' to the DB status 'mentor_approved'
    const dbStatus = status === 'approved' ? 'mentor_approved' : status;

    const docRow = await db.query(`SELECT * FROM incubation_documents WHERE id = $1`, [id]);
    if (docRow.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Document not found.' } });
    }
    const doc = docRow.rows[0];

    const startupRow = await db.query(`SELECT user_id, name FROM startups WHERE id = $1`, [doc.startup_id]);
    const startup = startupRow.rows[0];
    const docLabel = { detailed_proposal: 'Detailed Proposal', agreement_letter: 'Agreement Letter', budget_list: 'Budget List' }[doc.doc_type];

    // Agreement letters can only be approved — no revision or rejection
    if (doc.doc_type === 'agreement_letter' && status !== 'approved') {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Agreement letters can only be approved by the mentor, not revised or rejected.' },
      });
    }

    await db.query(
      `INSERT INTO document_revision_history (document_id, changed_by, previous_data, comment)
       VALUES ($1, $2, $3, $4)`,
      [id, req.user.id, doc.form_data, mentor_comments || null]
    );

    // ── Detailed proposal: special revision handling ─────────────────────────
    if (doc.doc_type === 'detailed_proposal' && status === 'revision_requested') {
      const currentCount = doc.mentor_revision_count || 0;

      // Enforce 15-revision limit — auto-reject on the 16th attempt
      if (currentCount >= MAX_MENTOR_REVISIONS) {
        const rejected = await db.query(
          `UPDATE incubation_documents SET
             status = 'revision_requested',
             mentor_comments = $1,
             mentor_revision_count = $2,
             mentor_revision_source = 'mentor',
             submitted_to = NULL,
             updated_at = NOW()
           WHERE id = $3 RETURNING *`,
          [
            `MAXIMUM RESUBMISSIONS REACHED (${MAX_MENTOR_REVISIONS}). ${mentor_comments || ''}`.trim(),
            currentCount,
            id,
          ]
        );

        if (startup) {
          await createNotificationInternal(
            startup.user_id, 'error',
            'Proposal Revision Limit Reached',
            `Your Detailed Proposal has reached the maximum of ${MAX_MENTOR_REVISIONS} resubmissions and cannot be revised further. Please contact your coordinator.`,
            '/dashboard/innovator?tab=incubation'
          );
        }
        return res.json({ success: true, data: rejected.rows[0], limitReached: true });
      }

      // Reset both signatures, clear advisor comments, increment counter, notify both parties
      const result = await db.query(
        `UPDATE incubation_documents SET
           status = 'revision_requested',
           mentor_comments = $1,
           mentor_revision_count = mentor_revision_count + 1,
           mentor_revision_source = 'mentor',
           submitted_to = NULL,
           advisor_signed = FALSE,
           innovator_signed = FALSE,
           advisor_signature_data = NULL,
           innovator_signature_data = NULL,
           advisor_pdf_comments = '[]',
           approved_at = NULL,
           updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [mentor_comments || null, id]
      );

      const revisionsUsed = (currentCount + 1);
      const revisionsLeft = MAX_MENTOR_REVISIONS - revisionsUsed;

      if (startup) {
        // Notify innovator
        await createNotificationInternal(
          startup.user_id, 'warning',
          'Proposal Returned by Mentor',
          `Your mentor has returned the Detailed Proposal for revision (${revisionsUsed}/${MAX_MENTOR_REVISIONS} used, ${revisionsLeft} remaining). Revise your PDF and resubmit to your advisor. Mentor note: ${mentor_comments || 'See details'}`,
          '/dashboard/innovator?tab=incubation'
        );

        // Notify advisor — they must review and re-sign after the innovator revises
        const advisorRow = await db.query(
          `SELECT ac.advisor_id FROM advisor_connections ac
           WHERE ac.startup_id = $1 AND ac.status = 'accepted' LIMIT 1`,
          [doc.startup_id]
        );
        if (advisorRow.rows.length > 0) {
          await createNotificationInternal(
            advisorRow.rows[0].advisor_id, 'warning',
            'Proposal Revision Required — Action Needed',
            `The mentor has returned "${startup.name}"'s Detailed Proposal for revision (${revisionsUsed}/${MAX_MENTOR_REVISIONS} used). Once the innovator revises and resubmits to you, please review and re-sign.`,
            '/dashboard/advisor?tab=documents'
          );
        }
      }

      return res.json({ success: true, data: result.rows[0] });
    }

    // ── All other doc types / approval / rejection ───────────────────────────
    // Split into two queries so the approve path never reads mentor_revision_source
    // (which may not exist if migration 019 has not been applied).
    let result;
    if (dbStatus === 'mentor_approved') {
      result = await db.query(
        `UPDATE incubation_documents SET
           status = 'mentor_approved',
           mentor_comments = $1,
           approved_at = NOW(),
           updated_at = NOW()
         WHERE id = $2 RETURNING *`,
        [mentor_comments || null, id]
      );
    } else {
      result = await db.query(
        `UPDATE incubation_documents SET
           status = $1,
           mentor_comments = $2,
           mentor_revision_source = 'mentor',
           submitted_to = NULL,
           approved_at = NULL,
           updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [dbStatus, mentor_comments || null, id]
      );
    }

    if (startup) {
      const notifType = dbStatus === 'mentor_approved' ? 'success' : 'warning';
      const notifTitle = dbStatus === 'mentor_approved'
        ? `${docLabel} Approved`
        : dbStatus === 'rejected'
        ? `${docLabel} Rejected`
        : `${docLabel} Needs Revision`;
      const notifMsg = dbStatus === 'mentor_approved'
        ? `Your ${docLabel} has been approved by your mentor.`
        : dbStatus === 'rejected'
        ? `Your ${docLabel} has been rejected by your mentor. Feedback: ${mentor_comments || 'See details'}`
        : `Your mentor has requested revisions on your ${docLabel}. Comment: ${mentor_comments || 'See details'}`;
      await createNotificationInternal(
        startup.user_id, notifType, notifTitle, notifMsg,
        '/dashboard/innovator?tab=incubation'
      );
    }

    // Auto-advance to Stage 5 once all 3 docs reach mentor_approved
    if (dbStatus === 'mentor_approved' && startup) {
      await checkAndAdvanceStartup(doc.startup_id, startup.name, startup.user_id);
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Review document error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to review document.' } });
  }
};

/**
 * GET /api/v1/incubation/review-queue
 * Mentor: all submitted docs routed to mentor
 */
exports.getMentorReviewQueue = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT d.*, s.name AS startup_name, s.id AS startup_id,
              u.full_name AS innovator_name, u.email AS innovator_email
       FROM incubation_documents d
       JOIN startups s ON s.id = d.startup_id
       JOIN users u ON u.id = s.user_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
       WHERE (d.status = 'sent_to_mentor'
          OR (d.status = 'submitted' AND d.submitted_to = 'mentor'))
       ORDER BY d.submitted_at ASC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get mentor review queue error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch review queue.' } });
  }
};

exports.getPendingAgreementLetters = async (req, res) => {
  try {
    const role = req.user.role;
    const signedCol = role === 'VP' ? 'vp_signed' : 'uil_signed';

    // Return agreement letters the mentor has generated (mentor_id IS NOT NULL)
    // that this user has not yet signed, regardless of overall status.
    const result = await db.query(
      `SELECT d.*, s.name AS startup_name, s.id AS startup_id
       FROM incubation_documents d
       JOIN startups s ON s.id = d.startup_id
       WHERE d.doc_type = 'agreement_letter'
         AND d.${signedCol} = FALSE
         AND d.mentor_id IS NOT NULL
         AND d.status NOT IN ('rejected')
       ORDER BY d.submitted_at DESC NULLS LAST, d.updated_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get pending agreement letters error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch pending agreement letters.' } });
  }
};

/**
 * GET /api/v1/incubation/reviewed-docs
 * Mentor: docs already reviewed (mentor_approved, revision_requested, rejected) for their assigned startups.
 */
exports.getMentorReviewedDocs = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT d.*, s.name AS startup_name, s.id AS startup_id,
              u.full_name AS innovator_name
       FROM incubation_documents d
       JOIN startups s ON s.id = d.startup_id
       JOIN users u ON u.id = s.user_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id AND ma.mentor_id = $1 AND ma.is_active = TRUE
       WHERE d.status IN ('mentor_approved', 'revision_requested', 'rejected')
       ORDER BY d.updated_at DESC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get mentor reviewed docs error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch reviewed docs.' } });
  }
};

/**
 * GET /api/v1/incubation/documents/:startupId/agreement-letter/can-generate
 * Mentor: check whether both proposal and budget_list are approved for a startup,
 * and return the current agreement letter document (if any).
 */
exports.getMentorAgreementLetterStatus = async (req, res) => {
  try {
    const { startupId } = req.params;
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const docs = await db.query(
      `SELECT doc_type, status, form_data FROM incubation_documents WHERE startup_id = $1`,
      [startupId]
    );
    const docMap = {};
    docs.rows.forEach(d => { docMap[d.doc_type] = d; });

    const APPROVED_STATUSES = ['approved', 'mentor_approved'];
    const proposalApproved = APPROVED_STATUSES.includes(docMap.detailed_proposal?.status);
    const budgetApproved = APPROVED_STATUSES.includes(docMap.budget_list?.status);
    const canGenerate = proposalApproved && budgetApproved;

    res.json({
      success: true,
      data: {
        can_generate: canGenerate,
        proposal_approved: proposalApproved,
        budget_approved: budgetApproved,
        agreement_letter: docMap.agreement_letter || null,
        startup_name: startup.name,
      }
    });
  } catch (err) {
    console.error('Mentor agreement status error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch status.' } });
  }
};

/**
 * POST /api/v1/incubation/documents/:startupId/agreement-letter/mentor-generate
 * Mentor: save agreement letter form_data and mark it as sent to innovator for signing.
 * Only allowed when both detailed_proposal and budget_list are approved.
 */
exports.mentorGenerateAgreementLetter = async (req, res) => {
  try {
    const { startupId } = req.params;
    const { form_data } = req.body;

    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const docs = await db.query(
      `SELECT doc_type, status FROM incubation_documents WHERE startup_id = $1 AND doc_type IN ('detailed_proposal', 'budget_list')`,
      [startupId]
    );
    const docMap = {};
    docs.rows.forEach(d => { docMap[d.doc_type] = d; });
    const APPROVED = ['approved', 'mentor_approved'];
    if (!APPROVED.includes(docMap.detailed_proposal?.status) || !APPROVED.includes(docMap.budget_list?.status)) {
      return res.status(400).json({ success: false, error: { code: 'NOT_READY', message: 'Both the Detailed Proposal and Budget List must be approved before generating the agreement letter.' } });
    }

    const mentorId = req.user.id;

    const result = await db.query(
      `INSERT INTO incubation_documents (startup_id, doc_type, form_data, status, mentor_id, submitted_at)
       VALUES ($1, 'agreement_letter', $2, 'draft', $3, NOW())
       ON CONFLICT (startup_id, doc_type) DO UPDATE SET
         form_data = EXCLUDED.form_data,
         status = 'draft',
         mentor_id = EXCLUDED.mentor_id,
         submitted_at = NOW(),
         updated_at = NOW()
       RETURNING *`,
      [startupId, JSON.stringify(form_data || {}), mentorId]
    );

    const genMsg = `The Agreement Letter for "${startup.name}" has been prepared and requires your signature.`;

    // Notify innovator
    const innovatorRow = await db.query(
      `SELECT u.id FROM users u JOIN startups s ON s.user_id = u.id WHERE s.id = $1`,
      [startupId]
    );
    if (innovatorRow.rows.length > 0) {
      await createNotificationInternal(
        innovatorRow.rows[0].id, 'info',
        'Agreement Letter Ready for Signing',
        genMsg,
        '/dashboard/innovator?tab=incubation'
      );
    }

    // Notify advisor
    const advisorRow = await db.query(
      `SELECT ac.advisor_id FROM advisor_connections ac WHERE ac.startup_id = $1 AND ac.status = 'accepted' LIMIT 1`,
      [startupId]
    );
    if (advisorRow.rows.length > 0) {
      await createNotificationInternal(
        advisorRow.rows[0].advisor_id, 'info',
        'Agreement Letter Requires Your Signature',
        genMsg,
        '/dashboard/advisor?tab=documents'
      );
    }

    // Notify all VP and UIL users
    const vpUilUsers = await db.query(
      `SELECT id, role FROM users WHERE role IN ('VP', 'UIL') AND is_active = TRUE`
    );
    for (const u of vpUilUsers.rows) {
      const dashLink = u.role === 'VP' ? '/dashboard/vp?tab=agreements' : '/dashboard/uil?tab=agreements';
      await createNotificationInternal(
        u.id, 'info',
        'Agreement Letter Requires Your Signature',
        genMsg,
        dashLink
      );
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Mentor generate agreement error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to generate agreement letter.' } });
  }
};

/**
 * GET /api/v1/incubation/mentor-agreement-startups
 * Mentor: list all assigned startups with their proposal/budget approval state
 * so the mentor knows which ones are ready for agreement letter generation.
 */
exports.getMentorAgreementStartups = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT
         s.id AS startup_id,
         s.name AS startup_name,
         u.full_name AS innovator_name,
         MAX(CASE WHEN d.doc_type = 'detailed_proposal' THEN d.status END) AS proposal_status,
         MAX(CASE WHEN d.doc_type = 'budget_list'       THEN d.status END) AS budget_status,
         MAX(CASE WHEN d.doc_type = 'agreement_letter'  THEN d.status END) AS agreement_status,
         MAX(CASE WHEN d.doc_type = 'agreement_letter'  THEN d.form_data::text END) AS agreement_form_data
       FROM startups s
       JOIN users u ON u.id = s.user_id
       JOIN mentor_assignments ma ON ma.application_id = s.application_id AND ma.mentor_id = $1 AND ma.is_active = TRUE
       LEFT JOIN incubation_documents d ON d.startup_id = s.id
       GROUP BY s.id, s.name, u.full_name`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('getMentorAgreementStartups error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch startups.' } });
  }
};

/**
 * GET /api/v1/incubation/completed-agreements
 * Mentor: all mentor-approved agreement letters with their signature and award letter status.
 */
exports.getMentorCompletedAgreements = async (req, res) => {
  try {
    const mentorId = req.user.id;
    const result = await db.query(
      `SELECT d.*, s.name AS startup_name, s.id AS startup_id,
              u.full_name AS innovator_name,
              al.id AS award_letter_id,
              al.status AS award_letter_status,
              al.issued_at AS award_letter_issued_at,
              al.form_data AS award_letter_form_data
       FROM incubation_documents d
       JOIN startups s ON s.id = d.startup_id
       JOIN users u ON u.id = s.user_id
       JOIN innovation_applications ia ON ia.id = s.application_id
       JOIN mentor_assignments ma ON ma.application_id = ia.id
         AND ma.mentor_id = $1 AND ma.is_active = TRUE
       LEFT JOIN award_letters al ON al.startup_id = s.id
       WHERE d.doc_type = 'agreement_letter'
         AND d.status = 'mentor_approved'
       ORDER BY d.approved_at DESC`,
      [mentorId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get mentor completed agreements error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch completed agreements.' } });
  }
};

// ── Award Letter ──────────────────────────────────────────────────────────────

/**
 * GET /api/v1/incubation/documents/:startupId/award-letter/prefill
 * Mentor: get auto-filled data for the award letter form.
 */
exports.getAwardLetterPrefill = async (req, res) => {
  try {
    const { startupId } = req.params;
    if (req.user.role !== 'MTR') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only mentors can access prefill data.' } });
    }
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    const [agreementRow, budgetRow, mentorRow] = await Promise.all([
      db.query(`SELECT form_data FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'agreement_letter'`, [startupId]),
      db.query(`SELECT form_data FROM incubation_documents WHERE startup_id = $1 AND doc_type = 'budget_list'`, [startupId]),
      db.query(`SELECT full_name FROM users WHERE id = $1`, [req.user.id]),
    ]);

    const aData = agreementRow.rows[0]?.form_data || {};
    const bData = budgetRow.rows[0]?.form_data || {};
    const materials = Array.isArray(bData.materials) ? bData.materials : [];
    const services = Array.isArray(bData.services) ? bData.services : [];
    const budgetTotal = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0)
                      + services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);

    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

    res.json({
      success: true,
      data: {
        recipient_title: 'Mr.',
        recipient_name: mentorRow.rows[0]?.full_name || '',
        project_title: aData.project_title || '',
        fund_amount: budgetTotal > 0 ? String(budgetTotal) : String(aData.fund_amount || ''),
        ref_no: '',
        date: dateStr,
        code_no: '',
      },
    });
  } catch (err) {
    console.error('Get award letter prefill error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch prefill data.' } });
  }
};

/**
 * POST /api/v1/incubation/documents/:startupId/award-letter
 * Mentor issues the award letter: generates PDF, saves to DB, notifies innovator.
 */
exports.issueAwardLetter = async (req, res) => {
  try {
    const { startupId } = req.params;
    const { form_data } = req.body;

    if (req.user.role !== 'MTR') {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only mentors can issue award letters.' } });
    }
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }

    // Verify the agreement letter is fully executed
    const agreementCheck = await db.query(
      `SELECT id FROM incubation_documents
       WHERE startup_id = $1 AND doc_type = 'agreement_letter'
         AND status = 'mentor_approved' AND vp_signed = TRUE AND uil_signed = TRUE`,
      [startupId]
    );
    if (agreementCheck.rows.length === 0) {
      return res.status(400).json({ success: false, error: { code: 'AGREEMENT_NOT_EXECUTED', message: 'Agreement letter must be fully signed by VP and UIL before issuing an award letter.' } });
    }

    // Generate PDF
    const pdfBuf = await generateAwardLetterPdfBuffer(form_data || {}, startup.name);
    const filename = `${Date.now()}-award-${startupId}.pdf`;
    const relPath = `uploads/award-letters/${filename}`;
    const absPath = resolveUploadPath(relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, pdfBuf);
    const safeName = `award_letter_${startup.name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    // Upsert award letter record
    const result = await db.query(
      `INSERT INTO award_letters (startup_id, issued_by, form_data, pdf_file_path, status, issued_at)
       VALUES ($1, $2, $3, $4, 'issued', NOW())
       ON CONFLICT (startup_id) DO UPDATE SET
         issued_by = EXCLUDED.issued_by,
         form_data = EXCLUDED.form_data,
         pdf_file_path = EXCLUDED.pdf_file_path,
         issued_at = NOW(),
         updated_at = NOW()
       RETURNING *`,
      [startupId, req.user.id, JSON.stringify(form_data || {}), relPath]
    );

    // Notify innovator
    await createNotificationInternal(
      startup.user_id, 'success',
      'Award Letter Issued',
      `Your mentor has issued the Award Letter for "${startup.name}". You can view and download it from your dashboard.`,
      '/dashboard/innovator?tab=incubation'
    );

    // Notify advisor
    const advisorConn = await db.query(
      `SELECT advisor_id FROM advisor_connections WHERE startup_id = $1 AND status = 'accepted' LIMIT 1`,
      [startupId]
    );
    if (advisorConn.rows.length > 0) {
      await createNotificationInternal(
        advisorConn.rows[0].advisor_id, 'info',
        'Award Letter Issued',
        `An Award Letter has been issued for the project "${startup.name}". Please review it from your dashboard.`,
        '/dashboard/advisor?tab=documents'
      );
    }

    // Notify VP, UIL, CRD (coordinator), PRES users
    const broadcastUsers = await db.query(
      `SELECT id, role FROM users WHERE role IN ('VP', 'UIL', 'CRD', 'PRES') AND is_active = TRUE`
    );
    const dashLinks = { VP: '/dashboard/vp?tab=award-letters', UIL: '/dashboard/uil?tab=award-letters', CRD: '/dashboard/coordinator?tab=award-letters', PRES: '/dashboard/president?tab=award-letters' };
    for (const u of broadcastUsers.rows) {
      await createNotificationInternal(
        u.id, 'info',
        'Award Letter Issued',
        `An Award Letter has been issued for the project "${startup.name}".`,
        dashLinks[u.role] || '/dashboard'
      );
    }

    res.status(201).json({ success: true, data: { ...result.rows[0], pdf_name: safeName } });
  } catch (err) {
    console.error('Issue award letter error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to issue award letter.' } });
  }
};

/**
 * GET /api/v1/incubation/documents/:startupId/award-letter
 * Returns award letter data (or 404 if not yet issued).
 */
exports.getAwardLetter = async (req, res) => {
  try {
    const { startupId } = req.params;
    console.log(`[getAwardLetter] startupId=${startupId} userId=${req.user.id} role=${req.user.role}`);
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      console.warn(`[getAwardLetter] resolveStartup returned null — 403. userId=${req.user.id} role=${req.user.role} startupId=${startupId}`);
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }
    const row = await db.query(
      `SELECT al.*, u.full_name AS issued_by_name
       FROM award_letters al
       LEFT JOIN users u ON u.id = al.issued_by
       WHERE al.startup_id = $1`,
      [startupId]
    );
    console.log(`[getAwardLetter] DB rows returned: ${row.rows.length}`);
    if (row.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No award letter has been issued yet.' } });
    }
    res.json({ success: true, data: row.rows[0] });
  } catch (err) {
    console.error('Get award letter error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch award letter.' } });
  }
};

/**
 * GET /api/v1/incubation/documents/:startupId/award-letter/pdf
 * Stream the award letter PDF.
 */
/**
 * GET /api/v1/incubation/award-letters
 * Returns all issued award letters (accessible to all authenticated staff roles).
 */
exports.getAllAwardLetters = async (_req, res) => {
  try {
    const result = await db.query(
      `SELECT al.*, s.name AS startup_name, s.id AS startup_id,
              u.full_name AS issued_by_name,
              u2.full_name AS innovator_name
       FROM award_letters al
       JOIN startups s ON s.id = al.startup_id
       JOIN users u ON u.id = al.issued_by
       JOIN users u2 ON u2.id = s.user_id
       WHERE al.status = 'issued'
       ORDER BY al.issued_at DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Get all award letters error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to fetch award letters.' } });
  }
};

exports.getAwardLetterPdf = async (req, res) => {
  try {
    const { startupId } = req.params;
    const startup = await resolveStartup(req, startupId);
    if (!startup) {
      return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied.' } });
    }
    const row = await db.query(
      `SELECT pdf_file_path, startup_id FROM award_letters WHERE startup_id = $1`,
      [startupId]
    );
    if (row.rows.length === 0 || !row.rows[0].pdf_file_path) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No award letter PDF available.' } });
    }
    const filePath = resolveUploadPath(row.rows[0].pdf_file_path);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'PDF file not found on server.' } });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="award_letter.pdf"`);
    const stream = fs.createReadStream(filePath);
    stream.on('error', (err) => {
      console.error('Award letter PDF stream error:', err.message);
      if (!res.headersSent) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'PDF file not found on server.' },
        });
      } else {
        res.end();
      }
    });
    stream.pipe(res);
  } catch (err) {
    console.error('Get award letter PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Failed to serve award letter PDF.' } });
  }
};
