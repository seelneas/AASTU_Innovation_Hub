import { Link } from 'react-router-dom';
import { LegalPageLayout, LegalSection } from '@/components/legal/LegalPageLayout';

export function TermsOfService() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="These terms govern your use of the AASTU Innovation Hub platform operated by Addis Ababa Science and Technology University (AASTU) through its Innovation & Incubation Center (IIC) and related offices."
      lastUpdated="May 20, 2026"
    >
      <LegalSection title="1. Acceptance and eligibility">
        <p>
          By creating an account, submitting an innovation application, or using any part of this platform, you
          agree to these Terms of Service and to the{' '}
          <Link to="/legal/profit-share-agreement" className="text-primary hover:underline">
            Profit Share Agreement
          </Link>
          , which is incorporated by reference. If you do not agree, do not use the platform.
        </p>
        <p>
          Registration is limited to authorized AASTU institutional email addresses (
          <strong>@aastu.edu.et</strong> or <strong>@aastustudent.edu.et</strong>). You must provide accurate
          information and keep your credentials confidential. You are responsible for all activity under your
          account.
        </p>
      </LegalSection>

      <LegalSection title="2. Platform purpose and roles">
        <p>
          The Innovation Hub supports the full innovation lifecycle at AASTU: application intake, mentor and
          coordinator review, incubation, competitions, budgeting, documentation, advisor connections, investor
          engagement, and institutional reporting.
        </p>
        <p>Depending on your role, you may access different features, including but not limited to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Innovators (students/staff):</strong> submit innovation applications during open application
            windows, upload supporting documents (e.g. Gantt charts, budget tables), respond to revision requests,
            use the optional AI Innovation Guide (with consent), and—if approved—progress through incubation milestones.
          </li>
          <li>
            <strong>Mentors:</strong> review assigned applications, provide scores and written feedback, use
            assessment tools (including automated research aids), and review incubation documents such as detailed
            proposals and agreements.
          </li>
          <li>
            <strong>Coordinators:</strong> configure application windows and required fields, assign mentors,
            oversee pipeline status, and manage program operations.
          </li>
          <li>
            <strong>Advisors, UIL, VP, and President offices:</strong> access oversight, approval, funding, and
            reporting functions appropriate to their mandate.
          </li>
          <li>
            <strong>Investors:</strong> apply through a separate verification process and may view approved startup
            information subject to program rules.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="innovator-ai-assistant" title="3. Innovator AI Guide Assistant">
        <p>
          The platform may offer an optional <strong>Innovation Guide</strong> chat assistant for innovators
          (students and staff). This feature is separate from mentor review tools and is intended only to
          help you understand the program and your own progress.
        </p>
        <p>
          <strong>What the assistant can access.</strong> If you accept the in-app consent prompt, the
          assistant may process your account profile (name, college, department) and your innovation
          application data held on this platform, including draft or submitted proposal text, application
          status, reviewer feedback, assigned mentor name, and startup pipeline stage where applicable. This
          data is sent to our configured AI service provider to generate responses for your session.
        </p>
        <p>
          <strong>What it is not.</strong> Assistant replies are informational guidance only. They do not
          constitute official approval, rejection, funding decisions, or legal advice. Coordinators, mentors,
          and leadership retain authority over all program outcomes.
        </p>
        <p>
          <strong>Your choice.</strong> You are not required to use the assistant. Consent is requested before
          the first chat and may be stored locally on your device. You may stop using the feature at any time
          by closing the chat panel. For questions about data handling, contact{' '}
          <a href="mailto:innovation@aastu.edu.et" className="text-primary hover:underline">
            innovation@aastu.edu.et
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="4. Innovation applications and review">
        <p>
          Applications are submitted only when the coordinator has opened an application window. Required fields,
          sections, and attachments are defined by the program configuration and may change between cycles.
          Typical application content includes applicant details, innovation summary, objectives, methodology,
          expected outputs, timelines, budgets, and optional file uploads.
        </p>
        <p>
          <strong>Visibility and review.</strong> When you submit an application, you acknowledge that designated
          university stakeholders—including assigned mentors, coordinators, and authorized leadership—will
          access your submission in full for evaluation. This includes project title, narrative descriptions,
          team information, uploaded files, and review history.
        </p>
        <p>
          Mentors and other reviewers may approve, reject, or request revisions with mandatory feedback for
          negative outcomes. Resubmissions are subject to program limits. Submission does not guarantee approval,
          funding, or incubation placement.
        </p>
        <p>
          Automated tools (such as AI-assisted research summaries) may be used by reviewers to support
          assessment. You consent to your application content being processed for legitimate program purposes
          by authorized personnel and approved system features.
        </p>
      </LegalSection>

      <LegalSection title="5. Incubation, competitions, and public showcase">
        <p>
          Approved innovations may enter pipeline stages including prototyping, competition readiness, proposal
          review, incubation, business development, and graduation. Additional obligations apply at each stage
          (e.g. detailed proposal PDFs, mentor/advisor signatures, budget requests, grant evidence, profit
          reporting).
        </p>
        <p>
          Selected startup information (such as project name, department, short summary, stage, and funding
          summaries) may be displayed on the public <strong>Projects</strong> page for transparency and ecosystem
          visibility. By participating in the program, you grant AASTU a non-exclusive license to use your project
          name and approved public-facing descriptions for promotion of the Innovation Hub, subject to
          confidentiality rules in separate agreements where applicable.
        </p>
      </LegalSection>

      <LegalSection title="6. Intellectual property and profit share">
        <p>
          Participation in the Innovation Hub is subject to the{' '}
          <Link to="/legal/profit-share-agreement" className="text-primary hover:underline">
            Profit Share Agreement
          </Link>
          . In summary, the University retains a <strong>10% interest</strong> in the innovation idea and
          associated project outcomes, whether the venture succeeds or fails, together with standard reporting,
          assignment, and commercialization provisions described in that document.
        </p>
        <p>
          Incubation agreement letters, award letters, and other formal documents issued through the platform may
          impose additional contractual duties that prevail over general platform text where they conflict.
        </p>
      </LegalSection>

      <LegalSection title="7. Conduct and acceptable use">
        <p>You agree not to:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Submit false, plagiarized, or misleading application content;</li>
          <li>Upload malware or unlawful material;</li>
          <li>Attempt to access data or accounts outside your role permissions;</li>
          <li>Circumvent application windows, review workflows, or security controls;</li>
          <li>Harass or discriminate against other users through platform communications.</li>
        </ul>
        <p>
          The University may suspend or deactivate accounts that violate these terms or applicable law, without
          prior notice where immediate action is required to protect the program or other participants.
        </p>
      </LegalSection>

      <LegalSection id="privacy" title="8. Account data, retention, and deletion">
        <p>
          You may update limited profile fields (such as name and phone) through your account settings. Email
          address and role assignments are controlled by the institution.
        </p>
        <p>
          <strong>Account deletion is not available</strong> through self-service on this platform. Innovation
          applications, review records, incubation documents, and audit logs are retained as part of AASTU’s
          academic and administrative records. If you believe data is incorrect or require exceptional handling,
          contact the Innovation Hub administration at{' '}
          <a href="mailto:innovation@aastu.edu.et" className="text-primary hover:underline">
            innovation@aastu.edu.et
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="9. Disclaimers and limitation of liability">
        <p>
          The platform is provided for university program operations. It is made available on an &quot;as
          is&quot; basis without warranty of uninterrupted availability. AASTU does not guarantee business
          success, investment, or commercial outcomes for any innovation.
        </p>
        <p>
          To the fullest extent permitted by applicable law, AASTU and its officers, employees, and agents are not
          liable for indirect or consequential damages arising from platform use, except where liability cannot
          be excluded by Ethiopian law.
        </p>
      </LegalSection>

      <LegalSection title="10. Changes and governing law">
        <p>
          AASTU may update these terms to reflect program or legal requirements. Material changes will be reflected
          by an updated &quot;Last updated&quot; date. Continued use after changes constitutes acceptance.
        </p>
        <p>
          These terms are governed by the laws of the Federal Democratic Republic of Ethiopia. Disputes shall be
          addressed first through the University&apos;s internal processes, then competent courts in Addis Ababa
          where required.
        </p>
        <p>
          Questions:{' '}
          <a href="mailto:innovation@aastu.edu.et" className="text-primary hover:underline">
            innovation@aastu.edu.et
          </a>
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
