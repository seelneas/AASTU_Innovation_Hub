import { Link } from 'react-router-dom';
import { LegalPageLayout, LegalSection } from '@/components/legal/LegalPageLayout';

export function ProfitShareAgreement() {
  return (
    <LegalPageLayout
      title="Profit Share Agreement"
      subtitle="This agreement applies to innovators and project teams who participate in the AASTU Innovation Hub incubation and related programs. It must be accepted at registration together with the Terms of Service."
      lastUpdated="May 20, 2026"
    >
      <LegalSection title="1. Parties and scope">
        <p>
          This Profit Share Agreement (&quot;Agreement&quot;) is between <strong>Addis Ababa Science and
          Technology University (AASTU)</strong>, acting through its Innovation &amp; Incubation Center and
          authorized offices (&quot;the University&quot;), and each innovator or registered team member who
          accepts it through the Innovation Hub platform (&quot;the Innovator&quot;).
        </p>
        <p>
          It applies to every <strong>innovation idea and project</strong> submitted to, approved by, or supported
          through the Innovation Hub, including projects that do not reach market, fail commercially, wind down, or
          graduate from the program.
        </p>
      </LegalSection>

      <LegalSection title="2. University interest — 10% (success or failure)">
        <p>
          The Innovator acknowledges and agrees that the University holds a permanent{' '}
          <strong>ten percent (10%) interest</strong> in:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>the core innovation concept as described in the approved application and subsequent formal proposals;</li>
          <li>the project entity, product, or service developed under the program (the &quot;Project&quot;); and</li>
          <li>
            net economic benefits derived from commercialization, licensing, sale of equity, dividends, or other
            monetization of the Project.
          </li>
        </ul>
        <p>
          This <strong>10% interest is not contingent on profitability</strong>. It applies equally if the Project
          succeeds, breaks even, or fails. &quot;Failure&quot; includes abandonment, dissolution, or inability to
          commercialize, without releasing the University from its institutional rights except as expressly waived
          in writing by authorized University signatories.
        </p>
      </LegalSection>

      <LegalSection title="3. Nature of the University interest">
        <p>
          Unless otherwise defined in a signed incubation or award letter issued through the program, the
          University&apos;s 10% interest includes:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Profit share:</strong> ten percent (10%) of net profit reported by the Project, after lawful
            deductions, as submitted through the platform&apos;s profit reporting features;
          </li>
          <li>
            <strong>Equity or ownership alignment:</strong> where the Project incorporates as a company or
            allocates equity to founders, the University is entitled to equivalent economic participation
            reflecting the 10% interest, to be formalized in cap-table or shareholder documentation when required;
          </li>
          <li>
            <strong>Intellectual property:</strong> a non-exclusive, royalty-bearing license to the University for
            education, research, and non-commercial demonstration, plus the right to pursue joint ownership or
            assignment mechanisms required by AASTU intellectual property policy.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Reporting and verification">
        <p>The Innovator agrees to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Submit truthful quarterly (or program-defined) profit and revenue reports through the platform when incubating or after graduation, as directed;</li>
          <li>Maintain basic financial records sufficient to substantiate reported figures;</li>
          <li>Allow coordinators, UIL, VP Research &amp; Technology Transfer, or designated auditors to review reports and request clarification;</li>
          <li>Notify the University of material events: incorporation, major investment, acquisition, license deals, or project shutdown.</li>
        </ul>
        <p>
          Under-reporting or failure to report may constitute breach of program obligations and may affect continued
          access to hub resources, letters of support, or future applications.
        </p>
      </LegalSection>

      <LegalSection title="5. Funding, grants, and incubation support">
        <p>
          Budget approvals, grant evidence, and disbursements administered through the platform are subject to
          separate program rules and signed agreements. Acceptance of funding does not reduce the 10% University
          interest unless a later written agreement signed by all required University authorities explicitly states
          otherwise.
        </p>
        <p>
          Innovators remain responsible for proper use of approved funds, milestone delivery, and compliance with
          mentor and advisor review of incubation documents (proposals, agreements, award letters).
        </p>
      </LegalSection>

      <LegalSection title="6. Team members and successors">
        <p>
          If the Project involves multiple team members, the primary applicant represents that all listed members
          have been informed of this Agreement. Binding effect extends to successors, assignees, and any entity
          formed to carry the Project forward, provided the University is notified of structural changes within
          thirty (30) days.
        </p>
      </LegalSection>

      <LegalSection title="7. Confidentiality and publication">
        <p>
          Public descriptions on the Innovation Hub website or Projects showcase do not waive confidential
          technical details protected under separate NDAs or patent filings. Innovators should coordinate
          publications and external pitching with mentors and the University to avoid unintended disclosure that
          harms IP position.
        </p>
      </LegalSection>

      <LegalSection title="8. Duration and survival">
        <p>
          This Agreement begins upon innovator registration or first application submission (whichever is earlier)
          and survives graduation from the program, project failure, or account deactivation. Obligations regarding
          the 10% interest and reporting continue for the life of the Project&apos;s commercial exploitation unless
          released in writing by the University.
        </p>
      </LegalSection>

      <LegalSection title="9. Breach and remedies">
        <p>
          Material breach includes false reporting, unauthorized transfer of IP, or refusal to acknowledge the
          University interest. Remedies may include suspension from the platform, withholding of official
          documentation, academic disciplinary referral where applicable, and legal recovery of amounts due under
          applicable law and University policy.
        </p>
      </LegalSection>

      <LegalSection title="10. Relationship to other documents">
        <p>
          Where an incubation agreement letter, award letter, or VP/UIL-approved contract conflicts with this
          Agreement, the signed formal document prevails to the extent of the conflict. Otherwise, this Agreement
          supplements the{' '}
          <Link to="/legal/terms-of-service" className="text-primary hover:underline">
            Terms of Service
          </Link>
          .
        </p>
        <p>
          Amendments require written approval by authorized University representatives and, where appropriate,
          innovator acknowledgment on the platform.
        </p>
      </LegalSection>

      <LegalSection title="11. Acceptance">
        <p>
          By checking &quot;I agree to the Profit Share Agreement&quot; during registration—or by continuing to use
          incubation features after this Agreement is published—you confirm that you have read, understood, and
          accept the 10% University interest and all terms above.
        </p>
        <p>
          Contact:{' '}
          <a href="mailto:innovation@aastu.edu.et" className="text-primary hover:underline">
            innovation@aastu.edu.et
          </a>
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
