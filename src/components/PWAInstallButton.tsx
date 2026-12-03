import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg border border-[#C49A3D]/60 bg-[#13263B] px-3.5 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#1C3552] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 text-[#C49A3D]" />
        安裝應用程式
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#C49A3D]/50 bg-[#13263B] px-3.5 py-2 text-sm font-medium text-[#F7F5EE] hover:bg-[#1C3552] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#C49A3D]" />
          加至主畫面
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1B2A]/70 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#C49A3D]/40 bg-[#F7F5EE] p-6 text-[#0D1B2A] shadow-xl">
              <h3 className="font-serif text-lg font-bold">在 iPhone / iPad 安裝 PWA</h3>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#2C3E50]">
                <li>1. 點選 Safari 底部或頂端的「分享」圖示。</li>
                <li>2. 向下滑動並點選「加入主畫面」。</li>
                <li>3. 點選「新增」，即可像書院專屬 App 離線啟動。</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0D1B2A] py-2.5 text-sm font-medium text-[#F7F5EE] hover:bg-[#13263B] cursor-pointer"
              >
                我知道了
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
