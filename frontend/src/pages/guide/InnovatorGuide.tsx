import { Link } from 'react-router-dom';
import { LegalPageLayout, LegalSection } from '@/components/legal/LegalPageLayout';

export function InnovatorGuide() {
  return (
    <LegalPageLayout
      title="Innovator Guide"
      subtitle="A step-by-step overview of what happens when you join the AASTU Innovation Hub as a student or staff innovator—from your first account to graduation and beyond."
      lastUpdated="May 20, 2026"
    >
      <LegalSection title="Who this guide is for">
        <p>
          This guide is for <strong>AASTU students and staff</strong> who want to turn a research or business idea into
          a supported innovation project through the Innovation &amp; Incubation Center (IIC). If you are an investor,
          mentor, or external partner, other onboarding paths apply.
        </p>
        <p>
          You should use an official university email (<strong>@aastustudent.edu.et</strong> or{' '}
          <strong>@aastu.edu.et</strong>) and be ready to describe your idea, objectives, timeline, and budget in
          detail before the application window closes.
        </p>
      </LegalSection>

      <LegalSection title="1. Create your account">
        <p>
          Go to <Link to="/register" className="text-primary hover:underline">Sign Up</Link> and complete two steps:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Step 1 — Profile:</strong> full name, institutional email, and phone number. A one-time
            verification code (OTP) is sent to your inbox; enter all six digits on the verification screen. If you
            do not receive the email, check your spam folder before requesting a new code.
          </li>
          <li>
            <strong>Step 2 — Security:</strong> choose a strong password (minimum 8 characters with upper, lower,
            number, and symbol) and accept the{' '}
            <Link to="/legal/terms-of-service" className="text-primary hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/legal/profit-share-agreement" className="text-primary hover:underline">
              Profit Share Agreement
            </Link>
            . The profit-share document explains the University&apos;s <strong>10% interest</strong> in your idea and
            project, whether it succeeds or fails.
          </li>
        </ul>
        <p>
          After verification you are logged in as an <strong>innovator</strong>. Account deletion is not available
          through self-service; your records remain part of the university&apos;s program archive.
        </p>
      </LegalSection>

      <LegalSection title="2. First login and welcome">
        <p>
          New innovators are directed to a <strong>welcome walkthrough</strong> that explains the four major phases:
          Application, Prototyping, Incubation, and Graduation. You can return to your{' '}
          <Link to="/dashboard/innovator" className="text-primary hover:underline">dashboard</Link> at any time.
        </p>
        <p>
          The dashboard shows your current application status, startup profile (after approval), competitions,
          resource requests, incubation documents, events, and notifications. You cannot start a new application while
          another active submission is still in the pipeline unless the coordinator allows a new cycle.
        </p>
      </LegalSection>

      <LegalSection title="3. Wait for an open application window">
        <p>
          Innovation applications are accepted only when the <strong>coordinator opens an application window</strong>.
          Outside an open window, the apply action is disabled and you will see a clear reason (e.g. window closed or
          not yet started).
        </p>
        <p>
          When a window is open, click <strong>Apply</strong> to open the multi-section form. Required fields may
          differ for students versus staff and can be customized each cycle by the coordinator.
        </p>
      </LegalSection>

      <LegalSection title="4. Complete the six-section application">
        <p>The application is organized into six sections (approximately 20–40 minutes if prepared):</p>
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            <strong>Applicant details</strong> — identity, department, year of study (students), contact information,
            and applicant type.
          </li>
          <li>
            <strong>Innovation summary</strong> — project title, short summary, and background justification explaining
            the problem you solve.
          </li>
          <li>
            <strong>Project objectives</strong> — general and specific, measurable objectives.
          </li>
          <li>
            <strong>Application area &amp; methodology</strong> — thematic area (e.g. software, biotech, energy) and
            how you will execute the work.
          </li>
          <li>
            <strong>Timeline &amp; resources</strong> — work plan, expected outputs, optional Gantt chart upload, and
            budget table for personnel, materials, and equipment.
          </li>
          <li>
            <strong>Confirmation</strong> — review all answers, add team members if applicable, confirm accuracy, and
            submit.
          </li>
        </ol>
        <p>
          You may <strong>save drafts</strong> and return later. File uploads (Gantt chart, budget spreadsheet) are
          stored with your draft. When you submit, the status moves to submitted and you can no longer edit until a
          reviewer requests revisions.
        </p>
      </LegalSection>

      <LegalSection title="5. Review by mentors and coordinators">
        <p>
          After submission, your full application—including narrative text, team list, and attachments—is visible to
          authorized stakeholders: assigned <strong>mentors</strong>, <strong>coordinators</strong>, and leadership
          roles involved in the program.
        </p>
        <p>Typical outcomes:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Under review:</strong> a mentor evaluates your proposal, may use structured scoring and AI-assisted
            research summaries, and records written feedback.
          </li>
          <li>
            <strong>Revision requested:</strong> you must address mandatory feedback and resubmit within program limits.
            Excessive resubmissions may result in automatic rejection.
          </li>
          <li>
            <strong>Rejected:</strong> you receive reasons in writing; you may apply again in a future window if
            eligible.
          </li>
          <li>
            <strong>Approved:</strong> a startup profile is created and you enter the <strong>Prototyping</strong> phase.
          </li>
        </ul>
        <p>
          Submission does not guarantee approval, funding, or incubation. Decisions are based on merit, capacity, and
          program rules for that cycle.
        </p>
      </LegalSection>

      <LegalSection title="6. Prototyping phase">
        <p>Once approved, your innovation becomes a tracked <strong>startup</strong> in the pipeline. In prototyping you:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Request lab access, equipment, and materials through <strong>resource listings</strong> when enabled for your stage;</li>
          <li>Submit <strong>milestone updates</strong> for each evaluation period defined by the program;</li>
          <li>Receive rubric-based mentor feedback and scores;</li>
          <li>Work toward a prototype that is ready for <strong>Demo Day / competition</strong>.</li>
        </ul>
        <p>
          Browse optional <strong>advisors</strong> from the dashboard to connect with faculty or industry mentors
          beyond your assigned reviewer.
        </p>
      </LegalSection>

      <LegalSection title="7. Competition">
        <p>
          When the coordinator announces an open competition, eligible startups can register from the dashboard.
          Winners are flagged in the system and may advance toward <strong>Incubation</strong> with additional
          documentation requirements.
        </p>
        <p>
          Competition participation is separate from the initial application review; not every startup must compete to
          remain in the program, but winning can unlock faster progression and visibility.
        </p>
      </LegalSection>

      <LegalSection title="8. Incubation phase">
        <p>
          Incubation is the growth stage for approved ventures. You will typically upload and track formal documents:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Detailed Proposal</strong> (PDF)</li>
          <li><strong>Agreement Letter</strong> with mentor and advisor signatures</li>
          <li><strong>Budget list</strong> aligned with UIL / VP offices</li>
          <li><strong>Award letter</strong> after institutional approval</li>
          <li><strong>Grant evidence</strong> and disbursement records (budgets up to program limits, e.g. 500,000 ETB where applicable)</li>
        </ul>
        <p>
          You report <strong>profit and revenue</strong> through the platform when required. The University&apos;s{' '}
          <strong>10% profit share</strong> applies per the{' '}
          <Link to="/legal/profit-share-agreement" className="text-primary hover:underline">
            Profit Share Agreement
          </Link>
          , including after graduation for commercialized outcomes tied to the project.
        </p>
        <p>
          Coordinators and UIL may connect incubating startups with verified <strong>investors</strong> who applied
          through a separate onboarding process.
        </p>
      </LegalSection>

      <LegalSection title="9. Graduation and public showcase">
        <p>
          When you complete program requirements—final reports, business metrics, and panel expectations—your startup
          moves to <strong>Graduated</strong> status. You operate more independently while remaining subject to
          reporting and profit-share obligations tied to the original project.
        </p>
        <p>
          Selected information (project name, department, summary, stage, funding summaries) may appear on the public{' '}
          <Link to="/projects" className="text-primary hover:underline">Projects</Link> page so the AASTU community
          can see active and graduated ventures.
        </p>
      </LegalSection>

      <LegalSection title="10. What to prepare before you apply">
        <ul className="list-disc pl-5 space-y-1">
          <li>College, department, year of study, phone, and project title (students); staff applicants use contact and project details without college fields;</li>
          <li>Short summary and background / justification;</li>
          <li>General and specific objectives;</li>
          <li>Application area, methodology, and expected output;</li>
          <li>Timeline / work plan in the form (Gantt chart upload optional);</li>
          <li>Budget and materials in the form (budget table upload optional);</li>
          <li>Team member names and roles only if applicable (optional).</li>
        </ul>
      </LegalSection>

      <LegalSection title="11. Getting help">
        <p>
          For application windows, technical issues, or policy questions, contact the Innovation Hub at{' '}
          <a href="mailto:innovation@aastu.edu.et" className="text-primary hover:underline">
            innovation@aastu.edu.et
          </a>
          . For general university information, visit the{' '}
          <a
            href="https://www.aastu.edu.et/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            official AASTU website
          </a>
          .
        </p>
        <p>
          Ready to begin?{' '}
          <Link to="/register" className="text-primary hover:underline font-medium">
            Create your innovator account
          </Link>{' '}
          when the next application window opens.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
