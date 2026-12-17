import React from 'react';
import { BootLoader } from './components/BootLoader';
import { DesktopView } from './components/DesktopView';
import { LockScreen } from './components/LockScreen';
import { OSProvider, useOS } from './os/kernel';

const OSRoot: React.FC = () => {
  const { phase } = useOS();

  return (
    <>
      {phase === 'booting' && <BootLoader />}
      {phase === 'locked' && <LockScreen />}
      {phase === 'desktop' && <DesktopView />}
    </>
  );
};

export default function App() {
  return (
    <OSProvider>
      <OSRoot />
    </OSProvider>
  );
}
