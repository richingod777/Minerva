import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { InteractiveTutorial } from '../components/InteractiveTutorial';
import { TopBar } from '../components/TopBar';

export const TutorialPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#162230]">
      <TopBar
        primaryAction={
          <Link
            to="/student"
            className="inline-flex items-center gap-2 rounded-lg bg-[#C49A3D] px-4 py-2 text-sm font-semibold text-[#0D1B2A] hover:bg-[#D4AD52] transition-colors whitespace-nowrap shrink-0"
          >
            進入學習室
            <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <InteractiveTutorial defaultTrack="student" />
      </main>
    </div>
  );
};
