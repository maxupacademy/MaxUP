import { Course } from '../types';

const courseCache = new Map<string, Course>();

export async function loadCourseSyllabusByCode(courseKey: string): Promise<Course | null> {
  if (courseCache.has(courseKey)) {
    return courseCache.get(courseKey) ?? null;
  }

  let data: Course | null = null;
  switch (courseKey) {
    case 'chem-senior':
    case 'CHEM_SENIOR_FUNDAMENTAL_01': {
      const mod = await import('./chemSeniorCourse');
      data = mod.COURSE_CHEM_SENIOR;
      break;
    }
    case 'math-junior':
    case 'MATH_JUNIOR_FUNDAMENTAL_01': {
      const mod = await import('./mathJuniorCourse');
      data = mod.COURSE_MATH_JUNIOR;
      break;
    }
    case 'math-senior':
    case 'MATH_SENIOR_FUNDAMENTAL_01': {
      const mod = await import('./mathSeniorCourse');
      data = mod.COURSE_MATH_SENIOR;
      break;
    }
    case 'phys-senior':
    case 'PHYS_SENIOR_FUNDAMENTAL_01': {
      const mod = await import('./physSeniorCourse');
      data = mod.COURSE_PHYS_SENIOR;
      break;
    }
    case 'bio-senior':
    case 'BIO_SENIOR_FUNDAMENTAL_01': {
      const mod = await import('./bioSeniorCourse');
      data = mod.COURSE_BIO_SENIOR;
      break;
    }
    default:
      data = null;
  }

  if (data) courseCache.set(courseKey, data);
  return data;
}
