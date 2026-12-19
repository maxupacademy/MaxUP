import {changePassword} from '../lib/maxup-id';
import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useLanguage, LanguageToggle } from '../context/LanguageContext';
import { MaxUpLogo } from './brand/MaxUpLogo';
import { motion } from 'motion/react';
import {
  PlusCircle,
  LogOut,
  UserCheck,
  LayoutDashboard,
  BookOpen,
  Settings,
  Users,
  Calendar,
  ClipboardList,
  ChevronDown,
  History,
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onOpenLessonModal: () => void;
  onOpenLogin: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onOpenLessonModal,
  onOpenLogin,
}) => {
  const {
    currentUser,
    currentUserRole,
    logout,
    courses,
    activeCourseId,
    setActiveCourseId,
    pendingSchedulePlans,
  } = useApp();

  const { tx } = useLanguage();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const adminTabs = [
    { id: 'overview', label: tx('แดชบอร์ด', 'Dashboard'), icon: LayoutDashboard },
    { id: 'schedule', label: tx('ตารางสอน', 'Schedule'), icon: Calendar },
    { id: 'learning-hub', label: tx('คอร์สเรียน', 'Courses'), icon: BookOpen },
    { id: 'admin-suite', label: tx('จัดการเนื้อหา', 'Studio'), icon: Settings },
    { id: 'students', label: tx('นักเรียน', 'Students'), icon: Users },
  ];

  const studentTabs = [
    { id: 'home', label: tx('แดชบอร์ด', 'Dashboard'), icon: LayoutDashboard },
    { id: 'schedule', label: tx('ตารางเรียน', 'Schedule'), icon: Calendar },
    { id: 'learning-hub', label: tx('คอร์สเรียน', 'Courses'), icon: BookOpen },
    { id: 'my-lessons', label: tx('ประวัติเรียน', 'History'), icon: History },
    { id: 'my-homework', label: tx('การบ้าน', 'Homework'), icon: ClipboardList },
  ];

  const tabs = currentUserRole === 'admin' ? adminTabs : studentTabs;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand Logo & Mascot */}
        <div
          onClick={() => setCurrentTab(currentUserRole === 'admin' ? 'overview' : 'home')}
          className="flex items-center gap-2 shrink-0 cursor-pointer group"
        >
          <MaxUpLogo size="sm" showSubtitle={false} />
          <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0B48A1] bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200/80">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A00]" />
            Academy
          </span>
          {/* Mini Pumpkin Mascot Avatar */}
          <div
            className="w-7 h-7 rounded-full overflow-hidden border border-slate-200 shrink-0"
            style={{
              backgroundImage: 'url(/mascot/pumpkin_poses.png)',
              backgroundSize: '200% 200%',
              backgroundPosition: '0% 0%',
            }}
            title="น้องพัมคิน (Pumpkin)"
          />
        </div>

        {/* Center: Quiet Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 p-1 bg-slate-100/90 border border-slate-200/80 rounded-xl shrink-0">
          {tabs.map((tab) => {
            const isActive =
              currentTab === tab.id ||
              (tab.id === 'learning-hub' &&
                ['my-syllabus', 'my-materials', 'my-videos'].includes(currentTab));
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id)}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-600 hover:text-[#001B48]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="navbar-active-pill"
                    className="absolute inset-0 bg-[#001B48] rounded-lg"
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 ${
                    isActive ? 'text-amber-400' : 'text-slate-500'
                  }`}
                  strokeWidth={1.5}
                />
                <span className="relative z-10 flex items-center gap-1.5">
                  {tab.label}
                  {tab.id === 'schedule' && currentUserRole === 'admin' && pendingSchedulePlans && pendingSchedulePlans.length > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 inline-block" />
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Course Switcher, Language Switcher, Action & User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Quick Course Selector (Hidden on CourseLearningHub where its own course switcher lives) */}
          {!['learning-hub', 'my-syllabus', 'my-materials', 'my-videos'].includes(currentTab) && (() => {
            const visibleCourses = currentUserRole === 'admin'
              ? courses
              : courses.filter(
                  (c) =>
                    (currentUser?.enrolledCourseIds || []).includes(c.id) ||
                    (currentUser?.enrolledCourseIds || []).includes(c.code)
                );

            if (visibleCourses.length === 0) return null;

            return (
              <div className="relative shrink-0 hidden sm:block">
                <select
                  value={activeCourseId}
                  onChange={(e) => setActiveCourseId(e.target.value)}
                  className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800 py-1.5 pl-2.5 pr-6 rounded-xl focus:ring-2 focus:ring-[#0B48A1]/30 focus:outline-none cursor-pointer max-w-[160px] truncate transition-colors"
                  title={tx('เลือกคอร์สเรียน', 'Select Course')}
                >
                  {visibleCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })()}

          {/* Unified Schedule Ahead & Log Lesson button for Admin */}
          {currentUserRole === 'admin' && (
            <button
              onClick={() => onOpenLessonModal()}
              className="relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#FF7A00] hover:bg-[#F55D00] active:scale-[0.98] transition-colors rounded-xl whitespace-nowrap cursor-pointer shrink-0"
              title={tx('ลงตารางสอนล่วงหน้า หรือ บันทึกคาบที่สอนแล้ว', 'Schedule Ahead or Log Lesson')}
            >
              <PlusCircle className="w-4 h-4 text-white" strokeWidth={1.5} />
              <span>{tx('เพิ่มคาบสอน', 'Add session')}</span>
              {pendingSchedulePlans && pendingSchedulePlans.length > 0 && (
                <span
                  className="ml-0.5 min-w-[18px] h-[18px] px-1 bg-[#001B48] text-white text-[10px] font-medium tabular-nums rounded-md flex items-center justify-center"
                  title={tx(`${pendingSchedulePlans.length} คาบรอคุณครูกดยืนยัน`, `${pendingSchedulePlans.length} completed sessions awaiting confirmation`)}
                >
                  {pendingSchedulePlans.length}
                </span>
              )}
            </button>
          )}

          {/* Global TH / EN Switcher */}
          <LanguageToggle variant="light" />

          {/* User Profile Compact Pill with Dropdown */}
          <div className="relative shrink-0" ref={userMenuRef}>
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 rounded-xl transition-colors cursor-pointer text-left"
              title={tx('จัดการบัญชี', 'Account Menu')}
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.nickname}
                  className="w-6 h-6 rounded-lg object-cover border border-slate-300"
                />
              ) : (
                <div
                  className={`w-6 h-6 rounded-lg text-white font-bold flex items-center justify-center text-[10px] shrink-0 ${
                    currentUserRole === 'admin' ? 'bg-slate-900' : 'bg-blue-700'
                  }`}
                >
                  {currentUserRole === 'admin'
                    ? tx('ครู', 'TM')
                    : currentUser?.nickname
                    ? currentUser.nickname.slice(0, 2)
                    : 'ST'}
                </div>
              )}
              <div className="hidden sm:block text-left text-xs leading-none">
                <span className="font-bold text-slate-800 block truncate max-w-[90px]">
                  {currentUser?.nickname ||
                    (currentUserRole === 'admin' ? tx('ครูพี่แม็ก', 'Coach Max') : tx('นักเรียน', 'Student'))}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                  {currentUserRole === 'admin' ? tx('ติวเตอร์', 'Tutor') : tx('นักเรียน', 'Student')}
                </span>
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:block" />
            </button>

            {/* Dropdown Menu */}
            {isUserMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-2xl shadow-xl border border-slate-200/90 py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="px-3.5 py-2.5 border-b border-slate-100">
                  <div className="font-bold text-slate-900 text-xs">
                    {currentUser?.fullName ||
                      (currentUserRole === 'admin' ? tx('อาจารย์แม็ก', 'Coach Max') : '')}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                    {tx('บัญชี:', 'User:')}{' '}
                    <strong className="text-slate-700">
                      {currentUser?.username || (currentUserRole === 'admin' ? 'Maxnum' : '')}
                    </strong>
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{tx('เชื่อมต่อเรียลไทม์', 'Live Synced')}</span>
                  </div>
                </div>

                <div className="p-1">
                  <button className="w-full rounded-xl px-3 py-3 text-left text-xs font-semibold hover:bg-blue-50" onClick={()=>{setIsUserMenuOpen(false);document.querySelector<HTMLDialogElement>('#mxChangePassword')?.showModal()}}>เปลี่ยนรหัสผ่าน MaxUp ID</button>
                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      onOpenLogin();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4 text-slate-700" />
                    <span>{tx('สลับบัญชีผู้ใช้', 'Switch Account')}</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-red-500" />
                    <span>{tx('ออกจากระบบ', 'Sign Out')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile/Tablet Secondary Nav Bar */}
      <div className="md:hidden flex items-center justify-between overflow-x-auto no-scrollbar px-3 py-1.5 gap-1.5 border-t border-slate-100 bg-white">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setCurrentTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-amber-400' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <dialog id="mxChangePassword" className="m-auto rounded-3xl p-6 w-[min(92vw,420px)] backdrop:bg-slate-950/50" onClose={e=>{e.currentTarget.querySelector('form')?.reset();const out=e.currentTarget.querySelector('output');if(out)out.textContent=''}}>
        <form className="grid gap-3 text-sm text-slate-900" onSubmit={async e=>{
          e.preventDefault();
          const form=e.currentTarget,fields=new FormData(form),out=form.querySelector('output')!,button=form.querySelector('button[type=submit]') as HTMLButtonElement;
          const current=String(fields.get('old')),next=String(fields.get('next'));
          if(current===next||next!==fields.get('repeat')){out.textContent='กรุณาใช้รหัสใหม่และกรอกยืนยันให้ตรงกัน';return}
          button.disabled=true;
          try{await changePassword(current,next);form.reset();out.textContent='เปลี่ยนรหัสผ่านทั้งสองเว็บสำเร็จแล้ว'}
          catch{out.textContent='เปลี่ยนรหัสไม่ได้ กรุณาตรวจสอบรหัสปัจจุบันและการเชื่อมต่อ'}
          finally{button.disabled=false}
        }}>
          <h2 className="font-bold text-lg">เปลี่ยนรหัสผ่าน MaxUp ID</h2>
          {['old','next','repeat'].map((name,i)=><input key={name} name={name} type="password" className="p-3 border rounded-xl" required minLength={i?12:1} maxLength={128} autoComplete={i?'new-password':'current-password'} placeholder={['รหัสผ่านปัจจุบัน','รหัสใหม่อย่างน้อย 12 ตัวอักษร','ยืนยันรหัสใหม่'][i]}/>)}
          <output role="status"/><button type="submit" className="bg-blue-950 text-white rounded-xl py-3">บันทึกรหัสผ่านทั้งสองเว็บ</button>
          <button type="button" onClick={e=>e.currentTarget.closest('dialog')?.close()}>ปิด</button>
        </form>
      </dialog>
    </header>
  );
};
