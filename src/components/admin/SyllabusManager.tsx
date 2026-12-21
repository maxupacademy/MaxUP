import { SyllabusStudio } from './SyllabusStudio';
import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { Subtopic, Topic, CourseMaterial } from '../../types';
import { PdfMaterialReaderModal } from '../learning/PdfMaterialReaderModal';
import {
  BookOpen,
  Plus,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  FolderPlus,
  FileText,
  Download,
  UploadCloud,
  X,
  FileCheck,
  ShieldCheck,
  Sparkles,
  Edit2,
  Trash2,
  ExternalLink,
  Flame,
  Calendar,
  Users,
  RotateCw,
  Link as LinkIcon,
  CornerDownRight,
  Layers,
  FolderOpen,
  Check,
  PenTool,
  Lock,
  Save,
  Loader2,
} from 'lucide-react';
import { MathText } from '../ui/MathText';

export const SyllabusManager: React.FC = () => {
  const {
    subjects,
    activeSubjectId,
    setActiveSubjectId,
    activeSubject,
    addSubject,
    addTopic,
    updateTopic,
    deleteTopic,
    addSubtopic,
    updateSubtopic,
    deleteSubtopic,
    currentUserRole,
    currentUser,
    students,
    lessons,
    progressMap,
    updateStudentTopicStatus,
    adjustStudentTopicCount,
    saveStudentProgress,
    materials,
    addMaterial,
    deleteMaterial,
    recordDownload,
  } = useApp();
  const { tx } = useLanguage();

  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>([]);
  // Multi-level subtopic accordion: track which parent subtopics are expanded
  const [expandedSubtopicIds, setExpandedSubtopicIds] = useState<string[]>([]);

  const toggleSubtopicAccordion = (subId: string) => {
    setExpandedSubtopicIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  // Student progress view filter (default to currentUser if student, or 'all' for complete overview if admin)
  const [selectedStudentFilterId, setSelectedStudentFilterId] = useState<string>('all');
  const effectiveStudentId =
    currentUserRole === 'student'
      ? currentUser?.id || ''
      : selectedStudentFilterId;

  // Auto-switch to the selected student's enrolled course if current subject is not enrolled
  useEffect(() => {
    if (currentUserRole === 'admin' && selectedStudentFilterId !== 'all') {
      const targetStudent = students.find((st) => st.id === selectedStudentFilterId);
      const studentEnrolled = targetStudent?.enrolledCourseIds || [];
      if (studentEnrolled.length > 0 && !studentEnrolled.includes(activeSubjectId)) {
        const firstMatch = subjects.find(
          (s) => studentEnrolled.includes(s.id) || studentEnrolled.includes(s.code)
        );
        if (firstMatch) {
          setActiveSubjectId(firstMatch.id);
        }
      }
    }
  }, [selectedStudentFilterId, students, currentUserRole, activeSubjectId, setActiveSubjectId, subjects]);

  // Save status feedback for manual study count adjustments
  const [progressSaveStatus, setProgressSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [progressSaveMessage, setProgressSaveMessage] = useState<string>('');

  const handleAdjustCount = async (subId: string, delta: number) => {
    if (effectiveStudentId === 'all') {
      setProgressSaveStatus('error');
      setProgressSaveMessage(
        tx(
          'กรุณาเลือกชื่อนักเรียนก่อนเพิ่ม/ลดรอบการเรียน',
          'Please select a student before adjusting study count'
        )
      );
      return;
    }
    setProgressSaveStatus('saving');
    setProgressSaveMessage(tx('กำลังบันทึก...', 'Saving...'));
    const ok = await adjustStudentTopicCount(effectiveStudentId, subId, delta);
    if (ok) {
      setProgressSaveStatus('saved');
      setProgressSaveMessage(tx('บันทึกจำนวนรอบแล้ว', 'Saved study count'));
    } else {
      setProgressSaveStatus('error');
      setProgressSaveMessage(
        tx(
          'บันทึกไม่สำเร็จ กรุณากดปุ่มบันทึกอีกครั้ง',
          'Save failed. Please click Save to retry'
        )
      );
    }
  };

  const handleExplicitSaveProgress = async () => {
    if (effectiveStudentId === 'all') {
      setProgressSaveStatus('error');
      setProgressSaveMessage(
        tx('กรุณาเลือกชื่อนักเรียนก่อนกดบันทึก', 'Please select a student before saving')
      );
      return;
    }
    setProgressSaveStatus('saving');
    setProgressSaveMessage(tx('กำลังบันทึก...', 'Saving...'));
    const ok = await saveStudentProgress(effectiveStudentId);
    if (ok) {
      setProgressSaveStatus('saved');
      setProgressSaveMessage(tx('บันทึกข้อมูลการเรียนลงระบบแล้ว', 'Progress saved to cloud'));
    } else {
      setProgressSaveStatus('error');
      setProgressSaveMessage(
        tx('บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 'Save failed. Please try again')
      );
    }
  };

  // Material reader modal
  const [selectedMaterialForReader, setSelectedMaterialForReader] = useState<CourseMaterial | null>(null);

  // Quick Edit Links (Google Drive & Handwritten Solution) modal state
  const [quickLinkSub, setQuickLinkSub] = useState<{
    topicId: string;
    sub: Subtopic;
    handwrittenSolutionUrl: string;
    googleDriveUrl: string;
  } | null>(null);

  // New Subject modal state
  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjDesc, setNewSubjDesc] = useState('');

  // New Topic modal states
  const [isAddingTopic, setIsAddingTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicNameEn, setNewTopicNameEn] = useState('');

  // Edit Topic modal state
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [editTopicName, setEditTopicName] = useState('');
  const [editTopicNameEn, setEditTopicNameEn] = useState('');

  // Subtopic modal state (Supports 3 Levels)
  const [activeTopicForSub, setActiveTopicForSub] = useState<string | null>(null);
  const [subModalLevel, setSubModalLevel] = useState<1 | 2 | 3>(1);
  const [subModalParentId, setSubModalParentId] = useState<string>('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubDesc, setNewSubDesc] = useState('');
  const [newSubDifficulty, setNewSubDifficulty] = useState<Subtopic['difficulty']>('intermediate');
  const [newSubGoogleDriveUrl, setNewSubGoogleDriveUrl] = useState('');
  const [newSubHandwrittenSolutionUrl, setNewSubHandwrittenSolutionUrl] = useState('');
  const [quickAddName, setQuickAddName] = useState<Record<string, string>>({});

  // Edit Subtopic modal state
  const [editingSub, setEditingSub] = useState<{ topicId: string; sub: Subtopic } | null>(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubDesc, setEditSubDesc] = useState('');
  const [editSubDifficulty, setEditSubDifficulty] = useState<Subtopic['difficulty']>('intermediate');
  const [editSubLevel, setEditSubLevel] = useState<1 | 2 | 3 | 4>(1);
  const [editSubParentId, setEditSubParentId] = useState<string>('');
  const [editSubGoogleDriveUrl, setEditSubGoogleDriveUrl] = useState('');
  const [editSubHandwrittenSolutionUrl, setEditSubHandwrittenSolutionUrl] = useState('');

  // Attach Google Drive Material directly to Topic Modal state
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);
  const [attachingTopic, setAttachingTopic] = useState<Topic | null>(null);
  const [attachTitle, setAttachTitle] = useState('');
  const [attachDriveUrl, setAttachDriveUrl] = useState('');
  const [attachDesc, setAttachDesc] = useState('');
  const [attachCategory, setAttachCategory] = useState<CourseMaterial['category']>('ชีทสรุปสูตร');

  const toggleTopic = (id: string) => {
    setExpandedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    addSubject(newSubjName.trim(), newSubjCode.trim() || 'NEW-101', newSubjDesc.trim());
    setNewSubjName('');
    setNewSubjCode('');
    setNewSubjDesc('');
    setIsAddingSubject(false);
  };

  const handleAddTopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;
    addTopic(activeSubjectId, newTopicName.trim(), newTopicNameEn.trim() || undefined);
    setNewTopicName('');
    setNewTopicNameEn('');
    setIsAddingTopic(false);
  };

  const handleAddSubtopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTopicForSub || !newSubName.trim()) return;
    addSubtopic(activeSubjectId, activeTopicForSub, {
      name: newSubName.trim(),
      description: newSubDesc.trim() || undefined,
      difficulty: newSubDifficulty,
      level: subModalLevel,
      parentId: subModalLevel > 1 ? subModalParentId || undefined : undefined,
      googleDriveUrl: newSubGoogleDriveUrl.trim() || undefined,
      handwrittenSolutionUrl: newSubHandwrittenSolutionUrl.trim() || undefined,
    });
    setNewSubName('');
    setNewSubDesc('');
    setNewSubGoogleDriveUrl('');
    setNewSubHandwrittenSolutionUrl('');
    setSubModalParentId('');
    setSubModalLevel(1);
    setActiveTopicForSub(null);
  };

  const handleQuickAddSubtopic = (topicId: string, parentId?: string, level: 1 | 2 | 3 = 1) => {
    const name = quickAddName[topicId]?.trim();
    if (!name) return;
    addSubtopic(activeSubjectId, topicId, {
      name,
      difficulty: 'intermediate',
      level,
      parentId,
    });
    setQuickAddName((prev) => ({ ...prev, [topicId]: '' }));
  };

  const handleEditTopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTopic || !editTopicName.trim()) return;
    updateTopic(activeSubjectId, editingTopic.id, editTopicName.trim(), editTopicNameEn.trim() || undefined);
    setEditingTopic(null);
  };

  const handleDeleteTopic = (topic: Topic) => {
    if (window.confirm(`ยืนยันการลบบทเรียน "${topic.name}" หรือไม่? (หัวข้อย่อยทั้งหมดในบทนี้จะถูกลบด้วย)`)) {
      deleteTopic(activeSubjectId, topic.id);
    }
  };

  const handleEditSubtopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub || !editSubName.trim()) return;
    updateSubtopic(activeSubjectId, editingSub.topicId, editingSub.sub.id, {
      name: editSubName.trim(),
      description: editSubDesc.trim() || undefined,
      difficulty: editSubDifficulty,
      level: editSubLevel,
      parentId: editSubLevel > 1 ? editSubParentId || undefined : undefined,
      googleDriveUrl: editSubGoogleDriveUrl.trim() || undefined,
      handwrittenSolutionUrl: editSubHandwrittenSolutionUrl.trim() || undefined,
    });
    setEditingSub(null);
  };

  const handleSaveQuickLinks = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickLinkSub) return;
    updateSubtopic(activeSubjectId, quickLinkSub.topicId, quickLinkSub.sub.id, {
      handwrittenSolutionUrl: quickLinkSub.handwrittenSolutionUrl.trim() || undefined,
      googleDriveUrl: quickLinkSub.googleDriveUrl.trim() || undefined,
    });
    if (effectiveStudentId && quickLinkSub.handwrittenSolutionUrl.trim()) {
      updateStudentTopicStatus(
        effectiveStudentId,
        quickLinkSub.sub.id,
        'completed',
        quickLinkSub.handwrittenSolutionUrl.trim()
      );
    }
    setQuickLinkSub(null);
  };

  const handleDeleteSubtopic = (topicId: string, sub: Subtopic) => {
    if (window.confirm(`ยืนยันการลบหัวข้อย่อย "${sub.name}" หรือไม่?`)) {
      deleteSubtopic(activeSubjectId, topicId, sub.id);
    }
  };

  const handleDeleteMaterial = (mat: CourseMaterial) => {
    if (window.confirm(`ยืนยันการลบไฟล์ "${mat.title}" หรือไม่?`)) {
      deleteMaterial(mat.id);
    }
  };

  const handleAttachSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachingTopic || !attachTitle.trim() || !attachDriveUrl.trim()) return;

    addMaterial({
      courseId: activeSubjectId,
      topicId: attachingTopic.id,
      title: attachTitle.trim(),
      description: attachDesc.trim() || `เอกสารประกอบบทเรียน: ${attachingTopic.name}`,
      category: attachCategory,
      fileType: 'pdf',
      fileSize: 'Google Drive',
      driveUrl: attachDriveUrl.trim(),
      isProtected: false,
    });

    setIsAttachModalOpen(false);
    setAttachingTopic(null);
    setAttachTitle('');
    setAttachDriveUrl('');
    setAttachDesc('');
  };

  const handleOpenMaterialForTopic = (topic: Topic) => {
    let match = materials.find(
      (m) => m.courseId === activeSubjectId && m.topicId === topic.id
    );
    if (!match) {
      match = materials.find((m) => m.courseId === activeSubjectId);
    }
    if (!match) {
      match = {
        id: `mat_gen_${topic.id}`,
        courseId: activeSubjectId,
        topicId: topic.id,
        title: `MaxUp_Summary_${topic.name.replace(/\s+/g, '_')}.pdf`,
        description: `สรุปเนื้อหา สูตรคำนวณ และแบบฝึกหัดบทที่: ${topic.name} (${activeSubject.name})`,
        category: 'ชีทสรุปสูตร',
        fileType: 'pdf',
        fileSize: '3.5 MB',
        downloadCount: 38,
        updatedAt: new Date().toISOString().split('T')[0],
        isProtected: true,
        embeddedPages: [
          {
            pageNumber: 1,
            title: topic.name,
            subtitle: `${activeSubject.name} • ${topic.nameEn || 'Course Summary'}`,
            content: topic.subtopics.map(
              (s, idx) => `${idx + 1}. ${s.name} — ${s.description || 'จุดเน้นสำคัญและแนวโจทย์ข้อสอบ'}`
            ),
            keyFormulas: [
              'ฝึกคำนวณและทบทวนทฤษฎีควบคู่กัน',
              'ทบทวนข้อสอบเก่าและเช็คหลุมพรางอย่างสม่ำเสมอ',
            ],
            tips: [
              'หัวข้อนี้ออกสอบบ่อยในแนวข้อสอบแข่งขันและ A-Level / เพิ่มคะแนนสอบโรงเรียน',
            ],
          },
        ],
      };
    }
    setSelectedMaterialForReader(match);
  };

  const handleOpenMaterialForSubtopic = (topic: Topic, sub: Subtopic) => {
    let match = materials.find(
      (m) =>
        m.courseId === activeSubjectId &&
        (m.subtopicId === sub.id || m.topicId === topic.id)
    );
    if (!match) {
      match = {
        id: `mat_sub_${sub.id}`,
        courseId: activeSubjectId,
        topicId: topic.id,
        subtopicId: sub.id,
        title: `MaxUp_${sub.name.replace(/\s+/g, '_')}.pdf`,
        description: `เอกสารเจาะลึกหัวข้อย่อย: ${sub.name} ในบท ${topic.name}`,
        category: 'ใบงานแบบฝึกหัด',
        fileType: 'pdf',
        fileSize: '2.1 MB',
        downloadCount: 29,
        updatedAt: new Date().toISOString().split('T')[0],
        isProtected: true,
        embeddedPages: [
          {
            pageNumber: 1,
            title: sub.name,
            subtitle: `บท: ${topic.name} • ความยาก: ${sub.difficulty || 'ปานกลาง'}`,
            content: [
              sub.description || 'เนื้อหาและแนวคิดสำคัญของหัวข้อย่อยนี้',
              ...(sub.keyPoints || ['ทำความเข้าใจนิยามและสมการหลัก', 'ฝึกตะลุยโจทย์และวิเคราะห์ผลลัพธ์']),
            ],
            keyFormulas: ['จดจำสูตรและหน่วยวัดให้แม่นยำ', 'ตรวจสอบความสมเหตุสมผลของคำตอบทุกครั้ง'],
            tips: ['หากติดขัดตรงจุดใด ให้ปรึกษาติวเตอร์ในคาบเรียนถัดไป'],
          },
        ],
      };
    }
    setSelectedMaterialForReader(match);
  };

  interface FlattenedSubtopic {
    sub: Subtopic;
    level: 1 | 2 | 3 | 4;
    numbering: string;
    parentName?: string;
    hasChildren?: boolean;
    childCount?: number;
    parentChain?: string[];
  }

  const getOrganizedSubtopics = (topic: Topic, topicIdx: number): FlattenedSubtopic[] => {
    const result: FlattenedSubtopic[] = [];
    const subs = topic.subtopics || [];
    const visited = new Set<string>();

    // Precalculate direct children map
    const childrenMap = new Map<string, Subtopic[]>();
    subs.forEach((s) => {
      if (s.parentId) {
        const list = childrenMap.get(s.parentId) || [];
        list.push(s);
        childrenMap.set(s.parentId, list);
      }
    });

    // Helper to count all descendants
    const countAllDescendants = (parentId: string): number => {
      const direct = childrenMap.get(parentId) || [];
      return direct.reduce((acc, c) => acc + 1 + countAllDescendants(c.id), 0);
    };

    // 1. Level 1 items (level === 1 OR (!parentId && level !== 2 && level !== 3 && level !== 4))
    const level1Items = subs.filter((s) => !s.parentId || s.level === 1);

    level1Items.forEach((l1, i) => {
      visited.add(l1.id);
      const num1 = `${topicIdx + 1}.${i + 1}`;
      const l1Children = childrenMap.get(l1.id) || [];
      result.push({
        sub: l1,
        level: 1,
        numbering: num1,
        hasChildren: l1Children.length > 0,
        childCount: countAllDescendants(l1.id),
        parentChain: [],
      });

      // 2. Level 2 items under l1
      const level2Items = subs.filter((s) => s.parentId === l1.id || (s.level === 2 && s.parentId === l1.id));
      level2Items.forEach((l2, j) => {
        visited.add(l2.id);
        const num2 = `${num1}.${j + 1}`;
        const l2Children = childrenMap.get(l2.id) || [];
        result.push({
          sub: l2,
          level: 2,
          numbering: num2,
          parentName: l1.name,
          hasChildren: l2Children.length > 0,
          childCount: countAllDescendants(l2.id),
          parentChain: [l1.id],
        });

        // 3. Level 3 items under l2
        const level3Items = subs.filter((s) => s.parentId === l2.id || (s.level === 3 && s.parentId === l2.id));
        level3Items.forEach((l3, k) => {
          visited.add(l3.id);
          const num3 = `${num2}.${k + 1}`;
          const l3Children = childrenMap.get(l3.id) || [];
          result.push({
            sub: l3,
            level: 3,
            numbering: num3,
            parentName: l2.name,
            hasChildren: l3Children.length > 0,
            childCount: countAllDescendants(l3.id),
            parentChain: [l1.id, l2.id],
          });

          // 4. Level 4 items under l3 (Deep Level / Advanced Techniques / Competition insights)
          const level4Items = subs.filter((s) => s.parentId === l3.id || (s.level === 4 && s.parentId === l3.id));
          level4Items.forEach((l4, m) => {
            visited.add(l4.id);
            const num4 = `${num3}.${m + 1}`;
            result.push({
              sub: l4,
              level: 4,
              numbering: num4,
              parentName: l3.name,
              hasChildren: false,
              childCount: 0,
              parentChain: [l1.id, l2.id, l3.id],
            });
          });
        });
      });
    });

    // 5. Any leftover subtopics (orphans or unlinked)
    subs.forEach((s) => {
      if (!visited.has(s.id)) {
        result.push({
          sub: s,
          level: (s.level || 1) as 1 | 2 | 3 | 4,
          numbering: `${topicIdx + 1}.${result.length + 1}`,
          hasChildren: false,
          childCount: 0,
          parentChain: [],
        });
      }
    });

    return result;
  };

  const [studioOpen,setStudioOpen]=React.useState(false);
  if (currentUserRole === 'admin' && studioOpen) {
    return <SyllabusStudio back={() => setStudioOpen(false)} initialCourseId={activeSubjectId} />;
  }
  const isEnrolled =
    currentUserRole === 'admin' ||
    (currentUser?.enrolledCourseIds || []).includes(activeSubjectId);

  if (!isEnrolled && currentUserRole === 'student') {
    return (
      <div className="bg-white border border-slate-200/80 rounded-2xl p-8 sm:p-12 text-center space-y-4 max-w-lg mx-auto shadow-2xs">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" strokeWidth={1.5} />
        </div>
        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          {tx('สารบัญวิชานี้ถูกจำกัดสิทธิ์', 'Subject Syllabus Restricted')}
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {tx(
            `น้องยังไม่ได้ลงทะเบียนในวิชา "${activeSubject.name}" จึงไม่สามารถเข้าดูสารบัญได้`,
            `You must be enrolled in "${activeSubject.name}" to view this syllabus.`
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Compact Syllabus Control Bar (Course Title/Switcher already in CourseLearningHub above) */}
      {currentUserRole === 'admin' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#001B48]">
            <BookOpen className="w-4 h-4 text-[#0B48A1]" strokeWidth={1.5} />
            <span>{tx('จัดการโครงสร้างสารบัญและบทเรียน', 'Manage Course Syllabus & Chapters')}</span>
          </div>

          <button onClick={()=>setStudioOpen(true)} className="rounded-xl bg-blue-900 px-4 py-2 text-white text-sm font-semibold">
            {tx('Content Studio · จัดการหลักสูตร', 'Content Studio · Manage syllabus')}
          </button>
        </div>
      )}

      {/* Student Learning Progress & Count Tracker Bar */}
      {(() => {
        const allCourseSubtopics = (activeSubject?.topics || []).flatMap((t) => t.subtopics || []);
        const totalSubCount = allCourseSubtopics.length;
        const completedSubCount = allCourseSubtopics.filter((sub) => {
          const matchingLessons = lessons.filter(
            (l) =>
              (l.subjectId === activeSubjectId || l.subjectId === activeSubject?.code) &&
              (l.subtopicIds || []).includes(sub.id)
          );
          if (effectiveStudentId === 'all') {
            return matchingLessons.length > 0;
          }
          const prog = (progressMap[effectiveStudentId] || []).find((p) => p.subtopicId === sub.id);
          return Boolean(prog && (prog.studyCount || 0) > 0);
        }).length;
        const courseProgressPercent =
          totalSubCount > 0 ? Math.round((completedSubCount / totalSubCount) * 100) : 0;

        return (
          <div className="bg-white border border-stone-200/80 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 text-xs shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0B2545] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-amber-300" strokeWidth={1.5} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-semibold text-[#1F1B16] text-sm">
                      {tx('ติดตามสถานะการเรียนและจำนวนครั้งที่เรียน', 'Learning progress & study count')}
                    </h4>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md border inline-flex items-center gap-1 ${
                        progressSaveStatus === 'saving'
                          ? 'bg-blue-50 text-[#0B48A1] border-blue-200'
                          : progressSaveStatus === 'saved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : progressSaveStatus === 'error'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-stone-100 text-[#5E554A] border-stone-200/80'
                      }`}
                    >
                      {progressSaveStatus === 'saving' && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>
                        {progressSaveStatus === 'idle'
                          ? tx('ซิงค์อัตโนมัติ', 'Auto-synced')
                          : progressSaveMessage}
                      </span>
                    </span>
                  </div>
                  <p className="text-[#5E554A] text-[11px] mt-0.5">
                    {tx(
                      'เรื่องที่เรียนแล้วจะแสดงกรอบสีเขียว พร้อมนับจำนวนครั้งที่เรียนให้อัตโนมัติ (คลิกที่กล่องเพื่อเปิดดูหัวข้อย่อย)',
                      'Completed topics are highlighted with a green border. Click any card to expand subtopics'
                    )}
                  </p>
                </div>
              </div>

              {/* Student Selector (If Admin) or Student Info (If Student) */}
              {currentUserRole === 'admin' ? (
                <div className="flex items-center gap-2 self-start md:self-auto shrink-0 bg-[#F7F4EE] p-2 rounded-xl border border-stone-200/80">
                  <span className="font-medium text-[#5E554A] whitespace-nowrap flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#0B3B8C]" strokeWidth={1.5} />
                    <span>{tx('นักเรียน:', 'Student:')}</span>
                  </span>
                  {students.length === 0 ? (
                    <span className="text-[#7B7266] italic">{tx('ยังไม่มีนักเรียน', 'No students')}</span>
                  ) : (
                    <select
                      value={effectiveStudentId}
                      onChange={(e) => setSelectedStudentFilterId(e.target.value)}
                      className="bg-white border border-stone-200/80 font-medium text-[#1F1B16] rounded-lg px-2.5 py-1 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#0B3B8C]"
                    >
                      <option value="all">{tx('ภาพรวมทุกคน', 'All students')}</option>
                      {students.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.nickname} {st.fullName ? `— ${st.fullName}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  {effectiveStudentId !== 'all' && (
                    <button
                      type="button"
                      disabled={progressSaveStatus === 'saving'}
                      onClick={() => void handleExplicitSaveProgress()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B48A1] hover:bg-[#001B48] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                      title={tx('บันทึกจำนวนรอบการเรียนลงฐานข้อมูล', 'Save study counts to database')}
                    >
                      {progressSaveStatus === 'saving' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                      <span>{tx('บันทึก', 'Save')}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-medium text-[#0B3B8C] bg-stone-100 border border-stone-200/80 px-3 py-1.5 rounded-xl self-start md:self-auto shrink-0">
                  <span>{tx('ผู้เรียน:', 'Student:')} {currentUser?.nickname || tx('นักเรียน', 'Student')}</span>
                </div>
              )}
            </div>

            {/* Course Progress Bar */}
            <div className="pt-2.5 border-t border-stone-200/70 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#5E554A]">
                  {tx(`ความคืบหน้าคอร์ส ${activeSubject?.name || ''}`, `${activeSubject?.name || 'Course'} progress`)}
                </span>
                <span className="font-mono tabular-nums font-medium text-emerald-700">
                  {completedSubCount}/{totalSubCount} {tx('หัวข้อ', 'topics')} ({courseProgressPercent}%)
                </span>
              </div>
              <div className="w-full bg-stone-200/80 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-600 h-2 rounded-full transition-[width] duration-300"
                  style={{ width: `${courseProgressPercent}%` }}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add New Subject Modal */}
      {isAddingSubject && (
        <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-5 animate-in fade-in duration-200">
          <h3 className="text-sm font-bold text-slate-900 mb-3">{tx('สร้างหลักสูตร / วิชาใหม่', 'Create New Subject')}</h3>
          <form onSubmit={handleAddSubjectSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('ชื่อวิชา *', 'Subject Name *')}</label>
                <input
                  type="text"
                  required
                  placeholder={tx('เช่น ฟิสิกส์ ม.ปลาย, ภาษาอังกฤษ ม.ต้น', 'e.g., High School Physics')}
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  className="w-full bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('รหัสวิชา', 'Subject Code')}</label>
                <input
                  type="text"
                  placeholder="PH-301, EN-201"
                  value={newSubjCode}
                  onChange={(e) => setNewSubjCode(e.target.value)}
                  className="w-full bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">{tx('รายละเอียดหลักสูตร', 'Description')}</label>
              <input
                type="text"
                placeholder={tx('คำอธิบายสรุปขอบเขตเนื้อหา', 'Course overview')}
                value={newSubjDesc}
                onChange={(e) => setNewSubjDesc(e.target.value)}
                className="w-full bg-white border border-amber-200 rounded-lg px-3 py-1.5 text-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingSubject(false)}
                className="px-3 py-1.5 text-slate-600 hover:text-slate-900"
              >
                {tx('ยกเลิก', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 font-semibold text-white bg-blue-900 rounded-lg hover:bg-blue-800"
              >
                {tx('สร้างวิชาใหม่', 'Create Subject')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add New Topic Modal */}
      {isAddingTopic && (
        <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-5 animate-in fade-in duration-200">
          <h3 className="text-sm font-bold text-slate-900 mb-3">{tx(`เพิ่มบทเรียนในวิชา ${activeSubject.name}`, `Add Chapter to ${activeSubject.name}`)}</h3>
          <form onSubmit={handleAddTopicSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('ชื่อบทเรียน *', 'Chapter Name *')}</label>
                <input
                  type="text"
                  required
                  placeholder={tx('เช่น เคมีอินทรีย์, ไฟฟ้าสถิต, ตรีโกณมิติ', 'e.g., Organic Chemistry')}
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  className="w-full bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('ชื่อภาษาอังกฤษ', 'English Subtitle')}</label>
                <input
                  type="text"
                  placeholder="Organic Chemistry"
                  value={newTopicNameEn}
                  onChange={(e) => setNewTopicNameEn(e.target.value)}
                  className="w-full bg-white border border-blue-200 rounded-lg px-3 py-1.5 text-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingTopic(false)}
                className="px-3 py-1.5 text-slate-600 hover:text-slate-900"
              >
                {tx('ยกเลิก', 'Cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 font-semibold text-white bg-blue-900 rounded-lg hover:bg-blue-800"
              >
                {tx('บันทึกบทใหม่', 'Save Chapter')}
              </button>
            </div>
          </form>
        </div>
      )}



      {/* Syllabus Tree List */}
      <div className="space-y-4">
        {activeSubject.topics.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-200">
            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 mt-2">{tx('ยังไม่มีบทเรียนในวิชานี้', 'No chapters in this course yet')}</p>
            <p className="text-xs text-slate-500 mt-1">{tx('กดปุ่ม "เพิ่มบทใหญ่" ด้านบนเพื่อเริ่มกำหนดสารบัญ', 'Select “Add chapter” above to start the syllabus')}</p>
          </div>
        ) : (
          activeSubject.topics.map((topic, index) => {
            const isExpanded = expandedTopicIds.includes(topic.id);

            // Direct linked PDF materials for this topic
            const topicMaterials = materials.filter(
              (m) =>
                m.courseId === activeSubjectId &&
                (m.topicId === topic.id || (!m.topicId && index === 0))
            );

            return (
              <div
                key={topic.id}
                className="bg-white border border-amber-900/10 rounded-2xl overflow-hidden shadow-2xs transition-all hover:border-amber-300"
              >
                {/* Topic Header Row */}
                <div
                  onClick={() => toggleTopic(topic.id)}
                  className="px-5 py-4 flex items-center justify-between cursor-pointer select-none hover:bg-amber-50/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-900 font-bold flex items-center justify-center text-xs flex-shrink-0">
                      {index + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          <MathText text={topic.name} />
                        </h3>
                        {topic.nameEn && (
                          <span className="text-xs text-slate-500 hidden sm:inline">
                            (<MathText text={topic.nameEn} />)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>{tx(`${topic.subtopics.length} หัวข้อย่อย`, `${topic.subtopics.length} subtopics`)}</span>
                        {topicMaterials.length > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-blue-900 font-semibold flex items-center gap-1">
                              <FileText className="w-3 h-3 text-red-500" />
                              <span>{tx(`เอกสาร ${topicMaterials.length} ไฟล์`, `${topicMaterials.length} files`)}</span>
                            </span>
                          </>
                        )}
                        {currentUserRole === 'admin' && topicMaterials.length === 0 && (
                          <>
                            <span>·</span>
                            <span className="text-slate-400 font-normal flex items-center gap-1">
                              <FileText className="w-3 h-3 text-slate-300" />
                              <span>{tx('ยังไม่มีชีทแนบ', 'No attached sheets')}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3">
                    {currentUserRole === 'admin' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isExpanded) toggleTopic(topic.id);
                          setActiveTopicForSub(topic.id);
                          setSubModalLevel(1);
                          setSubModalParentId('');
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-xl text-xs font-semibold cursor-pointer transition-all shrink-0 shadow-2xs"
                        title={tx('เพิ่มหัวข้อย่อยในบทนี้', 'Add a subtopic to this chapter')}
                      >
                        <Plus className="w-3.5 h-3.5 text-blue-700" />
                        <span>{tx('เพิ่มหัวข้อย่อย', 'Add subtopic')}</span>
                      </button>
                    )}

                    {currentUserRole === 'admin' && (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            setEditingTopic(topic);
                            setEditTopicName(topic.name);
                            setEditTopicNameEn(topic.nameEn || '');
                          }}
                          className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="แก้ไขชื่อบทเรียน"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteTopic(topic)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="ลบบทเรียนนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="text-slate-400 p-1">
                      {isExpanded ? (
                        <ChevronDown className="w-5 h-5" />
                      ) : (
                        <ChevronRight className="w-5 h-5" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Section: Linked PDF Materials + Subtopics */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-4 bg-[#FFFDF7]/50">
                      {/* 1. LINKED PDF MATERIALS SECTION (แสดงเมื่อมีเอกสาร หรือสำหรับครู) */}
                      {(currentUserRole === 'admin' || topicMaterials.length > 0) && (
                        <div className="p-4 bg-gradient-to-r from-blue-50/80 via-white to-amber-50/50 border border-blue-200/90 rounded-2xl space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-lg bg-blue-900 text-white flex items-center justify-center">
                                <FileText className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <h4 className="font-bold text-xs sm:text-sm text-blue-950">
                                  {tx(`เอกสารและชีทประจำบทที่ ${index + 1}: ${topic.name}`, `Chapter ${index + 1} materials: ${topic.name}`)}
                                </h4>
                                <p className="text-[11px] text-slate-500">
                                  {currentUserRole === 'admin'
                                    ? tx('ไฟล์เอกสารที่คุณครูอัปโหลดผูกไว้กับบทนี้', 'Files attached to this chapter by the teacher')
                                    : tx('เอกสารประกอบการเรียนประจำบท', 'Materials for this chapter')}
                                </p>
                              </div>
                            </div>

                            {currentUserRole === 'admin' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setAttachingTopic(topic);
                                  setAttachTitle(`ชีทสรุป_${topic.name.replace(/\s+/g, '_')}`);
                                  setAttachDriveUrl('');
                                  setIsAttachModalOpen(true);
                                }}
                                className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-xl shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="w-3.5 h-3.5 text-amber-500" />
                                <span>{tx('เพิ่มลิงก์ชีท Google Drive', 'Add Google Drive sheet')}</span>
                              </button>
                            )}
                          </div>

                          {topicMaterials.length === 0 ? (
                            currentUserRole === 'admin' ? (
                              <div className="p-3 bg-white/90 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">
                                {tx('ยังไม่มีลิงก์ Google Drive สำหรับบทนี้ เพิ่มลิงก์ได้จากปุ่มด้านบนหรือในหัวข้อย่อย', 'No Google Drive link is attached to this chapter. Add one above or attach it to a subtopic.')}
                              </div>
                            ) : null
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {topicMaterials.map((mat) => (
                                <div
                                  key={mat.id}
                                  className="p-3 bg-white border border-blue-100 hover:border-blue-300 rounded-xl flex items-center justify-between gap-3 shadow-2xs transition-all"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 bg-emerald-50 text-emerald-700 font-bold text-[11px] rounded-lg flex items-center justify-center shrink-0 border border-emerald-200/60">
                                      <FolderOpen className="w-4 h-4 text-emerald-600" />
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 text-xs truncate" title={mat.title}>
                                        {mat.title}
                                      </div>
                                      <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                                        <span className="text-blue-900 bg-blue-50 px-1.5 py-0.2 rounded font-medium">
                                          {mat.category}
                                        </span>
                                        <span>•</span>
                                        <span className="text-emerald-700 font-medium">Google Drive</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {mat.driveUrl && (
                                      <a
                                        href={mat.driveUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => recordDownload(mat.id)}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                                      >
                                        <ExternalLink className="w-3 h-3 text-emerald-200" />
                                        <span>{tx('เปิดชีท Drive', 'Open Drive sheet')}</span>
                                      </a>
                                    )}
                                    {mat.fileData && !mat.driveUrl && (
                                      <a
                                        href={mat.fileData}
                                        download={mat.title}
                                        onClick={() => recordDownload(mat.id)}
                                        className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                                      >
                                        <Download className="w-3 h-3 text-amber-300" />
                                        <span>ดาวน์โหลด</span>
                                      </a>
                                    )}
                                    {currentUserRole === 'admin' && (
                                      <button
                                        onClick={() => handleDeleteMaterial(mat)}
                                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                        title={tx('ลบเอกสารนี้ออกจากบทเรียน', 'Remove this material from the chapter')}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                    {/* 2. SUBTOPICS LIST */}
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-xs text-slate-500 py-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{tx('หัวข้อย่อยประจำบทเรียน:', 'Chapter subtopics:')}</span>
                          <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                            {tx(`${topic.subtopics.length} ข้อย่อย`, `${topic.subtopics.length} subtopics`)}
                          </span>
                        </div>
                        {currentUserRole === 'admin' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTopicForSub(topic.id);
                              setSubModalLevel(1);
                              setSubModalParentId('');
                              setNewSubName('');
                            }}
                            className="text-blue-900 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg transition-all"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{tx('เพิ่มหัวข้อย่อย', 'Add subtopic')}</span>
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {topic.subtopics.length === 0 ? (
                          <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                            {tx('ยังไม่มีหัวข้อย่อยในบทนี้ ใช้ปุ่มเพิ่มหัวข้อย่อยหรือพิมพ์เพิ่มด่วนด้านล่างได้เลย', 'No subtopics yet. Use “Add subtopic” or enter one below.')}
                          </div>
                        ) : (
                          getOrganizedSubtopics(topic, index).map(({ sub, level, numbering, hasChildren, childCount, parentChain }) => {
                            // If any ancestor in parentChain is collapsed, hide this descendant
                            const isHiddenByParent = (parentChain || []).some((parentId) => !expandedSubtopicIds.includes(parentId));
                            if (isHiddenByParent) return null;

                            const isAll = effectiveStudentId === 'all';
                            const studentLessonsWithSub = isAll
                              ? lessons.filter((l) => (l.subtopicIds || []).includes(sub.id))
                              : effectiveStudentId
                              ? lessons.filter(
                                  (l) =>
                                    (l.studentId === effectiveStudentId ||
                                      (l.studentIds && l.studentIds.includes(effectiveStudentId))) &&
                                    (l.subtopicIds || []).includes(sub.id)
                                )
                              : [];

                            let totalStudyCount = 0;
                            let isCompleted = false;
                            let latestDate = '';
                            let handwrittenUrl: string | undefined = sub.handwrittenSolutionUrl;
                            const driveUrl = sub.googleDriveUrl;

                            if (isAll) {
                              const lessonCount = studentLessonsWithSub.length;
                              totalStudyCount = lessonCount;
                              isCompleted = totalStudyCount > 0;
                              const firstLessonDate = studentLessonsWithSub[0]?.lessonDate;
                              if (firstLessonDate) {
                                latestDate = firstLessonDate;
                              }
                              handwrittenUrl =
                                sub.handwrittenSolutionUrl ||
                                studentLessonsWithSub.find((l) => l.handwrittenSolutionUrl)?.handwrittenSolutionUrl;
                            } else {
                              const progress = effectiveStudentId
                                ? (progressMap[effectiveStudentId] || []).find(
                                    (p) => p.subtopicId === sub.id
                                  )
                                : undefined;
                              totalStudyCount = progress?.studyCount ?? 0;
                              isCompleted = totalStudyCount > 0;
                              latestDate = studentLessonsWithSub[0]?.lessonDate || (totalStudyCount > 0 ? progress?.lastStudiedDate : '') || '';
                              handwrittenUrl =
                                sub.handwrittenSolutionUrl ||
                                studentLessonsWithSub.find((l) => l.handwrittenSolutionUrl)?.handwrittenSolutionUrl ||
                                (totalStudyCount > 0 ? progress?.handwrittenSolutionUrl : undefined);
                            }

                            return (
                              <div
                                key={sub.id}
                                onClick={() => {
                                  if (hasChildren) toggleSubtopicAccordion(sub.id);
                                }}
                                className={`p-3.5 rounded-xl transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs shadow-2xs ${
                                  hasChildren ? 'cursor-pointer' : ''
                                } ${
                                  isCompleted
                                    ? level === 1
                                      ? 'bg-emerald-50/25 border-2 border-emerald-500 hover:border-emerald-600'
                                      : level === 2
                                      ? 'bg-emerald-50/25 border-2 border-emerald-500 ml-3 sm:ml-6 hover:border-emerald-600'
                                      : level === 3
                                      ? 'bg-emerald-50/25 border-2 border-emerald-500 ml-6 sm:ml-12 hover:border-emerald-600'
                                      : 'bg-emerald-50/25 border-2 border-emerald-500 ml-8 sm:ml-16 hover:border-emerald-600'
                                    : level === 1
                                    ? 'bg-white border border-slate-200 hover:border-blue-300'
                                    : level === 2
                                    ? 'bg-amber-50/25 border border-amber-200/90 ml-3 sm:ml-6 hover:border-amber-400'
                                    : level === 3
                                    ? 'bg-purple-50/20 border border-purple-200/80 ml-6 sm:ml-12 hover:border-purple-400'
                                    : 'bg-indigo-50/30 border border-indigo-200/90 ml-8 sm:ml-16 hover:border-indigo-400'
                                }`}
                              >
                                <div className="space-y-1.5 flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {/* Hierarchy Branch Icon */}
                                    {level === 2 && (
                                      <CornerDownRight className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                    )}
                                    {level === 3 && (
                                      <div className="flex items-center text-purple-400 shrink-0">
                                        <CornerDownRight className="w-3 h-3" />
                                        <CornerDownRight className="w-3 h-3 -ml-1.5 text-purple-600" />
                                      </div>
                                    )}
                                    {level === 4 && (
                                      <div className="flex items-center text-indigo-500 shrink-0">
                                        <CornerDownRight className="w-3 h-3" />
                                        <CornerDownRight className="w-3 h-3 -ml-1.5 text-indigo-600" />
                                        <span className="text-[10px] font-black bg-indigo-100 text-indigo-800 px-1 py-0.2 rounded ml-1">L4</span>
                                      </div>
                                    )}

                                    {/* Numbering & Name with KaTeX Math rendering */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-slate-900 text-sm">
                                        {numbering} <MathText text={sub.name} />
                                      </span>
                                      {hasChildren && (
                                        <span className="text-[11px] font-medium text-slate-400">
                                          ({childCount} {tx('หัวข้อย่อย', 'subtopics')})
                                        </span>
                                      )}
                                    </div>

                                    {sub.difficulty && (
                                      <span
                                        className={`text-[11px] px-1.5 py-0.2 rounded font-medium ${
                                          sub.difficulty === 'basic'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : sub.difficulty === 'intermediate'
                                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                                        }`}
                                      >
                                        {sub.difficulty === 'basic'
                                          ? 'พื้นฐาน'
                                          : sub.difficulty === 'intermediate'
                                          ? 'ปานกลาง'
                                          : 'ประยุกต์เข้มข้น'}
                                      </span>
                                    )}

                                    {/* Teacher Quick Increment/Decrement Buttons */}
                                    {currentUserRole === 'admin' && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center gap-1.5 ml-1"
                                      >
                                        <button
                                          type="button"
                                          disabled={progressSaveStatus === 'saving'}
                                          onClick={() => void handleAdjustCount(sub.id, 1)}
                                          className="h-7 px-2.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg hover:border-amber-400 cursor-pointer disabled:opacity-50 transition-colors shadow-2xs inline-flex items-center gap-1"
                                          title={
                                            effectiveStudentId === 'all'
                                              ? 'กรุณาเลือกชื่อนักเรียนก่อนเพิ่มรอบ'
                                              : 'เพิ่มจำนวนครั้งที่เรียนซ้ำ +1 รอบ'
                                          }
                                        >
                                          +1 รอบ
                                        </button>
                                        {totalStudyCount > 0 && (
                                          <button
                                            type="button"
                                            disabled={progressSaveStatus === 'saving'}
                                            onClick={() => void handleAdjustCount(sub.id, -1)}
                                            className="h-7 px-2 text-xs font-semibold text-slate-500 hover:text-red-700 bg-slate-50 hover:bg-red-50 border border-slate-200 rounded-lg cursor-pointer disabled:opacity-50 transition-colors inline-flex items-center"
                                            title={
                                              effectiveStudentId === 'all'
                                                ? 'กรุณาเลือกชื่อนักเรียนก่อนลดรอบ'
                                                : 'ลดจำนวนครั้งที่เรียน -1 รอบ'
                                            }
                                          >
                                            -1
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {sub.description && (
                                    <div className="text-slate-600 leading-relaxed text-xs">
                                      <MathText text={sub.description} />
                                    </div>
                                  )}

                                  {sub.keyPoints && sub.keyPoints.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500">
                                      <span className="text-slate-400 font-medium">จุดเน้น:</span>
                                      {sub.keyPoints.map((kp, kIdx) => (
                                        <span key={kIdx} className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                          {kp}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Right Side: Action Buttons + Study Count on Far Right + Expand Chevron */}
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center gap-2 flex-wrap self-end lg:self-center shrink-0"
                                >
                                  {/* Add Child Buttons based on Level */}
                                  {currentUserRole === 'admin' && level === 1 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveTopicForSub(topic.id);
                                        setSubModalLevel(2);
                                        setSubModalParentId(sub.id);
                                        setNewSubName('');
                                      }}
                                      className="flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                                      title="เพิ่มข้อย่อยขั้นที่ 2 ภายใต้หัวข้อนี้"
                                    >
                                      <CornerDownRight className="w-3 h-3 text-amber-600" />
                                      <span>ขั้น 2</span>
                                    </button>
                                  )}

                                  {currentUserRole === 'admin' && level === 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveTopicForSub(topic.id);
                                        setSubModalLevel(3);
                                        setSubModalParentId(sub.id);
                                        setNewSubName('');
                                      }}
                                      className="flex items-center gap-1 text-[11px] font-semibold text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-300 px-2 py-1 rounded-lg transition-colors cursor-pointer shadow-2xs"
                                      title="เพิ่มประเด็นย่อยขั้นที่ 3 ภายใต้ข้อย่อยนี้"
                                    >
                                      <CornerDownRight className="w-3 h-3 text-purple-600" />
                                      <span>ขั้น 3</span>
                                    </button>
                                  )}

                                  {/* Handwritten Solution Button */}
                                  {handwrittenUrl ? (
                                    <a
                                      href={handwrittenUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-1.5 text-xs font-medium text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300/80 px-2.5 py-1 rounded-lg transition-colors"
                                      title="เปิดไฟล์/ลิงก์เฉลยจากการเขียนลายมือครู Max"
                                    >
                                      <PenTool className="w-3.5 h-3.5 text-amber-700" strokeWidth={1.5} />
                                      <span>{tx('เฉลยลายมือ', 'Handwritten')}</span>
                                      <ExternalLink className="w-3 h-3 text-amber-700" strokeWidth={1.5} />
                                    </a>
                                  ) : currentUserRole === 'admin' ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickLinkSub({
                                          topicId: topic.id,
                                          sub,
                                          handwrittenSolutionUrl: '',
                                          googleDriveUrl: sub.googleDriveUrl || '',
                                        })
                                      }
                                      className="flex items-center gap-1 text-[11px] text-amber-800 bg-amber-50/70 hover:bg-amber-100 border border-dashed border-amber-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                      title="แปะลิงก์เฉลยลายมือสำหรับหัวข้อนี้"
                                    >
                                      <PenTool className="w-3 h-3 text-amber-700" strokeWidth={1.5} />
                                      <span>{tx('แปะเฉลย', 'Add solution')}</span>
                                    </button>
                                  ) : null}

                                  {/* Google Drive Sheet Button */}
                                  {driveUrl ? (
                                    <a
                                      href={driveUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-1.5 text-xs font-medium text-emerald-950 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300/80 px-2.5 py-1 rounded-lg transition-colors"
                                      title="เปิดไฟล์ชีทเรียน Google Drive"
                                    >
                                      <FolderOpen className="w-3.5 h-3.5 text-emerald-700" strokeWidth={1.5} />
                                      <span>{tx('ชีท Drive', 'Drive sheet')}</span>
                                      <ExternalLink className="w-3 h-3 text-emerald-700" strokeWidth={1.5} />
                                    </a>
                                  ) : currentUserRole === 'admin' ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setQuickLinkSub({
                                          topicId: topic.id,
                                          sub,
                                          handwrittenSolutionUrl: sub.handwrittenSolutionUrl || '',
                                          googleDriveUrl: '',
                                        })
                                      }
                                      className="flex items-center gap-1 text-[11px] text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 border border-dashed border-emerald-300 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                      title="แปะลิงก์ Google Drive ชีทเรียน"
                                    >
                                      <FolderOpen className="w-3 h-3 text-emerald-700" strokeWidth={1.5} />
                                      <span>{tx('แปะ Drive', 'Add Drive')}</span>
                                    </button>
                                  ) : null}

                                  {currentUserRole === 'admin' && (
                                    <div className="flex items-center gap-1 border-l border-slate-200 pl-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSub({ topicId: topic.id, sub });
                                          setEditSubName(sub.name);
                                          setEditSubDesc(sub.description || '');
                                          setEditSubDifficulty(sub.difficulty || 'intermediate');
                                          setEditSubLevel(level || sub.level || 1);
                                          setEditSubParentId(sub.parentId || '');
                                          setEditSubGoogleDriveUrl(sub.googleDriveUrl || '');
                                          setEditSubHandwrittenSolutionUrl(sub.handwrittenSolutionUrl || '');
                                        }}
                                        className="p-1.5 text-slate-400 hover:text-blue-900 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                        title="แก้ไขหัวข้อย่อยและระดับขั้น"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteSubtopic(topic.id, sub)}
                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                        title="ลบหัวข้อย่อยนี้"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  )}

                                  {/* Study Count & Expand Chevron on Far Right */}
                                  <div className="flex items-center gap-2 ml-auto pl-2">
                                    {isCompleted && (
                                      <div className="flex items-center gap-1.5">
                                        {latestDate && (
                                          <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                                            ({latestDate})
                                          </span>
                                        )}
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-amber-950 bg-amber-100 border border-amber-300/80 px-2.5 py-1 rounded-lg whitespace-nowrap">
                                          <Flame className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.5} />
                                          <span>เรียน {totalStudyCount} ครั้ง</span>
                                        </span>
                                      </div>
                                    )}
                                    {hasChildren && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleSubtopicAccordion(sub.id);
                                        }}
                                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                        title={expandedSubtopicIds.includes(sub.id) ? 'ยุบหัวข้อย่อย' : 'ขยายหัวข้อย่อย'}
                                      >
                                        <ChevronDown
                                          className={`w-4 h-4 transition-transform duration-200 ${
                                            expandedSubtopicIds.includes(sub.id) ? 'rotate-180 text-blue-900' : ''
                                          }`}
                                        />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Quick Add Subtopic Bar at bottom of each topic */}
                      {currentUserRole === 'admin' && (
                        <div className="pt-2 flex items-center gap-2">
                          <input
                            type="text"
                            placeholder={`+ พิมพ์ชื่อหัวข้อย่อยในบทที่ ${index + 1} แล้วกด Enter...`}
                            value={quickAddName[topic.id] || ''}
                            onChange={(e) => setQuickAddName((prev) => ({ ...prev, [topic.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleQuickAddSubtopic(topic.id);
                              }
                            }}
                            className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleQuickAddSubtopic(topic.id)}
                            className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shadow-2xs"
                          >
                            {tx('เพิ่มด่วน', 'Add quickly')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTopicForSub(topic.id);
                              setSubModalLevel(1);
                              setSubModalParentId('');
                            }}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shadow-2xs flex items-center gap-1"
                            title="เปิดฟอร์มตั้งค่า 3 ระดับขั้นแบบละเอียด"
                          >
                            <Layers className="w-3.5 h-3.5 text-amber-600" />
                            <span>ตั้งค่า 3 ขั้น</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Attach Google Drive Material Directly Modal */}
      {isAttachModalOpen && attachingTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{tx('เพิ่มลิงก์ชีท Google Drive ให้บทเรียนนี้', 'Add a Google Drive sheet to this chapter')}</h3>
                  <p className="text-xs text-slate-500">
                    {tx('ผูกลิงก์เอกสารเข้ากับ:', 'Attach this material to:')} <span className="font-semibold text-slate-700">{attachingTopic.name}</span> ({activeSubject.name})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAttachModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAttachSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ชื่อเอกสาร / ชีทเรียน *', 'Material or worksheet name *')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={tx('เช่น ชีทสรุปสูตรเคมี ม.4 เทอม 1', 'e.g. Chemistry formula sheet, Grade 10, Term 1')}
                  value={attachTitle}
                  onChange={(e) => setAttachTitle(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('หมวดหมู่เอกสาร', 'Material category')}</label>
                <select
                  value={attachCategory}
                  onChange={(e) => setAttachCategory(e.target.value as CourseMaterial['category'])}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-400"
                >
                  <option value="ชีทสรุปสูตร">{tx('ชีทสรุปสูตร', 'Formula sheet')}</option>
                  <option value="ใบงานแบบฝึกหัด">{tx('ใบงานแบบฝึกหัด', 'Worksheet')}</option>
                  <option value="ข้อสอบเก่า">{tx('ข้อสอบเก่า', 'Past exam')}</option>
                  <option value="เฉลยละเอียด">{tx('เฉลยละเอียด', 'Detailed solutions')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ลิงก์ Google Drive (URL) *', 'Google Drive link (URL) *')}
                </label>
                <input
                  type="url"
                  required
                  placeholder={tx('https://drive.google.com/file/d/... หรือ https://docs.google.com/...', 'https://drive.google.com/file/d/... or https://docs.google.com/...')}
                  value={attachDriveUrl}
                  onChange={(e) => setAttachDriveUrl(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 font-mono focus:outline-none focus:border-emerald-500"
                />
                <div className="mt-2 p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl text-amber-900 text-[11px] flex items-start gap-2">
                  <span className="text-sm shrink-0">💡</span>
                  <div>
                    <span className="font-bold">{tx('คำแนะนำ:', 'Tip:')}</span> {tx('วางลิงก์ไฟล์หรือโฟลเดอร์ Google Drive ของชีทเรียน (ตั้งค่าสิทธิ์แชร์เป็น "ทุกคนที่มีลิงก์มีสิทธิ์ดู") เพื่อให้นักเรียนกดเปิดดูได้ทันที และไม่เปลืองพื้นที่จัดเก็บฐานข้อมูล', 'Use a Google Drive file or folder link for the worksheet. Set sharing to “Anyone with the link can view” so students can open it without storing the file in the database.')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('คำอธิบายเอกสาร (เพิ่มเติม)', 'Material description (optional)')}</label>
                <textarea
                  rows={2}
                  placeholder={tx('ระบุจุดเน้น หรือสิ่งที่นักเรียนจะได้รับจากชีทชุดนี้', 'Describe the focus or what students will learn from this material')}
                  value={attachDesc}
                  onChange={(e) => setAttachDesc(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  {tx('ยกเลิก', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-amber-300" />
                  <span>{tx('บันทึกลิงก์ Google Drive', 'Save Google Drive link')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Topic Modal */}
      {editingTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-blue-900" />
                <h3 className="font-bold text-slate-900 text-base">{tx('แก้ไขชื่อบทเรียน', 'Edit chapter name')}</h3>
              </div>
              <button
                onClick={() => setEditingTopic(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditTopicSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ชื่อบทเรียน (ภาษาไทย) *', 'Chapter name (Thai) *')}
                </label>
                <input
                  type="text"
                  required
                  value={editTopicName}
                  onChange={(e) => setEditTopicName(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ชื่อภาษาอังกฤษ (ไม่บังคับ)', 'English name (optional)')}
                </label>
                <input
                  type="text"
                  value={editTopicNameEn}
                  onChange={(e) => setEditTopicNameEn(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTopic(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs cursor-pointer"
                >
                  {tx('บันทึกการแก้ไข', 'Save changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Subtopic Modal (Supports 3-Levels) */}
      {editingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-blue-900" />
                <h3 className="font-bold text-slate-900 text-base">{tx('แก้ไขหัวข้อย่อย (3 ระดับขั้น)', 'Edit subtopic (3 levels)')}</h3>
              </div>
              <button
                onClick={() => setEditingSub(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubtopicSubmit} className="space-y-4 text-xs">
              {/* Level Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ระดับขั้นของหัวข้อ', 'Topic level')}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubLevel(1);
                      setEditSubParentId('');
                    }}
                    className={`py-1.5 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      editSubLevel === 1
                        ? 'bg-blue-900 text-white border-blue-900 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tx('ขั้นที่ 1 (หลัก)', 'Level 1 (main)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubLevel(2);
                      const currentTopic = activeSubject.topics.find((t) => t.id === editingSub.topicId);
                      const l1Items = (currentTopic?.subtopics || []).filter(
                        (s) => s.id !== editingSub.sub.id && (!s.parentId || s.level === 1)
                      );
                      if (l1Items.length > 0 && !editSubParentId) {
                        setEditSubParentId(l1Items[0].id);
                      }
                    }}
                    className={`py-1.5 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      editSubLevel === 2
                        ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tx('ขั้นที่ 2 (ย่อย)', 'Level 2 (subtopic)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubLevel(3);
                      const currentTopic = activeSubject.topics.find((t) => t.id === editingSub.topicId);
                      const otherItems = (currentTopic?.subtopics || []).filter(
                        (s) => s.id !== editingSub.sub.id
                      );
                      if (otherItems.length > 0 && !editSubParentId) {
                        setEditSubParentId(otherItems[0].id);
                      }
                    }}
                    className={`py-1.5 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      editSubLevel === 3
                        ? 'bg-purple-600 text-white border-purple-700 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tx('ขั้นที่ 3 (ย่อยลึก)', 'Level 3 (detail)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditSubLevel(4);
                      const currentTopic = activeSubject.topics.find((t) => t.id === editingSub.topicId);
                      const otherItems = (currentTopic?.subtopics || []).filter(
                        (s) => s.id !== editingSub.sub.id
                      );
                      if (otherItems.length > 0 && !editSubParentId) {
                        setEditSubParentId(otherItems[0].id);
                      }
                    }}
                    className={`py-1.5 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      editSubLevel === 4
                        ? 'bg-rose-600 text-white border-rose-700 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tx('ขั้นที่ 4 (เทคนิค/ข้อสอบ)', 'Level 4 (exam technique)')}
                  </button>
                </div>
              </div>

              {/* Parent selector if Level 2, 3 or 4 */}
              {editSubLevel > 1 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tx(
                      editSubLevel === 2 ? 'เลือกหัวข้อแม่ (ขั้นที่ 1)' : editSubLevel === 3 ? 'เลือกหัวข้อแม่ (ขั้นที่ 2 หรือ 1)' : 'เลือกหัวข้อแม่ (ขั้นที่ 3 หรือ 2)',
                      editSubLevel === 2 ? 'Select parent topic (Level 1)' : editSubLevel === 3 ? 'Select parent topic (Level 2 or 1)' : 'Select parent topic (Level 3 or 2)'
                    )}
                  </label>
                  <select
                    value={editSubParentId}
                    onChange={(e) => setEditSubParentId(e.target.value)}
                    className="w-full bg-[#FFFDF7] border border-amber-300 rounded-xl px-3 py-2 text-slate-800"
                  >
                    <option value="">{tx('-- เลือกหัวข้อแม่ --', '-- Select a parent topic --')}</option>
                    {(activeSubject.topics.find((t) => t.id === editingSub.topicId)?.subtopics || [])
                      .filter((s) => s.id !== editingSub.sub.id)
                      .map((pSub) => (
                        <option key={pSub.id} value={pSub.id}>
                          {pSub.level === 2 ? '↳ ' : ''}{pSub.name} ({pSub.level ? `ขั้นที่ ${pSub.level}` : 'ขั้นที่ 1'})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ชื่อหัวข้อย่อย *', 'Subtopic name *')}
                </label>
                <input
                  type="text"
                  required
                  value={editSubName}
                  onChange={(e) => setEditSubName(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ระดับความยาก', 'Difficulty')}
                </label>
                <select
                  value={editSubDifficulty}
                  onChange={(e) => setEditSubDifficulty(e.target.value as Subtopic['difficulty'])}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                >
                  <option value="basic">{tx('พื้นฐาน', 'Basic')}</option>
                  <option value="intermediate">{tx('ปานกลาง', 'Intermediate')}</option>
                  <option value="advanced">{tx('ประยุกต์เข้มข้น', 'Advanced')}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('คำอธิบายย่อ', 'Short description')}</label>
                <textarea
                  rows={2}
                  value={editSubDesc}
                  onChange={(e) => setEditSubDesc(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('📂 ลิงก์ Google Drive ชีทเรียน (ไม่บังคับ)', '📂 Google Drive worksheet link (optional)')}
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={editSubGoogleDriveUrl}
                  onChange={(e) => setEditSubGoogleDriveUrl(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('✍️ ลิงก์เฉลยลายมือครู Max (ไม่บังคับ)', '✍️ Coach Max handwritten solution (optional)')}
                </label>
                <input
                  type="url"
                  placeholder={tx('https://drive.google.com/... (ไฟล์เฉลยลายมือ)', 'https://drive.google.com/... (handwritten solution)')}
                  value={editSubHandwrittenSolutionUrl}
                  onChange={(e) => setEditSubHandwrittenSolutionUrl(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingSub(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs cursor-pointer"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Subtopic Modal (Full Modal Dialog with 3-Level Support) */}
      {activeTopicForSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-900 text-white flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{tx('เพิ่มหัวข้อย่อย (3 ระดับขั้น)', 'Add subtopic (3 levels)')}</h3>
                  <p className="text-xs text-slate-500">
                    {tx('ในบท:', 'Chapter:')} {activeSubject.topics.find((t) => t.id === activeTopicForSub)?.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTopicForSub(null);
                  setNewSubName('');
                  setNewSubDesc('');
                  setNewSubGoogleDriveUrl('');
                  setNewSubHandwrittenSolutionUrl('');
                  setSubModalParentId('');
                  setSubModalLevel(1);
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubtopicSubmit} className="space-y-4 text-xs">
              {/* Level Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  {tx('เลือกระดับขั้นของหัวข้อย่อย *', 'Choose subtopic level *')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubModalLevel(1);
                      setSubModalParentId('');
                    }}
                    className={`py-2 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      subModalLevel === 1
                        ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs">{tx('ขั้นที่ 1', 'Level 1')}</div>
                    <div className="text-[10px] opacity-80">{tx('หัวข้อย่อยหลัก', 'Main subtopic')}</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSubModalLevel(2);
                      const currentTopic = activeSubject.topics.find((t) => t.id === activeTopicForSub);
                      const l1Items = (currentTopic?.subtopics || []).filter(
                        (s) => !s.parentId || s.level === 1
                      );
                      if (l1Items.length > 0 && !subModalParentId) {
                        setSubModalParentId(l1Items[0].id);
                      }
                    }}
                    className={`py-2 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      subModalLevel === 2
                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs">{tx('ขั้นที่ 2', 'Level 2')}</div>
                    <div className="text-[10px] opacity-80">{tx('ข้อย่อย (ใต้ขั้น 1)', 'Under Level 1')}</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSubModalLevel(3);
                      const currentTopic = activeSubject.topics.find((t) => t.id === activeTopicForSub);
                      const l2Items = (currentTopic?.subtopics || []).filter(
                        (s) => s.level === 2 || (s.parentId && s.level !== 3)
                      );
                      if (l2Items.length > 0 && !subModalParentId) {
                        setSubModalParentId(l2Items[0].id);
                      } else if ((currentTopic?.subtopics || []).length > 0 && !subModalParentId) {
                        setSubModalParentId(currentTopic!.subtopics[0].id);
                      }
                    }}
                    className={`py-2 px-2 rounded-xl border text-center font-semibold transition-all cursor-pointer ${
                      subModalLevel === 3
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="text-xs">{tx('ขั้นที่ 3', 'Level 3')}</div>
                    <div className="text-[10px] opacity-80">{tx('ประเด็นย่อย (ใต้ขั้น 2)', 'Under Level 2')}</div>
                  </button>
                </div>
              </div>

              {/* Parent selector if Level 2 or Level 3 */}
              {subModalLevel > 1 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {subModalLevel === 2
                      ? tx('เลือกหัวข้อหลักที่เป็นแม่ (ขั้นที่ 1) *', 'Select main parent topic (Level 1) *')
                      : tx('เลือกข้อย่อยที่เป็นแม่ (ขั้นที่ 2 หรือ 1) *', 'Select parent subtopic (Level 2 or 1) *')}
                  </label>
                  <select
                    required
                    value={subModalParentId}
                    onChange={(e) => setSubModalParentId(e.target.value)}
                    className="w-full bg-[#FFFDF7] border border-amber-300 rounded-xl px-3 py-2 text-slate-800 text-xs"
                  >
                    <option value="">{tx('-- กรุณาเลือกหัวข้อแม่ --', '-- Select a parent topic --')}</option>
                    {(activeSubject.topics.find((t) => t.id === activeTopicForSub)?.subtopics || [])
                      .filter((s) => (subModalLevel === 2 ? (!s.parentId || s.level === 1) : true))
                      .map((pSub) => (
                        <option key={pSub.id} value={pSub.id}>
                          {pSub.level === 2 ? '↳ ' : ''}{pSub.name} ({pSub.level ? `ขั้นที่ ${pSub.level}` : 'ขั้นที่ 1'})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Subtopic Name */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('ชื่อหัวข้อย่อย *', 'Subtopic name *')}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder={tx(
                    subModalLevel === 1
                      ? 'เช่น ประพจน์และค่าความจริง'
                      : subModalLevel === 2
                      ? 'เช่น การสร้างตารางค่าความจริง'
                      : 'เช่น กรณีมี 2 ตัวแปร (4 กรณี)',
                    subModalLevel === 1
                      ? 'e.g. Propositions and truth values'
                      : subModalLevel === 2
                      ? 'e.g. Constructing a truth table'
                      : 'e.g. Two variables (4 cases)'
                  )}
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {/* Difficulty */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('ระดับความยาก', 'Difficulty')}</label>
                <select
                  value={newSubDifficulty}
                  onChange={(e) => setNewSubDifficulty(e.target.value as Subtopic['difficulty'])}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs"
                >
                  <option value="basic">{tx('พื้นฐาน', 'Basic')}</option>
                  <option value="intermediate">{tx('ปานกลาง', 'Intermediate')}</option>
                  <option value="advanced">{tx('ประยุกต์เข้มข้น', 'Advanced')}</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">{tx('คำอธิบายรายละเอียด (ไม่บังคับ)', 'Description (optional)')}</label>
                <input
                  type="text"
                  placeholder={tx('เช่น สรุปสูตรและข้อควรระวังในโจทย์ข้อสอบ', 'e.g. Formula summary and common exam pitfalls')}
                  value={newSubDesc}
                  onChange={(e) => setNewSubDesc(e.target.value)}
                  className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs"
                />
              </div>

              {/* Google Drive and Handwritten Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tx('📂 ลิงก์ Google Drive ชีทเรียน (ไม่บังคับ)', '📂 Google Drive worksheet link (optional)')}
                  </label>
                  <input
                    type="url"
                    placeholder="https://drive.google.com/file/d/..."
                    value={newSubGoogleDriveUrl}
                    onChange={(e) => setNewSubGoogleDriveUrl(e.target.value)}
                    className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tx('✍️ ลิงก์เฉลยลายมือครู Max (ไม่บังคับ)', '✍️ Coach Max handwritten solution (optional)')}
                  </label>
                  <input
                    type="url"
                    placeholder={tx('https://drive.google.com/... (เฉลยลายมือ)', 'https://drive.google.com/... (handwritten solution)')}
                    value={newSubHandwrittenSolutionUrl}
                    onChange={(e) => setNewSubHandwrittenSolutionUrl(e.target.value)}
                    className="w-full bg-[#FFFDF7] border border-slate-200 rounded-xl px-3 py-2 text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveTopicForSub(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  {tx('ยกเลิก', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{tx('บันทึกหัวข้อย่อย', 'Save subtopic')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Attach Links Modal (Google Drive & Handwritten Solution) */}
      {quickLinkSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-amber-900/15 overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">✍️</span>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {tx('เพิ่มลิงก์เฉลยลายมือและไฟล์เรียน Google Drive', 'Add handwritten solution and Google Drive worksheet links')}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate max-w-[280px]">
                    หัวข้อ: {quickLinkSub.sub.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickLinkSub(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickLinks} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <span className="text-amber-600 font-bold">✍️</span>
                  <span>{tx('ลิงก์เฉลยลายมือครู Max:', 'Coach Max handwritten solution link:')}</span>
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/... หรือ ลิงก์ไฟล์เฉลยลายมือ"
                  value={quickLinkSub.handwrittenSolutionUrl}
                  onChange={(e) =>
                    setQuickLinkSub({
                      ...quickLinkSub,
                      handwrittenSolutionUrl: e.target.value,
                    })
                  }
                  className="w-full bg-[#FFFDF7] border border-amber-300 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  นักเรียนจะสามารถกดปุ่ม "✍️ เฉลยลายมือครู Max" เพื่อเปิดดูวิธีคิดและเฉลยได้ทันที
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1 flex items-center gap-1.5">
                  <span className="text-emerald-600 font-bold">📂</span>
                  <span>{tx('ลิงก์ Google Drive ชีทเรียนประจำหัวข้อ:', 'Google Drive worksheet link:')}</span>
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/file/d/..."
                  value={quickLinkSub.googleDriveUrl}
                  onChange={(e) =>
                    setQuickLinkSub({
                      ...quickLinkSub,
                      googleDriveUrl: e.target.value,
                    })
                  }
                  className="w-full bg-[#FFFDF7] border border-amber-300 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickLinkSub(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  {tx('ยกเลิก', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-xl shadow-xs cursor-pointer"
                >
                  {tx('บันทึกลิงก์', 'Save links')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-App PDF / Material Reader Modal */}
      {selectedMaterialForReader && (
        <PdfMaterialReaderModal
          material={selectedMaterialForReader}
          onClose={() => setSelectedMaterialForReader(null)}
        />
      )}
    </div>
  );
};
