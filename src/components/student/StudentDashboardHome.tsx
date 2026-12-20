import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  KeyRound,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDisplayDate, getTodayBangkokISO } from '../../utils/dateThai';
import { MathText } from '../ui/MathText';

interface StudentDashboardHomeProps {
  setCurrentTab: (tab: string) => void;
}

export const StudentDashboardHome: React.FC<StudentDashboardHomeProps> = ({ setCurrentTab }) => {
  const {
    activeStudent,
    activeStudentLessons,
    activeStudentProgress,
    activeSubject,
    courses,
    activeCourseId,
    setActiveCourseId,
    currentUser,
    enrollByPasscode,
    schedulePlans,
    homeworks,
  } = useApp();
  const { lang, tx } = useLanguage();
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [enrollError, setEnrollError] = useState('');
  const [isEnrolling, setIsEnrolling] = useState(false);

  const enrolledIds = currentUser?.enrolledCourseIds?.length
    ? currentUser.enrolledCourseIds
    : activeStudent?.enrolledCourseIds || [];
  const enrolledCourses = courses.filter(
    (course) => enrolledIds.includes(course.id) || enrolledIds.includes(course.code)
  );
  const activeCourse = enrolledCourses.find((course) => course.id === activeCourseId) || enrolledCourses[0];
  const studentId = activeStudent?.id || currentUser?.id || '';
  const nickname = activeStudent?.nickname || currentUser?.nickname || tx('นักเรียน', 'Student');
  const today = getTodayBangkokISO();

  const activeCourseLessons = activeCourse
    ? activeStudentLessons.filter((lesson) => lesson.subjectId === activeCourse.id || lesson.subjectId === activeCourse.code)
    : [];
  const courseSubtopicIds = new Set(activeCourse?.topics.flatMap((topic) => (topic.subtopics || []).map((subtopic) => subtopic.id)) || []);
  const totalMinutes = activeCourseLessons.reduce((total, lesson) => total + (lesson.durationMinutes || 0), 0);
  const totalHours = totalMinutes / 60;
  const totalSubtopics = activeCourse?.topics.reduce((total, topic) => total + (topic.subtopics || []).length, 0) || 0;
  const completedSubtopics = activeStudentProgress.filter(
    (progress) => courseSubtopicIds.has(progress.subtopicId) && (progress.status === 'completed' || progress.status === 'mastered') && (progress.studyCount || 0) > 0
  ).length;
  const progressPercent = totalSubtopics ? Math.min(100, Math.round((completedSubtopics / totalSubtopics) * 100)) : 0;

  const nextLesson = useMemo(() => {
    if (!activeCourse) return undefined;
    return schedulePlans
      .filter((plan) => {
        const belongsToStudent = plan.studentId === 'all' || plan.studentId === studentId || plan.studentIds?.includes(studentId);
        const belongsToCourse = plan.courseId === activeCourse.id || plan.courseId === activeCourse.code;
        return belongsToStudent && belongsToCourse && plan.status === 'upcoming' && plan.date >= today;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))[0];
  }, [activeCourse, schedulePlans, studentId, today]);

  const pendingHomeworkCount = useMemo(() => {
    if (!activeCourse) return 0;
    return homeworks.filter((homework) => {
      const belongsToCourse = homework.courseId === 'all' || homework.courseId === activeCourse.id || homework.courseId === activeCourse.code;
      const belongsToStudent = homework.studentId === 'all' || homework.studentId === studentId;
      if (!belongsToCourse || !belongsToStudent) return false;
      const mySubmissions = homework.submissions?.filter((submission) => submission.studentId === studentId) || [];
      if (mySubmissions.some((submission) => submission.status === 'submitted' || submission.status === 'graded')) return false;
      if (mySubmissions.length === 0 && (homework.status === 'submitted' || homework.status === 'graded')) return false;
      return homework.status !== 'cancelled';
    }).length;
  }, [activeCourse, homeworks, studentId]);

  const topicNames = useMemo(() => {
    const names = new Map<string, string>();
    enrolledCourses.forEach((course) => {
      course.topics.forEach((topic) => (topic.subtopics || []).forEach((subtopic) => names.set(subtopic.id, subtopic.name)));
    });
    return names;
  }, [enrolledCourses]);

  const recentLessons = [...activeCourseLessons]
    .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate) || b.startTime.localeCompare(a.startTime))
    .slice(0, 5);

  const handleEnroll = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!passcode.trim()) return;
    setIsEnrolling(true);
    setEnrollError('');
    try {
      const course = await enrollByPasscode(passcode.trim());
      setActiveCourseId(course.id);
      setPasscode('');
      setIsEnrollOpen(false);
    } catch (error) {
      setEnrollError(error instanceof Error ? error.message : tx('รหัสคอร์สไม่ถูกต้อง', 'Invalid course passcode'));
    } finally {
      setIsEnrolling(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-6">
      <section className="rounded-3xl border border-blue-100 bg-gradient-to-r from-[#001B48] via-[#0B3676] to-[#0B48A1] p-5 text-white shadow-sm sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <img src="/mascot/pumpkin_lab.jpg" alt="Pumpkin" className="h-14 w-14 shrink-0 rounded-2xl border border-white/30 object-cover" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-blue-100">{tx('ห้องเรียนของฉัน', 'My learning space')} · MaxUp Academy</p>
              <h1 className="mt-1 truncate text-2xl font-bold tracking-tight sm:text-3xl">{tx(`สวัสดีน้อง ${nickname}`, `Welcome, ${nickname}`)}</h1>
              <p className="mt-1 text-sm leading-relaxed text-blue-100">
                {activeCourse ? activeCourse.name : tx('เลือกคอร์สเพื่อดูความคืบหน้าและตารางเรียน', 'Choose a course to see your progress and schedule')}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {enrolledCourses.length > 0 && (
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white">
                <span className="whitespace-nowrap">{tx('คอร์ส:', 'Course:')}</span>
                <select
                  aria-label={tx('เลือกคอร์ส', 'Select course')}
                  value={activeCourse?.id || ''}
                  onChange={(event) => setActiveCourseId(event.target.value)}
                  className="max-w-[55vw] cursor-pointer bg-transparent py-2 text-sm text-white outline-none sm:max-w-[240px] [&_option]:text-slate-900"
                >
                  {enrolledCourses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={() => { setEnrollError(''); setIsEnrollOpen(true); }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#103d7a] transition-colors hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <KeyRound className="h-4 w-4" />
              {tx('เพิ่มคอร์สด้วยรหัส', 'Add course with code')}
            </button>
          </div>
        </div>
      </section>

      <section aria-label={tx('สรุปการเรียน', 'Learning summary')} className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-600">{tx('ความคืบหน้าคอร์ส', 'Course progress')}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[#001B48]">{progressPercent}%</p>
              <p className="mt-1 text-sm text-slate-600">{completedSubtopics} / {totalSubtopics} {tx('หัวข้อ', 'topics')}</p>
            </div>
            <span className="rounded-xl bg-blue-50 p-2.5 text-[#0B48A1]"><BookOpen className="h-5 w-5" /></span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={tx('ความคืบหน้าคอร์ส', 'Course progress')} aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#0B48A1] transition-[width] duration-300" style={{ width: `${progressPercent}%` }} />
          </div>
          <button type="button" onClick={() => setCurrentTab('learning-hub')} className="mt-auto inline-flex min-h-11 items-center justify-between pt-4 text-left text-sm font-semibold text-[#0B48A1] hover:text-[#001B48]">
            {tx('เปิดสารบัญและชีทสรุป', 'Open syllabus and sheets')} <ArrowRight className="h-4 w-4" />
          </button>
        </article>

        <article className="flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-600">{tx('คาบเรียนถัดไป', 'Next session')}</p>
              {nextLesson ? (
                <>
                  <p className="mt-2 text-lg font-bold text-[#001B48]">{formatDisplayDate(nextLesson.date, lang)}</p>
                  <p className="mt-1 text-sm text-slate-700">{nextLesson.startTime}–{nextLesson.endTime}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{nextLesson.plannedContentDescription || nextLesson.title}</p>
                </>
              ) : (
                <p className="mt-3 text-base font-semibold text-slate-700">{tx('ยังไม่มีคาบนัดหมายถัดไป', 'No upcoming session scheduled')}</p>
              )}
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><CalendarDays className="h-5 w-5" /></span>
          </div>
          <button type="button" onClick={() => setCurrentTab('schedule')} className="mt-auto inline-flex min-h-11 items-center justify-between pt-4 text-left text-sm font-semibold text-[#0B48A1] hover:text-[#001B48]">
            {tx('ดูตารางเรียนทั้งหมด', 'View full schedule')} <ArrowRight className="h-4 w-4" />
          </button>
        </article>

        <article className="flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-600">{tx('การบ้านและชั่วโมงเรียน', 'Homework and study time')}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[#001B48]">{pendingHomeworkCount}</p>
              <p className="mt-1 text-sm text-slate-600">{tx('งานที่ยังต้องส่ง', 'assignments to submit')}</p>
              <p className="mt-3 text-sm font-semibold text-slate-700"><Clock3 className="mr-1 inline h-4 w-4 text-amber-600" />{totalHours.toFixed(1)} {tx('ชม.', 'hrs')} · {activeCourseLessons.length} {tx('คาบ', 'sessions')}</p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><CheckCircle2 className="h-5 w-5" /></span>
          </div>
          <button type="button" onClick={() => setCurrentTab('my-homework')} className="mt-auto inline-flex min-h-11 items-center justify-between pt-4 text-left text-sm font-semibold text-[#0B48A1] hover:text-[#001B48]">
            {tx('ไปที่การบ้าน', 'Go to homework')} <ArrowRight className="h-4 w-4" />
          </button>
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#001B48]">{tx('คาบเรียนล่าสุด', 'Recent sessions')}</h2>
            <p className="mt-1 text-sm text-slate-600">{tx('สรุปบันทึกการเรียน 5 คาบล่าสุด', 'Your five most recent lesson notes')}</p>
          </div>
          <button type="button" onClick={() => setCurrentTab('my-lessons')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-[#0B48A1] hover:bg-blue-50">
            {tx('ดูประวัติทั้งหมด', 'View all history')} <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {recentLessons.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
            {tx('ยังไม่มีบันทึกคาบเรียน', 'No recorded sessions yet')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentLessons.map((lesson) => {
              const course = courses.find((item) => item.id === lesson.subjectId || item.code === lesson.subjectId);
              const topicLabels = (lesson.subtopicIds || []).map((id) => topicNames.get(id) || tx('หัวข้อเพิ่มเติม', 'Additional topic'));
              const note = lesson.contentDetail || lesson.teacherNote || '';
              return (
                <article key={lesson.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="font-semibold tabular-nums text-slate-800">{formatDisplayDate(lesson.lessonDate, lang)}</span>
                    <span className="text-slate-400">·</span>
                    <span className="tabular-nums text-slate-600">{lesson.startTime}–{lesson.endTime}</span>
                    {course && <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-900">{course.name}</span>}
                  </div>
                  {topicLabels.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{topicLabels.map((label, index) => <span key={`${lesson.id}-${index}`} className="rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs text-blue-950"><MathText text={label} /></span>)}</div>}
                  {note && <div className="mt-2 line-clamp-3 text-sm leading-6 text-slate-700"><MathText text={note} /></div>}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <a href="https://maxups-quiz.ax-ps--uiz.workers.dev/" target="_blank" rel="noreferrer" className="group flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-[#001B48] transition-colors hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B48A1]">
        <div>
          <p className="font-bold">{tx('ไปฝึกทำข้อสอบที่ MaxUp Quiz', 'Practice with MaxUp Quiz')}</p>
          <p className="mt-1 text-sm text-slate-600">{tx('ใช้ MaxUp ID บัญชีเดียวกันเพื่อฝึกและบันทึกคะแนน', 'Use the same MaxUp ID to practice and save your scores')}</p>
        </div>
        <ExternalLink className="h-5 w-5 shrink-0 text-[#0B48A1] transition-transform group-hover:translate-x-0.5" />
      </a>

      <a href="https://maxup-flashcard.ax-ps--uiz.workers.dev/" target="_blank" rel="noreferrer" className="group flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-violet-200 bg-violet-50 px-5 py-4 text-[#001B48] transition-colors hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B48A1]">
        <div>
          <p className="font-bold">{tx('ทบทวนด้วย MaxUp Flashcard', 'Review with MaxUp Flashcard')}</p>
          <p className="mt-1 text-sm text-slate-600">{tx('ใช้ MaxUp ID เดิม เลือกหัวข้อจากหลักสูตรเดียวกับ Quiz', 'Use your MaxUp ID and choose a topic from the Quiz syllabus')}</p>
        </div>
        <ExternalLink className="h-5 w-5 shrink-0 text-[#7C3AED] transition-transform group-hover:translate-x-0.5" />
      </a>

      {isEnrollOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" onClick={(event) => { if (event.target === event.currentTarget) setIsEnrollOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="enroll-course-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="enroll-course-title" className="text-lg font-bold text-[#001B48]">{tx('เพิ่มคอร์สเรียน', 'Add a course')}</h2>
                <p className="mt-1 text-sm text-slate-600">{tx('กรอกรหัสคอร์สที่ได้รับจากครูพี่แม็ก', 'Enter the course code from Coach Max')}</p>
              </div>
              <button type="button" onClick={() => setIsEnrollOpen(false)} aria-label={tx('ปิด', 'Close')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleEnroll} className="space-y-3">
              <label htmlFor="course-passcode" className="block text-sm font-semibold text-slate-700">{tx('รหัสคอร์ส', 'Course code')}</label>
              <input id="course-passcode" autoFocus value={passcode} onChange={(event) => setPasscode(event.target.value)} className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-mono font-semibold uppercase text-slate-900 focus:border-[#0B48A1] focus:outline-none focus:ring-2 focus:ring-blue-200" placeholder="MATH101" />
              {enrollError && <p role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0" />{enrollError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsEnrollOpen(false)} className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{tx('ยกเลิก', 'Cancel')}</button>
                <button type="submit" disabled={isEnrolling || !passcode.trim()} className="min-h-11 rounded-xl bg-[#103d7a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B48A1] disabled:cursor-not-allowed disabled:opacity-50">{isEnrolling ? tx('กำลังเพิ่ม...', 'Adding...') : tx('เพิ่มคอร์ส', 'Add course')}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
