/**
 * Deep links into mentor startup workspace.
 * @param {string} startupId
 * @param {'overview'|'evaluations'|'documents'|'award-letters'|'grants'|'resources'} [panel]
 */
function mentorWorkspaceLink(startupId, panel = 'overview') {
  if (!startupId) return '/dashboard/mentor?tab=startups';
  const params = new URLSearchParams({ tab: 'startups', startup: startupId, panel });
  return `/dashboard/mentor?${params.toString()}`;
}

module.exports = { mentorWorkspaceLink };
