/**
 * Resolve in-app paths for notifications so recipients land where they can act.
 */

const ROLE_HOME = {
  STU: '/dashboard/innovator',
  MTR: '/dashboard/mentor',
  CRD: '/dashboard/coordinator',
  ADV: '/dashboard/advisor',
  UIL: '/dashboard/uil',
  VP: '/dashboard/vp',
  PRES: '/dashboard/president',
  INV: '/dashboard/investor',
};

function normalizeRole(role) {
  if (!role) return '';
  const r = String(role).toUpperCase();
  const map = {
    INNOVATOR: 'STU',
    STU: 'STU',
    MENTOR: 'MTR',
    MTR: 'MTR',
    COORDINATOR: 'CRD',
    CRD: 'CRD',
    ADVISOR: 'ADV',
    ADV: 'ADV',
    UIL: 'UIL',
    VP: 'VP',
    PRESIDENT: 'PRES',
    PRES: 'PRES',
    INVESTOR: 'INV',
    INV: 'INV',
  };
  return map[r] || r;
}

function isBareDashboard(path) {
  if (!path || typeof path !== 'string') return true;
  const [pathname, search] = path.split('?');
  const p = pathname.replace(/\/$/, '');
  if (!Object.values(ROLE_HOME).some((home) => home === p)) return false;
  // Any query string (tab, startup, panel) is a deep link — not bare home
  return !search || search.trim().length === 0;
}

/** Mentor workspace panel when link was lost but message/title imply intent */
function inferMentorPanel(text) {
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

function fixLegacyTab(path) {
  if (!path) return path;
  let p = path.replace('tab=applications', 'tab=assignments');
  if (p.includes('/dashboard/coordinator') && p.includes('tab=incubation')) {
    p = p.replace('tab=incubation', 'tab=pipeline');
  }
  if (p.includes('/dashboard/innovator') && p.includes('tab=evaluations')) {
    p = p.replace('tab=evaluations', 'tab=startup');
  }
  // Legacy mentor global tabs → startup hub panel
  if (p.includes('/dashboard/mentor')) {
    const legacyPanel = {
      'tab=evaluations': 'evaluations',
      'tab=documents': 'documents',
      'tab=award-letters': 'award-letters',
      'tab=grants': 'grants',
      'tab=resources': 'resources',
    };
    for (const [legacy, panel] of Object.entries(legacyPanel)) {
      if (p.includes(legacy) && !p.includes('tab=startups')) {
        p = `/dashboard/mentor?tab=startups&panel=${panel}`;
        break;
      }
    }
  }
  return p;
}

/**
 * @param {{ link?: string|null, title?: string, message?: string, role?: string }} input
 * @returns {string|null}
 */
function resolveNotificationLink({ link, title = '', message = '', role = '' }) {
  const text = `${title} ${message}`.toLowerCase();
  const r = normalizeRole(role);

  // Preserve stored deep links (e.g. mentor startup workspace)
  const storedLink = fixLegacyTab(link);
  if (storedLink && !isBareDashboard(storedLink)) {
    return storedLink;
  }

  // ── Role + intent (highest priority) ─────────────────────────────────────
  if (r === 'CRD') {
    if (
      text.includes('manual mentor') ||
      text.includes('assign a mentor') ||
      text.includes('mentor assignment') ||
      (text.includes('assigned') && text.includes('review'))
    ) {
      return '/dashboard/coordinator?tab=assignments';
    }
    if (
      text.includes('graduation') ||
      text.includes('ready for graduation') ||
      text.includes('graduated')
    ) {
      return '/dashboard/coordinator?tab=pipeline';
    }
    if (text.includes('application window') || text.includes('window auto-closed')) {
      return '/dashboard/coordinator?tab=window';
    }
    if (text.includes('evaluation period') || text.includes('evaluation')) {
      return '/dashboard/coordinator?tab=evaluations';
    }
    if (text.includes('competition') || text.includes('winner')) {
      return '/dashboard/coordinator?tab=competitions';
    }
    if (text.includes('grant')) {
      return '/dashboard/coordinator?tab=grants';
    }
    if (text.includes('award letter')) {
      return '/dashboard/coordinator?tab=award-letters';
    }
    if (text.includes('advisor')) {
      return '/dashboard/coordinator?tab=advisors';
    }
    if (text.includes('snapshot') || text.includes('quarter')) {
      return '/dashboard/coordinator?tab=overview';
    }
  }

  if (r === 'MTR') {
    if (
      text.includes('new application assigned') ||
      text.includes('assigned to review') ||
      text.includes('application assigned')
    ) {
      return '/dashboard/mentor?tab=assessments';
    }
    const panel = inferMentorPanel(text);
    if (panel) {
      const params = new URLSearchParams({ tab: 'startups', panel });
      return `/dashboard/mentor?${params.toString()}`;
    }
  }

  if (r === 'STU') {
    if (
      text.includes('revision') ||
      text.includes('resubmit') ||
      text.includes('draft') ||
      text.includes('application window closes') ||
      text.includes('finish') && text.includes('application') ||
      text.includes('start your innovation')
    ) {
      if (text.includes('draft removed') || text.includes('old draft')) {
        return '/dashboard/innovator';
      }
      return '/dashboard/innovator/apply';
    }
    if (
      text.includes('application submitted') ||
      text.includes('application resubmitted') ||
      text.includes('under review') ||
      text.includes('mentor assigned') ||
      text.includes('permanently rejected') ||
      text.includes('not approved') ||
      text.includes('application approved')
    ) {
      return '/dashboard/innovator';
    }
    if (text.includes('evaluation submitted') || text.includes('progress report')) {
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
    if (text.includes('competition') || text.includes('registered for')) {
      return '/dashboard/innovator?tab=competitions';
    }
    if (text.includes('resource')) {
      return '/dashboard/innovator?tab=resources';
    }
    if (text.includes('advisor') || text.includes('connection')) {
      return '/dashboard/innovator/advisors';
    }
    if (text.includes('advanced') || text.includes('prototype') || text.includes('graduated') || text.includes('startup')) {
      return '/dashboard/innovator?tab=startup';
    }
    if (text.includes('event')) {
      return '/dashboard/innovator?tab=events';
    }
  }

  if (r === 'ADV') {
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

  if (r === 'UIL') {
    if (text.includes('investor application')) {
      return '/dashboard/uil?tab=investor-applications';
    }
    if (text.includes('investor interest') || text.includes('investment interest')) {
      return '/dashboard/uil?tab=investor-interests';
    }
    if (text.includes('agreement')) {
      return '/dashboard/uil?tab=agreements';
    }
    if (text.includes('award letter')) {
      return '/dashboard/uil?tab=award-letters';
    }
    if (text.includes('grant') || text.includes('budget')) {
      return '/dashboard/uil?tab=budgets';
    }
  }

  if (r === 'VP' || r === 'PRES') {
    if (text.includes('agreement')) {
      return `/dashboard/${r === 'VP' ? 'vp' : 'president'}?tab=agreements`;
    }
    if (text.includes('award letter')) {
      return `/dashboard/${r === 'VP' ? 'vp' : 'president'}?tab=award-letters`;
    }
    if (text.includes('grant') || text.includes('budget')) {
      return `/dashboard/${r === 'VP' ? 'vp' : 'president'}?tab=budgets`;
    }
    if (text.includes('snapshot') || text.includes('quarter') || text.includes('impact') || text.includes('performance')) {
      return `/dashboard/${r === 'VP' ? 'vp' : 'president'}?tab=${r === 'VP' ? 'metrics' : 'impact'}`;
    }
  }

  if (r === 'INV') {
    if (text.includes('interest')) {
      return '/dashboard/investor?tab=interests';
    }
    return '/dashboard/investor?tab=browse';
  }

  // ── Bare dashboard home only ───────────────────────────────────────────────
  let resolved = storedLink;

  if (resolved && isBareDashboard(resolved)) {
    const home = resolved.split('?')[0];
    if (home === ROLE_HOME.MTR) return '/dashboard/mentor?tab=assessments';
    if (home === ROLE_HOME.CRD) return '/dashboard/coordinator?tab=assignments';
    if (home === ROLE_HOME.ADV) return '/dashboard/advisor?tab=connections';
    if (home === ROLE_HOME.STU) return '/dashboard/innovator';
  }

  return ROLE_HOME[r] || resolved || null;
}

module.exports = { resolveNotificationLink, ROLE_HOME };
