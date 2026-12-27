/**
 * The roles people can choose for themselves. Any other role, such as admin, is granted
 * only directly in the database, never through the API.
 */
const SELF_SELECTABLE_ROLES = ['explorer', 'entrepreneur', 'expert'];

const isSelfSelectableRole = (role) => SELF_SELECTABLE_ROLES.includes(role);

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

/** What a profile must contain for its role. The settings form checks the same (validateForm in Settings.tsx). */
const REQUIRED_FOR_ROLE = {
  entrepreneur: [['company_name', 'COMPANY_REQUIRED', 'Company name is required for entrepreneurs']],
  expert: [
    ['industry', 'INDUSTRY_REQUIRED', 'Industry is required for experts'],
    ['years_experience', 'EXPERIENCE_REQUIRED', 'Years of experience is required for experts'],
  ],
};

/** The first thing that `profile` lacks for its role as { code, message }, or null. */
function missingForRole(profile) {
  const missing = (REQUIRED_FOR_ROLE[profile.role] || []).find(([column]) => isBlank(profile[column]));
  return missing ? { code: missing[1], message: missing[2] } : null;
}

/** Whether a role asks for this column. */
const isRequiredForRole = (role, column) => (REQUIRED_FOR_ROLE[role] || []).some(([name]) => name === column);

module.exports = { SELF_SELECTABLE_ROLES, isSelfSelectableRole, isBlank, missingForRole, isRequiredForRole };
