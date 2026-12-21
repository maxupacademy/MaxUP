import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { Lesson } from '../../types';
import { NumberTicker } from '../ui/NumberTicker';
import {
  Clock,
  BookOpen,
  Users,
  Calendar,
  Search,
  PlusCircle,
  FileText,
  Trash2,
  Edit2,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  FolderOpen,
  ArrowUpRight,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  XCircle,
  CreditCard,
} from 'lucide-react';
import { MathText } from '../ui/MathText';

interface AdminDashboardProps {
  onOpenLessonModal: (planId?: string) => void;
  onEditLesson: (lesson: Lesson) => void;
  onNavigateToSyllabus: () => void;
  onNavigateToStudents: () => void;
  onNavigateToSchedule?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onOpenLessonModal,
  onEditLesson,
  onNavigateToSyllabus,
  onNavigateToStudents,
  onNavigateToSchedule,
}) => {
  const {
    students,
    lessons,
    activeSubject,
    progressMap,
    deleteLesson,
    adminProfile,
    pendingSchedulePlans,
    completeSchedulePlanAndLogLesson,
    toggleSchedulePlanStatus,
    studyGroups,
    courses,
    payments,
    verifyPaymentRecord,
  } = useApp();

  const { tx } = useLanguage();

  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [showAllCoursesStudents, setShowAllCoursesStudents] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedLessonIds, setExpandedLessonIds] = useState<Record<string, boolean>>({});

  const toggleSubtopics = (lessonId: string) => {
    setExpandedLessonIds((prev) => ({
      ...prev,
      [lessonId]: !prev[lessonId],
    }));
  };

  // Analytics
  const totalMinutes = lessons.reduce((acc, l) => acc + (l.durationMinutes || 0), 0);
  const totalHoursNum = totalMinutes / 60;
  const totalLessons = lessons.length;

  // Total subtopics in subject
  const totalSubtopics =
    activeSubject?.topics?.reduce((acc, t) => acc + (t.subtopics?.length || 0), 0) || 0;

  // Filter lessons (supports both single studentId and group studentIds)
  const filteredLessons = lessons.filter((lesson) => {
    const matchesStudent =
      studentFilter === 'all' ||
      lesson.studentId === studentFilter ||
      (lesson.studentIds && lesson.studentIds.includes(studentFilter));
    const content = lesson.contentDetail || '';
    const note = lesson.teacherNote || '';
    const query = searchQuery.toLowerCase();
    const matchesQuery =
      content.toLowerCase().includes(query) || note.toLowerCase().includes(query);
    return matchesStudent && matchesQuery;
  });

  const activeCourseStudents = students.filter((student) =>
    (student.enrolledCourseIds || []).includes(activeSubject.id) ||
    (student.enrolledCourseIds || []).includes(activeSubject.code)
  );
  const rosterStudents = showAllCoursesStudents ? students : activeCourseStudents;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* Instructor Header Bar (DESIGN.md Royal Navy + Action Orange) */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Left: Identity + Mascot */}
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
              <img
                src="/mascot/pumpkin_lab.jpg"
                alt="Pumpkin"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#0B48A1]">
                  {tx('ห้องเรียนผู้สอน', 'Instructor Workspace')}
                </span>
                <span className="text-slate-300 text-xs">•</span>
                <span className="text-xs text-slate-500">MaxUp Academy</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#001B48]">
                {adminProfile.fullName}
              </h1>
              <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                <span>{tx('วิชาหลัก:', 'Active course:')}</span>
                <span className="font-semibold text-[#0B48A1]">{activeSubject.name}</span>
                <span className="text-slate-400 tabular-nums">({activeCourseStudents.length} {tx('นักเรียน', 'students')})</span>
              </p>
            </div>
          </div>

          {/* Right: Primary CTA & Single Secondary Tool */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap pt-2 md:pt-0 border-t border-slate-200/60 md:border-none">
            <button
              onClick={() => onOpenLessonModal()}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#FF7A00] hover:bg-[#F55D00] active:scale-[0.98] transition-colors rounded-xl min-h-[40px] cursor-pointer"
              title={tx('ลงตารางสอนล่วงหน้า หรือ บันทึกคาบที่สอนแล้ว', 'Schedule Ahead or Log Lesson')}
            >
              <PlusCircle className="w-4 h-4 text-white" strokeWidth={1.5} />
              <span>{tx('เพิ่มคาบสอน', 'Add session')}</span>
            </button>

            {onNavigateToSchedule && (
              <button
                onClick={onNavigateToSchedule}
                className="px-4 py-2.5 text-xs font-semibold text-[#001B48] bg-slate-100 hover:bg-slate-200/80 border border-slate-200/80 rounded-xl transition-colors min-h-[40px] cursor-pointer inline-flex items-center gap-1.5"
              >
                <Calendar className="w-4 h-4 text-[#0B48A1]" strokeWidth={1.5} />
                <span>{tx('ตารางสอน', 'Schedule')}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Smart Quick-Confirm Pending Sessions Banner */}
      {pendingSchedulePlans && pendingSchedulePlans.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-300/80 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-amber-200/70">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex rounded-full h-2.5 w-2.5 bg-amber-600 shrink-0" />
              <div>
                <h3 className="text-sm font-semibold text-[#001B48] flex items-center gap-2">
                  <span>{tx('คาบเรียนที่ถึงเวลาแล้ว (รอยืนยัน)', 'Completed sessions pending confirmation')}</span>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300/80 text-[11px] font-medium tabular-nums rounded-md">
                    {pendingSchedulePlans.length} {tx('คาบ', 'sessions')}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {tx(
                    'ระบบตรวจพบคาบที่เลยเวลาแล้ว กดยืนยันเพื่อบันทึกเป็นคาบจริงและอัปเดตสารบัญทันที',
                    'Past scheduled sessions detected. Confirm to convert to real lessons and update syllabus.'
                  )}
                </p>
              </div>
            </div>
            {onNavigateToSchedule && (
              <button
                onClick={onNavigateToSchedule}
                className="text-xs font-bold text-amber-900 hover:text-amber-950 underline flex items-center gap-1 cursor-pointer"
              >
                {tx('ดูในตารางสอนทั้งหมด →', 'View all on calendar →')}
              </button>
            )}
          </div>

          <div className="divide-y divide-amber-200/60 mt-2">
            {pendingSchedulePlans.map((plan) => {
              const course = courses.find((c) => c.id === plan.courseId) || activeSubject;
              const targetStudents = students.filter(
                (s) =>
                  (plan.studentIds && plan.studentIds.includes(s.id)) ||
                  plan.studentId === s.id
              );
              const group = studyGroups.find((g) => g.id === plan.groupId);
              const studentNames = group
                ? `${group.name} (${targetStudents.map((s) => s.nickname).join(', ')})`
                : targetStudents.length > 0
                ? targetStudents.map((s) => s.nickname).join(', ')
                : tx('นักเรียนทุกคน', 'All Students');

              return (
                <div
                  key={plan.id}
                  className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#001B48] text-sm">{studentNames}</span>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-900 rounded-md font-bold text-[11px]">
                        {course.name}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px] flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {plan.date} ({plan.startTime || '17:00'} - {plan.endTime || '19:00'})
                      </span>
                    </div>
                    {(plan.plannedContentDescription || plan.title) && (
                      <p className="text-slate-700 text-xs">
                        <strong className="text-slate-900">{tx('หัวข้อที่เตรียมสอน:', 'Planned:')}</strong>{' '}
                        {plan.plannedContentDescription || plan.title}
                      </p>
                    )}
                  </div>

                  {/* Actions for this pending session */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      onClick={() => completeSchedulePlanAndLogLesson(plan.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95 transition-all"
                      title={tx('ยืนยันว่าสอนแล้ว และแปลงเป็นคาบจริงทันที', 'Confirm taught and convert to lesson')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{tx('ยืนยันว่าสอนแล้ว', 'Confirm Taught')}</span>
                    </button>

                    <button
                      onClick={() => onOpenLessonModal(plan.id)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-colors"
                      title={tx('เปิดหน้าบันทึกเพื่อปรับแก้เนื้อหา ให้คะแนน หรือใส่การบ้าน', 'Edit details, homework or score')}
                    >
                      <Edit2 className="w-3.5 h-3.5 text-[#0B48A1]" strokeWidth={1.5} />
                      <span>{tx('ใส่การบ้าน / ปรับแก้', 'Edit / Homework')}</span>
                    </button>

                    <button
                      onClick={() => toggleSchedulePlanStatus(plan.id, 'cancelled')}
                      className="px-2.5 py-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-xl font-medium transition-colors cursor-pointer"
                      title={tx('นักเรียนลา หรือยกเลิกคาบนี้', 'Student absent or cancel')}
                    >
                      <XCircle className="w-3.5 h-3.5 inline mr-1" />
                      <span>{tx('นักเรียนลา/ยกเลิก', 'Cancel')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Pending Payment Verification Widget (Phase 3.3) */}
      {(() => {
        const pendingPayments = payments.filter((p) => p.status === 'pending_review');
        if (pendingPayments.length === 0) return null;
        return (
          <section className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0B48A1] text-white flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#001B48] flex items-center gap-2">
                    <span>รายการแจ้งโอนรอตรวจสอบ ({pendingPayments.length} รายการ)</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    ผู้ปกครองและนักเรียนแจ้งโอนผ่าน PromptPay สามารถตรวจสอบยอดและกดอนุมัติได้ทันที
                  </p>
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {pendingPayments.map((payment) => (
                <div
                  key={payment.id}
                  className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#001B48] text-sm">{payment.studentName}</span>
                      {payment.courseName && (
                        <span className="px-2 py-0.5 bg-blue-50 text-[#0B48A1] rounded-md font-semibold text-[11px]">
                          {payment.courseName}
                        </span>
                      )}
                      <span className="px-2 py-0.5 bg-[#FF7A00]/10 text-[#FF7A00] rounded-md font-bold font-mono tabular-nums">
                        ฿{payment.amount.toLocaleString()}
                      </span>
                      <span className="text-slate-500 font-mono text-[11px]">
                        โอนวันที่ {payment.transferDate} เวลา {payment.transferTime} น.
                      </span>
                      {payment.slipLast4Digits && (
                        <span className="text-slate-500 font-mono text-[11px]">
                          (อ้างอิง/ท้าย: {payment.slipLast4Digits})
                        </span>
                      )}
                    </div>
                    {payment.note && (
                      <p className="text-slate-600 text-xs">หมายเหตุ: {payment.note}</p>
                    )}
                    {payment.slipDriveUrl && (
                      <a
                        href={payment.slipDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0B48A1] hover:underline font-medium"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>เปิดดูลิงก์สลิป</span>
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => verifyPaymentRecord(payment.id, 'verified')}
                      className="px-3.5 py-1.5 bg-[#0B48A1] hover:bg-[#001B48] text-white rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ยืนยันยอดโอน</span>
                    </button>
                    <button
                      onClick={() => verifyPaymentRecord(payment.id, 'rejected')}
                      className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ปฏิเสธ/ตรวจสอบใหม่</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Quantitative Metric Strip - Crisp Tabular Numbers */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600">
              {tx('ชั่วโมงสอนสะสม', 'Teaching Hours')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-200/60 flex items-center justify-center">
              <Clock className="w-4 h-4 text-[#FF7A00]" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[#001B48] font-mono tabular-nums tracking-tight">
            <NumberTicker value={totalHoursNum} decimals={1} />
            <span className="text-xs font-normal text-slate-400 ml-1.5">{tx('ชม.', 'hrs')}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600">
              {tx('คาบที่บันทึกแล้ว', 'Recorded Sessions')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200/60 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-[#0B48A1]" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[#001B48] font-mono tabular-nums tracking-tight">
            <NumberTicker value={totalLessons} />
            <span className="text-xs font-normal text-slate-400 ml-1.5">{tx('คาบ', 'sessions')}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600">
              {tx('นักเรียนในระบบ', 'Active Students')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center">
              <Users className="w-4 h-4 text-emerald-600" strokeWidth={1.5} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-semibold text-[#001B48] font-mono tabular-nums tracking-tight">
            <NumberTicker value={activeCourseStudents.length} />
            <span className="text-xs font-normal text-slate-400 ml-1.5">{tx('คน', 'students')}</span>
          </div>
        </div>
      </section>

      {/* Student Roster - Clickable Cards, Direct Navigation without Duplicate Buttons */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {tx('นักเรียนและความคืบหน้า', 'Students & Progress')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {tx(`หลักสูตร ${activeSubject.name}`, `Course: ${activeSubject.name}`)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={showAllCoursesStudents}
              onClick={() => setShowAllCoursesStudents((value) => !value)}
              className="min-h-11 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B48A1]"
            >
              {showAllCoursesStudents ? tx('แสดงเฉพาะคอร์สนี้', 'Only this course') : tx('แสดงทุกคอร์ส', 'Show all courses')}
            </button>
            <button
              onClick={onNavigateToStudents}
              className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-bold text-[#001B48] hover:text-[#0B48A1] cursor-pointer"
            >
              <span>{tx('จัดการทั้งหมด', 'Manage All')}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {rosterStudents.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 text-xs text-slate-500">
            {showAllCoursesStudents
              ? tx('ยังไม่มีรายชื่อนักเรียนในระบบ', 'No students enrolled yet')
              : tx('ยังไม่มีนักเรียนในคอร์สนี้', 'No students enrolled in this course')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {rosterStudents.map((st) => {
              const studentEnrolledCourses = courses.filter((c) =>
                ((st.enrolledCourseIds || []).includes(c.id) || (st.enrolledCourseIds || []).includes(c.code)) &&
                (showAllCoursesStudents || c.id === activeSubject.id || c.code === activeSubject.code)
              );
              const stTotalSubtopics = studentEnrolledCourses.reduce(
                (acc, c) => acc + (c.topics || []).reduce((tAcc, t) => tAcc + (t.subtopics?.length || 0), 0),
                0
              );
              const stProgress = progressMap[st.id] || [];
              const enrolledSubtopicIdSet = new Set(
                studentEnrolledCourses.flatMap((c) => (c.topics || []).flatMap((t) => (t.subtopics || []).map((s) => s.id)))
              );
              const completedCount = stProgress.filter(
                (p) =>
                  enrolledSubtopicIdSet.has(p.subtopicId) &&
                  (p.status === 'completed' || p.status === 'mastered') &&
                  (p.studyCount || 0) > 0
              ).length;
              const percent =
                stTotalSubtopics > 0 ? Math.round((completedCount / stTotalSubtopics) * 100) : 0;
              const stLessons = lessons.filter(
                (l) => l.studentId === st.id || (l.studentIds && l.studentIds.includes(st.id))
              );
              const stHours = (
                stLessons.reduce((acc, l) => acc + (l.durationMinutes || 0), 0) / 60
              ).toFixed(1);

              return (
                <div
                  key={st.id}
                  onClick={onNavigateToStudents}
                  className="group bg-slate-50/60 hover:bg-blue-50/40 border border-slate-200/80 hover:border-blue-300 rounded-xl p-4 transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#001B48] text-white font-bold flex items-center justify-center text-xs shrink-0 group-hover:bg-[#FF7A00] transition-colors">
                          {st.nickname ? st.nickname.slice(0, 2) : 'ST'}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm group-hover:text-[#001B48] flex items-center gap-1">
                            {st.nickname}
                            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </h3>
                          <p className="text-[11px] text-slate-500">{st.fullName}</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md shrink-0">
                        {st.grade}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>{tx('ความคืบหน้า', 'Progress')}</span>
                        <span className="font-mono tabular-nums font-bold text-slate-800">
                          {completedCount}/{stTotalSubtopics} ({percent}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-[#001B48] h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                    <span>{stHours} {tx('ชม.', 'hrs')} • {stLessons.length} {tx('คาบ', 'lessons')}</span>
                    <span className="text-slate-400 truncate max-w-[120px] text-right">
                      {st.targetFaculty || st.targetExam || '-'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lesson History Feed - De-cluttered with Progressive Disclosure on Subtopics */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {tx('ประวัติการสอนล่าสุด', 'Recent Lesson Logs')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {tx('บันทึกการเรียนพร้อมลิงก์เอกสาร Google Drive', 'Teaching records with Drive sheets & notes')}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Filter by student */}
            <select
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs font-semibold rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF7A00]/40 min-h-[40px] cursor-pointer"
            >
              <option value="all">{tx('นักเรียนทุกคน', 'All Students')}</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.nickname}
                </option>
              ))}
            </select>

            {/* Search */}
            <div className="relative flex-1 sm:flex-none">
              <input
                type="text"
                placeholder={tx('ค้นหาบันทึก...', 'Search logs...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs rounded-xl pl-8 pr-3 py-2 text-slate-700 w-full sm:w-44 focus:outline-none focus:ring-2 focus:ring-[#FF7A00]/40 min-h-[40px]"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {filteredLessons.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
            <BookOpen className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">
              {tx('ไม่พบบันทึกการสอน', 'No lesson logs found')}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {tx('กดปุ่ม "เพิ่มคาบสอน" เพื่อเริ่มลงตารางหรือบันทึกคาบเรียน', 'Select "Add session" to schedule or log a lesson')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLessons.map((les) => {
              const student = students.find((s) => s.id === les.studentId);
              const durationHours = (les.durationMinutes / 60).toFixed(1);
              const isExpanded = !!expandedLessonIds[les.id];
              const subCount = (les.subtopicIds || []).length;

              return (
                <div
                  key={les.id}
                  className="py-3.5 sm:py-4 hover:bg-slate-50/70 rounded-xl px-2.5 sm:px-3 transition-colors space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#001B48] text-white font-bold flex items-center justify-center text-xs shrink-0">
                        {student?.nickname ? student.nickname.slice(0, 2) : 'ST'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm">
                            {student?.nickname || tx('นักเรียน', 'Student')}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-xs text-slate-600 font-mono flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {les.lessonDate}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-xs text-slate-600 font-mono">
                            {les.startTime}–{les.endTime} ({durationHours} {tx('ชม.', 'h')})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 self-end sm:self-auto">
                      <button
                        onClick={() => onEditLesson(les)}
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                        title={tx('แก้ไข', 'Edit')}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              tx('ยืนยันการลบบันทึกคาบเรียนนี้?', 'Delete this lesson log?')
                            )
                          ) {
                            deleteLesson(les.id);
                          }
                        }}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                        title={tx('ลบ', 'Delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Combined Lesson Notes & Teacher Feedback (100% Data Preserved) */}
                  {(() => {
                    const detail = (les.contentDetail || '').trim();
                    const note = (les.teacherNote || '').trim();
                    let displayText = detail;
                    if (note && note !== detail) {
                      displayText = detail ? `${detail}\n\n💬 โน้ตครู: ${note}` : note;
                    }
                    if (!displayText) return null;

                    return (
                      <div className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-100 whitespace-pre-line">
                        <MathText text={displayText} />
                      </div>
                    );
                  })()}

                  {/* Progressive Disclosure for Subtopics */}
                  {subCount > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleSubtopics(les.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#001B48] hover:text-[#0B48A1] bg-blue-50/70 border border-blue-200/70 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        >
                          <span>{tx(`เนื้อหาที่เรียน (${subCount} หัวข้อ)`, `Covered Topics (${subCount})`)}</span>
                          <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="flex flex-wrap gap-1.5 pt-1 animate-in fade-in duration-150">
                          {(les.subtopicIds || []).map((subId) => {
                            let subName = subId;
                            activeSubject?.topics?.forEach((t) => {
                              const found = (t.subtopics || []).find((s) => s.id === subId);
                              if (found) subName = found.name;
                            });
                            return (
                              <span
                                key={subId}
                                className="bg-amber-50 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md text-[11px] font-medium"
                              >
                                <MathText text={subName} />
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Links & Resources (Drive Sheet & Notes) */}
                  {(les.handwrittenSolutionUrl || les.googleDriveUrl) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {les.handwrittenSolutionUrl && (
                        <a
                          href={les.handwrittenSolutionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-all min-h-[36px]"
                        >
                          <span>✍️ {tx('เฉลยลายมือ', 'Handwritten Notes')}</span>
                          <ExternalLink className="w-3 h-3 text-amber-700" />
                        </a>
                      )}
                      {les.googleDriveUrl && (
                        <a
                          href={les.googleDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-all min-h-[36px]"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-emerald-700" />
                          <span>{tx('เอกสาร Google Drive', 'Drive Materials')}</span>
                          <ExternalLink className="w-3 h-3 text-emerald-700" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Homework info */}
                  {les.homework && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1 border-t border-slate-100">
                      <span className="flex items-center gap-1.5 text-blue-900 font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                        {tx('การบ้าน:', 'HW:')} {les.homework.title} (
                        {les.homework.status === 'submitted'
                          ? tx('ส่งแล้ว', 'Done')
                          : tx('รอส่ง', 'Pending')}
                        )
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
