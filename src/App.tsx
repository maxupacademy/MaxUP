/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { useUrlNavigation } from './lib/useUrlNavigation';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { Navbar } from './components/Navbar';
import { LessonLoggerModal } from './components/admin/LessonLoggerModal';
import { LoginView } from './components/auth/LoginView';
import { MaxUpLogo } from './components/brand/MaxUpLogo';
import { PumpkinMascot } from './components/brand/PumpkinMascot';
import { Lesson, StudySchedulePlan } from './types';
import { Shield } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';

const AdminDashboard = lazy(() =>
  import('./components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminContentSuite = lazy(() =>
  import('./components/admin/AdminContentSuite').then((m) => ({ default: m.AdminContentSuite }))
);
const StudentManager = lazy(() =>
  import('./components/admin/StudentManager').then((m) => ({ default: m.StudentManager }))
);
const StudentDashboard = lazy(() =>
  import('./components/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const CourseLearningHub = lazy(() =>
  import('./components/learning/CourseLearningHub').then((m) => ({ default: m.CourseLearningHub }))
);
const SchedulePlannerView = lazy(() =>
  import('./components/schedule/SchedulePlannerView').then((m) => ({ default: m.SchedulePlannerView }))
);
const HomeworkSuite = lazy(() =>
  import('./components/homework/HomeworkSuite').then((m) => ({ default: m.HomeworkSuite }))
);

const VALID_VIEWS = [
  'overview',
  'learning-hub',
  'schedule',
  'admin-suite',
  'students',
  'home',
  'my-lessons',
  'my-syllabus',
  'my-materials',
  'my-videos',
  'my-homework',
] as const;

type AppView = (typeof VALID_VIEWS)[number];

const MainContent: React.FC = () => {
  const {
    currentUser,
    currentUserRole,
    isLoggedIn,
  } = useApp();
  const { tx } = useLanguage();

  const defaultView: AppView = currentUserRole === 'admin' ? 'overview' : 'home';
  const { activeView: currentTab, navigate } = useUrlNavigation<AppView>(defaultView, VALID_VIEWS);

  const setCurrentTab = useCallback(
    (nextTab: string) => {
      if ((VALID_VIEWS as readonly string[]).includes(nextTab)) {
        navigate(nextTab as AppView);
      }
    },
    [navigate]
  );

  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editingPlan, setEditingPlan] = useState<StudySchedulePlan | null>(null);
  const [selectedPlanIdForModal, setSelectedPlanIdForModal] = useState<string | null>(null);
  const [initialDateForModal, setInitialDateForModal] = useState<string | null>(null);
  const [initialSessionTypeForModal, setInitialSessionTypeForModal] = useState<'completed' | 'upcoming' | undefined>(undefined);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Sync default dashboard tab whenever role changes or user logs in
  useEffect(() => {
    if (isLoggedIn) {
      if (currentUserRole === 'admin') {
        if (currentTab === 'home' || currentTab === 'my-lessons' || !currentTab) {
          navigate('overview', {}, true);
        }
      } else {
        if (currentTab === 'overview' || currentTab === 'admin-suite' || currentTab === 'students' || !currentTab) {
          navigate('home', {}, true);
        }
      }
    }
  }, [isLoggedIn, currentUserRole, currentTab, navigate]);

  const handleLoginSuccess = () => {
    setShowLoginModal(false);
    // Keep valid deep links. The role guard above redirects only when the
    // requested view is not available to the account that just signed in.
  };

  if (!isLoggedIn || showLoginModal) {
    return (
      <div className="relative">
        {showLoginModal && isLoggedIn && (
          <button
            onClick={() => setShowLoginModal(false)}
            className="fixed top-4 left-4 z-50 px-3.5 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-md transition-all border border-slate-700 backdrop-blur-xs"
          >
            ← {tx('กลับสู่แดชบอร์ด', 'Back to Dashboard')} ({currentUser?.nickname || tx('ผู้ใช้', 'User')})
          </button>
        )}
        <LoginView onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  const handleOpenSessionModal = (options?: {
    planId?: string;
    editPlan?: StudySchedulePlan;
    editLesson?: Lesson;
    date?: string;
    sessionType?: 'completed' | 'upcoming';
  }) => {
    setEditingLesson(options?.editLesson || null);
    setEditingPlan(options?.editPlan || null);
    setSelectedPlanIdForModal(options?.planId || null);
    setInitialDateForModal(options?.date || null);
    setInitialSessionTypeForModal(options?.sessionType);
    setIsLessonModalOpen(true);
  };

  const handleOpenAddLesson = (planId?: string | unknown, sessionType?: 'completed' | 'upcoming') => {
    const cleanPlanId = typeof planId === 'string' ? planId : undefined;
    const cleanSessionType = sessionType === 'completed' || sessionType === 'upcoming' ? sessionType : undefined;
    handleOpenSessionModal({ planId: cleanPlanId, sessionType: cleanSessionType });
  };

  const handleOpenEditLesson = (lesson: Lesson) => {
    handleOpenSessionModal({ editLesson: lesson });
  };

  const handleCloseLessonModal = () => {
    setIsLessonModalOpen(false);
    setEditingLesson(null);
    setEditingPlan(null);
    setSelectedPlanIdForModal(null);
    setInitialDateForModal(null);
    setInitialSessionTypeForModal(undefined);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-800 font-['Prompt',sans-serif]">
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenLessonModal={handleOpenAddLesson}
        onOpenLogin={() => setShowLoginModal(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200/80 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 shadow-2xs">
              <PumpkinMascot pose="thinking" size="md" />
              <span className="text-xs font-medium text-slate-500">
                {tx('กำลังโหลดหน้าต่าง...', 'Loading view...')}
              </span>
            </div>
          }
        >
          {currentUserRole === 'admin' ? (
            <>
              {currentTab === 'overview' && (
                <AdminDashboard
                  onOpenLessonModal={handleOpenAddLesson}
                  onEditLesson={handleOpenEditLesson}
                  onNavigateToSyllabus={() => setCurrentTab('learning-hub')}
                  onNavigateToStudents={() => setCurrentTab('students')}
                  onNavigateToSchedule={() => setCurrentTab('schedule')}
                />
              )}
              {currentTab === 'learning-hub' && <CourseLearningHub />}
              {currentTab === 'schedule' && (
                <SchedulePlannerView onOpenSessionModal={handleOpenSessionModal} />
              )}
              {currentTab === 'admin-suite' && <AdminContentSuite />}
              {currentTab === 'students' && <StudentManager />}
            </>
          ) : (
            <>
              {(currentTab === 'home' || currentTab === 'my-lessons') && (
                <StudentDashboard currentTab={currentTab} setCurrentTab={setCurrentTab} />
              )}
              {currentTab === 'schedule' && <SchedulePlannerView />}
              {currentTab === 'learning-hub' && <CourseLearningHub initialSubTab="syllabus" />}
              {currentTab === 'my-syllabus' && <CourseLearningHub initialSubTab="syllabus" />}
              {currentTab === 'my-materials' && <CourseLearningHub initialSubTab="materials" />}
              {currentTab === 'my-videos' && <CourseLearningHub initialSubTab="videos" />}
              {currentTab === 'my-homework' && <HomeworkSuite />}
            </>
          )}
        </Suspense>
      </main>

      {/* Lesson Logger / Editor Modal */}
      <LessonLoggerModal
        isOpen={isLessonModalOpen}
        onClose={handleCloseLessonModal}
        editLesson={editingLesson}
        editPlan={editingPlan}
        initialPlanId={selectedPlanIdForModal}
        initialDate={initialDateForModal}
        initialSessionType={initialSessionTypeForModal}
      />

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-6 mt-12 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MaxUpLogo size="sm" />
            <span className="text-slate-300">·</span>
            <span>
              {tx(
                'แพลตฟอร์มการเรียนรู้และติดตามการสอน MaxUp Academy',
                'MaxUp Academy Learning & Progress Platform'
              )}
            </span>
          </div>

          <div className="flex items-center gap-4 text-slate-500">
            <span className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-900" />
              <span>
                {tx('ผู้ใช้งาน:', 'Signed in as:')}{' '}
                <strong className="text-slate-700">
                  {currentUserRole === 'admin'
                    ? tx('ครูพี่แม็ก', 'Coach Max')
                    : currentUser?.nickname}
                </strong>
              </span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AppProvider>
          <MainContent />
        </AppProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
