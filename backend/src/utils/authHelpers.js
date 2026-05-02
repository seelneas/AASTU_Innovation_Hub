/**
 * Ownership validation helper
 * @param {Object} requestingUser - User from jwt (req.user)
 * @param {String} targetUserId - UUID of the user being accessed
 * @returns {Boolean}
 */
exports.canAccessUser = (requestingUser, targetUserId) => {
  const { id, role } = requestingUser;

  // Coordinators and Vice Presidents can access all users
  if (['CRD', 'VP'].includes(role)) return true;

  // Innovators can only access themselves
  if (role === 'STU') return id === targetUserId;

  // Mentors and Advisors (Logic would typically involve checking assignments in DB)
  // For now, we allow them to access themselves
  return id === targetUserId;
};
