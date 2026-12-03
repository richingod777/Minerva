/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrivacyNoticeModal } from './components/PrivacyNoticeModal';
import { PortalHome } from './pages/PortalHome';
import { StudentWorkspace } from './pages/StudentWorkspace';
import { TeacherConsole } from './pages/TeacherConsole';
import { TutorialPage } from './pages/TutorialPage';
import {
  getFontScale,
  hasAcknowledgedPrivacy,
  saveFontScale,
  setAcknowledgedPrivacy,
  storageAdapter,
} from './services/storageAdapter';
import type { AgentConfig, FontScale, ScenarioConfig } from './types/minerva';

export default function App() {
  const [hcs] = useState(() => storageAdapter.getHCs());
  const [agents, setAgents] = useState<AgentConfig[]>(() => storageAdapter.getAgents());
  const [scenarios, setScenarios] = useState<ScenarioConfig[]>(() => storageAdapter.getScenarios());
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(() => !hasAcknowledgedPrivacy());
  const [fontScale, setFontScale] = useState<FontScale>(() => getFontScale());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('font-scale-standard', 'font-scale-large', 'font-scale-xlarge');
    root.classList.add(`font-scale-${fontScale}`);
  }, [fontScale]);

  const handleChangeFontScale = (scale: FontScale) => {
    setFontScale(scale);
    saveFontScale(scale);
  };

  const handleSaveScenarios = (next: ScenarioConfig[]) => {
    setScenarios(next);
    storageAdapter.saveScenarios(next);
  };

  const handleSaveAgents = (next: AgentConfig[]) => {
    setAgents(next);
    storageAdapter.saveAgents(next);
  };

  return (
    <BrowserRouter>
      <PrivacyNoticeModal
        open={showPrivacyModal}
        onAcknowledge={() => {
          setAcknowledgedPrivacy();
          setShowPrivacyModal(false);
        }}
      />
      <OfflineIndicator />

      <Routes>
        <Route
          path="/"
          element={
            <PortalHome
              hcs={hcs}
              fontScale={fontScale}
              onChangeFontScale={handleChangeFontScale}
            />
          }
        />
        <Route
          path="/student/*"
          element={
            <StudentWorkspace
              hcs={hcs}
              agents={agents}
              scenarios={scenarios}
              fontScale={fontScale}
              onChangeFontScale={handleChangeFontScale}
            />
          }
        />
        <Route
          path="/teacher/*"
          element={
            <TeacherConsole
              hcs={hcs}
              agents={agents}
              scenarios={scenarios}
              onSaveScenarios={handleSaveScenarios}
              onSaveAgents={handleSaveAgents}
            />
          }
        />
        <Route path="/tutorial" element={<TutorialPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
