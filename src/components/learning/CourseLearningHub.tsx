import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { PumpkinMascot } from '../brand/PumpkinMascot';
import { VideoLibraryView } from '../video/VideoLibraryView';
import { CourseMaterialsView } from './CourseMaterialsView';
import { HomeworkSuite } from '../homework/HomeworkSuite';

const SyllabusManager = lazy(() =>
  import('../admin/SyllabusManager').then((m) => ({ default: m.SyllabusManager }))
);
import { motion } from 'motion/react';
import {
  BookOpen,
  Play,
  Download,
  ClipboardList,
  KeyRound,
  Copy,
  Check,
  Lock,
  AlertCircle,
} from 'lucide-react';

interface CourseLearningHubProps {
  initialSubTab?: 'syllabus' | 'videos' | 'materials' | 'homework';
}

export const CourseLearningHub: React.FC<CourseLearningHubProps> = ({
  initialSubTab = 'syllabus',
}) => {
  const {
    courses,
    activeCourseId,
    setActiveCourseId,
    activeCourse,
    currentUserRole,
    currentUser,
    enrollCourseWithPasscode,
  } = useApp();

  const { tx } = useLanguage();

  const [currentSubTab, setCurrentSubTab] = useState<
    'syllabus' | 'videos' | 'materials' | 'homework'
  >(initialSubTab);

  const visibleCourses = useMemo(() => currentUserRole === 'admin'
    ? courses
    : courses.filter((course) => {
        const enrolled = currentUser?.enrolledCourseIds || [];
        return enrolled.includes(course.id) || enrolled.includes(course.code);
      }), [courses, currentUser?.enrolledCourseIds, currentUserRole]);

  useEffect(() => {
    setCurrentSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (visibleCourses.length > 0 && !visibleCourses.some((course) => course.id === activeCourseId)) {
      setActiveCourseId(visibleCourses[0].id);
    }
  }, [visibleCourses, activeCourseId, setActiveCourseId]);

  const [copied, setCopied] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [enrollMsg, setEnrollMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const isEnrolled = currentUserRole === 'admin' || visibleCourses.some((course) => course.id === activeCourseId);

  const handleQuickEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    setEnrollMsg(null);

    try {
      await enrollCourseWithPasscode(activeCourseId, passcodeInput.trim());
      setEnrollMsg({
        type: 'success',
        text: tx(
          `ลงทะเบียนคอร์ส "${activeCourse.name}" สำเร็จแล้ว`,
          `Enrolled in "${activeCourse.name}"`
        ),
      });
      setPasscodeInput('');
    } catch (err: any) {
      setEnrollMsg({
        type: 'error',
        text: err.message || tx('รหัสเข้าคอร์สไม่ถูกต้อง', 'Invalid passcode'),
      });
    }
  };

  const displayedCode = activeCourse.passcode?.trim() || activeCourse.code?.trim() || activeCourse.id;
  const handleCopyPasscode = () => {
    navigator.clipboard.writeText(displayedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const subTabs = [
    { id: 'syllabus', label: tx('สารบัญและเอกสาร', 'Syllabus & Sheets'), icon: BookOpen },
    { id: 'videos', label: tx('วิดีโอทบทวน', 'Videos'), icon: Play },
    { id: 'materials', label: tx('คลังเอกสาร', 'Materials'), icon: Download },
    { id: 'homework', label: tx('การบ้าน', 'Homework'), icon: ClipboardList },
  ];

  if (courses.length === 0 || !activeCourse) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-10 text-center space-y-4 max-w-lg mx-auto shadow-2xs animate-in fade-in">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-[#0B48A1] flex items-center justify-center mx-auto">
          <BookOpen className="w-7 h-7" strokeWidth={1.5} />
        </div>
        <h2 className="text-lg font-bold text-slate-800">
          {tx('ยังไม่มีคอร์สเรียนในระบบ', 'No courses available yet')}
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          {currentUserRole === 'admin'
            ? tx(
                'สามารถไปที่เมนูจัดการเนื้อหาเพื่อเริ่มสร้างคอร์สและร่างบทเรียนได้ทันที',
                'Open the Studio tab to create your first course and syllabus.'
              )
            : tx(
                'ครูแม็กกำลังเตรียมหลักสูตรคอร์สเรียนใหม่ กรุณารอสักครู่ครับ',
                'Coach Max is preparing new courses. Please check back soon.'
              )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Course Banner & 21st.dev Segmented Learning Sub-tabs */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#001B48] text-amber-400 font-semibold flex items-center justify-center text-xs shrink-0">
              {activeCourse.code.slice(0, 2)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {activeCourse.name}
                </h1>
                <span className="text-[11px] font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                  {activeCourse.code}
                </span>

                {/* Status or Passcode Badge */}
                {currentUserRole === 'admin' ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/90 px-2.5 py-0.5 rounded-lg">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{tx('รหัสคอร์ส', 'Course code')}</span>
                    <strong className="font-mono text-emerald-950 font-bold bg-white px-1.5 py-0.5 rounded border border-emerald-300">
                      {displayedCode}
                    </strong>
                    <button
                      type="button"
                      onClick={handleCopyPasscode}
                      className="ml-1 text-[11px] text-emerald-700 hover:text-emerald-900 underline flex items-center gap-0.5 cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copied ? tx('คัดลอกแล้ว', 'Copied') : tx('คัดลอก', 'Copy')}</span>
                    </button>
                  </div>
                ) : isEnrolled ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>{tx('ลงทะเบียนแล้ว', 'Enrolled')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                    <Lock className="w-3 h-3 text-amber-600" />
                    <span>{tx('ยังไม่ลงทะเบียน', 'Locked')}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                {activeCourse.description}
              </p>
            </div>
          </div>

          {/* Quick Course Switcher Dropdown */}
          {visibleCourses.length > 0 ? (
            <label className="flex items-center gap-2 self-start md:self-auto shrink-0 text-xs text-slate-600 font-medium">
              <span className="whitespace-nowrap">{tx('คอร์ส:', 'Course:')}</span>
              <select
                value={visibleCourses.some((course) => course.id === activeCourseId) ? activeCourseId : visibleCourses[0].id}
                onChange={(e) => {
                  setActiveCourseId(e.target.value);
                  setEnrollMsg(null);
                }}
                aria-label={tx('เลือกคอร์ส', 'Select course')}
                className="max-w-[min(60vw,280px)] bg-slate-50 border border-slate-200 text-xs font-semibold rounded-xl px-3 py-2 text-slate-800 focus:ring-2 focus:ring-amber-500/40 focus:outline-none cursor-pointer"
              >
                {visibleCourses.map((course) => (
                  <option key={course.id} value={course.id}>{course.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <span className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {tx('ยังไม่มีคอร์สที่ลงทะเบียน', 'No enrolled courses')}
            </span>
          )}
        </div>

        {/* If student is viewing a course they haven't enrolled in */}
        {!isEnrolled && currentUserRole === 'student' && (
          <div className="p-4 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-sm">
                  {tx(
                    `คอร์ส "${activeCourse.name}" ถูกล็อคเฉพาะนักเรียนที่ลงทะเบียน`,
                    `"${activeCourse.name}" is locked. Enrolled students only.`
                  )}
                </span>
                <p className="text-slate-600 text-xs mt-0.5">
                  {tx(
                    'กรุณากรอกรหัสผ่าน (Passcode) ที่ได้รับจากครูแม็กเพื่อปลดล็อกเนื้อหาบทเรียนทั้งหมด',
                    'Please enter your course passcode from Coach Max to unlock full syllabus and materials.'
                  )}
                </p>
              </div>
            </div>

            <form onSubmit={handleQuickEnroll} className="flex items-center gap-2 max-w-md pt-1">
              <input
                type="text"
                placeholder={tx('กรอกรหัสคอร์ส เช่น MATH-2026', 'Enter Passcode')}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-mono font-bold uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 flex-1"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl whitespace-nowrap cursor-pointer text-xs transition-colors"
              >
                {tx('ปลดล็อกคอร์ส', 'Unlock Course')}
              </button>
            </form>
          </div>
        )}

        {enrollMsg && (
          <div
            className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
              enrollMsg.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {enrollMsg.type === 'success' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            )}
            <span>{enrollMsg.text}</span>
          </div>
        )}

        {/* 21st.dev Animated Segmented Sub-tabs */}
        {isEnrolled && (
          <div className="flex items-center gap-1 p-1 bg-slate-100/90 border border-slate-200/70 rounded-2xl overflow-x-auto w-fit max-w-full">
            {subTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = currentSubTab === tab.id;

              return (
                <button
                  key={tab.id}
                  onClick={() => setCurrentSubTab(tab.id as typeof currentSubTab)}
                  className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="learning-hub-subtab"
                      className="absolute inset-0 bg-[#001B48] rounded-xl"
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-3.5 h-3.5 ${
                      isActive ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Render Selected Learning View (Guarded by isEnrolled) */}
      {!isEnrolled && currentUserRole === 'student' ? (
        <div className="bg-white border border-slate-200/80 rounded-2xl p-8 sm:p-12 text-center space-y-4 max-w-lg mx-auto shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            {tx('เนื้อหาสารบัญและเอกสารถูกจำกัดสิทธิ์', 'Course Content Restricted')}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {tx(
              `น้องยังไม่ได้ลงทะเบียนในวิชา "${activeCourse.name}" จึงไม่สามารถเข้าดูสารบัญ ชีทสรุป หรือคลิปการสอนได้`,
              `You must be enrolled in "${activeCourse.name}" to view the syllabus and materials. Please enter the course passcode above.`
            )}
          </p>
          <button
            type="button"
            onClick={() => window.location.assign('/?view=home')}
            className="mt-3 min-h-11 rounded-xl bg-[#103d7a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B48A1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B48A1]"
          >
            {tx('กลับหน้าแรกเพื่อเพิ่มคอร์ส', 'Return home to enroll')}
          </button>
        </div>
      ) : (
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200/80 rounded-2xl p-10 flex flex-col items-center justify-center gap-3">
              <PumpkinMascot pose="thinking" size="sm" />
              <span className="text-xs font-medium text-slate-500">{tx('กำลังโหลดข้อมูล...', 'Loading...')}</span>
            </div>
          }
        >
          {currentSubTab === 'syllabus' && <SyllabusManager />}
          {currentSubTab === 'videos' && <VideoLibraryView hideCourseSelector />}
          {currentSubTab === 'materials' && <CourseMaterialsView />}
          {currentSubTab === 'homework' && <HomeworkSuite hideCourseSelector />}
        </Suspense>
      )}
    </div>
  );
};
