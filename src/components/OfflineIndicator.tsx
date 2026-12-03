import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#C49A3D] bg-[#0D1B2A] px-4 py-2 text-sm font-medium text-[#F7F5EE] shadow-lg"
    >
      <WifiOff className="h-4 w-4 text-[#C49A3D]" />
      <span>目前為離線模式 — 已保存本機作答紀錄，AI 連線將於恢復網路後啟用</span>
    </div>
  );
};
