import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface PrivacyNoticeModalProps {
  open: boolean;
  onAcknowledge: () => void;
}

export const PrivacyNoticeModal: React.FC<PrivacyNoticeModalProps> = ({ open, onAcknowledge }) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1B2A]/75 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#C49A3D]/50 bg-[#F7F5EE] p-6 sm:p-8 text-[#0D1B2A] shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0D1B2A] text-[#C49A3D]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 id="privacy-title" className="font-serif text-xl font-bold text-[#0D1B2A]">
            數位書院使用須知與隱私保護
          </h2>
        </div>

        <div className="mt-5 space-y-3 text-base leading-relaxed text-[#243447]">
          <p>
            歡迎使用「密涅瓦學習法思考引擎」。在開始思考探索前，請先確認以下三點約定：
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>AI 可能會出錯：</strong> AI 夥伴（包含臥底記者「阿爆」）的回覆可能包含推論盲點或錯誤，請永遠回到資料與科學原理查證。
            </li>
            <li>
              <strong>請勿輸入任何個人資料：</strong> 系統僅使用「班級代碼＋代號」，請勿在作答框或對話中輸入真實姓名、學號、電話、電子信箱或住址。
            </li>
            <li>
              <strong>學習紀錄存放於本機瀏覽器：</strong> 預設資料儲存在您的裝置（localStorage），您可隨時於「思考護照」匯出備份或一鍵清除。
            </li>
          </ul>
        </div>

        <button
          type="button"
          onClick={onAcknowledge}
          className="mt-6 w-full rounded-lg bg-[#0D1B2A] px-6 py-3 text-base font-medium text-[#F7F5EE] hover:bg-[#13263B] transition-colors cursor-pointer"
        >
          我已了解並遵守使用須知
        </button>
      </div>
    </div>
  );
};
