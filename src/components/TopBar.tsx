import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  primaryAction?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({ primaryAction }) => {
  const location = useLocation();
  const isStudent = location.pathname.startsWith('/student');
  const isTeacher = location.pathname.startsWith('/teacher');
  const isTutorial = location.pathname.startsWith('/tutorial');

  return (
    <header className="no-print border-b border-[#D8D2C3] bg-[#0D1B2A] text-[#F7F5EE]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          to="/"
          className="font-serif text-lg sm:text-xl font-bold tracking-wide text-[#F7F5EE] hover:text-[#C49A3D] transition-colors whitespace-nowrap shrink-0"
        >
          密涅瓦學習法思考引擎
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#D8D2C3]">
          <Link
            to="/"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F7F5EE] ${
              location.pathname === '/' ? 'text-[#C49A3D] border-b border-[#C49A3D]' : ''
            }`}
          >
            書院大廳
          </Link>
          <Link
            to="/tutorial"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F7F5EE] ${
              isTutorial ? 'text-[#C49A3D] border-b border-[#C49A3D]' : ''
            }`}
          >
            示範教學
          </Link>
          <Link
            to="/student"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F7F5EE] ${
              isStudent ? 'text-[#C49A3D] border-b border-[#C49A3D]' : ''
            }`}
          >
            學生思考室
          </Link>
          <Link
            to="/teacher"
            className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#F7F5EE] ${
              isTeacher ? 'text-[#C49A3D] border-b border-[#C49A3D]' : ''
            }`}
          >
            教師控制台
          </Link>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {primaryAction || <PWAInstallButton />}
        </div>
      </div>
    </header>
  );
};
