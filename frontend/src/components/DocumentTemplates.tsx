// Styled HTML templates matching AASTU official documents.
// Used as scrollable previews inside ScrollToSign and as the basis for PDF export.

interface TeamMember {
  name: string;
  email: string;
  phone: string;
  role: string;
}

interface ProposalData {
  team_members?: TeamMember[];
  project_title?: string;
  thematic_area?: string;
  summary_background?: string;
  description_objectives?: string;
  innovation_novelty?: string;
  pilot_plan?: string;
  market_comparison?: string;
  feasibility?: string;
  expected_results?: string;
  target_beneficiaries?: string;
  beneficiary_needs?: string;
  social_economic_outcomes?: string;
  expected_outputs?: string;
  success_measurement?: string;
  challenges_mitigation?: string;
  additional_info?: string;
  budget_estimate?: string;
  schedule?: string;
  references?: string;
}

interface AgreementData {
  mentor_name?: string;
  innovator_lead?: string;
  co_innovators?: string[];
  project_title?: string;
  project_duration?: string;
  fund_amount?: string;
  signing_date?: string;
}

const headerStyle: React.CSSProperties = {
  textAlign: 'center',
  borderBottom: '2px solid #1e3a5f',
  paddingBottom: '12px',
  marginBottom: '16px',
};

const sectionLabelStyle: React.CSSProperties = {
  fontWeight: 700,
  fontSize: '11px',
  textTransform: 'uppercase',
  color: '#1e3a5f',
  marginTop: '14px',
  marginBottom: '4px',
  letterSpacing: '0.04em',
};

const valueStyle: React.CSSProperties = {
  fontSize: '12px',
  color: '#374151',
  lineHeight: '1.6',
  whiteSpace: 'pre-wrap',
};

const emptyStyle: React.CSSProperties = {
  ...valueStyle,
  color: '#9ca3af',
  fontStyle: 'italic',
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '11px',
  marginTop: '6px',
};

const thStyle: React.CSSProperties = {
  background: '#1e3a5f',
  color: '#fff',
  padding: '5px 8px',
  textAlign: 'left',
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: '4px 8px',
  borderBottom: '1px solid #e5e7eb',
  verticalAlign: 'top',
};

const articleStyle: React.CSSProperties = {
  marginTop: '14px',
};

const articleTitleStyle: React.CSSProperties = {
  fontWeight: 700,
  fontSize: '12px',
  color: '#1e3a5f',
  marginBottom: '6px',
};

const clauseStyle: React.CSSProperties = {
  fontSize: '12px',
  color: '#374151',
  lineHeight: '1.7',
  marginBottom: '4px',
};

function val(v: string | undefined, fallback = '___________') {
  return v && v.trim() ? v : fallback;
}

function AastuHeader({ docNo, title }: { docNo: string; title: string }) {
  return (
    <div style={headerStyle}>
      <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>አዲስ አበባ ሳይንስና ቴክኖሎጂ ዩኒቨርሲቲ</p>
      <p style={{ fontWeight: 700, fontSize: '13px', color: '#1e3a5f' }}>ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY</p>
      <p style={{ fontSize: '11px', color: '#374151', marginTop: '4px' }}>{title}</p>
      <p style={{ fontSize: '10px', color: '#9ca3af', marginTop: '2px' }}>Document No.: {docNo} &nbsp;|&nbsp; Issue No.: 1</p>
    </div>
  );
}

export function ProposalTemplate({ data, innovatorSignature, advisorSignature }: {
  data: Record<string, unknown>;
  innovatorSignature?: string | null;
  advisorSignature?: string | null;
}) {
  const d = data as ProposalData;
  const members: TeamMember[] = Array.isArray(d.team_members) ? d.team_members : [];

  return (
    <div style={{ fontFamily: 'serif', color: '#111827', padding: '4px 0' }}>
      <AastuHeader
        docNo="VPRT/LTT/OF/002"
        title="Innovation Incubation Grant Proposal Application Form"
      />

      {/* Section 1 */}
      <div style={sectionLabelStyle}>1. Lead Applicant &amp; Team Members</div>
      <table style={tableStyle}>
        <thead>
          <tr>
            {['No.', 'Full Name', 'Email Address', 'Mobile Phone', 'Role in the Team'].map(h => (
              <th key={h} style={thStyle}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {members.length === 0 ? (
            <tr>
              <td style={tdStyle}>—</td>
              <td style={tdStyle} colSpan={4}><span style={emptyStyle}>No team members added yet.</span></td>
            </tr>
          ) : members.map((m, i) => (
            <tr key={i} style={{ background: i % 2 === 0 ? '#f9fafb' : '#fff' }}>
              <td style={tdStyle}>{i + 1}</td>
              <td style={tdStyle}>{m.name || '—'}</td>
              <td style={tdStyle}>{m.email || '—'}</td>
              <td style={tdStyle}>{m.phone || '—'}</td>
              <td style={tdStyle}>{m.role || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: '10px', color: '#6b7280', marginTop: '4px' }}>* Attach CV of each team member separately (Max. 2 pages CV for each).</p>
      <p style={{ fontSize: '10px', color: '#6b7280' }}>** If the project applicants are students/alumni, include name of supervisor from the university academic staff.</p>

      <div style={sectionLabelStyle}>2. Name / Title of the Innovation Incubation Project</div>
      <p style={d.project_title ? valueStyle : emptyStyle}>{val(d.project_title)}</p>

      <div style={sectionLabelStyle}>3. Thematic Area of the Innovation Incubation Project</div>
      <p style={d.thematic_area ? valueStyle : emptyStyle}>{val(d.thematic_area)}</p>

      <div style={sectionLabelStyle}>4. Summary Background Context (Max. 150 words)</div>
      <p style={d.summary_background ? valueStyle : emptyStyle}>{val(d.summary_background)}</p>

      <div style={sectionLabelStyle}>5. Brief Description — Objectives, Core Functions, Main Components, Demand &amp; Key Users (Max. 600 words)</div>
      <p style={d.description_objectives ? valueStyle : emptyStyle}>{val(d.description_objectives)}</p>

      <div style={sectionLabelStyle}>6. What Makes This Innovation New and Innovative? (Max. 100 words)</div>
      <p style={d.innovation_novelty ? valueStyle : emptyStyle}>{val(d.innovation_novelty)}</p>

      <div style={sectionLabelStyle}>7. Where Will the Product / Service Be Piloted and Commercialized? (Max. 100 words)</div>
      <p style={d.pilot_plan ? valueStyle : emptyStyle}>{val(d.pilot_plan)}</p>

      <div style={sectionLabelStyle}>8. Similar Products / Services in the Market? (Max. 100 words)</div>
      <p style={d.market_comparison ? valueStyle : emptyStyle}>{val(d.market_comparison)}</p>

      <div style={sectionLabelStyle}>9. Technical and Economic Feasibility (Max. 100 words)</div>
      <p style={d.feasibility ? valueStyle : emptyStyle}>{val(d.feasibility)}</p>

      <div style={sectionLabelStyle}>10. Expected Results (Max. 100 words)</div>
      <p style={d.expected_results ? valueStyle : emptyStyle}>{val(d.expected_results)}</p>

      <div style={sectionLabelStyle}>11. Target Beneficiaries</div>
      <p style={d.target_beneficiaries ? valueStyle : emptyStyle}>{val(d.target_beneficiaries)}</p>

      <div style={sectionLabelStyle}>12. How Does the Product / Service Address Beneficiary Needs? (Max. 100 words)</div>
      <p style={d.beneficiary_needs ? valueStyle : emptyStyle}>{val(d.beneficiary_needs)}</p>

      <div style={sectionLabelStyle}>13. Social, Economic and Development Outcomes (Max. 100 words)</div>
      <p style={d.social_economic_outcomes ? valueStyle : emptyStyle}>{val(d.social_economic_outcomes)}</p>

      <div style={sectionLabelStyle}>14. Expected Outputs and Long-Term Impact (Max. 200 words)</div>
      <p style={d.expected_outputs ? valueStyle : emptyStyle}>{val(d.expected_outputs)}</p>

      <div style={sectionLabelStyle}>15. How Will You Measure Success?</div>
      <p style={d.success_measurement ? valueStyle : emptyStyle}>{val(d.success_measurement)}</p>

      <div style={sectionLabelStyle}>16. Unanticipated Challenges and Mitigation Strategies (Max. 100 words)</div>
      <p style={d.challenges_mitigation ? valueStyle : emptyStyle}>{val(d.challenges_mitigation)}</p>

      <div style={sectionLabelStyle}>17. Additional Information (Max. 100 words)</div>
      <p style={d.additional_info ? valueStyle : emptyStyle}>{val(d.additional_info, 'N/A')}</p>

      <div style={sectionLabelStyle}>18. Budget Estimate</div>
      <p style={d.budget_estimate ? valueStyle : emptyStyle}>{val(d.budget_estimate, 'See Budget List document for full breakdown.')}</p>

      <div style={sectionLabelStyle}>19. Schedule of Activities / Timetable</div>
      <p style={d.schedule ? valueStyle : emptyStyle}>{val(d.schedule)}</p>

      <div style={sectionLabelStyle}>20. References</div>
      <p style={d.references ? valueStyle : emptyStyle}>{val(d.references, 'N/A')}</p>

      {/* Section 21 — Declaration */}
      <div style={{ ...sectionLabelStyle, marginTop: '20px' }}>21. Declaration of Applicants</div>
      <p style={{ ...clauseStyle, fontStyle: 'italic', borderLeft: '3px solid #1e3a5f', paddingLeft: '10px', marginBottom: '12px' }}>
        We declare that the information presented in this form and accompanying documents is true and verifiable.
        We further understand that there is no legal recourse possible against the evaluation panel's decision,
        including in the event of non-selection or rejection; or, if an award is made but we do not complete
        the detailed work plan within the specified time-frame or it is considered of insufficient quality as
        determined by the University.
      </p>

      <div style={{ marginTop: '16px', display: 'flex', gap: '20px' }}>
        {[
          { label: 'Lead Innovator / Applicant', sig: innovatorSignature },
          { label: 'Advisor / Supervisor', sig: advisorSignature },
        ].map(({ label, sig }) => (
          <div key={label} style={{ flex: 1 }}>
            <p style={{ fontSize: '10px', fontWeight: 700, color: '#1e3a5f', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</p>
            <div style={{
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              height: '72px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#f9fafb',
              overflow: 'hidden',
            }}>
              {sig
                ? <img src={sig} alt={`${label} signature`} style={{ maxHeight: '64px', maxWidth: '100%', objectFit: 'contain' }} />
                : <span style={{ fontSize: '10px', color: '#9ca3af', fontStyle: 'italic' }}>Signature</span>
              }
            </div>
            <div style={{ height: '1px', background: '#d1d5db', marginTop: '6px' }} />
            <p style={{ fontSize: '9px', color: '#6b7280', marginTop: '3px' }}>Signature &amp; Date</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AgreementLetterTemplate({ data, innovatorSignature, advisorSignature, vpSignature, uilSignature }: {
  data: Record<string, unknown>;
  innovatorSignature?: string | null;
  advisorSignature?: string | null;
  vpSignature?: string | null;
  uilSignature?: string | null;
}) {
  const d = data as AgreementData;
  const coInnovators: string[] = Array.isArray(d.co_innovators) ? d.co_innovators : [];

  const sigBoxStyle: React.CSSProperties = {
    border: '1px solid #e5e7eb',
    borderRadius: '4px',
    padding: '8px',
  };
  const sigImgBox: React.CSSProperties = {
    height: '56px',
    border: '1px solid #d1d5db',
    borderRadius: '3px',
    background: '#f9fafb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '6px',
    overflow: 'hidden',
  };
  const pendingStyle: React.CSSProperties = {
    fontSize: '10px',
    color: '#9ca3af',
    fontStyle: 'italic',
  };
  const sigLineStyle: React.CSSProperties = {
    height: '1px',
    background: '#d1d5db',
    margin: '4px 0',
  };
  const sigLabelStyle: React.CSSProperties = {
    fontSize: '10px',
    color: '#6b7280',
    marginTop: '2px',
  };

  return (
    <div style={{ fontFamily: 'serif', color: '#111827', padding: '4px 0' }}>
      <AastuHeader
        docNo="VPRT/UiLTT/SOP/006"
        title="INTERNAL INNOVATION / TECHNOLOGY TRANSFER FUND AGREEMENT CONTRACT FORM"
      />

      <p style={{ fontWeight: 700, fontSize: '13px', textAlign: 'center', margin: '12px 0 4px' }}>
        Internal Innovation Fund Agreement Contract
      </p>
      <p style={{ textAlign: 'center', fontSize: '12px', color: '#6b7280', marginBottom: '10px' }}>Between</p>

      {/* Parties */}
      <div style={{ border: '1px solid #e5e7eb', borderRadius: '6px', padding: '10px', fontSize: '12px', marginBottom: '10px' }}>
        <p style={{ marginBottom: '6px' }}>
          <strong>Name of Project Mentor/Coach:</strong> {val(d.mentor_name)}
        </p>
        <p style={{ marginBottom: '4px' }}><strong>Student list of Innovators:</strong></p>
        <ol style={{ marginLeft: '20px', marginBottom: '6px' }}>
          <li>{val(d.innovator_lead, '___________')} (Lead Innovator)</li>
          {coInnovators.map((name, i) => (
            <li key={i}>{name || '___________'} (Co-innovator)</li>
          ))}
        </ol>
        <p style={{ marginBottom: '4px' }}>
          The Project Mentor/Coach of the Innovation project entitled:{' '}
          <strong>"{val(d.project_title)}"</strong>
        </p>
        <p>
          The project period of which is <strong>{val(d.project_duration)} months</strong> starting from
          the effective date of this agreement (Hereinafter referred to as Project Mentor/Coach)
        </p>
      </div>

      <p style={{ ...clauseStyle, textAlign: 'center' }}>And</p>

      <div style={{ border: '1px solid #e5e7eb', borderRadius: '6px', padding: '10px', fontSize: '12px', marginBottom: '14px' }}>
        <p><strong>Addis Ababa Science and Technology University</strong> (Hereinafter referred to as AASTU)</p>
        <p>Addis Ababa, Ethiopia</p>
        <p>Registered address: Tel. +251-118-120-509, P.O. Box 16417</p>
        <p>E-mail: vprtt@aastu.edu.et</p>
      </div>

      {/* ARTICLE 1 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>1. Preamble — ARTICLE-1</p>
        <p style={articleTitleStyle}>Innovation Fund, Scope and Duration of the Technology Transfer / Innovation Project</p>
        <p style={clauseStyle}>1.1. The Innovation Project Proposal and every section thereof shall constitute part and parcel of this Contractual Agreement.</p>
        <p style={clauseStyle}>
          1.2. The approved amount of fund for the submitted internal Innovation Grant is Ethiopian Birr (ETB){' '}
          <strong>{val(d.fund_amount)}</strong>.
        </p>
        <p style={clauseStyle}>
          1.3. The duration of this internal innovation grant shall take a maximum of{' '}
          <strong>{val(d.project_duration)} months</strong>. The project may be extended for Two (2) months on request
          by the Mentor/Coach with justification. The Mentor/Coach shall submit request for extension to the office
          of UIL and TT Directorate.
        </p>
        <p style={clauseStyle}>1.4. The scope of the activity to be performed by the Project Mentor/Coach:</p>
        <p style={{ ...clauseStyle, marginLeft: '16px' }}>1.4.1. The Project Mentor/Coach and Innovators will be responsible for the successful completion of the innovation project.</p>
        <p style={{ ...clauseStyle, marginLeft: '16px' }}>1.4.2. The innovation project should be completed as per the approved innovation grant proposal.</p>
        <p style={{ ...clauseStyle, marginLeft: '16px' }}>1.4.3. The innovation project should be completed in the time specified in the proposal.</p>
        <p style={clauseStyle}>1.5. In case of discrepancies between the terms of this agreement and those in the project proposal, the former shall prevail.</p>
        <p style={clauseStyle}>1.6. Since it is considered as part and parcel of the contract, any minor or major modification of the terms of the original innovation proposal should be made with prior consultation of the Office of Vice President for Research and Technology Transfer.</p>
      </div>

      {/* ARTICLE 2 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-2 — Responsibilities of the Project Mentor/Coach and Innovators</p>
        <p style={clauseStyle}>2.1. Shall undertake the innovation project in accordance with the terms and conditions set forth in this agreement and as per the detailed Full Innovation Project Proposal submitted to the Office of University-Industry Linkage and Technology Transfer Directorate.</p>
        <p style={clauseStyle}>2.2. Shall submit detailed technical and financial activity reports as per the schedule of reporting in Article 6 of this Agreement.</p>
        <p style={clauseStyle}>2.3. He/she shall be responsible for proper execution of the innovation project.</p>
        <p style={clauseStyle}>2.4. As may be required by the Office of University-Industry Linkage and Technology Transfer Directorate / Office of Research and Technology Transfer Vice President Office, he/she shall provide any relevant information/data on the innovation project and related activities in written forms.</p>
      </div>

      {/* ARTICLE 3 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-3 — Responsibilities of Office of Vice President for Research and Technology Transfer (RTTVP Office)</p>
        <p style={clauseStyle}>3.1. Shall provide the allocated budget for the project.</p>
        <p style={clauseStyle}>3.2. Assigns competent experts of technical team (reviewer or evaluator) for regular follow up, monitoring and approval of innovation project outputs and progresses.</p>
        <p style={clauseStyle}>3.3. Based on its findings of the evaluation, RTTVP Office reserves the right to take any unilateral action on the progress of the project including suspending the project for a specified time up to termination.</p>
        <p style={clauseStyle}>3.4. Organizes, coordinates and directs the regular and extra ordinary meetings and visits of the Technical Team to supervise and monitor each project, as required.</p>
        <p style={clauseStyle}>3.5. Coordinates/Organizes/hosts national workshops/exhibitions for presentations, display and dissemination of the outcome and results of the Project as deemed necessary.</p>
        <p style={clauseStyle}>3.6. Shall take upon itself the responsibility of administering and ensuring the administration of the innovation Project Fund as per the standing rules and regulations of the government of Ethiopia.</p>
        <p style={clauseStyle}>3.7. Shall be responsible to ensure that fund disbursements are as per the Terms of this Agreement, an appropriate and reliable financial system of internal control is maintained, and the innovation Project progresses both technically and financially every three (3) months.</p>
      </div>

      {/* ARTICLE 4 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-4 — Responsibilities of UIL and TT Directorate</p>
        <p style={clauseStyle}>4.1. Shall provide required physical facilities, laboratories, workshops, equipment and other related facilities used for the project.</p>
        <p style={clauseStyle}>4.2. Shall monitor, administer and ensure the innovation fund as per the proposal, internal rules and regulations and rules and regulations of the government of Ethiopia.</p>
        <p style={clauseStyle}>4.3. Shall approve and support procurement of innovation items based on the project proposal and as per the standing rules and regulations of the government of Ethiopia.</p>
        <p style={clauseStyle}>4.4. Shall report the progress of the project and the innovation project output to the office of UIL and TT Directorate.</p>
      </div>

      {/* ARTICLE 5 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-5 — Schedule of Financial Disbursement</p>
        <p style={clauseStyle}>5.1. After signing of this Contractual Agreement by all parties (Project Mentor/Coach, UIL &amp; TT Directorate and RTTVP office) the VPRTT office shall release the approved project fund indicating the project activities and the amount to be released from the transfer of the Fund.</p>
        <p style={clauseStyle}>5.2. On successful completion of the project, there might be an event where the project is presented in front of professionals and led to scale up, further application or external grant, or possible incubation and commercialization.</p>
      </div>

      {/* ARTICLE 6 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-6 — Schedule of Financial and Technical Reporting</p>
        <p style={clauseStyle}>6.1. The project Mentor/Coach should submit complete technical and financial report to UIL and TT Directorate, and the UIL and TT Directorate shall approve the report and submit to the Office of VPRTT every three (3) months. Failure to submit these reports shall constitute non-compliance to this Agreement as per Article 10.</p>
        <p style={clauseStyle}>6.2. Both Financial and Technical Reports shall be progressive and cumulative of all previously reported technical and financial activities.</p>
        <p style={clauseStyle}>6.3. The final innovation project report shall be submitted to the UIL and TT Directorate within one week after the expiry of the project period and the project shall be presented on the annual research review week.</p>
        <p style={clauseStyle}>6.4. All reports shall be submitted in both hard and soft copies to the UIL and TT Directorate.</p>
        <p style={clauseStyle}>6.5. The UIL and TT Directorate may arrange presentation sessions for progress reports of ongoing projects and evaluation of completed projects.</p>
      </div>

      {/* ARTICLE 7 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-7 — Expenses Not to Be Covered by the Internal Innovation Fund</p>
        <p style={clauseStyle}>The innovation Fund under this Contractual Agreement shall not be used for:</p>
        <p style={clauseStyle}>7.1. Purchase of fixed assets that are not part of the innovation proposal approved.</p>
        <p style={clauseStyle}>7.2. Salaries/allowances of mentors/coach, innovators, members and technical assistance.</p>
        <p style={clauseStyle}>7.3. Any expenses not in line with the standing rules and regulations of the Ethiopian Government.</p>
      </div>

      {/* ARTICLE 8 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-8 — System and Schedule of Supervision</p>
        <p style={clauseStyle}>8.1. The UIL and TT Directorate shall assign a Technical Team of experts for the supervision and follow-up of the innovation Project.</p>
        <p style={clauseStyle}>8.2. The UIL and TT Directorate in consultation with the Office of the VPRTT shall take the responsibility of follow up of the project by assigning a technical team; evaluate the regular technical report and compatibility of the expenditure and present its recommendation on the progress of the project.</p>
      </div>

      {/* ARTICLE 9 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-9 — Intellectual Property Rights</p>
        <p style={clauseStyle}>9.1. Any Proprietary findings in the form of Patents, Utility Models as a result of Inventions, Innovations, and new Models of any type resulted out of the project shall be addressed by AASTU Intellectual Property Guideline and National Intellectual Property Rights Proclamation.</p>
      </div>

      {/* ARTICLE 10 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-10 — Non-Compliance to Terms of Contractual Agreement</p>
        <p style={clauseStyle}>10.1. Failure to adhere to each and every Term of this Agreement shall constitute non-compliance to the Agreement.</p>
        <p style={clauseStyle}>10.2. In such cases, the VPRTT office or the UIL and TT Directorate could in writing initiate correction of the non-compliance by the defaulting party amicably.</p>
        <p style={clauseStyle}>10.3. All necessary amicable and administrative efforts shall be exhaustively taken before considering further legal measures.</p>
        <p style={clauseStyle}>10.4. If need be, legal measures shall be taken to ensure that the public money would be utilized for the intended purpose only.</p>
        <p style={clauseStyle}>10.5. Any breach of the terms of the contract and the legal liabilities of the parties arising thereof are governed by the standing rules of the nation.</p>
      </div>

      {/* ARTICLE 11 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-11 — Revisions to Terms of Contractual Agreement</p>
        <p style={clauseStyle}>This agreement shall be revised and amended any time only when all three parties agree on the Terms of the Revision and amendments.</p>
      </div>

      {/* ARTICLE 12 */}
      <div style={articleStyle}>
        <p style={articleTitleStyle}>ARTICLE-12 — Effective Date of the Agreement</p>
        <p style={clauseStyle}>This Agreement shall be effective as of the date of signing by all parties and stamped by the official seal of AASTU and Project Mentor/Coach.</p>
        <p style={clauseStyle}>
          This Agreement is signed today on <strong>{val(d.signing_date, '_______________________')}</strong>, in Addis Ababa, Ethiopia.
        </p>
      </div>

      {/* Signature blocks */}
      <div style={{ marginTop: '20px', borderTop: '2px solid #1e3a5f', paddingTop: '14px', fontSize: '11px' }}>
        <p style={{ fontWeight: 700, fontSize: '12px', color: '#1e3a5f', marginBottom: '10px' }}>Signatures</p>

        {/* Row 1: VP, UIL, Advisor */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '10px' }}>

          {/* VP / VPRTT */}
          <div style={sigBoxStyle}>
            <p style={{ fontWeight: 600, color: '#1e3a5f', marginBottom: '6px' }}>For and on behalf of VPRTT Office</p>
            <div style={sigImgBox}>
              {vpSignature
                ? <img src={vpSignature} alt="VP signature" style={{ maxHeight: '50px', maxWidth: '100%', objectFit: 'contain' }} />
                : <span style={pendingStyle}>Pending</span>
              }
            </div>
            <div style={sigLineStyle} />
            <p style={sigLabelStyle}>Signature &amp; Date</p>
          </div>

          {/* UIL Directorate */}
          <div style={sigBoxStyle}>
            <p style={{ fontWeight: 600, color: '#1e3a5f', marginBottom: '6px' }}>For and on behalf UIL and TT Directorate</p>
            <div style={sigImgBox}>
              {uilSignature
                ? <img src={uilSignature} alt="UIL signature" style={{ maxHeight: '50px', maxWidth: '100%', objectFit: 'contain' }} />
                : <span style={pendingStyle}>Pending</span>
              }
            </div>
            <div style={sigLineStyle} />
            <p style={sigLabelStyle}>Signature &amp; Date</p>
          </div>

          {/* Advisor / Project Mentor-Coach */}
          <div style={sigBoxStyle}>
            <p style={{ fontWeight: 600, color: '#1e3a5f', marginBottom: '6px' }}>Project Mentor / Coach (Advisor)</p>
            <div style={sigImgBox}>
              {advisorSignature
                ? <img src={advisorSignature} alt="Advisor signature" style={{ maxHeight: '50px', maxWidth: '100%', objectFit: 'contain' }} />
                : <span style={pendingStyle}>Pending</span>
              }
            </div>
            <div style={sigLineStyle} />
            <p style={sigLabelStyle}>Signature &amp; Date</p>
          </div>
        </div>

        {/* Row 2: Innovator(s) */}
        <div>
          <p style={{ fontWeight: 600, color: '#1e3a5f', marginBottom: '8px' }}>Innovator(s)</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            {/* Lead innovator — digital signature */}
            <div style={sigBoxStyle}>
              <p style={{ fontWeight: 600, marginBottom: '6px' }}>
                Innovator-1 (Lead): {val(d.innovator_lead, '')}
              </p>
              <div style={sigImgBox}>
                {innovatorSignature
                  ? <img src={innovatorSignature} alt="Innovator signature" style={{ maxHeight: '50px', maxWidth: '100%', objectFit: 'contain' }} />
                  : <span style={pendingStyle}>Pending</span>
                }
              </div>
              <div style={sigLineStyle} />
              <p style={sigLabelStyle}>Signature &amp; Date</p>
            </div>
            {/* Co-innovators — blank physical-sign rows */}
            {coInnovators.map((n, i) => (
              <div key={i} style={sigBoxStyle}>
                <p style={{ fontWeight: 600, marginBottom: '6px' }}>
                  Innovator-{i + 2}: {n || '___________'}
                </p>
                <div style={{ ...sigImgBox, background: 'transparent', border: 'none' }}>
                  <span style={pendingStyle}>Physical signature</span>
                </div>
                <div style={sigLineStyle} />
                <p style={sigLabelStyle}>Signature &amp; Date</p>
              </div>
            ))}
          </div>
        </div>

        {/* Witnesses */}
        <div style={{ marginTop: '14px' }}>
          <p style={{ fontWeight: 600, color: '#1e3a5f', marginBottom: '6px' }}>Witnesses</p>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>No.</th>
                <th style={thStyle}>Name</th>
                <th style={thStyle}>Signature</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3].map(n => (
                <tr key={n}>
                  <td style={tdStyle}>{n}.</td>
                  <td style={{ ...tdStyle, width: '200px' }}></td>
                  <td style={{ ...tdStyle, width: '200px' }}></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface AwardLetterData {
  recipient_title?: string;
  recipient_name?: string;
  ref_no?: string;
  date?: string;
  project_title?: string;
  code_no?: string;
  fund_amount?: string;
  fund_amount_words?: string;
}

const CC_LIST = [
  'President Office',
  'RTT Vice President Office',
  'UiLTT Directorate Office',
  'IIC-IPR Coordination office',
  'Finance Directorate',
  'Procurement Administration Directorate',
  'Construction Quality and Technology CoE',
  'College of Engineering',
  'Innovators (2)',
];

export function AwardLetterTemplate({ data }: { data: Record<string, unknown> }) {
  const d = data as AwardLetterData;
  const titlePart = d.recipient_title?.trim() || '';
  const namePart = d.recipient_name?.trim() || '';
  const recipientFull = [titlePart, namePart].filter(Boolean).join(' ') || '___________';

  return (
    <div style={{ fontFamily: 'serif', color: '#111827', padding: '4px 0' }}>
      {/* Letterhead */}
      <div style={{ ...headerStyle, paddingBottom: '10px', marginBottom: '12px' }}>
        <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '2px' }}>አዲስ አበባ ሳይንስና ቴክኖሎጂ ዩኒቨርሲቲ</p>
        <p style={{ fontWeight: 700, fontSize: '14px', color: '#1e3a5f' }}>ADDIS ABABA SCIENCE AND TECHNOLOGY UNIVERSITY</p>
        <p style={{ fontSize: '10px', color: '#9ca3af', marginTop: '4px' }}>
          Document No.: VPRT/RD/OF/007 &nbsp;&nbsp;|&nbsp;&nbsp;
          <strong style={{ color: '#374151' }}>Award Letter for Internal Innovation Grant</strong>
          &nbsp;&nbsp;|&nbsp;&nbsp; Issue No.: 1 &nbsp;&nbsp;|&nbsp;&nbsp; Page 1 of 1
        </p>
      </div>

      {/* Ref / Date */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '18px' }}>
        <span>
          <span style={{ color: '#6b7280' }}>ቁጥር</span>
          &nbsp;&nbsp;
          <strong>Ref.No.:</strong>
          &nbsp; {val(d.ref_no)}
        </span>
        <span>
          <span style={{ color: '#6b7280' }}>ቀን</span>
          &nbsp;&nbsp;
          <strong>Date:</strong>
          &nbsp; {val(d.date)}
        </span>
      </div>

      {/* To block */}
      <div style={{ fontSize: '12px', color: '#374151', marginBottom: '14px' }}>
        <p><strong>To:</strong> {recipientFull} (Mentor/Coach)</p>
        <p style={{ paddingLeft: '28px' }}>AASTU</p>
      </div>

      {/* Subject */}
      <p style={{ fontSize: '12px', color: '#374151', marginBottom: '14px' }}>
        <strong>Subject:</strong> <em>Letter of Award for Internal Innovation Grant</em>
      </p>

      {/* Salutation */}
      <p style={{ fontSize: '12px', color: '#374151', marginBottom: '12px' }}>
        Dear {recipientFull},
      </p>

      {/* Body paragraph 1 */}
      <p style={{ fontSize: '12px', color: '#374151', lineHeight: 1.75, textAlign: 'justify', marginBottom: '14px' }}>
        The Office of The Vice President for Research and Technology Transfer is pleased to inform you
        that your innovation project proposal application for internal grant entitled:{' '}
        &ldquo;<strong>{val(d.project_title)}</strong>&rdquo;{' '}
        (Code No. is {val(d.code_no)}){' '}
        has been accepted with the grant award of Ethiopian Birr (ETB){' '}
        <strong>{val(d.fund_amount_words, '___________')}</strong>{' '}
        ({d.fund_amount ? Number(d.fund_amount).toLocaleString() : '___________'}.00 ETB).
        This grant is payable only according to the Innovation Project proposal and the progress you
        have made from the date of agreement of the project. You and the Innovators are expected to
        settle all financial matters before the final due date of your project.
      </p>

      {/* Body paragraph 2 */}
      <p style={{ fontSize: '12px', color: '#374151', lineHeight: 1.75, textAlign: 'justify', marginBottom: '32px' }}>
        Meanwhile, you are required to sign the Innovation Grant Agreement enclosed with this letter.
        Please note that the grant will not start to effect unless the agreement is duly signed.
        The Office of VPRTT extends best wishes for the success of your project undertakings.
      </p>

      <p style={{ fontSize: '12px', color: '#374151', marginBottom: '40px' }}>Sincerely Yours,</p>

      {/* CC list */}
      <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '10px', marginTop: '4px' }}>
        <p style={{ fontWeight: 700, fontSize: '11px', color: '#1e3a5f', marginBottom: '6px' }}>Cc.</p>
        {CC_LIST.map((item, i) => (
          <p key={i} style={{ fontSize: '11px', color: '#374151', marginBottom: '2px' }}>• {item}</p>
        ))}
      </div>

      {/* Footer */}
      <div style={{ borderTop: '1px solid #e5e7eb', marginTop: '14px', paddingTop: '8px', textAlign: 'center', color: '#9ca3af', fontSize: '10px' }}>
        AASTU &nbsp;|&nbsp; P.O.Box 16417, Addis Ababa, Ethiopia &nbsp;|&nbsp; Tel. +251-118-120-509 &nbsp;|&nbsp; Internet: www.aastu.edu.et
      </div>
    </div>
  );
}
