// 簡易個資防護偵測：提醒學生勿輸入手機號碼、身分證字號、Email 或「我叫某某某」等個資
export function detectPotentialPII(text: string): string | null {
  if (!text) return null;
  const phonePattern = /09\d{2}[-\s]?\d{3}[-\s]?\d{3}/;
  const twIdPattern = /[A-Z][12]\d{8}/i;
  const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const nameIntroPattern = /(?:我叫|我的名字是|我是)\s*[\u4e00-\u9fa5]{2,4}(?:同學)?/;

  if (phonePattern.test(text)) {
    return '系統偵測到疑似手機號碼，請刪除個人聯絡方式再送出，以保護您的隱私。';
  }
  if (twIdPattern.test(text)) {
    return '系統偵測到疑似身分證字號格式，請刪除個人證號再送出。';
  }
  if (emailPattern.test(text)) {
    return '系統偵測到疑似電子郵件地址，本平臺不收集個人信箱，請刪除後再送出。';
  }
  if (nameIntroPattern.test(text)) {
    return '請勿在對話中輸入真實姓名，請改用您的課堂代號即可。';
  }
  return null;
}

export function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
