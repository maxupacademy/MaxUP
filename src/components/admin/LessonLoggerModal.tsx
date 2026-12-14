import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { Lesson, Homework } from '../../types';
import { StudentGroupSelector } from '../common/StudentGroupSelector';
import { HierarchicalTopicSelector } from '../common/HierarchicalTopicSelector';
import { parseGoogleDriveLink, formatSafePreviewText } from '../../lib/contentGuards';
import {
  X,
  Clock,
  Calendar,
  BookOpen,
  Check,
  FolderOpen,
  UserPlus,
  Plus,
  AlertCircle,
  FileText,
  Users,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { MathText } from '../ui/MathText';

interface LessonLoggerModalProps {
  isOpen: boolean;
  onClose: () => void;
  editLesson?: Lesson | null;
  initialPlanId?: string | null;
  initialSessionType?: 'completed' | 'upcoming';
}

export const LessonLoggerModal: React.FC<LessonLoggerModalProps> = ({
  isOpen,
  onClose,
  editLesson,
  initialPlanId,
  initialSessionType,
}) => {
  const {
    students,
    courses,
    subjects,
    activeSubjectId,
    addLesson,
    updateLesson,
    addStudent,
    addCourse,
    schedulePlans,
    toggleSchedulePlanStatus,
    addSchedulePlan,
    addLessonsBatch,
  } = useApp();
  const { tx } = useLanguage();

  const [sessionType, setSessionType] = useState<'completed' | 'upcoming'>('completed');
  const [studentId, setStudentId] = useState<string>('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>(undefined);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [lessonDate, setLessonDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState<string>('17:00');
  const [endTime, setEndTime] = useState<string>('19:00');
  const [selectedSubtopicIds, setSelectedSubtopicIds] = useState<string[]>([]);
  const [contentDetail, setContentDetail] = useState<string>('');
  const [score, setScore] = useState<number>(5);
  const [scoreScale, setScoreScale] = useState<'1-5' | '0-100'>('1-5');
  const [teacherNote, setTeacherNote] = useState<string>('');
  const [googleDriveUrl, setGoogleDriveUrl] = useState<string>('');
  const [handwrittenSolutionUrl, setHandwrittenSolutionUrl] = useState<string>('');
  const [mobileStep, setMobileStep] = useState<1 | 2>(1);
  const [hasHomework, setHasHomework] = useState<boolean>(false);
  const [hwTitle, setHwTitle] = useState<string>('');
  const [hwDescription, setHwDescription] = useState<string>('');
  const [hwDueDate, setHwDueDate] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedSchedulePlanId, setSelectedSchedulePlanId] = useState<string>('');

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSelectSchedulePlan = (planId: string) => {
    setSelectedSchedulePlanId(planId);
    if (!planId) return;
    const plan = schedulePlans.find((p) => p.id === planId);
    if (!plan) return;

    if (plan.studentIds && plan.studentIds.length > 0) {
      setSelectedStudentIds(plan.studentIds);
      setStudentId(plan.studentIds[0]);
    } else if (plan.studentId && plan.studentId !== 'all') {
      setSelectedStudentIds([plan.studentId]);
      setStudentId(plan.studentId);
    } else if (students.length > 0 && selectedStudentIds.length === 0) {
      setSelectedStudentIds([students[0].id]);
      setStudentId(students[0].id);
    }
    if (plan.courseId) {
      setSelectedSubjectId(plan.courseId);
    }
    if (plan.date) {
      setLessonDate(plan.date);
    }
    if (plan.startTime) {
      setStartTime(plan.startTime);
    }
    if (plan.endTime) {
      setEndTime(plan.endTime);
    }
    if (plan.plannedSubtopicIds && plan.plannedSubtopicIds.length > 0) {
      setSelectedSubtopicIds(plan.plannedSubtopicIds);
    }
    if (plan.plannedContentDescription || plan.title) {
      setContentDetail(plan.plannedContentDescription || plan.title);
    }
    if (plan.googleDriveUrl) {
      setGoogleDriveUrl(plan.googleDriveUrl);
    }
  };

  // Quick inline add student state if students list is empty
  const [showQuickAddStudent, setShowQuickAddStudent] = useState(false);
  const [quickStudentNickname, setQuickStudentNickname] = useState('');
  const [quickStudentFullName, setQuickStudentFullName] = useState('');

  // Quick inline add course state if courses list is empty
  const [showQuickAddCourse, setShowQuickAddCourse] = useState(false);
  const [quickCourseName, setQuickCourseName] = useState('');

  // Synchronize initial selections
  useEffect(() => {
    if (isOpen) {
      if (editLesson) {
        setSessionType('completed');
        setStudentId(editLesson.studentId);
        setSelectedStudentIds(editLesson.studentIds && editLesson.studentIds.length > 0 ? editLesson.studentIds : [editLesson.studentId]);
        setSelectedGroupId(editLesson.groupId);
        setSelectedSubjectId(editLesson.subjectId);
        setLessonDate(editLesson.lessonDate);
        setStartTime(editLesson.startTime);
        setEndTime(editLesson.endTime);
        setSelectedSubtopicIds(editLesson.subtopicIds || []);
        // Safely merge existing notes without deleting or losing any content
        const existingDetail = (editLesson.contentDetail || '').trim();
        const existingNote = (editLesson.teacherNote || '').trim();
        let combinedText = existingDetail;
        if (existingNote && existingNote !== existingDetail) {
          combinedText = existingDetail ? `${existingDetail}\n\n${existingNote}` : existingNote;
        }
        setContentDetail(combinedText);
        setScore(editLesson.score);
        setScoreScale(editLesson.scoreScale);
        setTeacherNote(combinedText);
        setGoogleDriveUrl(editLesson.googleDriveUrl || '');
        setHandwrittenSolutionUrl(editLesson.handwrittenSolutionUrl || '');
        if (editLesson.homework) {
          setHasHomework(true);
          setHwTitle(editLesson.homework.title);
          setHwDescription(editLesson.homework.description);
          setHwDueDate(editLesson.homework.dueDate);
        } else {
          setHasHomework(false);
        }
      } else if (initialPlanId) {
        setSessionType(initialSessionType || 'completed');
        handleSelectSchedulePlan(initialPlanId);
      } else {
        // Default new session (Unified Smart Schedule & Log)
        if (students.length > 0 && (!selectedStudentIds || selectedStudentIds.length === 0)) {
          setStudentId(students[0].id);
          setSelectedStudentIds([students[0].id]);
        }
        const defaultCourseId = activeSubjectId || courses[0]?.id || '';
        setSelectedSubjectId(defaultCourseId);
        const todayStr = new Date().toISOString().split('T')[0];
        setLessonDate(todayStr);
        setStartTime('17:00');
        setEndTime('19:00');
        setSelectedSubtopicIds([]);
        setContentDetail('');
        setScore(5);
        setScoreScale('1-5');
        setTeacherNote('');
        setGoogleDriveUrl('');
        setHandwrittenSolutionUrl('');
        setHasHomework(false);
        setHwTitle('');
        setHwDescription('');
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 5);
        setHwDueDate(nextWeek.toISOString().split('T')[0]);

        if (initialSessionType) {
          setSessionType(initialSessionType);
        } else {
          try {
            const planTime = new Date(`${todayStr}T17:00:00`);
            setSessionType(planTime.getTime() > Date.now() ? 'upcoming' : 'completed');
          } catch {
            setSessionType('completed');
          }
        }
      }
      setErrorMessage('');
      setMobileStep(1);
    }
  }, [isOpen, editLesson, initialPlanId, initialSessionType, students, courses, activeSubjectId]);

  if (!isOpen) return null;

  const currentCourse =
    courses.find((c) => c.id === selectedSubjectId) ||
    courses[0] || {
      id: 'default',
      name: 'คอร์สเรียนทั่วไป',
      code: 'GEN',
      description: '',
      topics: [],
    };

  // Calculate duration in minutes automatically
  const calculateDuration = (start: string, end: string): number => {
    try {
      const [sh, sm] = start.split(':').map(Number);
      const [eh, em] = end.split(':').map(Number);
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;
      return endMin > startMin ? endMin - startMin : 120;
    } catch {
      return 120;
    }
  };

  const durationMinutes = calculateDuration(startTime, endTime);
  const durationHours = (durationMinutes / 60).toFixed(1);

  const handleQuickCreateStudent = () => {
    if (!quickStudentNickname.trim()) return;
    const newId = `std_${Date.now()}`;
    const newStd = {
      id: newId,
      role: 'student' as const,
      fullName: quickStudentFullName.trim() || quickStudentNickname.trim(),
      nickname: quickStudentNickname.trim(),
      username: quickStudentNickname.trim().toLowerCase(),
      password: '1234',
      enrolledCourseIds: [selectedSubjectId || courses[0]?.id || ''],
      isActive: true,
      createdAt: new Date().toISOString().split('T')[0],
    };
    addStudent(newStd);
    setStudentId(newId);
    setSelectedStudentIds([newId]);
    setShowQuickAddStudent(false);
    setQuickStudentNickname('');
    setQuickStudentFullName('');
    setErrorMessage('');
  };

  const handleQuickCreateCourse = () => {
    if (!quickCourseName.trim()) return;
    addCourse(quickCourseName.trim(), 'CRS', 'คอร์สเรียน');
    setShowQuickAddCourse(false);
    setQuickCourseName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    // Ensure students are selected
    let targetStudentIds = selectedStudentIds;
    if (targetStudentIds.length === 0) {
      if (studentId) {
        targetStudentIds = [studentId];
      } else if (students.length > 0) {
        targetStudentIds = [students[0].id];
      } else {
        setErrorMessage('กรุณาเลือกหรือเพิ่มนักเรียนในระบบก่อนบันทึก');
        return;
      }
    }
    const finalStudentId = targetStudentIds[0];

    if (!contentDetail.trim()) {
      setErrorMessage('กรุณากรอกรายละเอียดเนื้อหาที่เรียนในคาบนี้');
      return;
    }

    const finalCourseId = selectedSubjectId || courses[0]?.id || 'general';

    let homeworkData: Homework | undefined = undefined;
    if (hasHomework && hwTitle.trim()) {
      homeworkData = {
        id: editLesson?.homework?.id || `hw_${Date.now()}`,
        lessonId: editLesson?.id || '',
        courseId: finalCourseId,
        studentId: finalStudentId,
        title: hwTitle.trim(),
        description: hwDescription.trim(),
        dueDate: hwDueDate || new Date().toISOString().split('T')[0],
        status: editLesson?.homework?.status || 'pending',
      };
    }

    const finalNote = contentDetail.trim();

    if (sessionType === 'upcoming' && !editLesson) {
      const durationHours = durationMinutes > 0 ? parseFloat((durationMinutes / 60).toFixed(1)) : 2.0;
      addSchedulePlan({
        courseId: finalCourseId,
        studentId: finalStudentId,
        studentIds: targetStudentIds,
        groupId: selectedGroupId,
        title: formatSafePreviewText(finalNote.split('\n')[0], 50) || `คาบเรียน ${lessonDate}`,
        date: lessonDate,
        startTime,
        endTime,
        durationHours,
        plannedSubtopicIds: selectedSubtopicIds,
        plannedContentDescription: finalNote,
        googleDriveUrl: googleDriveUrl.trim() || undefined,
        status: 'upcoming',
      });
    } else if (editLesson) {
      updateLesson({
        ...editLesson,
        studentId: finalStudentId,
        studentIds: targetStudentIds,
        groupId: selectedGroupId || editLesson.groupId,
        subjectId: finalCourseId,
        lessonDate,
        startTime,
        endTime,
        durationMinutes,
        subtopicIds: selectedSubtopicIds,
        contentDetail: finalNote,
        score,
        scoreScale,
        teacherNote: finalNote,
        googleDriveUrl: googleDriveUrl.trim() || undefined,
        handwrittenSolutionUrl: handwrittenSolutionUrl.trim() || undefined,
        homework: homeworkData,
      });
    } else if (targetStudentIds.length > 1) {
      // Batch log for multiple students
      addLessonsBatch(targetStudentIds, {
        subjectId: finalCourseId,
        lessonDate,
        startTime,
        endTime,
        durationMinutes,
        subtopicIds: selectedSubtopicIds,
        contentDetail: finalNote,
        score,
        scoreScale,
        teacherNote: finalNote,
        googleDriveUrl: googleDriveUrl.trim() || undefined,
        handwrittenSolutionUrl: handwrittenSolutionUrl.trim() || undefined,
        homework: homeworkData,
        groupId: selectedGroupId,
        schedulePlanId: selectedSchedulePlanId || undefined,
      });
    } else {
      addLesson({
        studentId: finalStudentId,
        studentIds: targetStudentIds,
        groupId: selectedGroupId,
        subjectId: finalCourseId,
        lessonDate,
        startTime,
        endTime,
        durationMinutes,
        subtopicIds: selectedSubtopicIds,
        contentDetail: finalNote,
        score,
        scoreScale,
        teacherNote: finalNote,
        googleDriveUrl: googleDriveUrl.trim() || undefined,
        handwrittenSolutionUrl: handwrittenSolutionUrl.trim() || undefined,
        homework: homeworkData,
        schedulePlanId: selectedSchedulePlanId || undefined,
      });
    }

    if (selectedSchedulePlanId) {
      toggleSchedulePlanStatus(selectedSchedulePlanId, 'completed');
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-slate-900/75 backdrop-blur-xs overflow-hidden animate-in fade-in duration-200">
      <div className="bg-[#FFFDF7] w-full max-h-[92dvh] md:h-[94dvh] md:max-w-[1600px] rounded-t-2xl md:rounded-3xl shadow-2xl border border-amber-900/20 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Studio Top Header Bar */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-slate-200/80 flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545] text-amber-300 flex items-center justify-center font-semibold text-base shrink-0">
              M
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold text-[#1F1B16] tracking-tight">
                  {editLesson
                    ? tx('แก้ไขบันทึกคาบเรียน', 'Edit lesson log')
                    : tx('MaxUp Lesson Studio', 'MaxUp Lesson Studio')}
                </h2>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                    editLesson
                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                      : sessionType === 'completed'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-stone-100 text-[#0B3B8C] border-stone-200'
                  }`}
                >
                  {editLesson
                    ? tx('โหมดแก้ไข', 'Editing')
                    : sessionType === 'completed'
                    ? tx('บันทึกคาบที่สอนแล้ว', 'Completed log')
                    : tx('ลงตารางสอนล่วงหน้า', 'Advance schedule')}
                </span>
              </div>
              <p className="text-xs text-[#5E554A] truncate hidden sm:block">
                {tx(
                  'บันทึกผลการสอนจริงหรือลงตารางสอนล่วงหน้า พร้อมเลือกหัวข้อสารบัญและคำนวณชั่วโมงอัตโนมัติ',
                  'Record lesson results or advance schedule with interactive syllabus and auto-duration'
                )}
              </p>
            </div>
          </div>

          {/* Segmented Control in Top Bar (when not editing) */}
          {!editLesson && (
            <div className="hidden md:flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200/80 shrink-0">
              <button
                type="button"
                onClick={() => setSessionType('completed')}
                className={`py-1.5 px-3.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                  sessionType === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : 'text-[#5E554A] hover:text-[#1F1B16]'
                }`}
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>{tx('บันทึกคาบที่สอนแล้ว', 'Recorded lesson')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSessionType('upcoming')}
                className={`py-1.5 px-3.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                  sessionType === 'upcoming'
                    ? 'bg-[#0B2545] text-white'
                    : 'text-[#5E554A] hover:text-[#1F1B16]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.5} />
                <span>{tx('ลงตารางสอนล่วงหน้า', 'Advance schedule')}</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer border border-transparent hover:border-slate-200"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          </div>

          {/* Mobile / Tablet 2-Step Wizard Pills (< lg) */}
          <div className="lg:hidden grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMobileStep(1)}
              className={`py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center ${
                mobileStep === 1
                  ? 'bg-[#0B48A1] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ขั้นที่ 1: ผู้เรียน &amp; เวลาเรียน
            </button>
            <button
              type="button"
              onClick={() => setMobileStep(2)}
              className={`py-1.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center ${
                mobileStep === 2
                  ? 'bg-[#0B48A1] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ขั้นที่ 2: บทเรียน ({selectedSubtopicIds.length})
            </button>
          </div>
        </div>

        {/* Main Split Studio Area */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* Left Column (5 of 12 cols): Form Fields, Inputs, Notes */}
            <div className={`${mobileStep === 1 ? 'block' : 'hidden'} lg:block lg:col-span-5 h-full overflow-y-auto overscroll-contain p-4 sm:p-5 md:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-amber-200/70 bg-[#FFFDF7]`}>
              {/* Mobile Segmented Control */}
              {!editLesson && (
                <div className="md:hidden grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSessionType('completed')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      sessionType === 'completed'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{tx('✅ บันทึกคาบที่สอนแล้ว', 'Recorded Lesson')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSessionType('upcoming')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      sessionType === 'upcoming'
                        ? 'bg-blue-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 text-amber-300" />
                    <span>{tx('📅 ลงตารางสอนล่วงหน้า', 'Advance Schedule')}</span>
                  </button>
                </div>
              )}

              {/* Context Explainer Banner for Mode */}
              {!editLesson && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 transition-all ${
                    sessionType === 'completed'
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                      : 'bg-blue-50/90 border-blue-200 text-blue-950'
                  }`}
                >
                  {sessionType === 'completed' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {tx(
                          'โหมดสอนแล้ว: บันทึกผลการสอนจริง เช็คเนื้อหาที่เรียน ให้คะแนน และอัปเดตสารบัญนักเรียนทันที',
                          'Completed Mode: Logs real lesson results, marks topics, and updates student syllabus.'
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>
                        {tx(
                          'โหมดลงตารางล่วงหน้า: นัดหมายวันเวลาและเตรียมหัวข้อล่วงหน้า จะแสดงบนปฏิทินของนักเรียน',
                          'Upcoming Mode: Schedules date/time and planned topics to show on student calendar.'
                        )}
                      </span>
                    </>
                  )}
                </div>
              )}

              {/* Quick Import from Schedule Plan */}
              {!editLesson && schedulePlans && schedulePlans.length > 0 && (
                <div className="p-3 bg-gradient-to-r from-blue-50/90 to-amber-50/80 border border-blue-200/90 rounded-2xl flex flex-col gap-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-900 text-white flex items-center justify-center shrink-0">
                      <Calendar className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-900 text-xs block">
                        {tx('ดึงข้อมูลจากตารางเรียนล่วงหน้า', 'Import from Schedule')}
                      </span>
                      <span className="text-[11px] text-slate-600 block">
                        {tx(
                          'เลือกคาบที่นัดไว้เพื่อกรอกนักเรียน เวลา และหัวข้อให้อัตโนมัติ',
                          'Select a planned slot to auto-fill student, course, time, and topics.'
                        )}
                      </span>
                    </div>
                  </div>

                  <select
                    value={selectedSchedulePlanId}
                    onChange={(e) => handleSelectSchedulePlan(e.target.value)}
                    className="w-full bg-white border border-blue-300 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
                  >
                    <option value="">{tx('-- เลือกคาบที่นัดหมายไว้ --', '-- Select from schedule --')}</option>
                    {schedulePlans
                      .slice()
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((p) => {
                        const st = students.find((s) => s.id === p.studentId);
                        const stName = st ? st.nickname : p.studentId === 'all' ? tx('ทุกคน', 'All') : tx('นักเรียน', 'Student');
                        const isDone = p.status === 'completed';
                        return (
                          <option key={p.id} value={p.id}>
                            {isDone ? '✓ ' : ''}{p.date} ({p.startTime}–{p.endTime}) • {stName} • {p.title}
                          </option>
                        );
                      })}
                  </select>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Row 1: Student Selection & Course Selection */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>{tx('นักเรียน / กลุ่มเรียน *', 'Student / Group *')}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddStudent(!showQuickAddStudent)}
                      className="text-[11px] font-semibold text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>+ {tx('เพิ่มนักเรียนด่วน', 'Quick Add Student')}</span>
                    </button>
                  </div>

                  {showQuickAddStudent && (
                    <div className="mb-2 p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                      <div className="text-[11px] font-bold text-blue-900">{tx('เพิ่มนักเรียนด่วน', 'Quick Add Student')}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder={tx('ชื่อเล่น เช่น น้องภูมิ', 'Nickname')}
                          value={quickStudentNickname}
                          onChange={(e) => setQuickStudentNickname(e.target.value)}
                          className="bg-white border border-blue-200 rounded-lg px-2 py-1 text-xs"
                        />
                        <input
                          type="text"
                          placeholder={tx('ชื่อ-นามสกุลจริง', 'Full Name')}
                          value={quickStudentFullName}
                          onChange={(e) => setQuickStudentFullName(e.target.value)}
                          className="bg-white border border-blue-200 rounded-lg px-2 py-1 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleQuickCreateStudent}
                        className="w-full py-1 bg-blue-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        {tx('ยืนยันเพิ่มนักเรียน', 'Confirm Student')}
                      </button>
                    </div>
                  )}

                  <StudentGroupSelector
                    selectedStudentIds={selectedStudentIds}
                    onChangeSelected={(ids, grpId) => {
                      setSelectedStudentIds(ids);
                      if (ids.length > 0) setStudentId(ids[0]);
                      setSelectedGroupId(grpId);
                    }}
                    courseId={selectedSubjectId}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                      <span>{tx('คอร์สเรียน *', 'Course *')}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddCourse(!showQuickAddCourse)}
                      className="text-[11px] font-semibold text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>+ {tx('เพิ่มคอร์สด่วน', 'Quick Add Course')}</span>
                    </button>
                  </div>

                  {showQuickAddCourse && (
                    <div className="mb-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                      <input
                        type="text"
                        placeholder={tx('ชื่อคอร์ส เช่น เคมี ม.5 เล่ม 3', 'Course Name')}
                        value={quickCourseName}
                        onChange={(e) => setQuickCourseName(e.target.value)}
                        className="w-full bg-white border border-amber-200 rounded-lg px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleQuickCreateCourse}
                        className="w-full py-1 bg-amber-600 text-white rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        {tx('ยืนยันสร้างคอร์ส', 'Create Course')}
                      </button>
                    </div>
                  )}

                  {courses.length === 0 ? (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 space-y-1">
                      <span>{tx('ยังไม่มีคอร์สเรียนในระบบ กรุณากดปุ่มเพิ่มคอร์สด่วนด้านบน', 'No courses yet. Use Quick Add Course above.')}</span>
                    </div>
                  ) : (
                    <select
                      value={selectedSubjectId || courses[0]?.id || ''}
                      onChange={(e) => {
                        setSelectedSubjectId(e.target.value);
                        setSelectedSubtopicIds([]);
                      }}
                      required
                      className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs font-medium"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Row 2: Date & Time Card */}
              <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/70 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tx('วันที่เรียน *', 'Lesson Date *')}
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={lessonDate}
                        onChange={(e) => setLessonDate(e.target.value)}
                        required
                        className="w-full bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
                      />
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tx('เวลาเริ่ม', 'Start Time')}
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {tx('เวลาสิ้นสุด', 'End Time')}
                    </label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full bg-white border border-amber-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-medium"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-amber-200/50 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">{tx('ระยะเวลาคาบเรียน:', 'Duration:')}</span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-900 bg-amber-100/70 px-2 py-0.5 rounded-md border border-amber-300/60">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    {durationHours} {tx('ชม.', 'hrs')} ({durationMinutes} {tx('นาที', 'mins')})
                  </span>
                </div>
              </div>

              {/* Row 3: Lesson Summary & Teacher Feedback (Unified large textarea) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>{tx('สรุปเนื้อหาและคำแนะนำจากครู *', 'Lesson Summary & Teacher Feedback *')}</span>
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {tx('บันทึกคำแนะนำ หรือเทคนิคพิเศษ', 'Summary & student feedback')}
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={contentDetail}
                  onChange={(e) => {
                    setContentDetail(e.target.value);
                    setTeacherNote(e.target.value);
                  }}
                  placeholder={tx(
                    'บันทึกสรุปเนื้อหาที่สอน เทคนิคการทำโจทย์ หรือคำแนะนำถึงนักเรียนและผู้ปกครอง...',
                    'Summarize topics covered, problem-solving tips, and feedback for student/parent...'
                  )}
                  required
                  className="w-full bg-white border border-amber-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs leading-relaxed"
                />
              </div>

              {/* Row 4: Google Drive & Handwritten Solution Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{tx('ลิงก์ชีทเรียน Google Drive:', 'Google Drive Link:')}</span>
                  </label>
                  <input
                    type="url"
                    value={googleDriveUrl}
                    onChange={(e) => setGoogleDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                  />
                  {googleDriveUrl.trim() && (() => {
                    const info = parseGoogleDriveLink(googleDriveUrl);
                    return (
                      <p className={`mt-1 text-[11px] ${info.warningMessage ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {info.warningMessage || 'ลิงก์ Drive ถูกต้อง (อย่าลืมเปิดสิทธิ์ Anyone with the link can view)'}
                      </p>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <span className="text-amber-600 font-bold">✍️</span>
                    <span>{tx('ลิงก์เฉลยลายมือครู Max:', 'Handwritten Notes Link:')}</span>
                  </label>
                  <input
                    type="url"
                    value={handwrittenSolutionUrl}
                    onChange={(e) => setHandwrittenSolutionUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                  />
                  {handwrittenSolutionUrl.trim() && (() => {
                    const info = parseGoogleDriveLink(handwrittenSolutionUrl);
                    return info.warningMessage ? (
                      <p className="mt-1 text-[11px] text-amber-700">{info.warningMessage}</p>
                    ) : null;
                  })()}
                </div>
              </div>

              {/* Row 5: Homework Section */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={hasHomework}
                    onChange={(e) => setHasHomework(e.target.checked)}
                    className="rounded text-blue-900 focus:ring-blue-900 cursor-pointer"
                  />
                  <span>{tx('สั่งการบ้านในคาบนี้', 'Assign Homework for this lesson')}</span>
                </label>

                {hasHomework && (
                  <div className="space-y-2 pt-2 border-t border-slate-200 animate-in fade-in">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {tx('หัวข้อการบ้าน', 'Homework Title')}
                        </label>
                        <input
                          type="text"
                          placeholder={tx('เช่น แบบฝึกหัดท้ายบทข้อ 1-10', 'e.g. Exercises 1-10')}
                          value={hwTitle}
                          onChange={(e) => setHwTitle(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          {tx('กำหนดส่ง', 'Due Date')}
                        </label>
                        <input
                          type="date"
                          value={hwDueDate}
                          onChange={(e) => setHwDueDate(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {tx('คำอธิบายรายละเอียดการบ้าน', 'Instructions')}
                      </label>
                      <textarea
                        rows={2}
                        placeholder={tx('คำอธิบายรายละเอียดการบ้าน หรือโจทย์ที่ต้องฝึกทำส่ง...', 'Homework instructions...')}
                        value={hwDescription}
                        onChange={(e) => setHwDescription(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column (7 of 12 cols): Full-Height Interactive Syllabus */}
            <div className={`${mobileStep === 2 ? 'flex' : 'hidden'} lg:flex lg:col-span-7 h-full flex-col p-4 sm:p-5 md:p-6 bg-white overflow-hidden`}>
              {/* Syllabus Header */}
              <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-900 shrink-0" />
                    <h3 className="text-sm font-bold text-slate-900">
                      {tx('หัวข้อในหลักสูตร (Interactive Syllabus Browser)', 'Interactive Course Syllabus')}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {tx(
                      `เลือกหัวข้อที่สอนจริงใน ${currentCourse.name} เพื่อติดตามความคืบหน้านักเรียน`,
                      `Select topics taught in ${currentCourse.name} to update student syllabus.`
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-blue-900 font-bold bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                    {tx(`เลือกแล้ว ${selectedSubtopicIds.length} หัวข้อ`, `${selectedSubtopicIds.length} topics selected`)}
                  </span>
                </div>
              </div>

              {/* Full-Height Syllabus Hierarchy Component */}
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <HierarchicalTopicSelector
                  course={currentCourse}
                  selectedSubtopicIds={selectedSubtopicIds}
                  onChange={setSelectedSubtopicIds}
                  maxHeight="flex-1 min-h-0"
                  className="flex-1 min-h-0 flex flex-col"
                />
              </div>
            </div>
          </div>

          {/* Bottom Sticky Summary & Action Bar */}
          <div className="px-4 sm:px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#F8FAFC] border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xs">
            {/* Quick Summary Badges (Desktop & Tablet) */}
            <div className="hidden sm:flex items-center gap-2 flex-wrap text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-medium">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {lessonDate} ({startTime} - {endTime})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 rounded-lg font-bold text-amber-900 font-mono">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {durationHours} {tx('ชม.', 'hrs')} ({durationMinutes} {tx('นาที', 'mins')})
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 border border-blue-200 rounded-lg font-bold text-[#0B48A1]">
                <BookOpen className="w-3.5 h-3.5 text-[#0B48A1]" />
                {selectedSubtopicIds.length} {tx('หัวข้อที่เลือก', 'topics selected')}
              </span>
            </div>

            {/* Mobile Stepper Navigation (< lg) */}
            <div className="flex lg:hidden items-center justify-between w-full gap-2">
              {mobileStep === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {tx('ยกเลิก', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileStep(2)}
                    className="flex-1 py-2.5 px-4 bg-[#0B48A1] hover:bg-[#001B48] text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    ถัดไป: เลือกหัวข้อที่เรียน →
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setMobileStep(1)}
                    className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    ← ย้อนกลับ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-[#FF7A00] hover:bg-[#F55D00] text-white rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>{editLesson ? tx('บันทึกการเปลี่ยนแปลง', 'Save Changes') : tx('บันทึกคาบเรียน', 'Save Lesson')}</span>
                  </button>
                </>
              )}
            </div>

            {/* Desktop Action Buttons (lg+) */}
            <div className="hidden lg:flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {tx('ยกเลิก', 'Cancel')}
              </button>
              <button
                type="submit"
                className={`px-6 py-2.5 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer active:scale-98 flex items-center gap-2 ${
                  sessionType === 'completed'
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'
                    : 'bg-blue-900 hover:bg-blue-800 shadow-blue-900/25'
                }`}
              >
                {editLesson ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{tx('บันทึกการเปลี่ยนแปลง', 'Save Changes')}</span>
                  </>
                ) : sessionType === 'upcoming' ? (
                  <>
                    <Calendar className="w-4 h-4 text-amber-300" />
                    <span>{tx('📅 ยืนยันลงตารางสอนล่วงหน้า', 'Confirm Schedule')}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{tx('✅ บันทึกคาบ & ขึ้นปฏิทินทันที', 'Save Lesson & Add to Schedule')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
