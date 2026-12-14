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

export const validateGoogleDriveLink = parseGoogleDriveLink;
