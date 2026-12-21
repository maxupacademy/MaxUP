export type UserRole = 'admin' | 'student';
export interface StudyGroup {
  id: string;
  name: string; // เช่น "กลุ่มติวเข้ม สอวน.", "กลุ่ม ม.6 ตะลุยโจทย์"
  studentIds: string[]; // รายชื่อ ID นักเรียนในกลุ่ม
  courseId?: string; // วิชาหลักที่เรียนด้วยกัน
  description?: string;
  color?: string; // สีสำหรับ Badge แสดงผล
  createdAt: string;
}


export interface UserProfile {
  id: string;
  role: UserRole;
  fullName: string;
  nickname: string;
  username?: string;
  password?: string;
  enrolledCourseIds?: string[];
  avatarUrl?: string;
  targetExam?: string;
  targetFaculty?: string;
  school?: string;
  grade?: string;
  isActive: boolean;
  createdAt: string;
  totalHoursTaught?: number;
}

export interface Subtopic {
  archived?: boolean;
  id: string;
  topicId: string;
  parentId?: string; // ID ของหัวข้อแม่ หากเป็นหัวข้อย่อยขั้นที่ 2, 3 หรือ 4
  level?: 1 | 2 | 3 | 4; // ระดับขั้นหัวข้อย่อย: 1 = ขั้นที่ 1 (หลัก), 2 = ขั้นที่ 2 (ย่อย), 3 = ขั้นที่ 3 (ย่อยลึก), 4 = ขั้นที่ 4 (เจาะลึกพิเศษ/ข้อสอบแข่งขัน)
  name: string;
  description?: string;
  sortOrder: number;
  difficulty?: 'basic' | 'intermediate' | 'advanced';
  keyPoints?: string[];
  googleDriveUrl?: string; // ลิงก์ Google Drive ชีท/เอกสารประจำหัวข้อ
  handwrittenSolutionUrl?: string; // ลิงก์เฉลยจากการเขียนลายมือครู Max (Handwritten Solution)
}

export interface Topic {
  archived?: boolean;
  id: string;
  subjectId: string; // Course ID
  name: string;
  nameEn?: string;
  sortOrder: number;
  subtopics: Subtopic[];
  googleDriveUrl?: string; // ลิงก์ Google Drive โฟลเดอร์/ชีทประจำบท
  handwrittenSolutionUrl?: string; // ลิงก์เฉลยจากการเขียนลายมือประจำบท
}

// Course represents a learning course (คอร์สเรียน)
export interface Course {
  archived?: boolean;
  syllabusVersion?: string;
  id: string;
  name: string;
  code: string;
  description: string;
  gradeLevel?: string;
  topics: Topic[];
  badgeColor?: string;
  passcode?: string; // รหัสผ่านสำหรับให้นักเรียนกรอกเพื่อเข้าเรียนคอร์สนี้
  googleDriveFolderUrl?: string; // ลิงก์ Google Drive โฟลเดอร์รวมของคอร์ส
}

// Backward-compatible alias
export type Subject = Course;

export interface HomeworkSubmission {
  id: string;
  homeworkId: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  submissionType: 'pdf' | 'image' | 'text';
  fileData?: string; // Base64 data URL for PDF or image
  fileName?: string;
  fileSize?: string;
  textAnswer?: string; // Math and chemistry formatted text
  score?: number;
  maxScore?: number;
  feedback?: string;
  status: 'submitted' | 'graded';
}

export type HomeworkStatus =
  | 'pending'          // Legacy / newly assigned
  | 'submitted'        // Student submitted link/work
  | 'graded'           // Teacher graded & gave feedback
  | 'revision_needed'; // Teacher requested redo

export interface Homework {
  id: string;
  lessonId?: string;
  courseId: string;
  topicId?: string;
  studentId: string; // 'all' or specific studentId
  title: string;
  description: string;
  attachmentUrl?: string;      // Teacher's problem sheet Drive URL
  dueDate: string;
  status: HomeworkStatus | string;
  submissionNote?: string;
  allowedSubmissionTypes?: ('pdf' | 'image' | 'text')[];
  googleDriveUrl?: string; // ลิงก์ Google Drive โจทย์การบ้าน
  questionFile?: {
    name: string;
    fileData?: string;
    fileType: 'pdf' | 'image';
  };
  maxScore?: number;
  submissions?: HomeworkSubmission[];
  // --- New Full-Loop Fields ---
  submissionUrl?: string;      // Student's answer link (Google Drive / Image / Doc)
  submittedAt?: string;        // ISO timestamp when submitted
  earnedScore?: number;        // Actual score given by teacher
  teacherFeedback?: string;    // Encouraging feedback ("พี่สอนน้อง" tone)
  solutionUrl?: string;        // Handwritten solution link unlocked after submission/grading
  gradedAt?: string;           // ISO timestamp when graded
}

export interface LessonAttachment {
  id: string;
  name: string;
  fileType: 'pdf' | 'doc' | 'image' | 'link';
  url?: string;
  driveUrl?: string;
  size?: string;
}

export interface Lesson {
  id: string;
  studentId: string;
  subjectId: string; // Course ID
  lessonDate: string; // YYYY-MM-DD
  startTime: string;  // HH:mm
  endTime: string;    // HH:mm
  durationMinutes: number;
  subtopicIds: string[];
  contentDetail: string;
  score: number;
  scoreScale: '1-5' | '0-100';
  teacherNote?: string;
  homework?: Homework;
  attachments?: LessonAttachment[];
  googleDriveUrl?: string;
  handwrittenSolutionUrl?: string; // ลิงก์เฉลยจากการเขียนลายมือครู Max
  schedulePlanId?: string; // เชื่อมโยงกับตารางสอน (StudySchedulePlan)
  groupId?: string; // เชื่อมโยงกับกลุ่มเรียน (StudyGroup) หากเรียนเป็นกลุ่ม
  studentIds?: string[]; // รายชื่อเพื่อนร่วมคลาส
  createdAt: string;
}

export type TopicLearningStatus = 'not_started' | 'in_progress' | 'completed' | 'mastered';

export interface StudentTopicProgress {
  subtopicId: string;
  status: TopicLearningStatus;
  lastStudiedDate?: string;
  studyCount?: number; // จำนวนครั้งที่เรียนหัวข้อนี้ (เช่น เรียนซ้ำ 2 ครั้ง)
  quizScore?: number;
  notes?: string;
  handwrittenSolutionUrl?: string; // ลิงก์เฉลยลายมือสำหรับหัวข้อนี้
}

export interface VideoLesson {
  id: string;
  subjectId: string; // Course ID
  topicId: string;
  subtopicId?: string;
  title: string;
  description: string;
  youtubeUrl: string;
  youtubeId: string;
  durationMinutes: number;
  sortOrder: number;
  tags?: string[];
}

export interface VideoProgress {
  videoId: string;
  watched: boolean;
  watchedAt?: string;
  lastPositionSeconds?: number;
}

// แผนตารางเรียนล่วงหน้า & วางแผนเนื้อหารายชั่วโมง
export interface StudySchedulePlan {
  id: string;
  courseId: string;
  studentId: string; // 'all' หรือ studentId เฉพาะ หรือ 'group'
  studentIds?: string[]; // รายชื่อนักเรียนทุกคนในคาบนี้ (กรณีเรียนเป็นกลุ่ม)
  groupId?: string; // เชื่อมโยงกับกลุ่มเรียน (StudyGroup)
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationHours: number;
  plannedSubtopicIds: string[]; // หัวข้อใน Syllabus ที่จะเรียนล่วงหน้า
  plannedContentDescription: string; // เนื้อหาที่จะเรียน
  preparationNote?: string; // ข้อความเตรียมตัวก่อนเรียน / เอกสารที่ต้องเตรียม
  googleDriveUrl?: string; // ลิงก์ Google Drive เอกสารประจำคาบนี้
  status: 'upcoming' | 'completed' | 'cancelled';
  lessonId?: string; // เชื่อมโยงกับคาบเรียนที่บันทึกแล้ว (Lesson)
  score?: number;
  scoreScale?: '1-5' | '0-100';
  handwrittenSolutionUrl?: string;
  homework?: Homework;
  createdAt: string;

  // ระบบชำระเงินสำหรับคาบเรียน (PromptPay Payment & Slip Verification)
  priceAmount?: number; // ค่าเรียน (บาท) - ครูสามารถกรอกเองได้ มีค่าแนะนำ เช่น ชั่วโมงละ 250 บ.
  promptPayNumber?: string; // หมายเลขพร้อมเพย์ (เบอร์มือถือ หรือ เลขบัตรประชาชน)
  promptPayAccountName?: string; // ชื่อบัญชีผู้รับเงิน เช่น "ครูพี่แม็ก (ธนดล)"
  promptPayQrUrl?: string; // รูป QR Code พร้อมเพย์ หรือ ลิงก์รูป QR Code ของครู
  paymentStatus?: 'pending' | 'slip_uploaded' | 'paid'; // สถานะ: รอชำระ, แนบสลิปแล้วรอตรวจ, ชำระเงินสำเร็จ
  paymentSlipUrl?: string; // รูปภาพสลิปที่นักเรียนแนบ
  paymentSlipNote?: string; // บันทึกจากนักเรียน เช่น เวลาที่โอนเงิน
  slipUploadedAt?: string; // เวลาที่แนบสลิป
  paidAt?: string; // เวลาที่คุณครูกดยืนยันชำระเงิน
  confirmedByTeacher?: boolean; // ครูกดยืนยันการตรวจสอบสลิปแล้ว
}

export interface MaterialPage {
  pageNumber: number;
  title: string;
  subtitle?: string;
  content: string[];
  keyFormulas?: string[];
  tips?: string[];
}

export interface CourseMaterial {
  id: string;
  courseId: string;
  topicId?: string;
  subtopicId?: string;
  title: string;
  description: string;
  category: 'ชีทสรุปสูตร' | 'ใบงานแบบฝึกหัด' | 'ข้อสอบเก่า' | 'เฉลยละเอียด';
  fileType: 'pdf' | 'doc' | 'sheet';
  fileSize: string;
  downloadCount: number;
  updatedAt: string;
  driveUrl?: string; // ลิงก์ Google Drive สำหรับเปิดหรือดาวน์โหลดเอกสาร
  fileData?: string; // Optional embedded data URL
  isProtected?: boolean;
  embeddedPages?: MaterialPage[];
}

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
