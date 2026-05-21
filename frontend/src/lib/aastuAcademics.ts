/** AASTU colleges and departments for student innovation applications. */

export const AASTU_COLLEGES = [
  'College of Engineering',
  'College of Natural and Applied Science',
  'College of Social Science and Humanities',
] as const;

export type AastuCollege = (typeof AASTU_COLLEGES)[number];

export const DEPARTMENTS_BY_COLLEGE: Record<AastuCollege, readonly string[]> = {
  'College of Engineering': [
    'Architecture',
    'Chemical Engineering',
    'Civil Engineering',
    'Electrical and Computer Engineering',
    'Electromechanical Engineering',
    'Environmental Engineering',
    'Mechanical Engineering',
    'Mining Department',
    'Software Engineering',
  ],
  'College of Natural and Applied Science': [
    'Biotechnology',
    'Industrial Chemistry',
    'Geology',
    'Food Science and Applied Nutrition',
    'Math-Physics-Statistics',
  ],
  'College of Social Science and Humanities': [
    'Construction Management',
    'Industrial Management',
  ],
};

export function isAastuCollege(value: string): value is AastuCollege {
  return (AASTU_COLLEGES as readonly string[]).includes(value);
}

export function getDepartmentsForCollege(college: string): string[] {
  if (!isAastuCollege(college)) return [];
  return [...DEPARTMENTS_BY_COLLEGE[college]];
}

/** Match saved department text to a college when loading drafts. */
export function inferCollegeFromDepartment(department: string): AastuCollege | '' {
  const d = department.trim().toLowerCase();
  if (!d) return '';
  for (const college of AASTU_COLLEGES) {
    if (DEPARTMENTS_BY_COLLEGE[college].some((dept) => dept.toLowerCase() === d)) {
      return college;
    }
  }
  return '';
}
