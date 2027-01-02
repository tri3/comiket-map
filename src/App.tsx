import { lazy, Suspense, useEffect } from 'react';
import { ComiketMap } from './components/ComiketMap';
import { TopBar } from './components/TopBar';
import { BottomSheet } from './components/BottomSheet';
import { FirstVisitGuide } from './components/FirstVisitGuide';
import { useMapStore } from './store/useMapStore';

const QueueBottomSheet = lazy(() =>
  import('./components/QueueBottomSheet').then((m) => ({ default: m.QueueBottomSheet }))
);
const CosplayBottomSheet = lazy(() =>
  import('./components/CosplayBottomSheet').then((m) => ({ default: m.CosplayBottomSheet }))
);
const ListDrawer = lazy(() =>
  import('./components/ListDrawer').then((m) => ({ default: m.ListDrawer }))
);
const CalibrationPanel = lazy(() =>
  import('./components/CalibrationPanel').then((m) => ({ default: m.CalibrationPanel }))
);
const DestinationOverlay = lazy(() =>
  import('./components/DestinationOverlay').then((m) => ({ default: m.DestinationOverlay }))
);

export function App() {
  const hydrate = useMapStore((s) => s.hydrate);
  const setBasemapMode = useMapStore((s) => s.setBasemapMode);
  const theme = useMapStore((s) => s.theme);
  const selectedQueueCategory = useMapStore((s) => s.selectedQueueCategory);
  const selectedCosplayId = useMapStore((s) => s.selectedCosplayId);
  const showListDrawer = useMapStore((s) => s.showListDrawer);
  const showCalibration = useMapStore((s) => s.showCalibration);
  const showDestinationMode = useMapStore((s) => s.showDestinationMode);
  const designParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('design')
      : null;
  const designAttr =
    designParam === 'classic'
      ? undefined
      : theme === 'light'
        ? 'academic'
        : 'academic-dark';

  useEffect(() => {
    void hydrate();

    const handleOffline = () => setBasemapMode('offline');
    window.addEventListener('offline', handleOffline);
    return () => window.removeEventListener('offline', handleOffline);
  }, [hydrate, setBasemapMode]);

  return (
    <main
      data-design={designAttr}
      className={`relative w-full h-full overflow-hidden ${
        theme === 'light' ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      <ComiketMap />
      {!showDestinationMode && <TopBar />}
      {!showDestinationMode && <FirstVisitGuide />}
      {!showDestinationMode && <BottomSheet />}
      <Suspense fallback={null}>
        {showDestinationMode && <DestinationOverlay />}
        {!showDestinationMode && selectedQueueCategory && <QueueBottomSheet />}
        {!showDestinationMode && selectedCosplayId && <CosplayBottomSheet />}
        {!showDestinationMode && showCalibration && <CalibrationPanel />}
        {!showDestinationMode && showListDrawer && <ListDrawer />}
      </Suspense>
    </main>
  );
}

export default App;
