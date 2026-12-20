import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage, LanguageToggle } from '../../context/LanguageContext';
import { MaxUpLogo } from '../brand/MaxUpLogo';
import { SpotlightCard } from '../ui/SpotlightCard';
import {
  Shield,
  GraduationCap,
  Lock,
  User,
  ArrowRight,
  AlertCircle,
  Loader2,
  KeyRound,
  BookOpen,
  TrendingUp,
  Video,
  ClipboardCheck,
} from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const {
    courses,
    activeCourseId,
    loginWithUsernameAndPassword,
    signUpStudent,
    isAuthLoading,
    authError,
    clearAuthError,
  } = useApp();

  const { tx } = useLanguage();

  const onlyID=true;
  const central=true;
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');

  // Sign up fields (Students only)
  const [fullName, setFullName] = useState<string>('');
  const [nickname, setNickname] = useState<string>('');
  const [newUsername, setNewUsername] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    activeCourseId || courses[0]?.id || 'MATH_JUNIOR_FUNDAMENTAL_01'
  );
  const [coursePasscode, setCoursePasscode] = useState<string>('');
  const [grade, setGrade] = useState<string>('มัธยมศึกษาปีที่ 1');
  const [targetExam, setTargetExam] = useState<string>('A-Level 68');
  const [school, setSchool] = useState<string>('');

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];

  React.useEffect(() => {
    const courseName = selectedCourse?.name || selectedCourseId;
    const isJunior = courseName.includes('ม.ต้น') || selectedCourseId.toUpperCase().includes('JUNIOR');
    setGrade(isJunior ? 'มัธยมศึกษาปีที่ 1' : 'มัธยมศึกษาปีที่ 4');
  }, [selectedCourseId, selectedCourse?.name]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!username.trim() || !password.trim()) return;

    try {
      await loginWithUsernameAndPassword(username, password, central);
      onLoginSuccess?.();
    } catch {
      // Error is stored in authError
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!newUsername.trim() || !newPassword.trim() || !fullName.trim() || !nickname.trim()) return;

    try {
      await signUpStudent(
        fullName,
        nickname,
        newUsername,
        newPassword,
        selectedCourseId,
        coursePasscode,
        {
          grade,
          targetExam,
          school,
        }
      );
      onLoginSuccess?.();
    } catch {
      // Error handled in context state
    }
  };

  const features = [
    {
      icon: TrendingUp,
      label: tx('ติดตามความก้าวหน้า', 'Live Progress Tracking'),
      sub: tx('เช็คสารบัญที่เรียนแล้วแบบเรียลไทม์', 'Real-time syllabus completion updates'),
    },
    {
      icon: BookOpen,
      label: tx('คอร์สและเอกสารเรียน', 'Course & Study Materials'),
      sub: tx('ดาวน์โหลดชีทเรียนและเฉลยลายมือครบถ้วน', 'Handwritten solutions & PDF worksheets'),
    },
    {
      icon: Video,
      label: tx('วิดีโอทบทวนย้อนหลัง', 'On-Demand Video Archive'),
      sub: tx('ดูคลิปสอนทบทวนได้ตลอด 24 ชั่วโมง', 'Rewatch recorded lessons anytime'),
    },
    {
      icon: ClipboardCheck,
      label: tx('การบ้านและคำแนะนำ', 'Assignments & Feedback'),
      sub: tx('ส่งงานและรับคำแนะนำรายบุคคลจากครู', 'Submit work and get personal notes'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F4EE] flex flex-col lg:flex-row relative">
      {/* Top-right floating language switcher */}
      <div className="fixed top-4 right-4 z-50">
        <LanguageToggle variant="light" />
      </div>

      {/* Left Panel — Brand & Study Context */}
      <div className="lg:w-[46%] xl:w-[44%] bg-[#0B2545] flex flex-col justify-between p-8 sm:p-10 lg:p-12 relative border-b lg:border-b-0 lg:border-r border-stone-200/20 text-white">
        {/* Top: Logo */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MaxUpLogo size="sm" showSubtitle={false} />
            <span className="text-[11px] font-medium text-amber-300 bg-white/10 px-2.5 py-0.5 rounded-md border border-white/15">
              MaxUp Academy
            </span>
          </div>
        </div>

        {/* Middle: Headline, Pumpkin Mascot & Feature List */}
        <div className="my-8 lg:my-0">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 mb-8">
            <div className="w-20 h-20 rounded-2xl overflow-hidden border border-white/20 shrink-0 bg-white/10">
              <img
                src="/mascot/pumpkin_lab.jpg"
                alt="น้องพัมคิน (Pumpkin)"
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1
                className="text-2xl sm:text-3xl font-semibold text-white leading-[1.2] tracking-tight text-center sm:text-left"
                style={{ textWrap: 'balance' }}
              >
                {tx('ระบบดูแลการเรียน', 'Personalized Tutoring')}
                <br />
                <span className="text-amber-300">
                  {tx('ที่ออกแบบเพื่อน้องรายบุคคล', 'Built Around Every Student')}
                </span>
              </h1>
              <p className="mt-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed text-center sm:text-left">
                {tx(
                  'บันทึกคาบเรียน วางแผนตารางสอน และติดตามสารบัญวิชากับครูพี่แม็ก',
                  'Track lessons, schedule sessions, and master subjects with Coach Max'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {features.map(({ icon: Icon, label, sub }) => (
              <div
                key={label}
                className="rounded-xl bg-white/5 border border-white/10 p-3.5"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0 w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-amber-300" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-white">{label}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{sub}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom: Credential hint */}
        <p className="text-[11px] text-slate-300 flex items-center gap-2 mt-6 lg:mt-0">
          <Shield className="w-4 h-4 text-amber-300" strokeWidth={1.5} />
          <span>
            {tx(
              'เข้าสู่ระบบแล้วจะเข้าสู่หน้าแดชบอร์ดทันที',
              'Instant access to your personal dashboard upon sign-in'
            )}
          </span>
        </p>
      </div>

      {/* Right Panel — Auth Card */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-[#F7F4EE]">
        <div className="w-full max-w-md bg-white border border-stone-200/80 rounded-2xl p-6 sm:p-8 shadow-xs text-[#1F1B16]">
          {/* Registration is disabled for centrally managed MaxUp ID accounts. */}
          {!onlyID && <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 border border-stone-200/80 rounded-xl mb-6">
            {(['signin', 'signup'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setAuthMode(mode);
                  clearAuthError();
                }}
                className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  authMode === mode
                    ? 'bg-[#0B2545] text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {mode === 'signin'
                  ? tx('เข้าสู่ระบบ', 'Sign In')
                  : tx('สมัครสมาชิก', 'Create Account')}
              </button>
            ))}
          </div>}

          <h2 className="text-xl font-semibold text-[#1F1B16] mb-1">
            {authMode === 'signin'
              ? tx('เข้าสู่ระบบ MaxUp Academy', 'Sign in to MaxUp Academy')
              : tx('สร้างบัญชีนักเรียนใหม่', 'Student Registration')}
          </h2>
          <p className="text-xs text-[#5E554A] mb-6">
            {authMode === 'signin'
              ? tx('กรอกชื่อผู้ใช้งานและรหัสผ่านเพื่อเข้าสู่แดชบอร์ด', 'Enter your credentials to access your dashboard')
              : tx('กรอกข้อมูลส่วนตัวพร้อมรหัสเข้าคอร์สเรียนจากครูแม็ก', 'Complete your details with the course passcode from Coach Max')}
          </p>

          {/* Error Alert */}
          {authError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {/* ─── Sign In Form ─── */}
          {authMode === 'signin' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <p className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-sm text-blue-950 leading-relaxed">
                <strong>MaxUp ID</strong> · {tx('ใช้บัญชีเดียวกับ MaxUp Quiz', 'Use the same account as MaxUp Quiz')}<br />
                {tx('ใช้รหัสผ่านที่ได้รับจากสถาบัน', 'Use the password issued by the academy')}
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('ชื่อผู้ใช้งาน', 'Username')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder={tx('กรอกชื่อผู้ใช้งาน เช่น max, fah', 'Enter your username')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none transition-all"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {tx('รหัสผ่าน', 'Password')}
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    placeholder={tx('กรอกรหัสผ่าน', 'Enter your password')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none transition-all"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAuthLoading}
                className="group w-full mt-2 py-3 px-4 bg-gradient-to-r from-[#FF7A00] to-[#F55D00] hover:from-[#F55D00] hover:to-[#E05000] active:scale-[0.99] text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md"
              >
                {isAuthLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{tx('กำลังเข้าสู่ระบบ...', 'Signing in...')}</span>
                  </>
                ) : (
                  <>
                    <span>{tx('เข้าสู่แดชบอร์ด', 'Access Dashboard')}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>

              {!onlyID && <p className="text-center text-xs text-slate-500 pt-2">
                {tx('ยังไม่มีบัญชีนักเรียน?', 'New student?')}{' '}
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className="text-[#0B48A1] font-semibold hover:text-[#001B48] cursor-pointer underline underline-offset-2"
                >
                  {tx('สมัครสมาชิก', 'Create Account')}
                </button>
              </p>}
              <p className="text-center text-xs text-slate-600 pt-1">
                {tx('ลืมรหัสผ่าน? ติดต่อครูแม็กเพื่อรีเซ็ต MaxUp ID', 'Forgot your password? Contact Coach Max to reset your MaxUp ID.')}
              </p>
            </form>
          ) : (
            /* ─── Sign Up Form ─── */
            <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-2.5 text-blue-900">
                <GraduationCap className="w-4 h-4 text-[#0B48A1] shrink-0" />
                <span className="text-[11px] leading-relaxed">
                  {tx(
                    'สำหรับนักเรียนเท่านั้น กรุณากรอกรหัสคอร์สที่ได้รับจากครูแม็ก',
                    'For students only. Please enter the course passcode provided by Coach Max.'
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('ชื่อ-นามสกุล', 'Full Name')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={tx('สมชาย ใจดี', 'Somchai Jaidee')}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('ชื่อเล่น', 'Nickname')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={tx('น้องนนท์', 'Non')}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('ชื่อผู้ใช้งาน', 'Username')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="non_student"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('รหัสผ่าน', 'Password')} *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder={tx('อย่างน้อย 4 ตัวอักษร', 'Min 4 characters')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  />
                </div>
              </div>

              {/* Course + Passcode */}
              {courses.length === 0 ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs text-amber-800">
                  {tx(
                    'ยังไม่มีคอร์สเปิดรับสมัคร กรุณาติดต่อครูแม็ก',
                    'No active courses available yet. Please contact Coach Max.'
                  )}
                </div>
              ) : (
                <div className="p-3.5 bg-blue-50/50 border border-blue-200/80 rounded-2xl space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#001B48]">
                    <BookOpen className="w-3.5 h-3.5 text-[#0B48A1]" />
                    <span>{tx('เลือกคอร์สและรหัสเข้าเรียน', 'Course & Passcode')}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7 min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {tx('คอร์สเรียน', 'Course')} *
                      </label>
                      <select
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-800 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-5 min-w-0">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        {tx('รหัสคอร์ส', 'Passcode')} *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          placeholder={tx('รหัสคอร์สของวิชาที่เลือก', 'Course code for the selected subject')}
                          value={coursePasscode}
                          onChange={(e) => setCoursePasscode(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg pl-7 pr-2.5 py-2 text-xs font-mono font-bold tracking-widest text-slate-900 uppercase focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                        />
                        <KeyRound className="w-3.5 h-3.5 text-[#0B48A1] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('ระดับชั้น', 'Grade Level')}
                  </label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  >
                    <option value="มัธยมศึกษาปีที่ 6">{tx('ม. 6', 'Grade 12')}</option>
                    <option value="มัธยมศึกษาปีที่ 5">{tx('ม. 5', 'Grade 11')}</option>
                    <option value="มัธยมศึกษาปีที่ 4">{tx('ม. 4', 'Grade 10')}</option>
                    <option value="มัธยมศึกษาปีที่ 3">{tx('ม. 3', 'Grade 9')}</option>
                    <option value="มัธยมศึกษาปีที่ 2">{tx('ม. 2', 'Grade 8')}</option>
                    <option value="มัธยมศึกษาปีที่ 1">{tx('ม. 1', 'Grade 7')}</option>
                    <option value="มัธยมศึกษาตอนต้น">{tx('ม. ต้น รวม', 'Junior High')}</option>
                    <option value="ซิ่ว / เตรียมสอบใหม่">{tx('ซิ่ว / เตรียมสอบใหม่', 'Gap Year')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tx('โรงเรียน', 'School')}
                  </label>
                  <input
                    type="text"
                    placeholder={tx('เช่น เตรียมอุดมศึกษา', 'e.g. Triam Udom')}
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-[#0B48A1]/30 focus:border-[#0B48A1] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isAuthLoading}
                className="group w-full py-3 px-4 bg-gradient-to-r from-[#FF7A00] to-[#F55D00] hover:from-[#F55D00] hover:to-[#E05000] active:scale-[0.99] text-white rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 mt-1 shadow-md"
              >
                {isAuthLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{tx('กำลังสร้างบัญชี...', 'Creating account...')}</span>
                  </>
                ) : (
                  <>
                    <span>{tx('ยืนยันสมัครสมาชิก', 'Complete Registration')}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
