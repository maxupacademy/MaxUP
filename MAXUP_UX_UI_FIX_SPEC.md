# 🛠️ MaxUp Academy — UX/UI & Full-Loop Upgrade Specification (For Local AI Agent)

> **Target Project:** `MaxUP_Web` (React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4 + Firebase v12)  
> **Design System Compliance:** Must strictly follow `DESIGN.md` (Colors: Royal Navy `#001B48` / `#0B48A1`, Action Orange `#FF7A00`, Highlight Amber `#FBBF24`, Accent Violet `#7C3AED`, Light Bg `#F8FAFC`, NO pitch black `#000000` or `bg-slate-950`).  
> **Execution Rule for Local AI:** Read each target file in `src/` before editing. Apply surgical updates without breaking existing Firebase logic or Syllabus tracking features. Run `npm run lint` (`tsc --noEmit`) and `npm run build` after each phase to verify zero TypeScript errors.

---

## 📋 Overview of 6 Upgrade Phases

1. **Phase 1: Browser History & Mobile Back-Button Support (`src/lib/useUrlNavigation.ts` + `src/App.tsx`)** — Prevent accidental swipe-back exits on iOS/iPadOS/Android and support shareable deep links.
2. **Phase 2: End-to-End Homework Submission & Grading Loop (`src/types/index.ts`, `firebase-blueprint.json`, `src/context/AppContext.tsx`, `src/components/homework/HomeworkSuite.tsx`)** — Allow students to submit Drive/file links & notes, and allow teachers to grade (`earnedScore` + `teacherFeedback`).
3. **Phase 3: End-to-End Payment & Slip Verification Loop (`src/types/index.ts`, `src/components/payment/PromptPayPaymentModal.tsx`, `src/components/admin/AdminDashboard.tsx`, `firestore.rules`)** — Record payment notifications after QR scan so parents don't need to re-send slips in chat, with 1-click teacher approval.
4. **Phase 4: Mobile-First `LessonLoggerModal.tsx` Refactor** — Convert tall modal into a responsive 2-Step Wizard / sticky-footer drawer (`max-h-[92dvh]`) so mobile/iPad keyboards never block the Save button.
5. **Phase 5: Safe Math Snippet Sanitizer & Google Drive Link Guard (`src/lib/contentGuards.ts` + `PdfMaterialReaderModal.tsx`)** — Prevent broken LaTeX syntax when truncating card previews and catch restricted Google Drive links before iframe failure.
6. **Phase 6: Performance & Security Cleanup (`src/data/courseLoader.ts`, `App.tsx` Lazy Loading, `.gitignore`, `public/architecture.html`)** — Lazy-load 580 KB of syllabus `.ts` files on demand and secure local config files.

---

## 🚀 Phase 1: Browser History & Mobile Back-Button Support

### Problem
Currently, switching views in `App.tsx` only mutates React state. When students or teachers swipe back on mobile/iPad or refresh the browser, they lose their current view or exit the website completely.

### Implementation Steps

#### 1.1 Create `src/lib/useUrlNavigation.ts`
Create this lightweight History API hook (zero external dependencies required; works seamlessly with `vercel.json` SPA rewrites):

```ts
import { useState, useEffect, useCallback } from 'react';

export interface NavState<T extends string> {
  view: T;
  params: Record<string, string>;
}

export function useUrlNavigation<T extends string>(
  defaultView: T,
  validViews: readonly T[]
) {
  const readFromUrl = useCallback((): NavState<T> => {
    const searchParams = new URLSearchParams(window.location.search);
    const rawView = searchParams.get('view') as T | null;
    const view = rawView && validViews.includes(rawView) ? rawView : defaultView;

    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      if (key !== 'view') params[key] = value;
    });

    return { view, params };
  }, [defaultView, validViews]);

  const [navState, setNavState] = useState<NavState<T>>(readFromUrl);

  useEffect(() => {
    const handlePopState = () => {
      setNavState(readFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [readFromUrl]);

  const navigate = useCallback(
    (nextView: T, nextParams: Record<string, string | undefined> = {}, replace = false) => {
      const searchParams = new URLSearchParams();
      searchParams.set('view', nextView);

      Object.entries(nextParams).forEach(([k, v]) => {
        if (v !== undefined && v !== '') {
          searchParams.set(k, v);
        }
      });

      const nextUrl = `${window.location.pathname}?${searchParams.toString()}`;
      if (replace) {
        window.history.replaceState({ view: nextView }, '', nextUrl);
      } else {
        window.history.pushState({ view: nextView }, '', nextUrl);
      }

      const cleanParams: Record<string, string> = {};
      Object.entries(nextParams).forEach(([k, v]) => {
        if (v !== undefined && v !== '') cleanParams[k] = v;
      });

      setNavState({ view: nextView, params: cleanParams });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  return {
    activeView: navState.view,
    routeParams: navState.params,
    navigate,
  };
}
```

#### 1.2 Integrate into `src/App.tsx` & `src/components/Navbar.tsx`
1. Inspect `src/App.tsx` to identify the union type of active tabs/views (e.g., `'dashboard' | 'syllabus' | 'schedule' | 'homework' | 'materials' | 'videos' | 'students'`).
2. Replace `const [activeTab, setActiveTab] = useState(...)` with `useUrlNavigation`.
3. Ensure modals (`LessonLoggerModal`, `PdfMaterialReaderModal`, `PromptPayPaymentModal`) also listen to the `Escape` key and optionally push a `#modal` hash or close cleanly before navigating away.

---

## 📝 Phase 2: Complete Homework Submission & Grading Loop

### Problem
In `firebase-blueprint.json`, `Homework` only tracks `status` and `maxScore`. Students have no way to attach their completed Google Drive link/answer note, and teachers have no fields to save `earnedScore` and `teacherFeedback`.

### Implementation Steps

#### 2.1 Update `src/types/index.ts` & `firebase-blueprint.json`
Inspect `src/types/index.ts` and extend the `Homework` interface (keep existing fields intact so old records still work):

```ts
export type HomeworkStatus =
  | 'pending'          // Legacy / newly assigned
  | 'submitted'        // Student submitted link/work
  | 'graded'           // Teacher graded & gave feedback
  | 'revision_needed'; // Teacher requested redo

export interface Homework {
  id: string;
  courseId: string;
  studentId?: string;
  title: string;
  description?: string;
  attachmentUrl?: string;      // Teacher's problem sheet Drive URL
  dueDate: string;
  status: HomeworkStatus | string;
  maxScore?: number;

  // --- New Full-Loop Fields ---
  submissionUrl?: string;      // Student's answer link (Google Drive / Image / Doc)
  submissionNote?: string;     // Student's message or question for teacher
  submittedAt?: string;        // ISO timestamp when submitted
  earnedScore?: number;        // Actual score given by teacher
  teacherFeedback?: string;    // Encouraging feedback ("พี่สอนน้อง" tone)
  solutionUrl?: string;        // Handwritten solution link unlocked after submission/grading
  gradedAt?: string;           // ISO timestamp when graded
}
```

*(Also update `firebase-blueprint.json` under `entities.Homework.properties` to document these new fields).*

#### 2.2 Add Context Actions in `src/context/AppContext.tsx`
Add two Firestore update methods to `AppContext`:

```ts
// 1. Student submits homework
const submitHomework = async (
  homeworkId: string,
  payload: { submissionUrl: string; submissionNote?: string }
) => {
  const hwRef = doc(db, 'homeworks', homeworkId);
  const updates = {
    submissionUrl: payload.submissionUrl.trim(),
    submissionNote: payload.submissionNote?.trim() || '',
    submittedAt: new Date().toISOString(),
    status: 'submitted' as const,
  };
  await updateDoc(hwRef, updates);
};

// 2. Admin/Tutor grades homework
const gradeHomework = async (
  homeworkId: string,
  payload: {
    earnedScore: number;
    teacherFeedback: string;
    status: 'graded' | 'revision_needed';
    solutionUrl?: string;
  }
) => {
  const hwRef = doc(db, 'homeworks', homeworkId);
  const updates = {
    earnedScore: payload.earnedScore,
    teacherFeedback: payload.teacherFeedback.trim(),
    status: payload.status,
    ...(payload.solutionUrl !== undefined ? { solutionUrl: payload.solutionUrl.trim() } : {}),
    gradedAt: new Date().toISOString(),
  };
  await updateDoc(hwRef, updates);
};
```

#### 2.3 Upgrade UI in `src/components/homework/HomeworkSuite.tsx`
- **Student View:**
  - Add a **"ส่งการบ้าน / แนบลิงก์งาน"** button on `pending` or `revision_needed` cards.
  - Validate the URL with `validateGoogleDriveLink` (from Phase 5) and show a friendly reminder: *"อย่าลืมตั้งค่าแชร์ไฟล์เป็น 'ทุกคนที่มีลิงก์ดูได้' นะครับน้อง"*
  - When `status === 'graded'`, display a highlight score badge (`earnedScore / maxScore`) in Action Orange (`bg-[#FF7A00]/10 text-[#FF7A00]`) + Teacher Feedback callout in Sunshine Amber (`bg-amber-400/15 border-amber-400/40`) + unlock button for `solutionUrl` if provided.
  - If all homeworks are `submitted` or `graded`, render `PumpkinMascot` (`sleep` / `happy` state per `DESIGN.md`).
- **Admin/Tutor View:**
  - Add filter tabs: `ทั้งหมด` | `รอตรวจ (Submitted)` | `ยังไม่ส่ง` | `ตรวจแล้ว`
  - Add an inline **"ตรวจให้คะแนน"** drawer/panel where the teacher clicks the student's `submissionUrl`, enters `earnedScore`, writes `teacherFeedback`, optionally pastes `solutionUrl`, and clicks **"บันทึกผลตรวจ"** (`bg-[#FF7A00] hover:bg-[#F55D00] text-white rounded-xl`).

---

## 💳 Phase 3: Complete Payment & Slip Verification Loop

### Problem
`PromptPayPaymentModal.tsx` generates a PromptPay QR code, but nothing is saved to Firestore after scanning. Parents must switch to LINE to send screenshots, and the tutor cannot track pending/paid packages in the web app.

### Implementation Steps

#### 3.1 Add `PaymentRecord` to `src/types/index.ts` & `firebase-blueprint.json`
```ts
export type PaymentStatus = 'pending_review' | 'verified' | 'rejected';

export interface PaymentRecord {
  id: string;
  studentId: string;
  studentName: string;
  courseId?: string;
  courseName?: string;
  amount: number;
  hoursPurchased?: number;
  transferDate: string;        // YYYY-MM-DD
  transferTime: string;        // HH:mm
  slipLast4Digits?: string;    // Optional ref or last 4 digits of account/slip
  slipDriveUrl?: string;       // Optional link to slip image
  note?: string;
  status: PaymentStatus;
  createdAt: string;
  verifiedAt?: string;
}
```
Add `/payments/{paymentId}` to `firebase-blueprint.json` and `firestore.rules`:
- Students (`request.auth != null`) can **create** their own payment record (`request.resource.data.studentId == request.auth.uid && request.resource.data.status == 'pending_review'`) and **read** only records where `resource.data.studentId == request.auth.uid`.
- Only Admin can **read all** and **update** `status` to `'verified' | 'rejected'`.

#### 3.2 Upgrade `src/components/payment/PromptPayPaymentModal.tsx`
Turn the modal into a clean 2-step flow:
1. **Step 1 (สแกนชำระเงิน):** Show course/package, amount, generated QR code, and **"สแกนโอนเรียบร้อยแล้ว -> แจ้งโอนเงิน"** button.
2. **Step 2 (ยืนยันเวลาโอน):** Pre-fill today's date & current time (`HH:mm`), optional input for slip link or last 4 digits/note, and **"ส่งแจ้งยอดโอนให้ครูพี่ Max"** button -> writes a `pending_review` document to `/payments`.
3. **Success State:** Show `PumpkinMascot` (`happy`) with reassurance that the payment notification has been recorded.

#### 3.3 Add Pending Payment Widget in `src/components/admin/AdminDashboard.tsx`
- Display a **"รายการแจ้งโอนรอตรวจสอบ"** card when `payments.filter(p => p.status === 'pending_review').length > 0`.
- Provide **"ยืนยันยอดโอน"** (`bg-[#0B48A1] text-white`) and **"ปฏิเสธ/ตรวจสอบใหม่"** buttons right on the dashboard.

---

## 📱 Phase 4: Mobile-First `LessonLoggerModal.tsx` Refactor

### Problem
`LessonLoggerModal.tsx` (~47 KB) packs student/group selection, date/time calculation, multi-level syllabus picker, lesson detail notes, sheet URL, and handwritten solution URL into a single tall modal. On mobile/iPad portrait screens, scrolling breaks and the virtual keyboard hides the submit button.

### Implementation Steps
1. **Responsive Modal Shell:**
   - On mobile (`< md`): Render as a bottom-anchored sheet: `fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] rounded-t-2xl bg-white flex flex-col shadow-2xl`.
   - On desktop (`md:`): Keep centered modal `md:inset-auto md:max-w-2xl md:rounded-2xl md:max-h-[88vh]`.
2. **Sticky Header + Step Switcher + Sticky Footer:**
   - **Header (`shrink-0 border-b border-slate-200/80 px-5 py-4`):** Title + 2 Step Pills:
     - **ขั้นที่ 1: ผู้เรียน & เวลาเรียน** (Student/Group, Course, Date, Start/End Time, Auto-calculated Duration badge in `Fira Code` font).
     - **ขั้นที่ 2: บทเรียน & เอกสารแนบ** (`HierarchicalTopicSelector`, Lesson Note, Score, Google Drive Sheet URL, Handwritten Solution URL).
   - **Scrollable Body (`flex-1 overflow-y-auto overscroll-contain px-5 py-4`):** Render Step 1 or Step 2 on mobile (or show a toggle to view all on desktop `lg:` if preferred).
   - **Footer (`shrink-0 border-t border-slate-200/80 bg-[#F8FAFC] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`):**
     - Step 1 shows **"ถัดไป: เลือกหัวข้อที่เรียน →"** (`bg-[#0B48A1] text-white rounded-xl`).
     - Step 2 shows **"← ย้อนกลับ"** (outline) and **"บันทึกคาบเรียน"** (`bg-[#FF7A00] hover:bg-[#F55D00] text-white rounded-xl`).

---

## 🛡️ Phase 5: Safe Math Snippet Sanitizer & Google Drive Link Guard

### Problem
1. Truncating text with `.slice(0, N)` in lesson/schedule cards can cut `$...$` or `$$...$$` in half, leaking raw broken LaTeX on screen.
2. Teachers sometimes paste Google Drive links that are still set to "Restricted" or use `/view` instead of `/preview` for embedded PDF viewing.

### Implementation Steps

#### 5.1 Create `src/lib/contentGuards.ts`
```ts
/**
 * Safely strips LaTeX delimiters for short plain-text card previews
 * so string truncation never leaves half-open $...$ blocks.
 */
export function formatSafePreviewText(rawText: string | undefined, maxLength = 120): string {
  if (!rawText) return '';
  const cleaned = rawText
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1/$2)')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength).trimEnd()}…`;
}

/**
 * Extracts Google Drive File ID and builds both a clean view URL and embed preview URL.
 */
export interface DriveLinkInfo {
  isValidDriveUrl: boolean;
  isFolder: boolean;
  fileId: string | null;
  embedPreviewUrl: string | null;
  directOpenUrl: string;
  warningMessage?: string;
}

export function parseGoogleDriveLink(rawUrl: string): DriveLinkInfo {
  const url = rawUrl.trim();
  if (!url) {
    return {
      isValidDriveUrl: false,
      isFolder: false,
      fileId: null,
      embedPreviewUrl: null,
      directOpenUrl: '',
    };
  }

  const folderMatch = url.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) {
    return {
      isValidDriveUrl: true,
      isFolder: true,
      fileId: folderMatch[1],
      embedPreviewUrl: null,
      directOpenUrl: url,
      warningMessage: 'ลิงก์นี้เป็นโฟลเดอร์ (ไม่สามารถพรีวิวแบบ PDF ในหน้าเว็บได้ แต่กดเปิดในแท็บใหม่ได้)',
    };
  }

  const fileMatch =
    url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/\/document\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/);

  if (fileMatch) {
    const fileId = fileMatch[1];
    return {
      isValidDriveUrl: true,
      isFolder: false,
      fileId,
      embedPreviewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      directOpenUrl: `https://drive.google.com/file/d/${fileId}/view`,
    };
  }

  return {
    isValidDriveUrl: false,
    isFolder: false,
    fileId: null,
    embedPreviewUrl: null,
    directOpenUrl: url,
    warningMessage: 'ไม่ใช่ลิงก์ไฟล์ Google Drive มาตรฐาน กรุณาตรวจสอบลิงก์อีกครั้ง',
  };
}
```

#### 5.2 Apply in Components
- Use `formatSafePreviewText()` anywhere `.slice()` or `line-clamp` summarizes `contentDetail` or `description` without `MathText.tsx`.
- Use `parseGoogleDriveLink()` inside:
  - `LessonLoggerModal.tsx` & `AdminContentSuite.tsx`: Show a subtle amber helper badge if the pasted link is a folder or non-Drive URL, plus a reminder to enable *"Anyone with the link can view"*.
  - `PdfMaterialReaderModal.tsx`: Always convert the iframe `src` to `embedPreviewUrl` (`/preview`), and render a prominent top-right fallback button **"เปิดไฟล์ในแท็บใหม่ / แอป Drive"** (`directOpenUrl`) in case iOS Safari blocks third-party Drive cookies in the iframe!

---

## ⚡ Phase 6: Bundle Optimization & Security Hygiene

### Problem
1. Static imports of `chemSeniorCourse.ts` (240 KB), `mathJuniorCourse.ts` (113 KB), `bioSeniorCourse.ts` (77 KB), `physSeniorCourse.ts` (70 KB), and `mathSeniorCourse.ts` (66 KB) add ~570 KB to the initial JS bundle.
2. `public/architecture.html` (829 KB) is publicly exposed and copied into `dist/` on every build.
3. `.gitignore` only has 81 bytes and may miss `.npmrc`, `.env.local`, or `.bat` scripts with credentials.

### Implementation Steps

#### 6.1 Dynamic Course Data Loader (`src/data/courseLoader.ts`)
Inspect how `src/data/*.ts` are imported in `initialData.ts` or `AppContext.tsx`. Create an async cached loader so heavy course trees are code-split into separate Vite chunks:

```ts
const courseCache = new Map<string, unknown>();

export async function loadCourseSyllabusByCode(courseKey: string) {
  if (courseCache.has(courseKey)) {
    return courseCache.get(courseKey);
  }

  let data: unknown;
  switch (courseKey) {
    case 'chem-senior':
      data = await import('./chemSeniorCourse');
      break;
    case 'math-junior':
      data = await import('./mathJuniorCourse');
      break;
    case 'math-senior':
      data = await import('./mathSeniorCourse');
      break;
    case 'phys-senior':
      data = await import('./physSeniorCourse');
      break;
    case 'bio-senior':
      data = await import('./bioSeniorCourse');
      break;
    default:
      data = null;
  }

  if (data) courseCache.set(courseKey, data);
  return data;
}
```
*(Adapt the `switch` keys and exported variable names to match the exact exports in `src/data/*.ts` and `src/data/initialData.ts`).*

#### 6.2 Lazy-Load Heavy Views in `src/App.tsx`
Wrap heavy admin and planner views with `React.lazy()` + `<Suspense>` using `PumpkinMascot` (`thinking` pose) as the loading fallback:
- `SyllabusManager` (~116 KB)
- `SchedulePlannerView` (~101 KB)
- `StudentDashboard` (~77 KB)
- `AdminContentSuite` (~63 KB)
- `StudentManager` (~61 KB)

#### 6.3 Relocate Internal Docs & Harden `.gitignore`
1. Move `public/architecture.html` -> `docs/architecture.html` so it is not deployed publicly to Vercel.
2. Update `.gitignore` to ensure none of the sensitive/local files are ever committed:
```gitignore
node_modules/
dist/
.env
.env.*
!.env.example
.npmrc
*.bat
*.log
.DS_Store
```
3. Audit `firestore.rules` to verify there is no global `allow read, write: if true;` rule left open in production.

---

## ✅ Final Verification Checklist for Local AI

Before finishing, run these checks in order and report results:
- [ ] `npm run lint` (`tsc --noEmit`) passes with **0 TypeScript errors**.
- [ ] `npm run build` succeeds and Vite output shows separate lazy-loaded chunks for `SyllabusManager`, `SchedulePlannerView`, and course data files.
- [ ] Pressing browser **Back / Forward** switches between views instead of leaving the app, and refreshing stays on the current view.
- [ ] Student can submit a Homework link + note, and Admin can grade it with `earnedScore` + `teacherFeedback`.
- [ ] PromptPay modal records a `pending_review` payment entry in Firestore, and Admin can approve it on `AdminDashboard`.
- [ ] `LessonLoggerModal` displays a sticky footer on mobile viewport (`375x812` and `768x1024`) without clipping buttons.
- [ ] All new UI elements strictly follow `DESIGN.md` colors (`#001B48`, `#0B48A1`, `#FF7A00`, `#FBBF24`, `#7C3AED`) with zero `#000000` / `bg-slate-950`.
