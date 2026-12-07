import { useEffect, useMemo, useState } from 'react';
import {
  calculateMaxSpeedKmh,
  CalculationMode,
  CHAINRING_MAX,
  CHAINRING_MIN,
  clampCadenceRpm,
  COG_MAX,
  COG_MIN,
  computeDrivetrainMetrics,
  getInitialSuggestedSpeedKmh,
} from './calculations/drivetrainMath';
import { AboutModal } from './components/AboutModal';
import { CalculatorPanel } from './components/CalculatorPanel';
import { CrankSelector } from './components/CrankSelector';
import { DonationModal } from './components/DonationModal';
import { DrivetrainCanvas } from './components/DrivetrainCanvas';
import { HeaderBar } from './components/HeaderBar';
import { ToothSlider } from './components/ToothSlider';
import { TyreSelector } from './components/TyreSelector';
import { getTyreById } from './data/tyres';
import {
  loadSettingsAsync,
  loadSettingsSync,
  PersistedSettings,
  saveSettingsAsync,
} from './storage/settingsStorage';
import { applyThemeToDocument } from './styles/theme';

export default function App() {
  const [settings, setSettings] = useState<PersistedSettings>(() => loadSettingsSync());
  const [isDonationOpen, setIsDonationOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [hydratedFromElectron, setHydratedFromElectron] = useState(false);

  // Hydrate from Electron XDG storage when running in desktop shell
  useEffect(() => {
    let mounted = true;
    loadSettingsAsync().then((loaded) => {
      if (mounted) {
        setSettings(loaded);
        setHydratedFromElectron(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes locally (localStorage + Electron XDG JSON)
  useEffect(() => {
    if (!hydratedFromElectron) return;
    saveSettingsAsync(settings);
  }, [settings, hydratedFromElectron]);

  // Apply GNOME / system / light / dark theme preference
  useEffect(() => {
    applyThemeToDocument(settings.theme);
    if (settings.theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => applyThemeToDocument('system');
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [settings.theme]);

  const selectedTyre = useMemo(() => getTyreById(settings.tyreId), [settings.tyreId]);

  const maxSpeedKmh = useMemo(
    () =>
      calculateMaxSpeedKmh({
        chainringTeeth: settings.chainringTeeth,
        cogTeeth: settings.cogTeeth,
        circumferenceMm: selectedTyre.circumferenceMm,
      }),
    [settings.chainringTeeth, settings.cogTeeth, selectedTyre.circumferenceMm]
  );

  const effectiveSpeedKmh = useMemo(() => {
    if (settings.speedKmh === null) {
      return getInitialSuggestedSpeedKmh(maxSpeedKmh);
    }
    return Math.min(maxSpeedKmh, Math.max(0, settings.speedKmh));
  }, [settings.speedKmh, maxSpeedKmh]);

  const activeInputValue =
    settings.mode === 'speed' ? settings.cadenceRpm : effectiveSpeedKmh;

  const metrics = useMemo(
    () =>
      computeDrivetrainMetrics(
        {
          chainringTeeth: settings.chainringTeeth,
          cogTeeth: settings.cogTeeth,
          circumferenceMm: selectedTyre.circumferenceMm,
        },
        settings.mode,
        activeInputValue
      ),
    [
      settings.chainringTeeth,
      settings.cogTeeth,
      selectedTyre.circumferenceMm,
      settings.mode,
      activeInputValue,
    ]
  );

  const updateDrivetrainConfig = (
    patch: Partial<Pick<PersistedSettings, 'chainringTeeth' | 'cogTeeth' | 'tyreId'>>
  ) => {
    setSettings((prev) => {
      const nextChainring = patch.chainringTeeth ?? prev.chainringTeeth;
      const nextCog = patch.cogTeeth ?? prev.cogTeeth;
      const nextTyre = getTyreById(patch.tyreId ?? prev.tyreId);
      const nextMaxSpeed = calculateMaxSpeedKmh({
        chainringTeeth: nextChainring,
        cogTeeth: nextCog,
        circumferenceMm: nextTyre.circumferenceMm,
      });

      const nextSpeedKmh =
        prev.speedKmh !== null && prev.speedKmh > nextMaxSpeed
          ? nextMaxSpeed
          : prev.speedKmh;

      return {
        ...prev,
        ...patch,
        speedKmh: nextSpeedKmh,
      };
    });
  };

  const handleModeChange = (nextMode: CalculationMode) => {
    setSettings((prev) => {
      if (nextMode === 'cadence' && prev.speedKmh === null) {
        return {
          ...prev,
          mode: nextMode,
          speedKmh: getInitialSuggestedSpeedKmh(maxSpeedKmh),
        };
      }
      if (nextMode === 'cadence' && prev.speedKmh !== null && prev.speedKmh > maxSpeedKmh) {
        return {
          ...prev,
          mode: nextMode,
          speedKmh: maxSpeedKmh,
        };
      }
      return { ...prev, mode: nextMode };
    });
  };

  const isValidMotion = metrics.cadenceRpm > 0;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--adw-bg)] text-[var(--adw-fg)]">
      <HeaderBar
        theme={settings.theme}
        onThemeChange={(theme) => setSettings((prev) => ({ ...prev, theme }))}
        onOpenDonation={() => setIsDonationOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-2">
        <div className="grid grid-cols-1 lg:grid-cols-[410px_minmax(0,1fr)] gap-5 items-stretch">
          {/* Left column: 1. Configuration, 2. Mode, 3. Slider, 4. Result */}
          <div className="flex flex-col gap-1.5">
            {/* 1. Drivetrain configuration */}
            <section
              aria-label="Configuração da transmissão"
              className="rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] divide-y divide-[var(--adw-border)]"
            >
              <ToothSlider
                id="chainring-teeth-input"
                label="Coroa"
                value={settings.chainringTeeth}
                min={CHAINRING_MIN}
                max={CHAINRING_MAX}
                testIdPrefix="chainring"
                onChange={(chainringTeeth) =>
                  updateDrivetrainConfig({ chainringTeeth })
                }
              />
              <ToothSlider
                id="cog-teeth-input"
                label="Pinhão"
                value={settings.cogTeeth}
                min={COG_MIN}
                max={COG_MAX}
                testIdPrefix="cog"
                onChange={(cogTeeth) => updateDrivetrainConfig({ cogTeeth })}
              />
              <TyreSelector
                selectedTyre={selectedTyre}
                onSelect={(tyreId) => updateDrivetrainConfig({ tyreId })}
              />
              <CrankSelector
                valueMm={settings.crankLengthMm}
                onChange={(crankLengthMm) =>
                  setSettings((prev) => ({ ...prev, crankLengthMm }))
                }
              />
            </section>

            {/* 2. Mode, 3. Slider, 4. Result */}
            <CalculatorPanel
              mode={settings.mode}
              cadenceRpm={settings.cadenceRpm}
              speedKmh={effectiveSpeedKmh}
              maxSpeedKmh={maxSpeedKmh}
              metrics={metrics}
              onModeChange={handleModeChange}
              onCadenceChange={(nextCadence) =>
                setSettings((prev) => ({
                  ...prev,
                  cadenceRpm: clampCadenceRpm(nextCadence),
                }))
              }
              onSpeedChange={(nextSpeed) =>
                setSettings((prev) => ({
                  ...prev,
                  speedKmh: Math.min(maxSpeedKmh, Math.max(0, nextSpeed)),
                }))
              }
            />
          </div>

          {/* Right column: 5. Realistic drivetrain animation */}
          <section aria-label="Animação da transmissão" className="min-h-[360px] flex">
            <DrivetrainCanvas
              chainringTeeth={settings.chainringTeeth}
              cogTeeth={settings.cogTeeth}
              gearRatio={metrics.gearRatio}
              circumferenceMm={selectedTyre.circumferenceMm}
              tyreWidthMm={selectedTyre.widthMm}
              crankLengthMm={settings.crankLengthMm}
              cadenceRpm={isValidMotion ? metrics.cadenceRpm : 0}
              wheelRpm={isValidMotion ? metrics.wheelRpm : 0}
              isValidMotion={isValidMotion}
              isModalOpen={isDonationOpen || isAboutOpen}
              tyreLabel={selectedTyre.commercialSize}
            />
          </section>
        </div>
      </main>

      <DonationModal isOpen={isDonationOpen} onClose={() => setIsDonationOpen(false)} />
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        onOpenDonation={() => setIsDonationOpen(true)}
      />
    </div>
  );
}
