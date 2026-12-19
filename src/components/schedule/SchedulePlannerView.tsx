import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSafePreviewText } from '../../lib/contentGuards';
import { useLanguage } from '../../context/LanguageContext';
import { NumberTicker } from '../ui/NumberTicker';
import { StudySchedulePlan } from '../../types';
import {
  Calendar,
  Clock,
  BookOpen,
  Plus,
  CheckCircle,
  Edit2,
  Trash2,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Users,
  FolderOpen,
  CalendarDays,
  LayoutGrid,
  CreditCard,
  CheckCircle2,
  Printer,
  PenTool,
  Info,
} from 'lucide-react';
import { PromptPayPaymentModal } from '../payment/PromptPayPaymentModal';
import { MathText } from '../ui/MathText';

interface SchedulePlannerViewProps {
  onOpenSessionModal?: (options?: {
    planId?: string;
    editPlan?: StudySchedulePlan;
    date?: string;
    sessionType?: 'completed' | 'upcoming';
  }) => void;
}

export const SchedulePlannerView: React.FC<SchedulePlannerViewProps> = ({
  onOpenSessionModal,
}) => {
  const {
    currentUserRole,
    currentUser,
    students,
    courses: allCourses,
    activeCourseId,
    schedulePlans,
    pendingSchedulePlans,
    deleteSchedulePlan,
    toggleSchedulePlanStatus,
    completeSchedulePlanAndLogLesson,
    lessons,
  } = useApp();

  const { tx } = useLanguage();

  const courses = currentUserRole === 'admin'
    ? allCourses
    : allCourses.filter(course => currentUser?.enrolledCourseIds?.includes(course.id));
  const [requestedCourseId, setFilterCourseId] = useState<string>(activeCourseId || 'all');
  const filterCourseId = currentUserRole === 'admin'
    ? requestedCourseId
    : courses.find(course => course.id === activeCourseId)?.id || courses[0]?.id;
  const [filterStudentId, setFilterStudentId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [filterPayment, setFilterPayment] = useState<'all' | 'pending' | 'slip_uploaded' | 'paid'>('all');

  // View Mode: Calendar Month Grid vs Card Timeline
  const [viewMode, setViewMode] = useState<'calendar' | 'cards'>('calendar');
  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  // Payment Modal State
  const [selectedPaymentPlan, setSelectedPaymentPlan] = useState<StudySchedulePlan | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Combine schedulePlans with any recorded lessons (Two-Way Sync Fallback & Completeness)
  const unifiedSchedulePlans = React.useMemo(() => {
    const plansMap = new Map<string, StudySchedulePlan>();
    schedulePlans.forEach((p) => {
      plansMap.set(p.id, p);
      if (p.lessonId) plansMap.set(p.lessonId, p);
    });

    const list = [...schedulePlans];

    lessons.forEach((les) => {
      const exists =
        (les.schedulePlanId && plansMap.has(les.schedulePlanId)) ||
        plansMap.has(les.id) ||
        list.some(
          (p) =>
            p.lessonId === les.id ||
            p.id === les.schedulePlanId ||
            (p.date === les.lessonDate &&
              p.studentId === les.studentId &&
              p.courseId === les.subjectId)
        );

      if (!exists) {
        const durationHours =
          les.durationMinutes > 0
            ? parseFloat((les.durationMinutes / 60).toFixed(1))
            : 2.0;
        list.push({
          id: les.schedulePlanId || `sch_les_${les.id}`,
          courseId: les.subjectId,
          studentId: les.studentId || 'all',
          title:
            formatSafePreviewText((les.contentDetail || '').split('\n')[0], 80) ||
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
          createdAt: les.createdAt,
        });
      }
    });

    // Deduplicate slots so that duplicate upcoming / completed pairs on the same date/time/course appear as a single unified card
    const slotMap = new Map<string, StudySchedulePlan>();
    list.forEach((p) => {
      if (currentUserRole === 'student' && (
        !currentUser?.enrolledCourseIds?.includes(p.courseId) ||
        (p.studentId !== 'all' && p.studentId !== currentUser.id && !p.studentIds?.includes(currentUser.id))
      )) return;
      const slotKey = `${p.date}_${p.startTime || '17:00'}_${p.courseId || ''}`;
      const existing = slotMap.get(slotKey);
      if (!existing) {
        slotMap.set(slotKey, p);
      } else {
        // Prefer completed item over upcoming item
        if (p.status === 'completed' && existing.status !== 'completed') {
          slotMap.set(slotKey, { ...existing, ...p });
        } else if (p.lessonId && !existing.lessonId) {
          slotMap.set(slotKey, { ...existing, ...p });
        }
      }
    });

    return Array.from(slotMap.values());
  }, [schedulePlans, lessons, currentUserRole, currentUser]);

  // Filter plans based on role and active filters
  const accessiblePlans = unifiedSchedulePlans.filter((plan) => {
    if (currentUserRole === 'admin') {
      // Teacher filter by student
      if (filterStudentId !== 'all') {
        const matches =
          plan.studentId === filterStudentId ||
          (plan.studentIds && plan.studentIds.includes(filterStudentId));
        if (!matches) return false;
      }
    }

    // Filter by course
    if (filterCourseId !== 'all' && plan.courseId !== filterCourseId) {
      return false;
    }

    return true;
  });

  const visiblePlans = accessiblePlans.filter((plan) => {
    // Filter by status
    if (filterStatus !== 'all' && plan.status !== filterStatus) {
      return false;
    }

    // Filter by payment status
    if (filterPayment !== 'all') {
      if (filterPayment === 'slip_uploaded' && plan.paymentStatus !== 'slip_uploaded') return false;
      if (filterPayment === 'paid' && plan.paymentStatus !== 'paid') return false;
      if (filterPayment === 'pending' && plan.paymentStatus !== 'pending' && plan.paymentStatus !== undefined) return false;
    }

    return true;
  }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Metrics
  const upcomingCount = visiblePlans.filter((p) => p.status === 'upcoming').length;
  const completedCount = visiblePlans.filter((p) => p.status === 'completed').length;
  const totalPlannedHours = visiblePlans
    .filter((p) => p.status === 'upcoming')
    .reduce((sum, p) => sum + (p.durationHours || 0), 0)
    .toFixed(1);

  const pendingSlipsCount = accessiblePlans.filter((p) => p.paymentStatus === 'slip_uploaded').length;
  const totalPaidAmount = accessiblePlans
    .filter((p) => p.paymentStatus === 'paid')
    .reduce((sum, p) => sum + (p.priceAmount || 0), 0);

  const handleOpenAdd = () => {
    onOpenSessionModal?.();
  };

  const handleOpenAddForDate = (dateStr: string) => {
    onOpenSessionModal?.({ date: dateStr });
  };

  const handleOpenEdit = (plan: StudySchedulePlan) => {
    onOpenSessionModal?.({ editPlan: plan });
  };

  const handleMarkAsCompletedAndLog = (plan: StudySchedulePlan) => {
    if (plan.status === 'completed') {
      toggleSchedulePlanStatus(plan.id, 'upcoming');
      setToastMessage('ปรับสถานะเป็นกำลังจะมาถึง');
      setTimeout(() => setToastMessage(null), 3000);
    } else {
      completeSchedulePlanAndLogLesson(plan.id);
      setToastMessage('✓ บันทึกคาบเรียนเข้าสู่ประวัติ & อัปเดตสารบัญเรียบร้อยแล้ว!');
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200 print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Printable Sheet Header (Visible only when printed or exported to PDF) */}
      <div className="hidden print:block mb-6 p-4 border-b-2 border-slate-800 text-center">
        <h1 className="text-2xl font-bold text-[#001B48] tracking-tight">
          MaxUp Academy · ตารางเรียนและแผนการสอน
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          ผู้สอน: อาจารย์แม็ก (ครูพี่แม็ก) · สถาบันกวดวิชา MaxUp
        </p>
        <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
          ข้อมูล ณ วันที่ {new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Header & Planning Overview */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4 print:border-none print:shadow-none print:p-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2.5 py-0.5 rounded-md mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-700" />
              <span>
                {currentUserRole === 'admin'
                  ? tx('ระบบจัดการตารางสอน', 'Schedule Management')
                  : tx('ตารางเรียนของคุณ', 'Your Study Schedule')}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {currentUserRole === 'admin'
                ? tx('ตารางเรียนและแผนการสอน', 'Lesson Schedule & Planning')
                : tx('ตารางเรียนล่วงหน้าและหัวข้อที่เตรียมสอน', 'Upcoming Schedule & Topics')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
              {currentUserRole === 'admin'
                ? tx(
                    'กำหนดวันเวลา เลือกหัวข้อในสารบัญ และกดบันทึกเป็นคาบเรียนจริงพร้อมอัปเดตความก้าวหน้าได้ในคลิกเดียว',
                    'Schedule sessions, assign syllabus topics, and convert completed slots into logged lessons in one click.'
                  )
                : tx(
                    'ตรวจสอบวันเวลาเรียนล่วงหน้า หัวข้อที่จะเรียน และเอกสารประกอบการสอน',
                    'Check upcoming study times, assigned syllabus topics, and attached worksheets.'
                  )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer transition-colors min-h-[40px]"
            >
              <Printer className="w-4 h-4 text-slate-600" strokeWidth={1.5} />
              <span>{tx('พิมพ์ตารางเรียน', 'Print')}</span>
            </button>
            {currentUserRole === 'admin' && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#FF7A00] hover:bg-[#F55D00] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors active:scale-[0.98] min-h-[40px]"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
                <span>{tx('เพิ่มคาบเรียน', 'Add session')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact Quantitative Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100 print:hidden">
          <div className="bg-[#F8FAFC] px-3.5 py-2.5 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 block">
              {tx('คาบตามแผน', 'Upcoming')}
            </span>
            <span className="text-lg font-semibold text-[#001B48] font-mono tabular-nums">
              <NumberTicker value={upcomingCount} /> {tx('คาบ', '')}
            </span>
          </div>
          <div className="bg-[#F8FAFC] px-3.5 py-2.5 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 block">
              {tx('ชั่วโมงตามแผน', 'Planned hours')}
            </span>
            <span className="text-lg font-semibold text-[#FF7A00] font-mono tabular-nums">
              <NumberTicker value={parseFloat(totalPlannedHours) || 0} decimals={1} /> {tx('ชม.', 'h')}
            </span>
          </div>
          <div className="bg-[#F8FAFC] px-3.5 py-2.5 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 block">
              {tx('สลิปรอตรวจ', 'Pending slips')}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-lg font-semibold font-mono tabular-nums ${
                  pendingSlipsCount > 0 ? 'text-red-600' : 'text-slate-700'
                }`}
              >
                <NumberTicker value={pendingSlipsCount} />
              </span>
              {pendingSlipsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[10px] font-semibold">
                  {tx('รอตรวจ', 'Review')}
                </span>
              )}
            </div>
          </div>
          <div className="bg-[#F8FAFC] px-3.5 py-2.5 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-500 block">
              {tx('ยอดชำระแล้ว', 'Verified paid')}
            </span>
            <span className="text-lg font-semibold text-emerald-700 font-mono tabular-nums">
              ฿{totalPaidAmount.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Pending Session Confirmations for Admin */}
        {currentUserRole === 'admin' && pendingSchedulePlans && pendingSchedulePlans.length > 0 && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 print:hidden">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-700 shrink-0" strokeWidth={1.5} />
                <h4 className="text-xs font-semibold text-[#001B48]">
                  {tx('คาบเรียนที่เลยเวลาแล้ว (รอคุณครูกดยืนยันว่าสอนแล้ว)', 'Sessions awaiting confirmation')} ({pendingSchedulePlans.length})
                </h4>
              </div>
            </div>
            <div className="divide-y divide-amber-200/60">
              {pendingSchedulePlans.map((plan) => {
                const targetStudents = students.filter(
                  (s) => (plan.studentIds && plan.studentIds.includes(s.id)) || plan.studentId === s.id
                );
                const studentNames = targetStudents.length > 0
                  ? targetStudents.map((s) => s.nickname).join(', ')
                  : tx('นักเรียนทุกคน', 'All Students');

                return (
                  <div key={plan.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#001B48]">{studentNames}</span>
                      <span className="text-slate-500 font-mono tabular-nums text-[11px] ml-2">
                        {plan.date} ({plan.startTime} - {plan.endTime})
                      </span>
                      {plan.plannedContentDescription && (
                        <span className="text-slate-600 ml-2">· {plan.plannedContentDescription}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleMarkAsCompletedAndLog(plan)}
                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer active:scale-95 transition-colors"
                      >
                        <CheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{tx('ยืนยันว่าสอนแล้ว', 'Confirm Taught')}</span>
                      </button>
                      <button
                        onClick={() => toggleSchedulePlanStatus(plan.id, 'cancelled')}
                        className="px-2 py-1 text-slate-500 hover:text-red-600 text-xs rounded-lg cursor-pointer"
                      >
                        {tx('นักเรียนลา/ยกเลิก', 'Cancel')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 text-xs print:hidden">
          {currentUserRole === 'student' && courses.length > 0 && (
            <strong className="px-3 py-2 text-blue-900">{courses.find(course => course.id === filterCourseId)?.name}</strong>
          )}
          {currentUserRole === 'admin' && courses.length > 1 && (
            <select
              value={filterCourseId}
              onChange={(e) => setFilterCourseId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B48A1]/30"
            >
              <option value="all">{tx('ทุกคอร์สเรียน', 'All Courses')}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {currentUserRole === 'admin' && students.length > 0 && (
            <select
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B48A1]/30"
            >
              <option value="all">{tx('นักเรียนทุกคน', 'All Students')}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nickname}
                </option>
              ))}
            </select>
          )}

          {/* Lesson Status Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {(['all', 'upcoming', 'completed'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  filterStatus === st
                    ? 'bg-white text-[#001B48] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {st === 'all'
                  ? tx('ทั้งหมด', 'All')
                  : st === 'upcoming'
                  ? tx('ตามแผน', 'Planned')
                  : tx('สอนแล้ว', 'Completed')}
              </button>
            ))}
          </div>

          {/* Payment Status Filter (only shown when payment records exist) */}
          {(pendingSlipsCount > 0 || totalPaidAmount > 0 || filterPayment !== 'all') && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(['all', 'slip_uploaded', 'paid', 'pending'] as const).map((ps) => (
                <button
                  key={ps}
                  onClick={() => setFilterPayment(ps)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                    filterPayment === ps
                      ? 'bg-white text-[#001B48] shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {ps === 'all' && <span>{tx('การเงินทั้งหมด', 'All Payments')}</span>}
                  {ps === 'slip_uploaded' && (
                    <>
                      <span>{tx('รอตรวจสลิป', 'Verifying')}</span>
                      {pendingSlipsCount > 0 && (
                        <span className="w-4 h-4 rounded-full bg-red-600 text-white text-[9px] flex items-center justify-center font-semibold">
                          {pendingSlipsCount}
                        </span>
                      )}
                    </>
                  )}
                  {ps === 'paid' && <span>{tx('ชำระแล้ว', 'Paid')}</span>}
                  {ps === 'pending' && <span>{tx('รอชำระ', 'Unpaid')}</span>}
                </button>
              ))}
            </div>
          )}

          {/* View Mode Toggle: Calendar Grid vs Card Timeline */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl ml-auto">
            <button
              onClick={() => setViewMode('calendar')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-[#001B48] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays
                className={`w-3.5 h-3.5 ${
                  viewMode === 'calendar' ? 'text-amber-400' : 'text-slate-500'
                }`}
                strokeWidth={1.5}
              />
              <span>{tx('ปฏิทิน', 'Calendar')}</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[#001B48] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid
                className={`w-3.5 h-3.5 ${
                  viewMode === 'cards' ? 'text-amber-400' : 'text-slate-500'
                }`}
                strokeWidth={1.5}
              />
              <span>{tx('การ์ด', 'Cards')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main View: Calendar Month Grid or Cards Timeline */}
      {viewMode === 'calendar' ? (
        <div className="space-y-4">
          {/* Calendar Month Container */}
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
            {/* Month Header & Controls */}
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const y = calendarDate.getFullYear();
                    const m = calendarDate.getMonth();
                    setCalendarDate(new Date(y, m - 1, 1));
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                  title="เดือนก่อนหน้า"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-sans flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-900" />
                  <span>
                    {[
                      'มกราคม',
                      'กุมภาพันธ์',
                      'มีนาคม',
                      'เมษายน',
                      'พฤษภาคม',
                      'มิถุนายน',
                      'กรกฎาคม',
                      'สิงหาคม',
                      'กันยายน',
                      'ตุลาคม',
                      'พฤศจิกายน',
                      'ธันวาคม',
                    ][calendarDate.getMonth()]}{' '}
                    {calendarDate.getFullYear() + 543}
                  </span>
                </h2>

                <button
                  onClick={() => {
                    const y = calendarDate.getFullYear();
                    const m = calendarDate.getMonth();
                    setCalendarDate(new Date(y, m + 1, 1));
                  }}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                  title="เดือนถัดไป"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setCalendarDate(new Date())}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-900 transition-colors cursor-pointer ml-1"
                >
                  วันนี้
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                  <span>คาบตามแผน</span>
                </span>
                <span className="flex items-center gap-1.5 ml-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  <span>สอนแล้ว</span>
                </span>
                {currentUserRole === 'admin' && (
                  <button
                    onClick={handleOpenAdd}
                    className="ml-3 px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ เพิ่มคาบเรียน</span>
                  </button>
                )}
              </div>
            </div>

            {/* Days of Week Header */}
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/60 text-center text-xs font-bold text-slate-600 py-2">
              <span className="text-red-600">อา.</span>
              <span>จ.</span>
              <span>อ.</span>
              <span>พ.</span>
              <span>พฤ.</span>
              <span>ศ.</span>
              <span className="text-blue-700">ส.</span>
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {(() => {
                const year = calendarDate.getFullYear();
                const month = calendarDate.getMonth();
                const firstDayIdx = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const daysInPrevMonth = new Date(year, month, 0).getDate();

                const todayStr = new Date().toISOString().split('T')[0];

                const cells = [];

                // 1. Previous Month Leading Days
                for (let i = firstDayIdx - 1; i >= 0; i--) {
                  const dayNum = daysInPrevMonth - i;
                  cells.push(
                    <div
                      key={`prev-${dayNum}`}
                      className="min-h-[105px] p-1.5 sm:p-2 bg-slate-50/30 text-slate-300 select-none text-[11px]"
                    >
                      <span className="font-medium">{dayNum}</span>
                    </div>
                  );
                }

                // 2. Current Month Days
                for (let day = 1; day <= daysInMonth; day++) {
                  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayPlans = visiblePlans.filter((p) => p.date === dateStr);
                  const isToday = todayStr === dateStr;
                  const isSelected = selectedCalendarDate === dateStr;

                  cells.push(
                    <div
                      key={dateStr}
                      onClick={() => setSelectedCalendarDate(dateStr)}
                      className={`min-h-[105px] p-1.5 sm:p-2 transition-all flex flex-col justify-between cursor-pointer group relative ${
                        isSelected
                          ? 'bg-amber-50/40 ring-2 ring-amber-400 z-10'
                          : isToday
                          ? 'bg-blue-50/30'
                          : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Day Number Header */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            isToday
                              ? 'bg-blue-900 text-white shadow-2xs'
                              : isSelected
                              ? 'bg-amber-500 text-white'
                              : 'text-slate-700'
                          }`}
                        >
                          {day}
                        </span>

                        {currentUserRole === 'admin' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenAddForDate(dateStr);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-blue-900 hover:bg-blue-50 rounded transition-all cursor-pointer text-[10px] flex items-center gap-0.5"
                            title={`เพิ่มคาบเรียนวันที่ ${day}`}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {/* Day Lesson Slots Chips */}
                      <div className="space-y-1 my-1 flex-1">
                        {dayPlans.map((plan) => {
                          const isDone = plan.status === 'completed';
                          const course = courses.find((c) => c.id === plan.courseId);
                          const student = students.find((s) => s.id === plan.studentId);

                          return (
                            <div
                              key={plan.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCalendarDate(dateStr);
                                if (currentUserRole === 'admin') {
                                  handleOpenEdit(plan);
                                }
                              }}
                              className={`p-1.5 rounded-lg text-[10px] leading-tight border transition-all truncate cursor-pointer shadow-2xs ${
                                isDone
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                                  : 'bg-blue-50 border-blue-200/80 text-blue-950 hover:bg-blue-100'
                              }`}
                              title={`${plan.title} (${plan.startTime}-${plan.endTime})\n${plan.plannedContentDescription || ''}`}
                            >
                              <div className="flex items-center gap-1 font-bold">
                                <span className="shrink-0">{plan.startTime}</span>
                                <span className="truncate">{plan.title}</span>
                              </div>
                              <div className="text-[9px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                                {course && <span className="text-slate-700 font-semibold">{course.code}</span>}
                                <span>·</span>
                                <span>
  {plan.studentIds && plan.studentIds.length > 1
    ? `${plan.studentIds.map((id) => students.find((s) => s.id === id)?.nickname || 'นร.').join(', ')} (${plan.studentIds.length} คน)`
    : plan.studentId === 'all'
    ? 'ทุกคน'
    : student?.nickname || 'นร.'}
</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Bottom indicator if multiple slots */}
                      {dayPlans.length > 0 && (
                        <div className="text-[9px] text-slate-400 font-medium text-right">
                          {dayPlans.length} คาบ
                        </div>
                      )}
                    </div>
                  );
                }

                // 3. Next Month Trailing Days
                const totalRendered = cells.length;
                const trailingCount = totalRendered % 7 === 0 ? 0 : 7 - (totalRendered % 7);
                for (let d = 1; d <= trailingCount; d++) {
                  cells.push(
                    <div
                      key={`next-${d}`}
                      className="min-h-[105px] p-1.5 sm:p-2 bg-slate-50/30 text-slate-300 select-none text-[11px]"
                    >
                      <span className="font-medium">{d}</span>
                    </div>
                  );
                }

                return cells;
              })()}
            </div>
          </div>

          {/* Selected Date or Upcoming Focus Inspector Panel */}
          {(() => {
            const activeInspectDate =
              selectedCalendarDate ||
              visiblePlans.find((p) => p.status === 'upcoming')?.date ||
              new Date().toISOString().split('T')[0];

            const inspectPlans = visiblePlans.filter((p) => p.date === activeInspectDate);

            return (
              <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-blue-50 text-blue-900 border border-blue-200">
                      <CalendarDays className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        คาบเรียนประจำวันที่{' '}
                        {new Date(activeInspectDate).toLocaleDateString('th-TH', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {inspectPlans.length > 0
                          ? `พบ ${inspectPlans.length} คาบเรียนที่วางแผนไว้ในวันนี้`
                          : 'ไม่มีคาบเรียนที่กำหนดไว้ในวันนี้'}
                      </p>
                    </div>
                  </div>

                  {currentUserRole === 'admin' && (
                    <button
                      onClick={() => handleOpenAddForDate(activeInspectDate)}
                      className="px-3.5 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer flex items-center gap-1.5 shrink-0 self-start sm:self-center"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-300" />
                      <span>+ เพิ่มคาบเรียนวันนี้</span>
                    </button>
                  )}
                </div>

                {inspectPlans.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-[#F8FAFC]">
                    <Calendar className="w-6 h-6 text-slate-400 mx-auto mb-1.5" strokeWidth={1.5} />
                    <p className="text-xs text-slate-500">
                      ไม่มีคาบเรียนในวันที่เลือก สามารถคลิกวันที่อื่นๆ บนปฏิทินเพื่อดูแผนการสอน
                    </p>
                    {currentUserRole === 'admin' && (
                      <button
                        onClick={() => handleOpenAddForDate(activeInspectDate)}
                        className="mt-3 px-3 py-1.5 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                      >
                        + กำหนดคาบเรียนในวันนี้
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {inspectPlans.map((plan) => {
                      const course = courses.find((c) => c.id === plan.courseId);
                      const student = students.find((s) => s.id === plan.studentId);
                      const isCompleted = plan.status === 'completed';

                      return (
                        <div
                          key={plan.id}
                          className={`bg-white border rounded-2xl p-4 shadow-2xs space-y-3 transition-colors relative ${
                            isCompleted ? 'border-emerald-200 bg-emerald-50/10' : 'border-slate-200/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200/60 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-blue-700" />
                                {plan.startTime} - {plan.endTime} ({plan.durationHours} ชม.)
                              </span>
                              {course && (
                                <span className="text-slate-700 font-semibold bg-white border border-slate-200 px-2 py-0.5 rounded-lg text-xs">
                                  {course.name}
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                                isCompleted
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {isCompleted ? 'สอนแล้ว' : 'ตามแผน'}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-sm font-bold text-slate-900">
                              <MathText text={plan.title} />
                            </h4>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                              <Users className="w-3 h-3 text-slate-400" />
                              <span>
  {plan.studentIds && plan.studentIds.length > 1
    ? `กลุ่มเรียน: ${plan.studentIds.map((id) => students.find((s) => s.id === id)?.nickname || 'นร.').join(', ')} (${plan.studentIds.length} คน)`
    : plan.studentId === 'all'
    ? 'นักเรียนทุกคนในคอร์ส'
    : student?.nickname || 'นร.'}
</span>
                            </div>
                          </div>

                          {/* Planned Syllabus Content */}
                          {plan.plannedContentDescription && (
                            <div className="bg-white border border-amber-200/80 rounded-xl p-2.5 text-xs space-y-1">
                              <div className="text-[11px] font-bold text-blue-900 flex items-center gap-1">
                                <BookOpen className="w-3 h-3 text-blue-800" />
                                <span>หัวข้อ Syllabus ที่จะเรียน:</span>
                              </div>
                              <p className="text-slate-700 leading-relaxed font-medium">
                                <MathText text={plan.plannedContentDescription} />
                              </p>
                            </div>
                          )}

                          {/* Preparation Note */}
                          {plan.preparationNote && (
                            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200/60 rounded-xl p-2 flex items-start gap-1.5">
                              <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.5} />
                              <div>
                                <span className="font-semibold block text-[10px]">เตรียมตัวก่อนเรียน:</span>
                                <span>{plan.preparationNote}</span>
                              </div>
                            </div>
                          )}

                          {/* Google Drive Link */}
                          {plan.googleDriveUrl && (
                            <div>
                              <a
                                href={plan.googleDriveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                              >
                                <FolderOpen className="w-3 h-3 text-emerald-600" />
                                <span>เปิดเอกสารใน Google Drive</span>
                                <ExternalLink className="w-2.5 h-2.5 text-emerald-500 ml-0.5" />
                              </a>
                            </div>
                          )}

                          {/* Payment & PromptPay Strip */}
                          {plan.priceAmount !== undefined && plan.priceAmount > 0 && (
                            <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <CreditCard className="w-4 h-4 text-[#0B48A1] shrink-0" strokeWidth={1.5} />
                                <span className="font-semibold text-[#001B48] font-mono tabular-nums">
                                  ฿{plan.priceAmount.toLocaleString()}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                                    plan.paymentStatus === 'paid'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : plan.paymentStatus === 'slip_uploaded'
                                      ? 'bg-blue-100 text-[#0B48A1] border border-blue-200'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {plan.paymentStatus === 'paid'
                                    ? 'ชำระแล้ว'
                                    : plan.paymentStatus === 'slip_uploaded'
                                    ? 'แนบสลิปแล้ว (รอตรวจ)'
                                    : 'รอชำระเงิน'}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedPaymentPlan(plan);
                                  setIsPaymentModalOpen(true);
                                }}
                                className="px-2.5 py-1 text-[11px] font-semibold text-[#0B48A1] hover:text-white bg-white hover:bg-[#0B48A1] border border-blue-200 rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1 print:hidden"
                              >
                                {currentUserRole === 'admin' && plan.paymentStatus === 'slip_uploaded' ? (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 inline-block" />
                                    <span>ตรวจสลิป &amp; ยืนยัน</span>
                                  </>
                                ) : currentUserRole === 'admin' ? (
                                  <span>ตรวจสลิป / จัดการเงิน</span>
                                ) : (
                                  <span>สแกนจ่าย / แนบสลิป</span>
                                )}
                              </button>
                            </div>
                          )}

                          {/* Teacher Action Controls */}
                          {currentUserRole === 'admin' && (
                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs print:hidden">
                              {isCompleted ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-1 rounded-lg border border-emerald-300 shadow-2xs">
                                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>✓ บันทึกคาบ & สารบัญแล้ว</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAsCompletedAndLog(plan)}
                                    className="text-[10px] text-slate-500 hover:text-slate-800 underline cursor-pointer"
                                  >
                                    (เปลี่ยนสถานะ)
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleMarkAsCompletedAndLog(plan)}
                                  className="flex items-center gap-1.5 font-bold px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-xs text-white bg-emerald-700 hover:bg-emerald-800 shadow-xs"
                                  title="คลิกเพื่อบันทึกเป็นคาบเรียนจริง และอัปเดตสารบัญให้น้องทันที"
                                >
                                  <CheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>บันทึกเป็นคาบเรียนจริง &amp; อัปเดตสารบัญ</span>
                                </button>
                              )}

                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleOpenEdit(plan)}
                                  className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                  title="แก้ไขแผนตารางเรียน"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => deleteSchedulePlan(plan.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  title="ลบคาบเรียนนี้"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      ) : (
        /* View Mode: Card Timeline List */
        visiblePlans.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0B48A1] flex items-center justify-center mx-auto">
              <Calendar className="w-6 h-6" strokeWidth={1.5} />
            </div>
            <h3 className="text-base font-bold text-slate-800">ยังไม่มีตารางเรียนล่วงหน้า</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {currentUserRole === 'admin'
                ? 'คุณครู Max สามารถกดปุ่ม "เพิ่มตารางเรียนล่วงหน้า" เพื่อกำหนดวันที่ เวลา และหัวข้อใน Syllabus ที่จะสอนได้ทันที'
                : 'ยังไม่มีกำหนดการเรียนล่วงหน้า คุณครู Max จะอัปเดตตารางให้ทราบเร็วๆ นี้ครับ'}
            </p>
            {currentUserRole === 'admin' && (
              <button
                onClick={handleOpenAdd}
                className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                + วางแผนคาบเรียนแรก
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visiblePlans.map((plan) => {
              const course = courses.find((c) => c.id === plan.courseId);
              const student = students.find((s) => s.id === plan.studentId);
              const isCompleted = plan.status === 'completed';

              return (
                <div
                  key={plan.id}
                  className={`bg-white border rounded-2xl p-5 shadow-2xs space-y-3 transition-colors hover:border-blue-300 relative ${
                    isCompleted ? 'border-emerald-200 bg-emerald-50/10' : 'border-slate-200/80'
                  }`}
                >
                  {/* Card Top: Date & Status Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200/60 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-700" />
                        {new Date(plan.date).toLocaleDateString('th-TH', {
                          weekday: 'short',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200/60 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-700" />
                        {plan.startTime} - {plan.endTime} ({plan.durationHours} ชม.)
                      </span>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isCompleted ? 'สอนแล้ว' : 'ตามแผน'}
                    </span>
                  </div>

                  {/* Title & Student/Course Tags */}
                  <div>
                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      <MathText text={plan.title} />
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                      {course && (
                        <span className="text-slate-700 font-semibold bg-slate-100 px-2 py-0.5 rounded">
                          {course.name}
                        </span>
                      )}
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3 text-slate-400" />
                        {plan.studentId === 'all' ? 'นักเรียนทุกคนในคอร์ส' : student?.nickname || 'นักเรียนเฉพาะคน'}
                      </span>
                    </div>
                  </div>

                  {/* Planned Syllabus Content Badge */}
                  {plan.plannedContentDescription && (
                    <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-3 text-xs space-y-1">
                      <div className="text-[11px] font-semibold text-[#0B48A1] flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5 text-[#0B48A1]" strokeWidth={1.5} />
                        <span>เนื้อหาที่จะเรียนในคาบนี้ (ตาม Syllabus):</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed font-medium">
                        <MathText text={plan.plannedContentDescription} />
                      </p>
                    </div>
                  )}

                  {/* Preparation Note */}
                  {plan.preparationNote && (
                    <div className="text-xs text-amber-800 bg-amber-50/80 border border-amber-200/50 rounded-xl p-2.5 flex items-start gap-2">
                      <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" strokeWidth={1.5} />
                      <div>
                        <span className="font-semibold block text-[11px] text-amber-900">
                          ข้อความเตรียมตัวก่อนเรียน:
                        </span>
                        <span>{plan.preparationNote}</span>
                      </div>
                    </div>
                  )}

                  {/* Google Drive Link if provided */}
                  {plan.googleDriveUrl && (
                    <div className="pt-1">
                      <a
                        href={plan.googleDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-emerald-600" />
                        <span>เปิดเอกสารเรียนใน Google Drive</span>
                        <ExternalLink className="w-3 h-3 text-emerald-500 ml-0.5" />
                      </a>
                    </div>
                  )}

                  {/* Payment & PromptPay Strip */}
                  {plan.priceAmount !== undefined && plan.priceAmount > 0 && (
                    <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <CreditCard className="w-4 h-4 text-[#0B48A1] shrink-0" strokeWidth={1.5} />
                        <span className="font-semibold text-[#001B48] font-mono tabular-nums">
                          ฿{plan.priceAmount.toLocaleString()}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                            plan.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : plan.paymentStatus === 'slip_uploaded'
                              ? 'bg-blue-100 text-[#0B48A1] border border-blue-200'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {plan.paymentStatus === 'paid'
                            ? 'ชำระแล้ว'
                            : plan.paymentStatus === 'slip_uploaded'
                            ? 'แนบสลิปแล้ว (รอตรวจ)'
                            : 'รอชำระเงิน'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPaymentPlan(plan);
                          setIsPaymentModalOpen(true);
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#0B48A1] hover:text-white bg-white hover:bg-[#0B48A1] border border-blue-200 rounded-lg transition-colors cursor-pointer shrink-0 flex items-center gap-1 print:hidden"
                      >
                        {currentUserRole === 'admin' && plan.paymentStatus === 'slip_uploaded' ? (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600 inline-block" />
                            <span>ตรวจสลิป &amp; ยืนยัน</span>
                          </>
                        ) : currentUserRole === 'admin' ? (
                          <span>ตรวจสลิป / จัดการเงิน</span>
                        ) : (
                          <span>สแกนจ่าย / แนบสลิป</span>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Teacher Actions */}
                  {currentUserRole === 'admin' && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs print:hidden">
                      {isCompleted ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.5} />
                            <span>บันทึกคาบ &amp; สารบัญแล้ว</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleMarkAsCompletedAndLog(plan)}
                            className="text-[10px] text-slate-500 hover:text-slate-800 underline cursor-pointer"
                          >
                            (เปลี่ยนสถานะ)
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarkAsCompletedAndLog(plan)}
                          className="flex items-center gap-1.5 font-semibold px-3 py-1.5 rounded-xl transition-colors cursor-pointer text-xs text-white bg-emerald-600 hover:bg-emerald-700"
                          title="คลิกเพื่อบันทึกเป็นคาบเรียนจริง และอัปเดตสารบัญให้น้องทันที"
                        >
                          <CheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>บันทึกเป็นคาบเรียนจริง &amp; อัปเดตสารบัญ</span>
                        </button>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(plan)}
                          className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="แก้ไขแผนตารางเรียน"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteSchedulePlan(plan.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="ลบคาบเรียนนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {/* PromptPay & Slip Upload / Verification Modal */}
      {isPaymentModalOpen && selectedPaymentPlan && (
        <PromptPayPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setSelectedPaymentPlan(null);
          }}
          plan={selectedPaymentPlan}
        />
      )}
    </div>
  );
};
