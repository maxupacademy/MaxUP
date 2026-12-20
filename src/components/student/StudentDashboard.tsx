import React, { useMemo, useState } from 'react';
import { BookOpen, Calendar, ChevronLeft, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatDisplayDate } from '../../utils/dateThai';
import { MathText } from '../ui/MathText';
import { StudentDashboardHome } from './StudentDashboardHome';

interface StudentDashboardProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

const StudentLessonHistory: React.FC<StudentDashboardProps> = ({ setCurrentTab }) => {
  const { activeStudent, activeStudentLessons, courses, currentUser } = useApp();
  const { lang, tx } = useLanguage();
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');

  const enrolledIds = currentUser?.enrolledCourseIds?.length
    ? currentUser.enrolledCourseIds
    : activeStudent?.enrolledCourseIds || [];
  const enrolledCourses = useMemo(
    () => courses.filter((course) => enrolledIds.includes(course.id) || enrolledIds.includes(course.code)),
    [courses, enrolledIds]
  );
  const enrolledCourseIds = useMemo(
    () => new Set(enrolledCourses.flatMap((course) => [course.id, course.code])),
    [enrolledCourses]
  );
  const topicNames = useMemo(() => {
    const names = new Map<string, string>();
    enrolledCourses.forEach((course) =>
      course.topics.forEach((topic) => topic.subtopics.forEach((subtopic) => names.set(subtopic.id, subtopic.name)))
    );
    return names;
  }, [enrolledCourses]);

  const visibleLessons = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return activeStudentLessons
      .filter((lesson) => enrolledCourseIds.has(lesson.subjectId))
      .filter((lesson) => courseFilter === 'all' || lesson.subjectId === courseFilter || courses.find((course) => course.id === courseFilter)?.code === lesson.subjectId)
      .filter((lesson) => {
        if (!query) return true;
        const searchableText = [
          lesson.lessonDate,
          formatDisplayDate(lesson.lessonDate, lang),
          lesson.contentDetail,
          lesson.teacherNote,
          ...(lesson.subtopicIds || []).map((id) => topicNames.get(id) || ''),
        ].join(' ').toLocaleLowerCase();
        return searchableText.includes(query);
      })
      .sort((a, b) => b.lessonDate.localeCompare(a.lessonDate) || b.startTime.localeCompare(a.startTime));
  }, [activeStudentLessons, enrolledCourseIds, courseFilter, courses, search, topicNames, lang]);

  const totalHours = activeStudentLessons
    .filter((lesson) => enrolledCourseIds.has(lesson.subjectId))
    .reduce((total, lesson) => total + (lesson.durationMinutes || 0), 0) / 60;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-6">
      <header className="rounded-3xl border border-blue-900/20 bg-gradient-to-r from-[#001B48] via-[#072B61] to-[#0B48A1] p-5 text-white shadow-sm sm:p-7">
        <button
          type="button"
          onClick={() => setCurrentTab('home')}
          className="mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ChevronLeft className="h-4 w-4" />
          {tx('กลับหน้าเรียน', 'Back to learning home')}
        </button>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-100">{tx('สมุดบันทึกการเรียน', 'Study history')} · MaxUp Academy</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {tx(`ประวัติการเรียนของ ${activeStudent?.nickname || currentUser?.nickname || ''}`, `Lesson history for ${activeStudent?.nickname || currentUser?.nickname || ''}`)}
            </h1>
            <p className="mt-2 text-sm text-blue-100">{tx('ดูหัวข้อที่เรียน บันทึกจากครู และเอกสารประกอบย้อนหลัง', 'Review studied topics, teacher notes, and attached materials.')}</p>
          </div>
          <div className="flex gap-3 text-sm">
            <div className="min-w-28 rounded-xl border border-white/15 bg-white/10 px-4 py-3">
              <span className="block text-xs text-blue-100">{tx('จำนวนคาบ', 'Sessions')}</span>
              <strong className="mt-1 block text-xl tabular-nums">{activeStudentLessons.filter((lesson) => enrolledCourseIds.has(lesson.subjectId)).length}</strong>
            </div>
            <div className="min-w-28 rounded-xl border border-white/15 bg-white/10 px-4 py-3">
              <span className="block text-xs text-blue-100">{tx('ชั่วโมงเรียน', 'Study hours')}</span>
              <strong className="mt-1 block text-xl tabular-nums">{totalHours.toFixed(1)}</strong>
            </div>
          </div>
        </div>
      </header>

      <section aria-label={tx('ค้นหาประวัติการเรียน', 'Search lesson history')} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(220px,auto)]">
        <label className="relative block">
          <span className="sr-only">{tx('ค้นหาวันที่ หัวข้อ หรือบันทึก', 'Search date, topic, or notes')}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tx('ค้นหาวันที่ หัวข้อ หรือบันทึกการเรียน', 'Search date, topic, or lesson notes')}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-[#0B48A1] focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700">
          <span className="shrink-0 font-medium">{tx('คอร์ส', 'Course')}</span>
          <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} className="min-w-0 flex-1 bg-transparent font-semibold text-slate-900 outline-none">
            <option value="all">{tx('ทุกคอร์สที่ลงทะเบียน', 'All enrolled courses')}</option>
            {enrolledCourses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
          </select>
        </label>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#001B48]">
            <Calendar className="h-4 w-4 text-[#0B48A1]" />
            {tx('บันทึกการเรียนตามลำดับเวลา', 'Sessions in chronological order')}
          </h2>
          <span className="text-xs text-slate-500">{tx(`${visibleLessons.length} จาก ${activeStudentLessons.length} คาบ`, `${visibleLessons.length} of ${activeStudentLessons.length} sessions`)}</span>
        </div>

        {visibleLessons.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
            {search ? tx('ไม่พบประวัติที่ตรงกับคำค้นหา', 'No history matches that search') : tx('ยังไม่มีประวัติการเรียนในคอร์สที่ลงทะเบียน', 'No lesson history for enrolled courses yet')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleLessons.map((lesson) => {
              const course = courses.find((item) => item.id === lesson.subjectId || item.code === lesson.subjectId);
              const content = (lesson.contentDetail || '').trim();
              const teacherNote = (lesson.teacherNote || '').trim();
              const notes = content && teacherNote && content !== teacherNote
                ? `${content}\n\n${tx('คำแนะนำจากครูแม็ก:', 'Teacher note:')}\n${teacherNote}`
                : content || teacherNote;
              const topics = (lesson.subtopicIds || []).map((id) => topicNames.get(id)).filter((name): name is string => Boolean(name));
              return (
                <article key={lesson.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="font-semibold tabular-nums text-slate-800">{formatDisplayDate(lesson.lessonDate, lang)}</span>
                    <span className="text-slate-400">·</span>
                    <span className="tabular-nums text-slate-600">{lesson.startTime}–{lesson.endTime}</span>
                    {lesson.durationMinutes ? <span className="text-xs text-slate-500">({(lesson.durationMinutes / 60).toFixed(1)} {tx('ชม.', 'hrs')})</span> : null}
                    {course && <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-900">{course.name}</span>}
                  </div>
                  {topics.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{topics.map((topic, index) => <span key={`${lesson.id}-${index}`} className="rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs text-blue-950"><MathText text={topic} /></span>)}</div>}
                  {notes && <div className="mt-2 whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-700"><MathText text={notes} /></div>}
                  {(lesson.handwrittenSolutionUrl || lesson.googleDriveUrl) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {lesson.handwrittenSolutionUrl && <a href={lesson.handwrittenSolutionUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"><BookOpen className="h-3.5 w-3.5" />{tx('ดูเฉลยลายมือ', 'View handwritten solution')}<ExternalLink className="h-3 w-3" /></a>}
                      {lesson.googleDriveUrl && <a href={lesson.googleDriveUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100">{tx('เปิดเอกสารประกอบ', 'Open lesson material')}<ExternalLink className="h-3 w-3" /></a>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export const StudentDashboard: React.FC<StudentDashboardProps> = (props) =>
  props.currentTab === 'my-lessons'
    ? <StudentLessonHistory {...props} />
    : <StudentDashboardHome setCurrentTab={props.setCurrentTab} />;
