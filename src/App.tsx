import { useEffect } from 'react';
import { ComiketMap } from './components/ComiketMap';
import { TopBar } from './components/TopBar';
import { BottomSheet } from './components/BottomSheet';
import { QueueBottomSheet } from './components/QueueBottomSheet';
import { CosplayBottomSheet } from './components/CosplayBottomSheet';
import { ListDrawer } from './components/ListDrawer';
import { CalibrationPanel } from './components/CalibrationPanel';
import { FirstVisitGuide } from './components/FirstVisitGuide';
import { useMapStore } from './store/useMapStore';

export function App() {
  const hydrate = useMapStore((s) => s.hydrate);
  const setBasemapMode = useMapStore((s) => s.setBasemapMode);
  const theme = useMapStore((s) => s.theme);

  useEffect(() => {
    void hydrate();

    const handleOffline = () => setBasemapMode('offline');
    window.addEventListener('offline', handleOffline);
    return () => window.removeEventListener('offline', handleOffline);
  }, [hydrate, setBasemapMode]);

  return (
    <main
      className={`relative w-full h-full overflow-hidden ${
        theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      <ComiketMap />
      <TopBar />
      <FirstVisitGuide />
      <BottomSheet />
      <QueueBottomSheet />
      <CosplayBottomSheet />
      <CalibrationPanel />
      <ListDrawer />
    </main>
  );
}

export default App;
