import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  UserProfile,
  Subject,
  Course,
  Lesson,
  UserRole,
  StudentTopicProgress,
  Homework,
  Topic,
  Subtopic,
  VideoLesson,
  VideoProgress,
  StudySchedulePlan,
  CourseMaterial,
  HomeworkSubmission,
  StudyGroup,
  PaymentRecord,
  PaymentStatus,
} from '../types';
import {
  INITIAL_ADMIN,
  INITIAL_STUDENTS,
  ALL_INITIAL_SUBJECTS,
  INITIAL_VIDEOS,
  INITIAL_LESSONS,
  INITIAL_PROGRESS,
  INITIAL_VIDEO_PROGRESS,
  INITIAL_SCHEDULE_PLANS,
  INITIAL_MATERIALS,
  INITIAL_HOMEWORKS,
} from '../data/initialData';
import { COURSE_MATH_JUNIOR } from '../data/mathJuniorCourse';
import { COURSE_MATH_SENIOR } from '../data/mathSeniorCourse';
import { COURSE_PHYS_SENIOR } from '../data/physSeniorCourse';
import { COURSE_CHEM_SENIOR } from '../data/chemSeniorCourse';
import { COURSE_BIO_SENIOR } from '../data/bioSeniorCourse';

export const OFFICIAL_DEFAULT_COURSES: Course[] = [
  COURSE_MATH_JUNIOR,
  COURSE_MATH_SENIOR,
  COURSE_PHYS_SENIOR,
  COURSE_CHEM_SENIOR,
  COURSE_BIO_SENIOR,
];
import { db } from '../lib/firebase';
import * as maxID from '../lib/maxup-id';
import { getDocFromServer } from 'firebase/firestore';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
} from 'firebase/firestore';

const isDomOrEventObject = (val: any): boolean => {
  if (!val || typeof val !== 'object') return false;
  if (typeof Node !== 'undefined' && val instanceof Node) return true;
  if (typeof Event !== 'undefined' && val instanceof Event) return true;
  if (val.nodeType !== undefined || val.nativeEvent !== undefined || val._reactName !== undefined) return true;
  return false;
};

const safeJsonStringify = (val: any, fallback = '[]'): string => {
  try {
    const seen = new WeakSet();
    return JSON.stringify(val, (key, value) => {
      if (typeof value === 'object' && value !== null) {
        if (isDomOrEventObject(value) || key.startsWith('__reactFiber') || key.startsWith('__reactEvents')) {
          return undefined;
        }
        if (seen.has(value)) {
          return undefined;
        }
        seen.add(value);
      }
      return value;
    });
  } catch (err) {
    console.warn('safeJsonStringify error caught:', err);
    return fallback;
  }
};

const deepCleanSanitize = (val: any, seen = new WeakSet()): any => {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (isDomOrEventObject(val)) return null;
  if (seen.has(val)) return null;
  seen.add(val);

  if (Array.isArray(val)) {
    return val.map((item) => deepCleanSanitize(item, seen)).filter((item) => item !== null);
  }
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined && !k.startsWith('__reactFiber') && !k.startsWith('__reactEvents')) {
      const sanitizedChild = deepCleanSanitize(v, seen);
      if (sanitizedChild !== undefined) {
        cleaned[k] = sanitizedChild;
      }
    }
  }
  return cleaned;
};

const safeSetDoc = (docRef: any, data: any) => {
  try {
    const sanitized = deepCleanSanitize(data);
    return setDoc(docRef, sanitized).catch((err: any) => {
      if (err?.code === 'resource-exhausted') {
        console.warn('Firestore write paused: daily quota limit reached.');
      } else {
        console.warn('Firestore offline note:', err);
      }
    });
  } catch (err) {
    console.warn('Firestore serialize note:', err);
    return Promise.resolve();
  }
};

const safeDeleteDoc = (docRef: any) => {
  try {
    return deleteDoc(docRef).catch((err) => {
      console.warn('Firestore delete note:', err);
    });
  } catch (err) {
    return Promise.resolve();
  }
};


interface AppContextType {
  // Authentication & Session
  currentUser: UserProfile | null;
  currentUserRole: UserRole;
  isLoggedIn: boolean;
  isAuthLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithUsernameAndPassword: (identifier: string, pass: string, central?: boolean) => Promise<void>;
  signUpStudent: (
    fullName: string,
    nickname: string,
    username: string,
    pass: string,
    courseId: string,
    coursePasscode: string,
    extra?: Partial<UserProfile>
  ) => Promise<void>;
  enrollCourseWithPasscode: (courseId: string, passcode: string) => Promise<boolean>;
  enrollByPasscode: (passcode: string) => Promise<Course>;
  logout: () => void;

  // Students & Admin Profiles
  adminProfile: UserProfile;
  students: UserProfile[];
  addStudent: (student: Omit<UserProfile, 'id' | 'createdAt' | 'role'>) => void;
  updateStudent: (student: UserProfile) => void;
  deleteStudent: (studentId: string) => void;

  // Courses (คอร์สเรียน) & Universal Syllabus
  courses: Course[];
  subjects: Course[]; // Alias
  activeCourseId: string;
  activeSubjectId: string; // Alias
  setActiveCourseId: (courseId: string) => void;
  setActiveSubjectId: (courseId: string) => void; // Alias
  activeCourse: Course;
  activeSubject: Course; // Alias
  addCourse: (name: string, code: string, description: string, gradeLevel?: string, passcode?: string) => void;
  addSubject: (name: string, code: string, description: string, gradeLevel?: string, passcode?: string) => void; // Alias
  updateCourse: (course: Course) => void;
  updateSubject: (course: Course) => void; // Alias
  deleteCourse: (courseId: string) => void;
  deleteSubject: (courseId: string) => void; // Alias
  addTopic: (courseId: string, name: string, nameEn?: string) => void;
  updateTopic: (courseId: string, topicId: string, name: string, nameEn?: string) => void;
  deleteTopic: (courseId: string, topicId: string) => void;
  addSubtopic: (
    courseId: string,
    topicId: string,
    subtopic: Omit<Subtopic, 'id' | 'topicId' | 'sortOrder'>
  ) => void;
  updateSubtopic: (
    courseId: string,
    topicId: string,
    subtopicId: string,
    subtopic: Partial<Subtopic>
  ) => void;
  deleteSubtopic: (courseId: string, topicId: string, subtopicId: string) => void;

  // Lessons
  lessons: Lesson[];
  addLesson: (lessonData: Omit<Lesson, 'id' | 'createdAt'>) => void;
  updateLesson: (lesson: Lesson) => void;
  deleteLesson: (lessonId: string) => void;
  addLessonsBatch: (
    targetStudentIds: string[],
    lessonData: Omit<Lesson, 'id' | 'studentId' | 'createdAt'>
  ) => void;

  // Progress Tracking
  progressMap: Record<string, StudentTopicProgress[]>;
  updateStudentTopicStatus: (
    studentId: string,
    subtopicId: string,
    status: StudentTopicProgress['status'],
    handwrittenSolutionUrl?: string
  ) => void;
  adjustStudentTopicCount: (studentId: string, subtopicId: string, delta: number) => void;
  updateHomeworkStatus: (homeworkId: string, status: Homework['status'], note?: string) => void;

  // Dedicated Homework Suite
  homeworks: Homework[];
  addHomework: (hw: Omit<Homework, 'id' | 'status' | 'submissions'>) => void;
  updateHomework: (hw: Homework) => void;
  deleteHomework: (hwId: string) => void;
  submitHomework: (submission: Omit<HomeworkSubmission, 'id' | 'submittedAt' | 'status'>) => void;
  gradeHomeworkSubmission: (
    homeworkId: string,
    submissionId: string,
    score: number,
    feedback: string
  ) => void;
  submitHomeworkLink: (
    homeworkId: string,
    payload: { submissionUrl: string; submissionNote?: string }
  ) => Promise<void>;
  gradeHomework: (
    homeworkId: string,
    payload: {
      earnedScore: number;
      teacherFeedback: string;
      status: 'graded' | 'revision_needed';
      solutionUrl?: string;
    }
  ) => Promise<void>;

  // Payments (แจ้งโอนและตรวจสอบสลิป)
  payments: PaymentRecord[];
  submitPaymentRecord: (
    payload: Omit<PaymentRecord, 'id' | 'status' | 'createdAt'>
  ) => Promise<PaymentRecord>;
  verifyPaymentRecord: (
    paymentId: string,
    status: Extract<PaymentStatus, 'verified' | 'rejected'>
  ) => Promise<void>;

  // Video Library
  videos: VideoLesson[];
  addVideo: (video: Omit<VideoLesson, 'id' | 'sortOrder'>) => void;
  deleteVideo: (videoId: string) => void;
  videoProgressMap: Record<string, VideoProgress[]>;
  toggleVideoWatched: (studentId: string, videoId: string) => void;

  // Study Schedule & Planning (ตารางเรียน & แผนสอนล่วงหน้า)
  schedulePlans: StudySchedulePlan[];
  pendingSchedulePlans: StudySchedulePlan[];
  addSchedulePlan: (plan: Omit<StudySchedulePlan, 'id' | 'createdAt'>) => void;
  updateSchedulePlan: (plan: StudySchedulePlan) => void;
  deleteSchedulePlan: (planId: string) => void;
  toggleSchedulePlanStatus: (
    planId: string,
    status: 'upcoming' | 'completed' | 'cancelled'
  ) => void;
  completeSchedulePlanAndLogLesson: (
    planId: string,
    customData?: Partial<Lesson>,
    planOverride?: StudySchedulePlan
  ) => void;
  submitSchedulePaymentSlip: (
    planId: string,
    slipUrl: string,
    note?: string
  ) => void;
  confirmSchedulePayment: (
    planId: string,
    confirmed: boolean
  ) => void;
  // Study Groups (กลุ่มเรียนที่ตั้งค่าไว้ล่วงหน้า)
  studyGroups: StudyGroup[];
  addStudyGroup: (group: Omit<StudyGroup, 'id' | 'createdAt'>) => void;
  updateStudyGroup: (group: StudyGroup) => void;
  deleteStudyGroup: (groupId: string) => void;

  teacherPromptPay: {
    number: string;
    name: string;
    qrUrl?: string;
  };
  setTeacherPromptPay: (data: { number: string; name: string; qrUrl?: string }) => void;

  // Course Materials (เอกสารดาวน์โหลด & ไฟล์เรียน)
  materials: CourseMaterial[];
  addMaterial: (material: Omit<CourseMaterial, 'id' | 'downloadCount' | 'updatedAt'>) => void;
  deleteMaterial: (materialId: string) => void;
  recordDownload: (materialId: string) => void;

  // Active Student Helpers
  activeStudent: UserProfile;
  activeStudentLessons: Lesson[];
  activeStudentProgress: StudentTopicProgress[];
  activeStudentVideoProgress: VideoProgress[];

  // Data reset
  resetAllData: () => void;
  resetToDefaultMathJuniorCourse: () => Promise<void>;
  syncAndCleanAllProgress: () => void;
}

const STORAGE_KEY_PREFIX = 'maxup_v19_math_';

export const sanitizeForStorage = (data: any): any => {
  if (!data) return data;
  if (Array.isArray(data)) {
    return data.map(sanitizeForStorage);
  }
  if (typeof data === 'object') {
    const res: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      // Do not store large base64 data URLs in localStorage (~5MB limit per origin)
      if (typeof v === 'string' && v.startsWith('data:') && v.length > 50000) {
        res[k] = '';
      } else {
        res[k] = sanitizeForStorage(v);
      }
    }
    return res;
  }
  return data;
};

export const safeSetLocalStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (err: any) {
    console.warn(`[safeSetLocalStorage] Storage quota exceeded or blocked for "${key}":`, err);
    try {
      // Prune heavy non-essential caches that can be restored on demand
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}materials`);
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}homeworks`);
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}videos`);
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}progress`);
      // Retry once after pruning
      localStorage.setItem(key, value);
    } catch {
      console.warn(`[safeSetLocalStorage] Memory-only fallback active for "${key}".`);
    }
  }
};

const AppContext = createContext<AppContextType | undefined>(undefined);

const sanitizeCourseTopics = (courseList: Course[]): Course[] => {
  return courseList.map((course) => ({
    ...course,
    topics: (course.topics || []).map((topic) => ({
      ...topic,
      subtopics: (topic.subtopics || []).map((sub) => ({
        ...sub,
        name: sub.name.replace(/^\d+(\.\d+)+\s*/, ''),
      })),
    })),
  }));
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Authentication state - Starts strictly as NULL so user lands on login page!
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    if(import.meta.env.VITE_MAXUP_ID_ONLY === 'true' || sessionStorage.getItem('maxup.active'))return null;
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}auth_user`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.id === 'student_phoom' || parsed?.id === 'student_fah' || parsed?.id === 'student_karn') {
          return null;
        }
        return parsed;
      } catch {
        return null;
      }
    }
    return null;
  });

  useEffect(()=>{
    if(!sessionStorage.getItem('maxup.active'))return;
    let cancelled=false;
    maxID.restore().then(async account=>{
      if(!account || account.uid!==sessionStorage.getItem('maxup.active'))return;
      const snap=await getDocFromServer(doc(db,'users',account.uid));
      if(cancelled || !snap.exists() || snap.data().isActive===false || sessionStorage.getItem('maxup.active')!==account.uid)return;
      const {password:discarded,...data}=snap.data();
      setCurrentUser({...data,id:account.uid,role:account.admin?'admin':'student'} as UserProfile);
    }).catch(()=>{if(!cancelled)sessionStorage.removeItem('maxup.active')});
    return ()=>{cancelled=true};
  },[]);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Students list - Starts completely empty (no mock students) as requested by user!
  const [students, setStudents] = useState<UserProfile[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}students`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as UserProfile[];
        return parsed.filter(
          (s) => s.id !== 'student_phoom' && s.id !== 'student_fah' && s.id !== 'student_karn'
        );
      } catch {
        return [];
      }
    }
    return [];
  });

  // Courses (คอร์สคณิตศาสตร์ ม.ต้น MATH_JUNIOR_FUNDENMENTAL_01, เคมี ม.ปลาย CHEM_SENIOR_FUNDAMENTAL_01 และคอร์สอื่นๆ)
  const [courses, setCourses] = useState<Course[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}courses`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Course[];
        const validCourses = parsed.filter(
          (c) =>
            c.id !== 'chem_alevel' &&
            c.id !== 'math_junior' &&
            c.id !== 'phys_senior' &&
            c.id !== 'sci_junior' &&
            c.id !== 'course_1791903632912'
        );
        OFFICIAL_DEFAULT_COURSES.forEach((defCourse) => {
          const idx = validCourses.findIndex(
            (c) => c.id === defCourse.id || c.code === defCourse.code
          );
          if (idx !== -1) {
            if (
              !validCourses[idx].topics ||
              validCourses[idx].topics.length < defCourse.topics.length
            ) {
              validCourses[idx] = defCourse;
            }
          } else {
            validCourses.push(defCourse);
          }
        });

        return sanitizeCourseTopics(validCourses);
      } catch {
        return sanitizeCourseTopics(ALL_INITIAL_SUBJECTS);
      }
    }
    return sanitizeCourseTopics(ALL_INITIAL_SUBJECTS);
  });

  const [activeCourseId, setActiveCourseId] = useState<string>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}active_course_id`);
    if (
      saved &&
      saved !== 'chem_alevel' &&
      saved !== 'math_junior' &&
      saved !== 'course_1791903632912'
    ) {
      return saved;
    }
    return 'MATH_JUNIOR_FUNDENMENTAL_01';
  });

  // Keep activeCourseId synchronized with available courses
  useEffect(() => {
    if (courses.length > 0 && !courses.some((c) => c.id === activeCourseId)) {
      setActiveCourseId(courses[0].id);
    }
  }, [courses, activeCourseId]);

  // Lessons
  const [lessons, setLessons] = useState<Lesson[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}lessons`);
      if (!saved) return INITIAL_LESSONS;
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_LESSONS;
      return parsed.map((l) => ({
        ...l,
        schedulePlanId: typeof l.schedulePlanId === 'string' ? l.schedulePlanId : undefined,
      }));
    } catch {
      return INITIAL_LESSONS;
    }
  });

  // Homeworks
  const [homeworks, setHomeworks] = useState<Homework[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}homeworks`);
    return saved ? JSON.parse(saved) : INITIAL_HOMEWORKS;
  });

  // Payments
  const [payments, setPayments] = useState<PaymentRecord[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}payments`);
    return saved ? JSON.parse(saved) : [];
  });

  // Materials (PDFs)
  const [materials, setMaterials] = useState<CourseMaterial[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}materials`);
    return saved ? JSON.parse(saved) : INITIAL_MATERIALS;
  });

  // Videos
  const [videos, setVideos] = useState<VideoLesson[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}videos`);
    return saved ? JSON.parse(saved) : INITIAL_VIDEOS;
  });

  const [videoProgressMap, setVideoProgressMap] = useState<Record<string, VideoProgress[]>>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}video_progress`);
    return saved ? JSON.parse(saved) : INITIAL_VIDEO_PROGRESS;
  });

  // Study Groups (กลุ่มเรียนที่ตั้งค่าล่วงหน้า)
  const [studyGroups, setStudyGroups] = useState<StudyGroup[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}study_groups`);
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}study_groups`, JSON.stringify(studyGroups));
  }, [studyGroups]);

  // Study Schedule Plans (ตารางเรียนและวางแผนล่วงหน้า)
  const [schedulePlans, setSchedulePlans] = useState<StudySchedulePlan[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}schedules`);
      if (!saved) return INITIAL_SCHEDULE_PLANS;
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_SCHEDULE_PLANS;
      return parsed;
    } catch {
      return INITIAL_SCHEDULE_PLANS;
    }
  });

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}schedules`, safeJsonStringify(schedulePlans));
  }, [schedulePlans]);

  // คาบที่ลงตารางสอนไว้แล้วแต่เลยเวลาสิ้นสุดไปแล้ว และสถานะยังคงเป็น 'upcoming'
  // รอให้คุณครูกดยืนยัน (Smart Pending Review / 1-Click Confirm)
  const pendingSchedulePlans = React.useMemo(() => {
    const now = new Date();
    return schedulePlans
      .filter((p) => {
        if (p.status !== 'upcoming') return false;
        try {
          const [year, month, day] = p.date.split('-').map(Number);
          const [hour, min] = (p.endTime || p.startTime || '23:59').split(':').map(Number);
          if (isNaN(year) || isNaN(month) || isNaN(day) || isNaN(hour) || isNaN(min)) return false;
          const planEnd = new Date(year, month - 1, day, hour, min);
          return planEnd.getTime() <= now.getTime();
        } catch {
          return false;
        }
      })
      .sort((a, b) => (b.date + (b.startTime || '')).localeCompare(a.date + (a.startTime || '')));
  }, [schedulePlans]);

  // Teacher PromptPay Settings
  const [teacherPromptPay, setTeacherPromptPayState] = useState<{
    number: string;
    name: string;
    qrUrl?: string;
  }>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}teacher_promptpay`);
    return saved
      ? JSON.parse(saved)
      : {
          number: '0812345678',
          name: 'อาจารย์แม็ก (MaxUp)',
          qrUrl: '',
        };
  });

  const setTeacherPromptPay = (data: { number: string; name: string; qrUrl?: string }) => {
    setTeacherPromptPayState(data);
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}teacher_promptpay`, JSON.stringify(data));
    setDoc(doc(db, 'settings', 'promptpay'), data).catch(() => {});
  };

  // Progress - Derives strictly from current lessons (Single Source of Truth)
  const [progressMap, setProgressMap] = useState<Record<string, StudentTopicProgress[]>>({});

  // คำนวณความคืบหน้าของนักเรียนจากคาบเรียนปัจจุบันที่มีอยู่จริงเท่านั้น (Single Source of Truth)
  // ตัดข้อมูลประวัติค้างหรือ ghost subtopics ที่ไม่มีในคาบเรียนจริงออก 100%
  const computeStudentProgressFromLessons = (
    targetStudentId: string,
    currentLessons: Lesson[]
  ): StudentTopicProgress[] => {
    const studentLessons = currentLessons.filter((l) => l.studentId === targetStudentId);

    const subtopicStats = new Map<
      string,
      { count: number; latestDate: string; handwrittenSolutionUrl?: string }
    >();

    studentLessons.forEach((les) => {
      const subIds = les.subtopicIds || [];
      subIds.forEach((subId) => {
        const prevStat = subtopicStats.get(subId);
        const count = (prevStat?.count || 0) + 1;
        const curDate = les.lessonDate || '';
        const latestDate =
          !prevStat || (curDate && curDate > prevStat.latestDate)
            ? curDate
            : prevStat.latestDate;
        const handwrittenSolutionUrl =
          les.handwrittenSolutionUrl || prevStat?.handwrittenSolutionUrl;

        subtopicStats.set(subId, { count, latestDate, handwrittenSolutionUrl });
      });
    });

    const calculatedList: StudentTopicProgress[] = [];
    subtopicStats.forEach((stat, subId) => {
      calculatedList.push({
        subtopicId: subId,
        studyCount: stat.count,
        status: stat.count >= 3 ? 'mastered' : 'completed',
        lastStudiedDate: stat.latestDate,
        handwrittenSolutionUrl: stat.handwrittenSolutionUrl,
      });
    });

    return calculatedList;
  };

  const recomputeAllStudentsProgress = (
    allLessons: Lesson[]
  ): Record<string, StudentTopicProgress[]> => {
    const newProgressMap: Record<string, StudentTopicProgress[]> = {};
    const allStudentIds = new Set<string>();

    allLessons.forEach((l) => {
      if (l.studentId) allStudentIds.add(l.studentId);
    });
    students.forEach((s) => allStudentIds.add(s.id));
    if (currentUser?.id) allStudentIds.add(currentUser.id);

    allStudentIds.forEach((stId) => {
      newProgressMap[stId] = computeStudentProgressFromLessons(stId, allLessons);
    });

    return newProgressMap;
  };

  const syncAndCleanAllProgress = () => {
    const cleanMap = recomputeAllStudentsProgress(lessons);
    setProgressMap(cleanMap);
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}progress`, safeJsonStringify(cleanMap));
  };

  // Persistence to localStorage (Instant, durable and completely stable without layout jitter)
  useEffect(() => {
    if (currentUser && !sessionStorage.getItem('maxup.active')) {
      const {password: discarded,...profile}=currentUser;
      safeSetLocalStorage(`${STORAGE_KEY_PREFIX}auth_user`, safeJsonStringify(profile));
    } else {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}auth_user`);
    }
  }, [currentUser]);

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}students`, safeJsonStringify(students));
  }, [students]);

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}courses`, safeJsonStringify(courses));
  }, [courses]);

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}active_course_id`, activeCourseId);
  }, [activeCourseId]);

  useEffect(() => {
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}lessons`, safeJsonStringify(lessons));
  }, [lessons]);

  useEffect(() => {
    safeSetLocalStorage(
      `${STORAGE_KEY_PREFIX}materials`,
      safeJsonStringify(sanitizeForStorage(materials))
    );
  }, [materials]);

  useEffect(() => {
    safeSetLocalStorage(
      `${STORAGE_KEY_PREFIX}homeworks`,
      safeJsonStringify(sanitizeForStorage(homeworks))
    );
  }, [homeworks]);

  // Synchronize progressMap strictly from active lessons in real-time
  useEffect(() => {
    const cleanMap = recomputeAllStudentsProgress(lessons);
    setProgressMap(cleanMap);
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}progress`, safeJsonStringify(cleanMap));
  }, [lessons, students]);

  // Two-Way Backfill & Deduplication: Synchronize past/standalone lessons into schedulePlans
  // and deduplicate any overlapping duplicate items on the calendar
  useEffect(() => {
    if (lessons.length === 0) return;
    setSchedulePlans((prevPlans) => {
      let changed = false;
      const updated = [...prevPlans];

      lessons.forEach((les) => {
        const existing = updated.find(
          (p) =>
            p.lessonId === les.id ||
            (typeof les.schedulePlanId === 'string' && p.id === les.schedulePlanId) ||
            (p.date === les.lessonDate &&
              (!p.courseId || p.courseId === les.subjectId) &&
              (p.startTime === les.startTime || !p.startTime))
        );

        if (!existing) {
          changed = true;
          const planId = typeof les.schedulePlanId === 'string' ? les.schedulePlanId : `sch_les_${les.id}`;
          const durationHours =
            les.durationMinutes > 0
              ? parseFloat((les.durationMinutes / 60).toFixed(1))
              : 2.0;
          const newPlan: StudySchedulePlan = {
            id: planId,
            courseId: les.subjectId,
            studentId: les.studentId || 'all',
            studentIds: les.studentIds,
            groupId: les.groupId,
            title:
              (les.contentDetail || '').split('\n')[0].slice(0, 50) ||
              'คาบเรียนที่บันทึกแล้ว',
            date: les.lessonDate,
            startTime: les.startTime || '17:00',
            endTime: les.endTime || '19:00',
            durationHours,
            plannedSubtopicIds: les.subtopicIds || [],
            plannedContentDescription: les.contentDetail || '',
            googleDriveUrl: les.googleDriveUrl,
            handwrittenSolutionUrl: les.handwrittenSolutionUrl,
            score: les.score,
            scoreScale: les.scoreScale,
            homework: les.homework,
            status: 'completed',
            lessonId: les.id,
            createdAt: les.createdAt || new Date().toISOString(),
          };
          updated.push(newPlan);
          safeSetDoc(doc(db, 'schedules', planId), newPlan);
        } else if (!existing.lessonId || existing.status !== 'completed') {
          existing.lessonId = les.id;
          existing.status = 'completed';
          if (!existing.title || existing.title.startsWith('คาบเรียนที่')) {
            existing.title = (les.contentDetail || '').split('\n')[0].slice(0, 50) || existing.title;
          }
          changed = true;
        }
      });

      // Deduplicate slots where both upcoming and completed exist on the exact same date and startTime
      const slotMap = new Map<string, StudySchedulePlan>();
      updated.forEach((p) => {
        const slotKey = `${p.date}_${p.startTime || '17:00'}_${p.courseId || ''}`;
        const existingSlot = slotMap.get(slotKey);
        if (!existingSlot) {
          slotMap.set(slotKey, p);
        } else {
          changed = true;
          // Prefer completed item over upcoming item
          if (p.status === 'completed' && existingSlot.status !== 'completed') {
            slotMap.set(slotKey, { ...existingSlot, ...p });
          } else if (p.lessonId && !existingSlot.lessonId) {
            slotMap.set(slotKey, { ...existingSlot, ...p });
          }
        }
      });

      const deduplicated = Array.from(slotMap.values());
      if (changed || deduplicated.length !== prevPlans.length) {
        safeSetLocalStorage(
          `${STORAGE_KEY_PREFIX}schedules`,
          safeJsonStringify(deduplicated)
        );
        return deduplicated;
      }
      return prevPlans;
    });
  }, [lessons]);

  // Realtime background sync with Firestore for all collections (Lessons, Progress, Schedules, Users, Courses, Homeworks, Materials, Settings)
  useEffect(() => {
    // 1. Realtime Lessons Listener (Auto updates student & teacher dashboards instantly)
    const unsubLessons = onSnapshot(
      collection(db, 'lessons'),
      (snapshot) => {
        const remoteLessons: Lesson[] = [];
        snapshot.forEach((docItem) => {
          remoteLessons.push(docItem.data() as Lesson);
        });
        remoteLessons.sort((a, b) => (b.lessonDate || '').localeCompare(a.lessonDate || ''));
        setLessons(remoteLessons);

        // คำนวณความคืบหน้าของนักเรียนทุกคนใหม่ทันทีจากคาบเรียนจริงที่อัปเดตจาก Firestore (Single Source of Truth)
        const updatedMap = recomputeAllStudentsProgress(remoteLessons);
        setProgressMap(updatedMap);
      },
      (err) => console.warn('Lessons realtime note:', err)
    );

    // 2. Realtime Student Progress Listener
    // เนื่องจากยึดตาม lessons เป็นหลัก 100% จึงไม่ให้ข้อมูลขยะเก่าจาก progress collection มาทับ
    const unsubProgress = () => {};

    // 3. Realtime Schedules & Payment Plans Listener
    const unsubSchedules = onSnapshot(
      collection(db, 'schedules'),
      (snapshot) => {
        const remoteSchedules: StudySchedulePlan[] = [];
        snapshot.forEach((docItem) => {
          remoteSchedules.push(docItem.data() as StudySchedulePlan);
        });
        setSchedulePlans(remoteSchedules);
      },
      (err) => console.warn('Schedules realtime note:', err)
    );

    // 4. Realtime Users Listener (Students & Accounts)
    const unsubUsers = (import.meta.env.VITE_MAXUP_ID_ONLY === 'true' && currentUser?.role !== 'admin') ? ()=>{} : onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        if (snapshot.empty) {
          setStudents([]);
        } else {
          const remoteStudents: UserProfile[] = [];
          snapshot.forEach((docItem) => {
            const data = docItem.data() as UserProfile;
            if (data.role === 'student' && data.id !== 'student_phoom' && data.id !== 'student_fah') {
              remoteStudents.push(data);
            }
          });
          setStudents(remoteStudents);
        }
      },
      (err) => console.warn('Users realtime note:', err)
    );

    // 5. Realtime Courses Listener
    const unsubCourses = onSnapshot(
      collection(db, 'courses'),
      (snapshot) => {
        if (!snapshot.empty) {
          const remoteCourses: Course[] = [];
          snapshot.forEach((docItem) => {
            const data = docItem.data() as Course;
            if (
              data &&
              data.id &&
              data.id !== 'chem_alevel' &&
              data.id !== 'math_junior' &&
              data.id !== 'phys_senior' &&
              data.id !== 'sci_junior' &&
              data.id !== 'course_1791903632912'
            ) {
              remoteCourses.push(data);
            }
          });

          let finalCourses = [...remoteCourses];
          OFFICIAL_DEFAULT_COURSES.forEach((defCourse) => {
            const idx = finalCourses.findIndex(
              (c) => c.id === defCourse.id || c.code === defCourse.code
            );
            if (idx === -1) {
              finalCourses.push(defCourse);
            } else {
              if (
                !finalCourses[idx].topics ||
                finalCourses[idx].topics.length < defCourse.topics.length
              ) {
                finalCourses[idx] = defCourse;
              }
            }
          });

          if (finalCourses.length > 0) {
            setCourses(sanitizeCourseTopics(finalCourses));
          }
        } else {
          setCourses(sanitizeCourseTopics(OFFICIAL_DEFAULT_COURSES));
        }
      },
      (err) => console.warn('Courses realtime note:', err)
    );

    // 6. Realtime Homeworks Listener
    const unsubHomeworks = onSnapshot(
      collection(db, 'homeworks'),
      (snapshot) => {
        const remoteHw: Homework[] = [];
        snapshot.forEach((docItem) => {
          remoteHw.push(docItem.data() as Homework);
        });
        setHomeworks(remoteHw);
      },
      (err) => console.warn('Homeworks realtime note:', err)
    );

    // 7. Realtime Course Materials Listener
    const unsubMaterials = onSnapshot(
      collection(db, 'materials'),
      (snapshot) => {
        const remoteMats: CourseMaterial[] = [];
        snapshot.forEach((docItem) => {
          remoteMats.push(docItem.data() as CourseMaterial);
        });
        setMaterials(remoteMats);
      },
      (err) => console.warn('Materials realtime note:', err)
    );

    // 8. Realtime PromptPay Settings Listener
    const unsubPromptPay = onSnapshot(
      doc(db, 'settings', 'promptpay'),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data && data.number) {
            setTeacherPromptPay({
              number: data.number || '0812345678',
              name: data.name || 'อาจารย์แม็ก (MaxUp)',
              qrUrl: data.qrUrl || '',
            });
          }
        }
      },
      (err) => console.warn('PromptPay realtime note:', err)
    );

    // 9. Realtime Study Groups Listener
    const unsubStudyGroups = onSnapshot(
      collection(db, 'study_groups'),
      (snapshot) => {
        const remoteGroups: StudyGroup[] = [];
        snapshot.forEach((docItem) => {
          remoteGroups.push(docItem.data() as StudyGroup);
        });
        if (remoteGroups.length > 0) {
          setStudyGroups(remoteGroups);
        }
      },
      (err) => console.warn('StudyGroups realtime note:', err)
    );

    // 10. Realtime Payments Listener
    const unsubPayments = onSnapshot(
      collection(db, 'payments'),
      (snapshot) => {
        const remotePayments: PaymentRecord[] = [];
        snapshot.forEach((docItem) => {
          remotePayments.push(docItem.data() as PaymentRecord);
        });
        remotePayments.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setPayments(remotePayments);
      },
      (err) => console.warn('Payments realtime note:', err)
    );

    return () => {
      unsubPayments();
      unsubStudyGroups();
      unsubLessons();
      unsubProgress();
      unsubSchedules();
      unsubUsers();
      unsubCourses();
      unsubHomeworks();
      unsubMaterials();
      unsubPromptPay();
    };
  }, []);

  const clearAuthError = () => setAuthError(null);

  // Exact Username & Password Login requested:
  // Teacher: Maxnum / Maxnum
  // Student 1: phoom / 1234 (คอร์สเคมี)
  // Student 2: fah / 1234 (คอร์สเคมี)
  const loginWithUsernameAndPassword = async (identifier: string, pass: string, central = false) => {
    if (central || import.meta.env.VITE_MAXUP_ID_ONLY === 'true') {
      setIsAuthLoading(true);
      setAuthError(null);
      try {
        const account = await maxID.login(identifier, pass);
        const snap = await getDocFromServer(doc(db, 'users', account.uid));
        if (!snap.exists() || snap.data().isActive === false) throw Error('inactive');
        const { password: discarded, ...data } = snap.data();
        const profile = { ...data, id: account.uid, role: account.admin ? 'admin' : 'student' } as UserProfile;
        sessionStorage.setItem('maxup.active', account.uid);
        setCurrentUser(profile);
        setActiveCourseId(profile.enrolledCourseIds?.[0] || courses[0]?.id || '');
      } catch {
        await maxID.logout().catch(()=>{});
        const message='ยืนยัน MaxUp ID ไม่ได้ กรุณาตรวจสอบบัญชีหรือสอบถามสถาบัน';
        setAuthError(message);
        throw Error(message);
      } finally { setIsAuthLoading(false); }
      return;
    }
    sessionStorage.removeItem('maxup.active');
    await maxID.logout();
    setIsAuthLoading(true);
    setAuthError(null);

    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();

    // 1. ตรวจสอบคุณครู Max (Username: Maxnum, Password: Maxnum)
    if (
      cleanId === 'maxnum' ||
      cleanId === 'max' ||
      cleanId === 'max@maxup-tutor.com' ||
      cleanId === 'tanadod555@gmail.com'
    ) {
      if (cleanPass === 'Maxnum' || cleanPass === 'maxnum' || cleanPass === '123456') {
        const teacherProfile = {
          ...INITIAL_ADMIN,
          username: 'Maxnum',
          role: 'admin' as const,
        };
        setCurrentUser(teacherProfile);
        setIsAuthLoading(false);
        return;
      } else {
        setIsAuthLoading(false);
        const err = 'รหัสผ่านสำหรับคุณครู Max ไม่ถูกต้อง (รหัสผ่านคือ Maxnum)';
        setAuthError(err);
        throw new Error(err);
      }
    }

    // 2. ตรวจสอบนักเรียนที่สมัครจริง
    let matchedStudent = students.find(
      (s) =>
        (s.username && s.username.toLowerCase() === cleanId) ||
        (s.nickname && s.nickname.toLowerCase() === cleanId)
    );

    // ถ้าไม่พบใน local state ให้ค้นหาจาก Firestore collection 'users' แบบเรียลไทม์
    if (!matchedStudent) {
      try {
        const snap = await getDocs(collection(db, 'users'));
        snap.forEach((docItem) => {
          const u = docItem.data() as UserProfile;
          if (
            u.role === 'student' &&
            u.id !== 'student_phoom' &&
            u.id !== 'student_fah' &&
            ((u.username && u.username.toLowerCase() === cleanId) ||
              (u.nickname && u.nickname.toLowerCase() === cleanId))
          ) {
            matchedStudent = u;
          }
        });
        if (matchedStudent) {
          setStudents((prev) => [matchedStudent!, ...prev.filter((p) => p.id !== matchedStudent!.id)]);
        }
      } catch (err) {
        // Fallback
      }
    }

    if (matchedStudent) {
      const expectedPass = matchedStudent.password;
      if (expectedPass && cleanPass === expectedPass && matchedStudent.isActive !== false) {
        setCurrentUser(matchedStudent);
        const primaryCourse =
          matchedStudent.enrolledCourseIds?.[0] ||
          courses[0]?.id ||
          'MATH_JUNIOR_FUNDENMENTAL_01';
        setActiveCourseId(primaryCourse);
        setIsAuthLoading(false);
        return;
      } else {
        setIsAuthLoading(false);
        const err = `รหัสผ่านสำหรับชื่อผู้ใช้ "${matchedStudent.username}" ไม่ถูกต้อง`;
        setAuthError(err);
        throw new Error(err);
      }
    }

    setIsAuthLoading(false);
    const notFoundErr = 'ไม่พบชื่อผู้ใช้งานนี้ หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบหรือสมัครสมาชิกใหม่';
    setAuthError(notFoundErr);
    throw new Error(notFoundErr);
  };

  // Sign up for Students only (with Course selection and Passcode verification)
  const signUpStudent = async (
    fullName: string,
    nickname: string,
    username: string,
    pass: string,
    courseId: string,
    coursePasscode: string,
    extra: Partial<UserProfile> = {}
  ) => {
    setIsAuthLoading(true);
    setAuthError(null);

    if(import.meta.env.VITE_MAXUP_ID_ONLY==='true'){setIsAuthLoading(false);throw Error('MaxUp ID only')}
    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername === 'maxnum' || cleanUsername === 'max') {
      setIsAuthLoading(false);
      const err = 'ชื่อผู้ใช้นี้ถูกสงวนไว้สำหรับคุณครู Max เท่านั้น';
      setAuthError(err);
      throw new Error(err);
    }

    const isExisting = students.some(
      (s) => s.username?.toLowerCase() === cleanUsername
    );
    if (isExisting) {
      setIsAuthLoading(false);
      const err = 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น';
      setAuthError(err);
      throw new Error(err);
    }

    // ตรวจสอบคอร์สเรียนและรหัสเข้าคอร์ส
    const targetCourse = courses.find((c) => c.id === courseId);
    if (!targetCourse) {
      setIsAuthLoading(false);
      const err = 'กรุณาเลือกคอร์สเรียนที่ต้องการลงทะเบียน';
      setAuthError(err);
      throw new Error(err);
    }

    const expectedPasscode = targetCourse.passcode?.trim().toUpperCase();
    const inputPasscode = coursePasscode.trim().toUpperCase();
    if (expectedPasscode && inputPasscode !== expectedPasscode) {
      setIsAuthLoading(false);
      const err = `รหัสเข้าคอร์ส "${targetCourse.name}" ไม่ถูกต้อง กรุณาตรวจสอบรหัสที่คุณครู Max กำหนดให้`;
      setAuthError(err);
      throw new Error(err);
    }

    const newStudentId = `student_${Date.now()}`;
    const newStudent: UserProfile = {
      id: newStudentId,
      role: 'student',
      fullName: fullName.trim(),
      nickname: nickname.trim(),
      username: username.trim(),
      password: pass.trim(),
      enrolledCourseIds: [courseId],
      isActive: true,
      createdAt: new Date().toISOString().split('T')[0],
      ...extra,
    };

    setStudents((prev) => [newStudent, ...prev]);
    setCurrentUser(newStudent);
    setActiveCourseId(courseId);
    setIsAuthLoading(false);

    // Save to Firestore in background
    setDoc(doc(db, 'users', newStudentId), newStudent).catch(() => {});
  };

  // นักเรียนกรอกรหัสเข้าคอร์สเพื่อเพิ่มวิชาเรียนใหม่เข้าโปรไฟล์ตัวเอง
  const enrollCourseWithPasscode = async (courseId: string, passcode: string): Promise<boolean> => {
    if (!currentUser) return false;
    const targetCourse = courses.find((c) => c.id === courseId);
    if (!targetCourse) throw new Error('ไม่พบคอร์สเรียนนี้ในระบบ');

    const expectedPasscode = targetCourse.passcode?.trim().toUpperCase();
    const inputPasscode = passcode.trim().toUpperCase();
    if (expectedPasscode && inputPasscode !== expectedPasscode) {
      throw new Error(`รหัสเข้าคอร์ส "${targetCourse.name}" ไม่ถูกต้อง กรุณาตรวจสอบกับคุณครู Max`);
    }

    const currentCourses = currentUser.enrolledCourseIds || [];
    if (!currentCourses.includes(courseId)) {
      const updatedEnrolled = [...currentCourses, courseId];
      const updatedStudent: UserProfile = {
        ...currentUser,
        enrolledCourseIds: updatedEnrolled,
      };

      setCurrentUser(updatedStudent);
      setStudents((prev) => prev.map((s) => (s.id === currentUser.id ? updatedStudent : s)));
      setDoc(doc(db, 'users', currentUser.id), updatedStudent).catch(() => {});
    }
    setActiveCourseId(courseId);
    return true;
  };

  // นักเรียนกรอกรหัสเข้าคอร์ส (Passcode) โดยตรงเพื่อค้นหาและเพิ่มคอร์สเข้าโปรไฟล์ทันที
  const enrollByPasscode = async (passcode: string): Promise<Course> => {
    if (!currentUser) throw new Error('กรุณาเข้าสู่ระบบก่อนทำรายการ');
    const cleanPass = passcode.trim().toUpperCase();
    if (!cleanPass) throw new Error('กรุณากรอกรหัสเข้าคอร์ส');

    const matchedCourse = courses.find(
      (c) =>
        (c.passcode && c.passcode.trim().toUpperCase() === cleanPass) ||
        c.code.trim().toUpperCase() === cleanPass
    );

    if (!matchedCourse) {
      throw new Error(`ไม่พบคอร์สที่ตรงกับรหัส "${passcode}" กรุณาตรวจสอบรหัสที่คุณครู Max แจ้ง`);
    }

    const currentCourses = currentUser.enrolledCourseIds || [];
    if (!currentCourses.includes(matchedCourse.id)) {
      const updatedEnrolled = [...currentCourses, matchedCourse.id];
      const updatedStudent: UserProfile = {
        ...currentUser,
        enrolledCourseIds: updatedEnrolled,
      };
      setCurrentUser(updatedStudent);
      setStudents((prev) => prev.map((s) => (s.id === currentUser.id ? updatedStudent : s)));
      setDoc(doc(db, 'users', currentUser.id), updatedStudent).catch(() => {});
    }

    setActiveCourseId(matchedCourse.id);
    return matchedCourse;
  };

  const logout = () => {
    sessionStorage.removeItem('maxup.active');
    void maxID.logout();
    setCurrentUser(null);
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}auth_user`);
  };

  // Student CRUD
  const addStudent = (studentData: Omit<UserProfile, 'id' | 'createdAt' | 'role'>) => {
    const newId = `student_${Date.now()}`;
    const newStudent: UserProfile = {
      ...studentData,
      id: newId,
      role: 'student',
      password: studentData.password || '1234',
      enrolledCourseIds: studentData.enrolledCourseIds || ['MATH_JUNIOR_FUNDENMENTAL_01'],
      isActive: true,
      createdAt: new Date().toISOString().split('T')[0],
    };
    setStudents((prev) => [newStudent, ...prev]);
    setDoc(doc(db, 'users', newId), newStudent).catch(() => {});
  };

  const updateStudent = (student: UserProfile) => {
    setStudents((prev) => prev.map((s) => (s.id === student.id ? student : s)));
    setDoc(doc(db, 'users', student.id), student).catch(() => {});
  };

  const deleteStudent = (studentId: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    deleteDoc(doc(db, 'users', studentId)).catch(() => {});
  };

  // Course Management
  const fallbackCourse: Course = {
    id: 'draft_starter',
    name: 'ร่างคอร์สเรียนใหม่',
    code: 'DRAFT',
    gradeLevel: 'ม.ปลาย',
    description: 'ยังไม่มีคอร์สเรียนในระบบ คุณครู Max สามารถเริ่มสร้างและร่างสารบัญบทเรียนได้ทันที',
    passcode: 'MAXUP1',
    topics: [],
  };

  const activeCourse =
    courses.find((c) => c.id === activeCourseId) || courses[0] || fallbackCourse;

  const addCourse = (
    name: string,
    code: string,
    description: string,
    gradeLevel?: string,
    passcode?: string
  ) => {
    const newId = `course_${Date.now()}`;
    const newCourse: Course = {
      id: newId,
      name,
      code,
      description,
      gradeLevel: gradeLevel || 'มัธยมศึกษาตอนปลาย',
      passcode: (passcode || code || 'PASS123').trim().toUpperCase(),
      topics: [],
    };
    setCourses((prev) => [...prev, newCourse]);
    setActiveCourseId(newId);
    safeSetDoc(doc(db, 'courses', newId), newCourse);
  };

  const updateCourse = (course: Course) => {
    setCourses((prev) => prev.map((c) => (c.id === course.id ? course : c)));
    safeSetDoc(doc(db, 'courses', course.id), course);
  };

  const deleteCourse = (courseId: string) => {
    setCourses((prev) => {
      const remaining = prev.filter((c) => c.id !== courseId);
      if (activeCourseId === courseId) {
        setActiveCourseId(remaining[0]?.id || '');
      }
      return remaining;
    });
    safeDeleteDoc(doc(db, 'courses', courseId));
  };

  const addTopic = (courseId: string, name: string, nameEn?: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopic: Topic = {
            id: `topic_${Date.now()}`,
            subjectId: courseId,
            name,
            nameEn: nameEn || '',
            sortOrder: c.topics.length + 1,
            subtopics: [],
          };
          const updated = { ...c, topics: [...c.topics, newTopic] };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };

  const updateTopic = (courseId: string, topicId: string, name: string, nameEn?: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopics = c.topics.map((t) => {
            if (t.id === topicId) {
              return { ...t, name, nameEn: nameEn !== undefined ? nameEn : (t.nameEn || '') };
            }
            return t;
          });
          const updated = { ...c, topics: newTopics };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };

  const deleteTopic = (courseId: string, topicId: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopics = c.topics.filter((t) => t.id !== topicId);
          const updated = { ...c, topics: newTopics };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };

  const addSubtopic = (
    courseId: string,
    topicId: string,
    subtopicData: Omit<Subtopic, 'id' | 'topicId' | 'sortOrder'>
  ) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopics = c.topics.map((t) => {
            if (t.id === topicId) {
              const parentSub = subtopicData.parentId
                ? t.subtopics.find((s) => s.id === subtopicData.parentId)
                : undefined;
              const calculatedLevel: 1 | 2 | 3 | 4 = subtopicData.level
                ? subtopicData.level
                : parentSub
                ? ((Math.min(4, (parentSub.level || 1) + 1)) as 1 | 2 | 3 | 4)
                : 1;

              const newSub: Subtopic = {
                ...subtopicData,
                id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                topicId,
                parentId: subtopicData.parentId,
                level: calculatedLevel,
                sortOrder: t.subtopics.length + 1,
              };
              return {
                ...t,
                subtopics: [...t.subtopics, newSub],
              };
            }
            return t;
          });
          const updated = { ...c, topics: newTopics };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };

  const updateSubtopic = (
    courseId: string,
    topicId: string,
    subtopicId: string,
    subtopicData: Partial<Subtopic>
  ) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopics = c.topics.map((t) => {
            if (t.id === topicId) {
              const newSubs = t.subtopics.map((s) => {
                if (s.id === subtopicId) {
                  return { ...s, ...subtopicData };
                }
                return s;
              });
              return { ...t, subtopics: newSubs };
            }
            return t;
          });
          const updated = { ...c, topics: newTopics };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };

  const deleteSubtopic = (courseId: string, topicId: string, subtopicId: string) => {
    setCourses((prev) =>
      prev.map((c) => {
        if (c.id === courseId) {
          const newTopics = c.topics.map((t) => {
            if (t.id === topicId) {
              // Delete subtopic and any nested descendants
              const toDelete = new Set<string>([subtopicId]);
              // Find children
              t.subtopics.forEach((s) => {
                if (s.parentId && toDelete.has(s.parentId)) {
                  toDelete.add(s.id);
                }
              });
              // Find grand-children (level 3)
              t.subtopics.forEach((s) => {
                if (s.parentId && toDelete.has(s.parentId)) {
                  toDelete.add(s.id);
                }
              });

              const newSubs = t.subtopics.filter((s) => !toDelete.has(s.id));
              return { ...t, subtopics: newSubs };
            }
            return t;
          });
          const updated = { ...c, topics: newTopics };
          safeSetDoc(doc(db, 'courses', courseId), updated);
          return updated;
        }
        return c;
      })
    );
  };


  const addStudyGroup = (groupData: Omit<StudyGroup, 'id' | 'createdAt'>) => {
    const newId = `grp_${Date.now()}`;
    const newGroup: StudyGroup = {
      ...groupData,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    setStudyGroups((prev) => [newGroup, ...prev]);
    safeSetDoc(doc(db, 'study_groups', newId), newGroup);
  };

  const updateStudyGroup = (group: StudyGroup) => {
    setStudyGroups((prev) => prev.map((g) => (g.id === group.id ? group : g)));
    safeSetDoc(doc(db, 'study_groups', group.id), group);
  };

  const deleteStudyGroup = (groupId: string) => {
    setStudyGroups((prev) => prev.filter((g) => g.id !== groupId));
    safeDeleteDoc(doc(db, 'study_groups', groupId));
  };

  const addLessonsBatch = (
    targetStudentIds: string[],
    lessonData: Omit<Lesson, 'id' | 'studentId' | 'createdAt'>
  ) => {
    if (targetStudentIds.length === 0) return;
    const baseId = `les_grp_${Date.now()}`;

    // Smart Match: Check if there is already an existing schedule plan on the same day/time
    const existingPlanMatch = schedulePlans.find((p) => {
      if (typeof lessonData.schedulePlanId === 'string' && p.id === lessonData.schedulePlanId) return true;
      if (
        p.date === lessonData.lessonDate &&
        (!p.courseId || p.courseId === lessonData.subjectId) &&
        (p.startTime === lessonData.startTime || (!p.startTime && !lessonData.startTime))
      ) {
        return true;
      }
      return false;
    });

    const planId = existingPlanMatch
      ? existingPlanMatch.id
      : (typeof lessonData.schedulePlanId === 'string' ? lessonData.schedulePlanId : `sch_${baseId}`);

    const createdLessons: Lesson[] = [];
    targetStudentIds.forEach((stId, idx) => {
      const lessonId = `${baseId}_${idx}`;
      const newLesson: Lesson = {
        ...lessonData,
        id: lessonId,
        studentId: stId,
        studentIds: targetStudentIds,
        schedulePlanId: planId,
        subtopicIds: lessonData.subtopicIds || [],
        contentDetail: lessonData.contentDetail || '',
        durationMinutes: lessonData.durationMinutes || 0,
        createdAt: new Date().toISOString(),
      };
      createdLessons.push(newLesson);
      safeSetDoc(doc(db, 'lessons', lessonId), newLesson);
    });

    const nextLessons = [...createdLessons, ...lessons];
    setLessons(nextLessons);

    targetStudentIds.forEach((stId) => {
      const updatedProgress = computeStudentProgressFromLessons(stId, nextLessons);
      setProgressMap((prev) => ({ ...prev, [stId]: updatedProgress }));
      safeSetDoc(doc(db, 'progress', stId), { progress: updatedProgress });
    });

    // Create / sync unified schedule plan
    const durationHours =
      (lessonData.durationMinutes || 0) > 0
        ? parseFloat(((lessonData.durationMinutes || 120) / 60).toFixed(1))
        : 2.0;

    const nicknames = targetStudentIds
      .map((id) => students.find((s) => s.id === id)?.nickname || 'นร.')
      .join(', ');

    const linkedPlan: StudySchedulePlan = {
      ...(existingPlanMatch || {}),
      id: planId,
      courseId: lessonData.subjectId,
      studentId: targetStudentIds[0] || 'group',
      studentIds: targetStudentIds,
      groupId: lessonData.groupId || existingPlanMatch?.groupId,
      title:
        (lessonData.contentDetail || '').split('\n')[0].slice(0, 50) ||
        existingPlanMatch?.title ||
        `คาบเรียนกลุ่ม (${nicknames})`,
      date: lessonData.lessonDate,
      startTime: lessonData.startTime || existingPlanMatch?.startTime || '17:00',
      endTime: lessonData.endTime || existingPlanMatch?.endTime || '19:00',
      durationHours,
      plannedSubtopicIds: lessonData.subtopicIds || existingPlanMatch?.plannedSubtopicIds || [],
      plannedContentDescription: lessonData.contentDetail || existingPlanMatch?.plannedContentDescription || '',
      googleDriveUrl: lessonData.googleDriveUrl || existingPlanMatch?.googleDriveUrl,
      handwrittenSolutionUrl: lessonData.handwrittenSolutionUrl || existingPlanMatch?.handwrittenSolutionUrl,
      score: lessonData.score,
      scoreScale: lessonData.scoreScale,
      homework: lessonData.homework,
      status: 'completed',
      lessonId: baseId,
      createdAt: existingPlanMatch?.createdAt || new Date().toISOString(),
    };

    setSchedulePlans((prev) => {
      // Remove any duplicate matching entries that share the same planId or date+startTime+courseId
      const filtered = prev.filter(
        (p) =>
          p.id !== planId &&
          p.lessonId !== baseId &&
          !(
            p.date === linkedPlan.date &&
            p.startTime === linkedPlan.startTime &&
            p.courseId === linkedPlan.courseId
          )
      );
      return [linkedPlan, ...filtered];
    });
    safeSetDoc(doc(db, 'schedules', planId), linkedPlan);
  };

  // Lessons - Instant local state without layout jumping
  const addLesson = (lessonData: Omit<Lesson, 'id' | 'createdAt'>) => {
    const newId = `les_${Date.now()}`;

    // Smart Match: Check if there is already an existing schedule plan on the same day/time
    const existingPlanMatch = schedulePlans.find((p) => {
      if (typeof lessonData.schedulePlanId === 'string' && p.id === lessonData.schedulePlanId) return true;
      if (
        p.date === lessonData.lessonDate &&
        (!p.courseId || p.courseId === lessonData.subjectId) &&
        (p.startTime === lessonData.startTime || (!p.startTime && !lessonData.startTime))
      ) {
        return true;
      }
      return false;
    });

    const planId = existingPlanMatch
      ? existingPlanMatch.id
      : (typeof lessonData.schedulePlanId === 'string' ? lessonData.schedulePlanId : `sch_${newId}`);

    const newLesson: Lesson = {
      ...lessonData,
      id: newId,
      schedulePlanId: planId,
      subtopicIds: lessonData.subtopicIds || [],
      contentDetail: lessonData.contentDetail || '',
      durationMinutes: lessonData.durationMinutes || 0,
      createdAt: new Date().toISOString(),
    };
    const nextLessons = [newLesson, ...lessons];
    setLessons(nextLessons);
    safeSetDoc(doc(db, 'lessons', newId), newLesson);

    // อัปเดตความคืบหน้าของสารบัญหัวข้อ (Syllabus) ให้นักเรียนทันทีแบบ Single Source of Truth
    if (newLesson.studentId) {
      const studentId = newLesson.studentId;
      const updatedProgress = computeStudentProgressFromLessons(studentId, nextLessons);
      setProgressMap((prev) => ({ ...prev, [studentId]: updatedProgress }));
      safeSetDoc(doc(db, 'progress', studentId), { progress: updatedProgress });
    }

    // Two-Way Sync: บันทึกลงตารางสอน (StudySchedulePlan) ด้วยทันที เพื่อให้แสดงบนปฏิทินตารางสอนครบทุกคาบ
    const durationHours =
      newLesson.durationMinutes > 0
        ? parseFloat((newLesson.durationMinutes / 60).toFixed(1))
        : 2.0;

    const linkedPlan: StudySchedulePlan = {
      ...(existingPlanMatch || {}),
      id: planId,
      courseId: newLesson.subjectId,
      studentId: newLesson.studentId || 'all',
      studentIds: newLesson.studentIds || (newLesson.studentId ? [newLesson.studentId] : undefined),
      groupId: newLesson.groupId || existingPlanMatch?.groupId,
      title:
        (newLesson.contentDetail || '').split('\n')[0].slice(0, 50) ||
        existingPlanMatch?.title ||
        'คาบเรียนที่บันทึกแล้ว',
      date: newLesson.lessonDate,
      startTime: newLesson.startTime || existingPlanMatch?.startTime || '17:00',
      endTime: newLesson.endTime || existingPlanMatch?.endTime || '19:00',
      durationHours,
      plannedSubtopicIds: newLesson.subtopicIds || existingPlanMatch?.plannedSubtopicIds || [],
      plannedContentDescription: newLesson.contentDetail || existingPlanMatch?.plannedContentDescription || '',
      googleDriveUrl: newLesson.googleDriveUrl || existingPlanMatch?.googleDriveUrl,
      handwrittenSolutionUrl: newLesson.handwrittenSolutionUrl || existingPlanMatch?.handwrittenSolutionUrl,
      score: newLesson.score,
      scoreScale: newLesson.scoreScale,
      homework: newLesson.homework,
      status: 'completed',
      lessonId: newId,
      createdAt: existingPlanMatch?.createdAt || newLesson.createdAt,
    };

    setSchedulePlans((prev) => {
      // Remove any duplicate matching entries that share the same planId or date+startTime+courseId
      const filtered = prev.filter(
        (p) =>
          p.id !== planId &&
          p.lessonId !== newId &&
          !(
            p.date === linkedPlan.date &&
            p.startTime === linkedPlan.startTime &&
            p.courseId === linkedPlan.courseId
          )
      );
      return [linkedPlan, ...filtered];
    });
    safeSetDoc(doc(db, 'schedules', planId), linkedPlan);
  };

  const updateLesson = (lesson: Lesson) => {
    const planId = lesson.schedulePlanId || `sch_${lesson.id}`;
    const safeLesson: Lesson = {
      ...lesson,
      schedulePlanId: planId,
      subtopicIds: lesson.subtopicIds || [],
      contentDetail: lesson.contentDetail || '',
      durationMinutes: lesson.durationMinutes || 0,
    };
    const nextLessons = lessons.map((l) => (l.id === safeLesson.id ? safeLesson : l));
    setLessons(nextLessons);
    safeSetDoc(doc(db, 'lessons', safeLesson.id), safeLesson);

    // คำนวณความคืบหน้าใหม่ตามรายการคาบเรียนจริงทันที (ไม่บวมซ้ำ และตัดหัวข้อที่ถูกติ๊กออกทิ้งทันที)
    if (safeLesson.studentId) {
      const studentId = safeLesson.studentId;
      const updatedProgress = computeStudentProgressFromLessons(studentId, nextLessons);
      setProgressMap((prev) => ({ ...prev, [studentId]: updatedProgress }));
      safeSetDoc(doc(db, 'progress', studentId), { progress: updatedProgress });
    }

    // Two-Way Sync: อัปเดตข้อมูลตารางสอน (StudySchedulePlan) ที่เชื่อมโยงกัน
    const durationHours =
      safeLesson.durationMinutes > 0
        ? parseFloat((safeLesson.durationMinutes / 60).toFixed(1))
        : 2.0;

    setSchedulePlans((prev) => {
      const matchingIdx = prev.findIndex(
        (p) =>
          p.lessonId === safeLesson.id ||
          p.id === safeLesson.schedulePlanId ||
          p.id === planId
      );

      if (matchingIdx >= 0) {
        const existingPlan = prev[matchingIdx];
        const updatedPlan: StudySchedulePlan = {
          ...existingPlan,
          date: safeLesson.lessonDate,
          startTime: safeLesson.startTime,
          endTime: safeLesson.endTime,
          durationHours,
          courseId: safeLesson.subjectId,
          studentId: safeLesson.studentId,
          plannedSubtopicIds: safeLesson.subtopicIds,
          plannedContentDescription: safeLesson.contentDetail,
          googleDriveUrl: safeLesson.googleDriveUrl,
          handwrittenSolutionUrl: safeLesson.handwrittenSolutionUrl,
          score: safeLesson.score,
          scoreScale: safeLesson.scoreScale,
          homework: safeLesson.homework,
          status: 'completed',
          lessonId: safeLesson.id,
        };
        safeSetDoc(doc(db, 'schedules', existingPlan.id), updatedPlan);
        const copy = [...prev];
        copy[matchingIdx] = updatedPlan;
        return copy;
      } else {
        const newPlan: StudySchedulePlan = {
          id: planId,
          courseId: safeLesson.subjectId,
          studentId: safeLesson.studentId || 'all',
          title: (safeLesson.contentDetail || '').split('\n')[0].slice(0, 50) || 'คาบเรียน',
          date: safeLesson.lessonDate,
          startTime: safeLesson.startTime || '17:00',
          endTime: safeLesson.endTime || '19:00',
          durationHours,
          plannedSubtopicIds: safeLesson.subtopicIds,
          plannedContentDescription: safeLesson.contentDetail,
          googleDriveUrl: safeLesson.googleDriveUrl,
          handwrittenSolutionUrl: safeLesson.handwrittenSolutionUrl,
          score: safeLesson.score,
          scoreScale: safeLesson.scoreScale,
          homework: safeLesson.homework,
          status: 'completed',
          lessonId: safeLesson.id,
          createdAt: safeLesson.createdAt || new Date().toISOString(),
        };
        safeSetDoc(doc(db, 'schedules', planId), newPlan);
        return [newPlan, ...prev];
      }
    });
  };

  const deleteLesson = (lessonId: string) => {
    const lessonToDelete = lessons.find((l) => l.id === lessonId);
    const nextLessons = lessons.filter((l) => l.id !== lessonId);
    setLessons(nextLessons);
    safeDeleteDoc(doc(db, 'lessons', lessonId));

    if (lessonToDelete && lessonToDelete.studentId) {
      const studentId = lessonToDelete.studentId;
      const updatedProgress = computeStudentProgressFromLessons(studentId, nextLessons);
      setProgressMap((prev) => ({ ...prev, [studentId]: updatedProgress }));
      safeSetDoc(doc(db, 'progress', studentId), { progress: updatedProgress });
    }

    // Two-Way Sync: ลบ SchedulePlan ที่ผูกกัน
    setSchedulePlans((prev) => {
      const planToDelete = prev.find(
        (p) =>
          p.lessonId === lessonId ||
          (lessonToDelete?.schedulePlanId && p.id === lessonToDelete.schedulePlanId)
      );
      if (planToDelete) {
        safeDeleteDoc(doc(db, 'schedules', planToDelete.id));
        return prev.filter((p) => p.id !== planToDelete.id);
      }
      return prev;
    });
  };

  // Progress Tracking: บันทึกสถานะเรียนแล้ว และนับจำนวนครั้งที่เรียนซ้ำ
  const updateStudentTopicStatus = (
    studentId: string,
    subtopicId: string,
    status: StudentTopicProgress['status'],
    handwrittenSolutionUrl?: string
  ) => {
    setProgressMap((prev) => {
      const studentProgress = prev[studentId] || [];
      const existingIdx = studentProgress.findIndex((p) => p.subtopicId === subtopicId);
      let updated: StudentTopicProgress[];

      if (existingIdx >= 0) {
        const existing = studentProgress[existingIdx];
        updated = studentProgress.map((p, idx) =>
          idx === existingIdx
            ? {
                ...p,
                status,
                lastStudiedDate: new Date().toISOString().split('T')[0],
                handwrittenSolutionUrl: handwrittenSolutionUrl || p.handwrittenSolutionUrl,
              }
            : p
        );
      } else {
        updated = [
          ...studentProgress,
          {
            subtopicId,
            status,
            studyCount: status === 'completed' || status === 'mastered' ? 1 : 0,
            lastStudiedDate: new Date().toISOString().split('T')[0],
            handwrittenSolutionUrl,
          },
        ];
      }

      const res = { ...prev, [studentId]: updated };
      safeSetDoc(doc(db, 'progress', studentId), { progress: updated });
      return res;
    });
  };

  const adjustStudentTopicCount = (
    studentId: string,
    subtopicId: string,
    delta: number
  ) => {
    setProgressMap((prev) => {
      const studentProgress = prev[studentId] || [];
      const existingIdx = studentProgress.findIndex((p) => p.subtopicId === subtopicId);
      let updated: StudentTopicProgress[];

      if (existingIdx >= 0) {
        const existing = studentProgress[existingIdx];
        const newCount = Math.max(0, (existing.studyCount || 0) + delta);
        const newStatus =
          newCount > 0
            ? existing.status === 'not_started'
              ? 'completed'
              : existing.status
            : 'not_started';
        updated = studentProgress.map((p, idx) =>
          idx === existingIdx
            ? {
                ...p,
                studyCount: newCount,
                status: newStatus,
                lastStudiedDate: newCount > 0 ? new Date().toISOString().split('T')[0] : p.lastStudiedDate,
              }
            : p
        );
      } else {
        const newCount = Math.max(0, delta > 0 ? delta : 0);
        if (newCount > 0) {
          updated = [
            ...studentProgress,
            {
              subtopicId,
              status: 'completed',
              studyCount: newCount,
              lastStudiedDate: new Date().toISOString().split('T')[0],
            },
          ];
        } else {
          updated = studentProgress;
        }
      }

      const res = { ...prev, [studentId]: updated };
      safeSetDoc(doc(db, 'progress', studentId), { progress: updated });
      return res;
    });
  };

  const updateHomeworkStatus = (
    homeworkId: string,
    status: Homework['status'],
    note?: string
  ) => {
    setLessons((prev) =>
      prev.map((l) => {
        if (l.homework && l.homework.id === homeworkId) {
          const updatedLesson = {
            ...l,
            homework: {
              ...l.homework,
              status,
              submissionNote: note || l.homework.submissionNote,
            },
          };
          setDoc(doc(db, 'lessons', l.id), updatedLesson).catch(() => {});
          return updatedLesson;
        }
        return l;
      })
    );
  };

  // Homework
  const addHomework = (hwData: Omit<Homework, 'id' | 'status' | 'submissions'>) => {
    const newId = `hw_${Date.now()}`;
    const newHw: Homework = {
      ...hwData,
      id: newId,
      status: 'pending',
      submissions: [],
    };
    setHomeworks((prev) => [newHw, ...prev]);
    setDoc(doc(db, 'homeworks', newId), newHw).catch(() => {});
  };

  const updateHomework = (hw: Homework) => {
    setHomeworks((prev) => prev.map((item) => (item.id === hw.id ? hw : item)));
    setDoc(doc(db, 'homeworks', hw.id), hw).catch(() => {});
  };

  const deleteHomework = (hwId: string) => {
    setHomeworks((prev) => prev.filter((item) => item.id !== hwId));
    deleteDoc(doc(db, 'homeworks', hwId)).catch(() => {});
  };

  const submitHomework = (
    subData: Omit<HomeworkSubmission, 'id' | 'submittedAt' | 'status'>
  ) => {
    const submission: HomeworkSubmission = {
      ...subData,
      id: `sub_${Date.now()}`,
      submittedAt: new Date().toISOString(),
      status: 'submitted',
    };

    setHomeworks((prev) =>
      prev.map((hw) => {
        if (hw.id === subData.homeworkId) {
          const existingSubs = hw.submissions || [];
          const updatedSubs = [
            submission,
            ...existingSubs.filter((s) => s.studentId !== subData.studentId),
          ];
          const updatedHw: Homework = {
            ...hw,
            status: 'submitted',
            submissions: updatedSubs,
          };
          setDoc(doc(db, 'homeworks', hw.id), updatedHw).catch(() => {});
          return updatedHw;
        }
        return hw;
      })
    );
  };

  const gradeHomeworkSubmission = (
    homeworkId: string,
    submissionId: string,
    score: number,
    feedback: string
  ) => {
    setHomeworks((prev) =>
      prev.map((hw) => {
        if (hw.id === homeworkId) {
          const updatedSubs = (hw.submissions || []).map((sub) =>
            sub.id === submissionId
              ? { ...sub, score, feedback, status: 'graded' as const }
              : sub
          );
          const updatedHw: Homework = {
            ...hw,
            status: 'graded',
            submissions: updatedSubs,
          };
          setDoc(doc(db, 'homeworks', homeworkId), updatedHw).catch(() => {});
          return updatedHw;
        }
        return hw;
      })
    );
  };

  const submitHomeworkLink = async (
    homeworkId: string,
    payload: { submissionUrl: string; submissionNote?: string }
  ) => {
    const submittedAt = new Date().toISOString();
    const updates = {
      submissionUrl: payload.submissionUrl.trim(),
      submissionNote: payload.submissionNote?.trim() || '',
      submittedAt,
      status: 'submitted' as const,
    };

    setHomeworks((prev) =>
      prev.map((hw) => (hw.id === homeworkId ? { ...hw, ...updates } : hw))
    );

    try {
      await updateDoc(doc(db, 'homeworks', homeworkId), updates);
    } catch {
      const target = homeworks.find((h) => h.id === homeworkId);
      if (target) {
        await setDoc(doc(db, 'homeworks', homeworkId), { ...target, ...updates }).catch(() => {});
      }
    }
  };

  const gradeHomework = async (
    homeworkId: string,
    payload: {
      earnedScore: number;
      teacherFeedback: string;
      status: 'graded' | 'revision_needed';
      solutionUrl?: string;
    }
  ) => {
    const gradedAt = new Date().toISOString();
    const updates = {
      earnedScore: payload.earnedScore,
      teacherFeedback: payload.teacherFeedback.trim(),
      status: payload.status,
      ...(payload.solutionUrl !== undefined ? { solutionUrl: payload.solutionUrl.trim() } : {}),
      gradedAt,
    };

    setHomeworks((prev) =>
      prev.map((hw) => (hw.id === homeworkId ? { ...hw, ...updates } : hw))
    );

    try {
      await updateDoc(doc(db, 'homeworks', homeworkId), updates);
    } catch {
      const target = homeworks.find((h) => h.id === homeworkId);
      if (target) {
        await setDoc(doc(db, 'homeworks', homeworkId), { ...target, ...updates }).catch(() => {});
      }
    }
  };

  // Payments (PromptPay notification & verification)
  const submitPaymentRecord = async (
    payload: Omit<PaymentRecord, 'id' | 'status' | 'createdAt'>
  ): Promise<PaymentRecord> => {
    const id = `pay_${Date.now()}`;
    const record: PaymentRecord = {
      ...payload,
      id,
      status: 'pending_review',
      createdAt: new Date().toISOString(),
    };
    setPayments((prev) => {
      const next = [record, ...prev];
      localStorage.setItem(`${STORAGE_KEY_PREFIX}payments`, safeJsonStringify(next));
      return next;
    });
    await setDoc(doc(db, 'payments', id), record).catch(() => {});
    return record;
  };

  const verifyPaymentRecord = async (
    paymentId: string,
    status: Extract<PaymentStatus, 'verified' | 'rejected'>
  ) => {
    const verifiedAt = new Date().toISOString();
    setPayments((prev) => {
      const next = prev.map((p) => (p.id === paymentId ? { ...p, status, verifiedAt } : p));
      localStorage.setItem(`${STORAGE_KEY_PREFIX}payments`, safeJsonStringify(next));
      return next;
    });
    try {
      await updateDoc(doc(db, 'payments', paymentId), { status, verifiedAt });
    } catch {
      const target = payments.find((p) => p.id === paymentId);
      if (target) {
        await setDoc(doc(db, 'payments', paymentId), { ...target, status, verifiedAt }).catch(() => {});
      }
    }
  };

  // Video Management
  const addVideo = (videoData: Omit<VideoLesson, 'id' | 'sortOrder'>) => {
    const newVideo: VideoLesson = {
      ...videoData,
      id: `vid_${Date.now()}`,
      sortOrder: videos.length + 1,
    };
    setVideos((prev) => [...prev, newVideo]);
  };

  const deleteVideo = (videoId: string) => {
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
  };

  const toggleVideoWatched = (studentId: string, videoId: string) => {
    setVideoProgressMap((prev) => {
      const list = prev[studentId] || [];
      const existingIdx = list.findIndex((item) => item.videoId === videoId);
      let updatedList: VideoProgress[];

      if (existingIdx >= 0) {
        const current = list[existingIdx];
        updatedList = list.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                watched: !current.watched,
                watchedAt: !current.watched ? new Date().toISOString().split('T')[0] : undefined,
              }
            : item
        );
      } else {
        updatedList = [
          ...list,
          { videoId, watched: true, watchedAt: new Date().toISOString().split('T')[0] },
        ];
      }
      return { ...prev, [studentId]: updatedList };
    });
  };

  // Study Schedule & Planning (ตารางเรียน & แผนสอนล่วงหน้า)
  const addSchedulePlan = (planData: Omit<StudySchedulePlan, 'id' | 'createdAt'>) => {
    const newId = `sch_${Date.now()}`;
    const newPlan: StudySchedulePlan = {
      ...planData,
      id: newId,
      createdAt: new Date().toISOString(),
    };
    setSchedulePlans((prev) => [newPlan, ...prev]);
    safeSetDoc(doc(db, 'schedules', newId), newPlan);

    // If added directly with status === 'completed' (e.g. past class / already taught)
    if (newPlan.status === 'completed') {
      completeSchedulePlanAndLogLesson(newId, undefined, newPlan);
    }
  };

  const updateSchedulePlan = (plan: StudySchedulePlan) => {
    setSchedulePlans((prev) => prev.map((p) => (p.id === plan.id ? plan : p)));
    safeSetDoc(doc(db, 'schedules', plan.id), plan);

    if (plan.status === 'completed') {
      const existingLesson = lessons.find(
        (l) => l.id === plan.lessonId || l.schedulePlanId === plan.id
      );
      if (existingLesson) {
        updateLesson({
          ...existingLesson,
          lessonDate: plan.date,
          startTime: plan.startTime,
          endTime: plan.endTime,
          durationMinutes: Math.round((plan.durationHours || 2) * 60),
          studentId: plan.studentId !== 'all' ? plan.studentId : existingLesson.studentId,
          studentIds: plan.studentIds && plan.studentIds.length > 0 ? plan.studentIds : existingLesson.studentIds,
          groupId: plan.groupId || existingLesson.groupId,
          subjectId: plan.courseId,
          subtopicIds: plan.plannedSubtopicIds || existingLesson.subtopicIds,
          contentDetail: plan.plannedContentDescription || existingLesson.contentDetail,
          googleDriveUrl: plan.googleDriveUrl || existingLesson.googleDriveUrl,
          handwrittenSolutionUrl: plan.handwrittenSolutionUrl || existingLesson.handwrittenSolutionUrl,
          score: plan.score !== undefined ? plan.score : existingLesson.score,
          scoreScale: plan.scoreScale || existingLesson.scoreScale,
          homework: plan.homework || existingLesson.homework,
          schedulePlanId: plan.id,
        });
      } else {
        completeSchedulePlanAndLogLesson(plan.id, undefined, plan);
      }
    } else if (plan.status === 'upcoming') {
      const linkedLesson = lessons.find(
        (l) => l.id === plan.lessonId || l.schedulePlanId === plan.id
      );
      if (linkedLesson) {
        deleteLesson(linkedLesson.id);
      }
    }
  };

  const deleteSchedulePlan = (planId: string) => {
    const plan = schedulePlans.find((p) => p.id === planId);
    setSchedulePlans((prev) => prev.filter((p) => p.id !== planId));
    safeDeleteDoc(doc(db, 'schedules', planId));

    if (plan) {
      const linkedLesson = lessons.find(
        (l) => l.id === plan.lessonId || l.schedulePlanId === plan.id
      );
      if (linkedLesson) {
        const nextLessons = lessons.filter((l) => l.id !== linkedLesson.id);
        setLessons(nextLessons);
        safeDeleteDoc(doc(db, 'lessons', linkedLesson.id));
        if (linkedLesson.studentId) {
          const updatedProgress = computeStudentProgressFromLessons(
            linkedLesson.studentId,
            nextLessons
          );
          setProgressMap((prev) => ({ ...prev, [linkedLesson.studentId]: updatedProgress }));
        }
      }
    }
  };

  const completeSchedulePlanAndLogLesson = (
    planId: string,
    customData?: Partial<Lesson>,
    planOverride?: StudySchedulePlan
  ) => {
    const plan = planOverride || schedulePlans.find((p) => p.id === planId);
    if (!plan) return;

    // 1. Identify target students (supports multiple students & groups)
    let targetStudentIds: string[] = [];
    if (plan.studentIds && plan.studentIds.length > 0) {
      targetStudentIds = plan.studentIds;
    } else if (plan.studentId && plan.studentId !== 'all') {
      targetStudentIds = [plan.studentId];
    } else {
      const enrolled = students.filter(
        (st) => (st.enrolledCourseIds || []).includes(plan.courseId)
      );
      if (enrolled.length > 0) {
        targetStudentIds = enrolled.map((s) => s.id);
      } else if (students.length > 0) {
        targetStudentIds = [students[0].id];
      }
    }

    // 2. For each target student, create or sync lesson and update topic progress
    const subIds = plan.plannedSubtopicIds || [];
    let updatedPlanLessonId = plan.lessonId;
    const newLessonsToInsert: Lesson[] = [];

    targetStudentIds.forEach((stId) => {
      const existingLesson = lessons.find(
        (l) =>
          l.id === plan.lessonId ||
          l.schedulePlanId === planId ||
          (l.studentId === stId &&
            l.lessonDate === plan.date &&
            (l.startTime === plan.startTime || (l.teacherNote && l.teacherNote.includes(planId))))
      );

      if (!existingLesson) {
        const newLessonId = `les_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        if (!updatedPlanLessonId) updatedPlanLessonId = newLessonId;
        const durationMin = Math.round((plan.durationHours || 2) * 60);
        const newLesson: Lesson = {
          id: newLessonId,
          studentId: stId,
          studentIds: targetStudentIds,
          groupId: plan.groupId,
          subjectId: plan.courseId,
          lessonDate: plan.date,
          startTime: plan.startTime,
          endTime: plan.endTime,
          durationMinutes: durationMin,
          subtopicIds: subIds,
          contentDetail: plan.plannedContentDescription || plan.title,
          score: plan.score !== undefined ? plan.score : 5,
          scoreScale: plan.scoreScale || '1-5',
          teacherNote: plan.plannedContentDescription || `บันทึกคาบเรียนจากตารางแผนการสอน [${planId}]`,
          googleDriveUrl: plan.googleDriveUrl,
          handwrittenSolutionUrl: plan.handwrittenSolutionUrl,
          homework: plan.homework,
          schedulePlanId: planId,
          createdAt: new Date().toISOString(),
          ...customData,
        };

        newLessonsToInsert.push(newLesson);
        safeSetDoc(doc(db, 'lessons', newLessonId), newLesson);
      } else {
        if (!updatedPlanLessonId) updatedPlanLessonId = existingLesson.id;
      }
    });

    if (newLessonsToInsert.length > 0) {
      const nextLessons = [...newLessonsToInsert, ...lessons];
      setLessons(nextLessons);

      targetStudentIds.forEach((stId) => {
        const updatedProgress = computeStudentProgressFromLessons(stId, nextLessons);
        setProgressMap((prev) => ({ ...prev, [stId]: updatedProgress }));
        safeSetDoc(doc(db, 'progress', stId), { progress: updatedProgress });
      });
    }

    // 3. Mark schedule plan as completed and attach lessonId
    const updatedPlan: StudySchedulePlan = {
      ...plan,
      status: 'completed',
      lessonId: updatedPlanLessonId || plan.lessonId,
    };
    setSchedulePlans((prev) =>
      prev.map((p) => (p.id === planId ? updatedPlan : p))
    );
    safeSetDoc(doc(db, 'schedules', planId), updatedPlan);
  };

  const toggleSchedulePlanStatus = (
    planId: string,
    status: 'upcoming' | 'completed' | 'cancelled'
  ) => {
    const existing = schedulePlans.find((p) => p.id === planId);
    if (!existing) return;

    if (status === 'completed') {
      completeSchedulePlanAndLogLesson(planId);
      return;
    }

    if (status === 'upcoming') {
      const linkedLesson = lessons.find(
        (l) => l.id === existing.lessonId || l.schedulePlanId === planId
      );
      if (linkedLesson) {
        deleteLesson(linkedLesson.id);
      }
    }

    const updatedPlan: StudySchedulePlan = { ...existing, status, lessonId: undefined };
    setSchedulePlans((prev) =>
      prev.map((p) => (p.id === planId ? updatedPlan : p))
    );
    safeSetDoc(doc(db, 'schedules', planId), updatedPlan);
  };

  const submitSchedulePaymentSlip = (
    planId: string,
    slipUrl: string,
    note?: string
  ) => {
    const slipUploadedAt = new Date().toISOString();
    setSchedulePlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              paymentStatus: 'slip_uploaded',
              paymentSlipUrl: slipUrl,
              paymentSlipNote: note || '',
              slipUploadedAt,
            }
          : p
      )
    );
    const existing = schedulePlans.find((p) => p.id === planId);
    if (existing) {
      safeSetDoc(doc(db, 'schedules', planId), {
        ...existing,
        paymentStatus: 'slip_uploaded',
        paymentSlipUrl: slipUrl,
        paymentSlipNote: note || '',
        slipUploadedAt,
      });
    }
  };

  const confirmSchedulePayment = (planId: string, confirmed: boolean) => {
    const paidAt = confirmed ? new Date().toISOString() : undefined;
    const newStatus: StudySchedulePlan['paymentStatus'] = confirmed ? 'paid' : 'pending';
    setSchedulePlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              paymentStatus: newStatus,
              confirmedByTeacher: confirmed,
              paidAt,
            }
          : p
      )
    );
    const existing = schedulePlans.find((p) => p.id === planId);
    if (existing) {
      safeSetDoc(doc(db, 'schedules', planId), {
        ...existing,
        paymentStatus: newStatus,
        confirmedByTeacher: confirmed,
        paidAt,
      });
    }
  };

  // Materials (PDFs)
  const addMaterial = (
    materialData: Omit<CourseMaterial, 'id' | 'downloadCount' | 'updatedAt'>
  ) => {
    const newId = `mat_${Date.now()}`;
    const newMaterial: CourseMaterial = {
      ...materialData,
      id: newId,
      downloadCount: 0,
      updatedAt: new Date().toISOString().split('T')[0],
    };
    setMaterials((prev) => [newMaterial, ...prev]);
    setDoc(doc(db, 'materials', newId), newMaterial).catch(() => {});
  };

  const deleteMaterial = (materialId: string) => {
    setMaterials((prev) => prev.filter((m) => m.id !== materialId));
    deleteDoc(doc(db, 'materials', materialId)).catch(() => {});
  };

  const recordDownload = (materialId: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.id === materialId) {
          const updated = { ...m, downloadCount: m.downloadCount + 1 };
          setDoc(doc(db, 'materials', materialId), updated).catch(() => {});
          return updated;
        }
        return m;
      })
    );
  };

  const resetToDefaultMathJuniorCourse = async () => {
    try {
      const snap = await getDocs(collection(db, 'courses'));
      const officialIds = new Set(OFFICIAL_DEFAULT_COURSES.map((c) => c.id));
      for (const d of snap.docs) {
        if (!officialIds.has(d.id)) {
          await deleteDoc(doc(db, 'courses', d.id));
        }
      }
      for (const c of OFFICIAL_DEFAULT_COURSES) {
        await safeSetDoc(doc(db, 'courses', c.id), c);
      }
    } catch {
      // offline fallback
    }

    setCourses(sanitizeCourseTopics(OFFICIAL_DEFAULT_COURSES));
    setActiveCourseId(COURSE_MATH_JUNIOR.id);
    safeSetLocalStorage(
      `${STORAGE_KEY_PREFIX}courses`,
      JSON.stringify(sanitizeCourseTopics(OFFICIAL_DEFAULT_COURSES))
    );
    safeSetLocalStorage(`${STORAGE_KEY_PREFIX}active_course_id`, COURSE_MATH_JUNIOR.id);
  };

  const resetAllData = () => {
    localStorage.clear();
    setCourses(sanitizeCourseTopics(OFFICIAL_DEFAULT_COURSES));
    setActiveCourseId(COURSE_MATH_JUNIOR.id);
    setStudents([]);
    setLessons([]);
    setProgressMap({});
    setHomeworks([]);
    setMaterials([]);
    setVideos([]);
    setSchedulePlans([]);
    OFFICIAL_DEFAULT_COURSES.forEach((c) => {
      safeSetDoc(doc(db, 'courses', c.id), c);
    });
    window.location.reload();
  };

  // Student active helpers (Defaults to the logged-in student, or first registered student, with clean fallback)
  const fallbackStudent: UserProfile = {
    id: 'placeholder_student',
    role: 'student',
    fullName: 'ยังไม่มีนักเรียนลงทะเบียน',
    nickname: 'นักเรียนใหม่',
    enrolledCourseIds: [activeCourseId],
    isActive: true,
    createdAt: new Date().toISOString().split('T')[0],
  };

  const activeStudent: UserProfile =
    currentUser?.role === 'student'
      ? currentUser
      : students[0] || fallbackStudent;

  const activeStudentLessons = lessons.filter((l) => l.studentId === activeStudent.id);
  const activeStudentProgress = progressMap[activeStudent.id] || [];
  const activeStudentVideoProgress = videoProgressMap[activeStudent.id] || [];

  return (
    <AppContext.Provider
      value={{
        currentUser,
        currentUserRole: currentUser?.role || 'student',
        isLoggedIn: !!currentUser,
        isAuthLoading,
        authError,
        clearAuthError,
        loginWithUsernameAndPassword,
        signUpStudent,
        enrollCourseWithPasscode,
        enrollByPasscode,
        logout,

        adminProfile: INITIAL_ADMIN,
        students,
        addStudent,
        updateStudent,
        deleteStudent,

        courses,
        subjects: courses,
        activeCourseId,
        activeSubjectId: activeCourseId,
        setActiveCourseId,
        setActiveSubjectId: setActiveCourseId,
        activeCourse,
        activeSubject: activeCourse,
        addCourse,
        addSubject: addCourse,
        updateCourse,
        updateSubject: updateCourse,
        deleteCourse,
        deleteSubject: deleteCourse,
        addTopic,
        updateTopic,
        deleteTopic,
        addSubtopic,
        updateSubtopic,
        deleteSubtopic,

        lessons,
        addLesson,
        updateLesson,
        deleteLesson,
        addLessonsBatch,
        studyGroups,
        addStudyGroup,
        updateStudyGroup,
        deleteStudyGroup,

        progressMap,
        updateStudentTopicStatus,
        adjustStudentTopicCount,
        updateHomeworkStatus,

        homeworks,
        addHomework,
        updateHomework,
        deleteHomework,
        submitHomework,
        gradeHomeworkSubmission,
        submitHomeworkLink,
        gradeHomework,
        payments,
        submitPaymentRecord,
        verifyPaymentRecord,

        videos,
        addVideo,
        deleteVideo,
        videoProgressMap,
        toggleVideoWatched,

        schedulePlans,
        pendingSchedulePlans,
        addSchedulePlan,
        updateSchedulePlan,
        deleteSchedulePlan,
        toggleSchedulePlanStatus,
        completeSchedulePlanAndLogLesson,
        submitSchedulePaymentSlip,
        confirmSchedulePayment,
        teacherPromptPay,
        setTeacherPromptPay,

        materials,
        addMaterial,
        deleteMaterial,
        recordDownload,

        activeStudent,
        activeStudentLessons,
        activeStudentProgress,
        activeStudentVideoProgress,

        resetAllData,
        resetToDefaultMathJuniorCourse,
        syncAndCleanAllProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
