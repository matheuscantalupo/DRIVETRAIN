import {
  CalculationMode,
  CHAINRING_DEFAULT,
  CHAINRING_MAX,
  CHAINRING_MIN,
  clampCadenceRpm,
  clampTeeth,
  COG_DEFAULT,
  COG_MAX,
  COG_MIN,
  DEFAULT_CADENCE_RPM,
  parseNumericInput,
} from '../calculations/drivetrainMath';
import { CRANK_LENGTHS_MM, DEFAULT_CRANK_LENGTH_MM } from '../data/cranks';
import { DEFAULT_TYRE_ID, TYRES } from '../data/tyres';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface PersistedSettings {
  chainringTeeth: number;
  cogTeeth: number;
  tyreId: string;
  crankLengthMm: number;
  mode: CalculationMode;
  cadenceRpm: number;
  speedKmh: number | null;
  theme: ThemePreference;
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  chainringTeeth: CHAINRING_DEFAULT,
  cogTeeth: COG_DEFAULT,
  tyreId: DEFAULT_TYRE_ID,
  crankLengthMm: DEFAULT_CRANK_LENGTH_MM,
  mode: 'speed',
  cadenceRpm: DEFAULT_CADENCE_RPM,
  speedKmh: null,
  theme: 'system',
};

const STORAGE_KEY = 'com.matheuscantalupo.drivetrain.settings.v1';

interface ElectronBridge {
  loadSettings?: () => Promise<Partial<PersistedSettings> | null>;
  saveSettings?: (settings: PersistedSettings) => Promise<boolean>;
}

function getElectronBridge(): ElectronBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { drivetrainElectron?: ElectronBridge }).drivetrainElectron;
}

export function sanitizeSettings(
  raw: (Partial<PersistedSettings> & { inputValue?: string }) | null | undefined
): PersistedSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }

  const chainringTeeth =
    typeof raw.chainringTeeth === 'number' && Number.isFinite(raw.chainringTeeth)
      ? clampTeeth(raw.chainringTeeth, CHAINRING_MIN, CHAINRING_MAX)
      : DEFAULT_SETTINGS.chainringTeeth;

  const cogTeeth =
    typeof raw.cogTeeth === 'number' && Number.isFinite(raw.cogTeeth)
      ? clampTeeth(raw.cogTeeth, COG_MIN, COG_MAX)
      : DEFAULT_SETTINGS.cogTeeth;

  const tyreExists = typeof raw.tyreId === 'string' && TYRES.some((t) => t.id === raw.tyreId);
  const tyreId = tyreExists ? raw.tyreId! : DEFAULT_SETTINGS.tyreId;

  const crankValid =
    typeof raw.crankLengthMm === 'number' && CRANK_LENGTHS_MM.includes(raw.crankLengthMm);
  const crankLengthMm = crankValid ? raw.crankLengthMm! : DEFAULT_SETTINGS.crankLengthMm;

  const mode: CalculationMode =
    raw.mode === 'speed' || raw.mode === 'cadence' ? raw.mode : DEFAULT_SETTINGS.mode;

  // Migrate legacy v1.0.0 inputValue if present
  let migratedNumeric: number | null = null;
  if (typeof raw.inputValue === 'string') {
    const parsedLegacy = parseNumericInput(raw.inputValue);
    if (parsedLegacy.status === 'valid') {
      migratedNumeric = parsedLegacy.value;
    }
  }

  const cadenceRpm =
    typeof raw.cadenceRpm === 'number' && Number.isFinite(raw.cadenceRpm)
      ? clampCadenceRpm(raw.cadenceRpm)
      : mode === 'speed' && migratedNumeric !== null
        ? clampCadenceRpm(migratedNumeric)
        : DEFAULT_SETTINGS.cadenceRpm;

  const speedKmh =
    typeof raw.speedKmh === 'number' && Number.isFinite(raw.speedKmh) && raw.speedKmh >= 0
      ? raw.speedKmh
      : mode === 'cadence' && migratedNumeric !== null
        ? migratedNumeric
        : DEFAULT_SETTINGS.speedKmh;

  const theme: ThemePreference =
    raw.theme === 'system' || raw.theme === 'light' || raw.theme === 'dark'
      ? raw.theme
      : DEFAULT_SETTINGS.theme;

  return {
    chainringTeeth,
    cogTeeth,
    tyreId,
    crankLengthMm,
    mode,
    cadenceRpm,
    speedKmh,
    theme,
  };
}

export function loadSettingsSync(storage?: Pick<Storage, 'getItem'>): PersistedSettings {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return { ...DEFAULT_SETTINGS };
    const serialized = store.getItem(STORAGE_KEY);
    if (!serialized) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(serialized) as Partial<PersistedSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function loadSettingsAsync(): Promise<PersistedSettings> {
  const bridge = getElectronBridge();
  if (bridge?.loadSettings) {
    try {
      const data = await bridge.loadSettings();
      if (data) {
        return sanitizeSettings(data);
      }
    } catch {
      // Fallback to localStorage if IPC read fails
    }
  }
  return loadSettingsSync();
}

export function saveSettingsSync(
  settings: PersistedSettings,
  storage?: Pick<Storage, 'setItem'>
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Ignore storage quota/availability errors
  }
}

export async function saveSettingsAsync(settings: PersistedSettings): Promise<void> {
  const sanitized = sanitizeSettings(settings);
  saveSettingsSync(sanitized);

  const bridge = getElectronBridge();
  if (bridge?.saveSettings) {
    try {
      await bridge.saveSettings(sanitized);
    } catch {
      // Electron file persistence error shouldn't crash UI
    }
  }
}
