import type { NotificationItem } from '@/services/notificationService';
import type { UserRole } from '@/types';

export interface NotificationAction {
  path: string;
  label: string;
}

const ROLE_HOME: Record<string, string> = {
  innovator: '/dashboard/innovator',
  stu: '/dashboard/innovator',
  mentor: '/dashboard/mentor',
  mtr: '/dashboard/mentor',
  coordinator: '/dashboard/coordinator',
  crd: '/dashboard/coordinator',
  advisor: '/dashboard/advisor',
  adv: '/dashboard/advisor',
  uil: '/dashboard/uil',
  vp: '/dashboard/vp',
  president: '/dashboard/president',
  pres: '/dashboard/president',
  investor: '/dashboard/investor',
  inv: '/dashboard/investor',
};

function normalizeRole(role: string): string {
  return role?.toLowerCase() || '';
}

function isBareDashboard(path: string): boolean {
  const [pathname, search] = path.split('?');
  const p = pathname.replace(/\/$/, '');
  if (!Object.values(ROLE_HOME).includes(p)) return false;
  return !search || search.trim().length === 0;
}

function inferMentorPanel(text: string): string | null {
  if (text.includes('resource request') || text.includes('resource')) return 'resources';
  if (text.includes('progress report') || text.includes('evaluation due') || text.includes('rubric')) {
    return 'evaluations';
  }
  if (text.includes('award letter')) return 'award-letters';
  if (text.includes('grant') || text.includes('evidence')) return 'grants';
  if (text.includes('document') || text.includes('proposal') || text.includes('agreement')) {
    return 'documents';
  }
  return null;
}

function fixLegacyTab(path: string): string {
  let p = path
    .replace('tab=applications', 'tab=assignments')
    .replace(/(\/dashboard\/coordinator[^?]*)\?tab=incubation/g, '$1?tab=pipeline')
    .replace('tab=evaluations', (match, _offset, str) => {
      if (str.includes('/dashboard/innovator')) return 'tab=startup';
      return match;
    });
  if (p.includes('/dashboard/mentor')) {
    const legacy: Record<string, string> = {
      'tab=evaluations': 'evaluations',
      'tab=documents': 'documents',
      'tab=award-letters': 'award-letters',
      'tab=grants': 'grants',
      'tab=resources': 'resources',
    };
    for (const [legacyTab, panel] of Object.entries(legacy)) {
      if (p.includes(legacyTab) && !p.includes('tab=startups')) {
        return `/dashboard/mentor?tab=startups&panel=${panel}`;
      }
    }
  }
  return p;
}

/**
 * Custom button label from notification content (most specific wins).
 */
function resolveActionLabel(
  n: Pick<NotificationItem, 'title' | 'message'>,
  role: string,
  path: string
): string {
  const text = `${n.title} ${n.message}`.toLowerCase();
  const r = normalizeRole(role);

  // ── By title / message (specific copy) ─────────────────────────────────────
  if (text.includes('manual mentor assignment')) return 'Assign mentor now';
  if (text.includes('new application assigned') || text.includes('assigned to review')) {
    return 'Review assigned application';
  }
  if (text.includes('application assigned to you')) return 'Open assessment queue';
  if (text.includes('mentor reassigned') || text.includes('mentor assigned')) {
    return r === 'innovator' || r === 'stu' ? 'View application status' : 'Review assignment';
  }
  if (text.includes('revision requested') || text.includes('revision required')) return 'Revise application';
  if (text.includes('resubmit') || text.includes('resubmitted')) return 'Open application';
  if (text.includes('application window closes') || (text.includes('finish') && text.includes('draft'))) {
    return 'Continue application';
  }
  if (text.includes('draft removed') || text.includes('old draft')) return 'Start new application';
  if (text.includes('application submitted') || text.includes('application received')) {
    return 'View application status';
  }
  if (text.includes('under review') || text.includes('under active review')) return 'View review status';
  if (text.includes('application approved') || text.includes('advanced to prototype')) {
    return 'Open startup workspace';
  }
  if (text.includes('permanently rejected') || text.includes('not accepted') || text.includes('not approved')) {
    return 'View application outcome';
  }
  if (text.includes('evaluation due tomorrow')) return 'Submit evaluations now';
  if (text.includes('evaluation due in')) return 'Complete evaluations';
  if (text.includes('evaluation period closed')) {
    return r === 'coordinator' || r === 'crd' ? 'View evaluation summary' : 'View evaluations';
  }
  if (text.includes('progress report due')) return 'Submit progress report';
  if (text.includes('progress report submitted')) return 'Evaluate this startup’s report';
  if (text.includes('new resource request')) return 'Review resource request';
  if (text.includes('resource request resubmitted')) return 'Review updated resource request';
  if (text.includes('document submitted for review')) return 'Review submitted document';
  if (text.includes('grant evidence submitted')) return 'Verify grant evidence';
  if (text.includes('new evaluation submitted')) return 'View startup evaluations';
  if (text.includes('proposal returned') || text.includes('revision required — action')) {
    return 'Review proposal feedback';
  }
  if (text.includes('proposal approved by advisor')) return 'View incubation documents';
  if (text.includes('agreement letter')) {
    if (text.includes('sign')) return 'Sign agreement letter';
    if (text.includes('issued')) return 'View award letter';
    return 'Open agreement letters';
  }
  if (text.includes('award letter')) return 'View award letters';
  if (text.includes('grant request awaiting') || text.includes('grant request forwarded')) {
    return 'Review grant request';
  }
  if (text.includes('grant approved')) return 'View grant status';
  if (text.includes('grant rejected') || text.includes('grant request rejected')) return 'View grant feedback';
  if (text.includes('grant evidence')) return 'Review grant evidence';
  if (text.includes('evidence approved') || text.includes('evidence rejected')) return 'View grant evidence';
  if (text.includes('disburse')) return 'Disburse grant funds';
  if (text.includes('resource request')) return 'Review resource request';
  if (text.includes('resource request resubmitted')) return 'Review updated request';
  if (text.includes('connection request') || text.includes('advising request')) {
    return 'Review connection requests';
  }
  if (text.includes('connection accepted') || text.includes('connection declined')) {
    return 'View advisor connections';
  }
  if (text.includes('advisor assigned') || text.includes('new startup assigned')) {
    return 'View assigned startups';
  }
  if (text.includes('submitted for review') || text.includes('review submitted')) {
    return r === 'advisor' || r === 'adv' ? 'Review submitted document' : 'View submission';
  }
  if (text.includes('advisor feedback received') || text.includes('advisor commented')) {
    return 'View feedback';
  }
  if (text.includes('replied to review') || text.includes('replied on')) {
    return 'View reply';
  }
  if (text.includes('new resource available')) {
    return 'View resources';
  }
  if (text.includes('ready for graduation') || text.includes('startup ready for graduation')) {
    return 'Advance startup in pipeline';
  }
  if (text.includes('graduated') || text.includes('congratulations')) return 'View startup profile';
  if (text.includes('advanced to incubation') || text.includes('competition winner')) {
    return 'Open incubation workspace';
  }
  if (text.includes('competition') || text.includes('select winners')) {
    return r === 'coordinator' || r === 'crd' ? 'Manage competition' : 'View competitions';
  }
  if (text.includes('registered for competition')) return 'View competition registration';
  if (text.includes('investor application approved')) return 'View investor applications';
  if (text.includes('new investment interest') || text.includes('expressed interest in your startup')) {
    return 'Reply to investor';
  }
  if (text.includes('investor interest') || text.includes('investment interest')) {
    return 'Review investor interests';
  }
  if (text.includes('application window auto-closed') || text.includes('application window')) {
    return 'Manage application window';
  }
  if (text.includes('snapshot generated') || text.includes('quarterly')) return 'View program dashboard';
  if (text.includes('document submitted for review')) return 'Review submitted document';
  if (text.includes('all incubation documents approved')) return 'Open incubation hub';

  // ── By destination path ────────────────────────────────────────────────────
  if (path.includes('startup=') && path.includes('tab=startups')) {
    const panel = new URLSearchParams(path.split('?')[1] || '').get('panel');
    if (panel === 'evaluations') return 'Evaluate progress report';
    if (panel === 'documents') return 'Review documents';
    if (panel === 'award-letters') return 'Open award letter';
    if (panel === 'grants') return 'Verify grant evidence';
    if (panel === 'resources') return 'Review resource request';
    return 'Open startup workspace';
  }
  if (path.includes('/dashboard/innovator/apply')) return 'Open application form';
  if (path.includes('tab=assignments')) return 'Assign mentor';
  if (path.includes('tab=assessments')) return 'Review applications';
  if (path.includes('tab=evaluations')) {
    if (r === 'mentor' || r === 'mtr') return 'Open startup evaluations';
    return 'View evaluations';
  }
  if (path.includes('tab=documents')) return 'Review documents';
  if (path.includes('tab=award-letters')) return 'View award letters';
  if (path.includes('tab=grants')) return 'Review grants';
  if (path.includes('tab=resources')) return 'Manage resources';
  if (path.includes('tab=startups') && (r === 'mentor' || r === 'mtr')) return 'Open my startups';
  if (path.includes('tab=incubation')) return 'Open incubation workspace';
  if (path.includes('tab=competitions')) return 'View competitions';
  if (path.includes('tab=startup')) return 'Open startup dashboard';
  if (path.includes('tab=pipeline')) return 'Open pipeline';
  if (path.includes('tab=window')) return 'Manage application window';
  if (path.includes('tab=connections')) return 'Review connection requests';
  if (path.includes('tab=reviews')) return 'Open document reviews';
  if (path.includes('tab=resources') && (r === 'advisor' || r === 'adv')) return 'Manage resources';
  if (path.includes('tab=startups')) return 'View my startups';
  if (path.includes('tab=projects')) return 'Browse projects';
  if (path.includes('tab=budgets')) return 'Review budgets';
  if (path.includes('tab=agreements')) return 'Review agreements';
  if (path.startsWith('/messages') && path.includes('u=')) return 'Open conversation';
  if (path.includes('tab=investor-applications')) return 'Review investor applications';
  if (path.includes('tab=investor-interests')) return 'View investor interests';
  if (path.includes('tab=interests')) return 'My investment interests';
  if (path.includes('tab=browse')) return 'Browse startups';
  if (path.includes('tab=events')) return 'View events';
  if (path.includes('tab=advisors')) return 'Manage advisors';
  if (path.includes('tab=metrics')) return 'View metrics';
  if (path.includes('tab=impact')) return 'View impact dashboard';
  if (path.includes('/advisors')) return 'Browse advisors';

  if (path.includes('/dashboard/innovator')) return 'Open innovator dashboard';
  if (path.includes('/dashboard/mentor')) return 'Open mentor dashboard';
  if (path.includes('/dashboard/coordinator')) return 'Open coordinator dashboard';
  if (path.includes('/dashboard/advisor')) return 'Open advisor dashboard';

  return 'Continue';
}

/**
 * Where the user should land to view or act on this notification.
 */
export function resolveNotificationDestination(
  n: Pick<NotificationItem, 'title' | 'message' | 'link'>,
  role: UserRole | string
): string | null {
  const text = `${n.title} ${n.message}`.toLowerCase();
  const r = normalizeRole(role);

  if (n.link) {
    const fixed = fixLegacyTab(n.link);
    if (fixed && !isBareDashboard(fixed)) return fixed;
  }

  if (r === 'coordinator' || r === 'crd') {
    if (
      text.includes('manual mentor') ||
      text.includes('assign a mentor') ||
      (text.includes('assigned') && text.includes('review'))
    ) {
      return '/dashboard/coordinator?tab=assignments';
    }
    if (text.includes('graduation') || text.includes('ready for graduation')) {
      return '/dashboard/coordinator?tab=pipeline';
    }
    if (text.includes('application window')) return '/dashboard/coordinator?tab=window';
    if (text.includes('evaluation period') || text.includes('evaluation')) {
      return '/dashboard/coordinator?tab=evaluations';
    }
    if (text.includes('competition') || text.includes('winner')) {
      return '/dashboard/coordinator?tab=competitions';
    }
    if (text.includes('grant')) return '/dashboard/coordinator?tab=grants';
    if (text.includes('award letter')) return '/dashboard/coordinator?tab=award-letters';
    if (text.includes('advisor')) return '/dashboard/coordinator?tab=advisors';
    if (text.includes('snapshot') || text.includes('quarter')) return '/dashboard/coordinator';
  }

  if (r === 'mentor' || r === 'mtr') {
    if (text.includes('new application assigned') || text.includes('assigned to review')) {
      return '/dashboard/mentor?tab=assessments';
    }
    const panel = inferMentorPanel(text);
    if (panel) {
      return `/dashboard/mentor?tab=startups&panel=${panel}`;
    }
  }

  if (r === 'innovator' || r === 'stu') {
    if (
      text.includes('revision') ||
      text.includes('resubmit') ||
      (text.includes('draft') && !text.includes('removed')) ||
      text.includes('application window closes')
    ) {
      return '/dashboard/innovator/apply';
    }
    if (
      text.includes('application submitted') ||
      text.includes('application resubmitted') ||
      text.includes('under review') ||
      text.includes('mentor assigned') ||
      text.includes('rejected') ||
      text.includes('not approved')
    ) {
      return '/dashboard/innovator';
    }
    if (text.includes('evaluation') || text.includes('progress report')) {
      return '/dashboard/innovator?tab=startup';
    }
    if (
      text.includes('incubation') ||
      text.includes('proposal') ||
      text.includes('agreement') ||
      text.includes('award letter') ||
      text.includes('grant')
    ) {
      return '/dashboard/innovator?tab=incubation';
    }
    if (text.includes('competition')) {
      return '/dashboard/innovator?tab=competitions';
    }
    if (text.includes('resource')) return '/dashboard/innovator?tab=resources';
    if (text.includes('advisor') || text.includes('connection')) {
      return '/dashboard/innovator/advisors';
    }
    if (text.includes('advanced') || text.includes('prototype') || text.includes('graduated')) {
      return '/dashboard/innovator?tab=startup';
    }
    if (text.includes('event')) return '/dashboard/innovator?tab=events';
  }

  if (r === 'advisor' || r === 'adv') {
    if (text.includes('connection') || text.includes('advising request')) {
      return '/dashboard/advisor?tab=connections';
    }
    if (
      text.includes('submitted for review') ||
      text.includes('replied to review') ||
      text.includes('replied on') ||
      text.includes('feedback received') ||
      text.includes('review submitted')
    ) {
      return '/dashboard/advisor?tab=reviews';
    }
    if (text.includes('resource') && !text.includes('resource request')) {
      return '/dashboard/advisor?tab=resources';
    }
    if (text.includes('assigned') || text.includes('startup')) {
      return '/dashboard/advisor?tab=startups';
    }
  }

  if (r === 'uil') {
    if (text.includes('investor application')) return '/dashboard/uil?tab=investor-applications';
    if (text.includes('investor interest')) return '/dashboard/uil?tab=investor-interests';
    if (text.includes('agreement')) return '/dashboard/uil?tab=agreements';
    if (text.includes('award letter')) return '/dashboard/uil?tab=award-letters';
    if (text.includes('grant') || text.includes('budget')) return '/dashboard/uil?tab=budgets';
  }

  if (r === 'vp') {
    if (text.includes('agreement')) return '/dashboard/vp?tab=agreements';
    if (text.includes('award letter')) return '/dashboard/vp?tab=award-letters';
    if (text.includes('grant') || text.includes('budget')) return '/dashboard/vp?tab=budgets';
    if (text.includes('snapshot') || text.includes('quarter')) return '/dashboard/vp?tab=metrics';
  }

  if (r === 'president' || r === 'pres') {
    if (text.includes('agreement')) return '/dashboard/president?tab=agreements';
    if (text.includes('award letter')) return '/dashboard/president?tab=award-letters';
    if (text.includes('grant') || text.includes('budget')) return '/dashboard/president?tab=budgets';
    if (text.includes('snapshot') || text.includes('quarter')) return '/dashboard/president?tab=impact';
  }

  if (r === 'investor' || r === 'inv') {
    if (text.includes('interest')) return '/dashboard/investor?tab=interests';
    return '/dashboard/investor?tab=browse';
  }

  let resolved = n.link ? fixLegacyTab(n.link) : null;

  if (resolved && isBareDashboard(resolved)) {
    const home = resolved.split('?')[0];
    if (home === ROLE_HOME.mentor) return '/dashboard/mentor?tab=assessments';
    if (home === ROLE_HOME.coordinator) return '/dashboard/coordinator?tab=assignments';
    if (home === ROLE_HOME.advisor) return '/dashboard/advisor?tab=connections';
    if (home === ROLE_HOME.innovator) return '/dashboard/innovator';
  }

  return ROLE_HOME[r] || resolved;
}

/** Destination path + human action label for the detail CTA button. */
export function resolveNotificationAction(
  n: Pick<NotificationItem, 'title' | 'message' | 'link'>,
  role: UserRole | string
): NotificationAction | null {
  const path = resolveNotificationDestination(n, role);
  if (!path) return null;
  return {
    path,
    label: resolveActionLabel(n, role, path),
  };
}

export function navigateToNotification(
  n: Pick<NotificationItem, 'title' | 'message' | 'link'>,
  role: UserRole | string,
  navigate: (path: string) => void
): boolean {
  const action = resolveNotificationAction(n, role);
  if (!action) return false;
  if (action.path.startsWith('http')) {
    window.open(action.path, '_blank', 'noopener,noreferrer');
    return true;
  }
  navigate(action.path);
  return true;
}
