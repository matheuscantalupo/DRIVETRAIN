import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { APP_INFO } from '../src/config/appInfo';
import { PIX_DONATION_CONFIG } from '../src/config/pix';
import {
  DEFAULT_SETTINGS,
  loadSettingsSync,
  sanitizeSettings,
  saveSettingsSync,
} from '../src/storage/settingsStorage';
import { buildStaticPixPayload, computeCrc16CcittFalse } from '../src/utils/pixPayload';

import {
  CHAINRING_DEFAULT,
  COG_DEFAULT,
  DEFAULT_CADENCE_RPM,
} from '../src/calculations/drivetrainMath';

test('CRC16-CCITT-FALSE matches standard vector 123456789 -> 29B1', () => {
  assert.equal(computeCrc16CcittFalse('123456789'), '29B1');
});

test('default configuration uses 50T chainring, 11T cog, and 90 RPM when no settings exist', () => {
  assert.equal(APP_INFO.version, '1.0.3');
  assert.equal(APP_INFO.appId, 'com.matheuscantalupo.drivetrain');
  assert.equal(CHAINRING_DEFAULT, 50);
  assert.equal(COG_DEFAULT, 11);
  assert.equal(DEFAULT_CADENCE_RPM, 90);
  assert.equal(DEFAULT_SETTINGS.chainringTeeth, 50);
  assert.equal(DEFAULT_SETTINGS.cogTeeth, 11);
  assert.equal(DEFAULT_SETTINGS.cadenceRpm, 90);
});

test('static Pix payload includes mandatory EMV fields and valid CRC16-CCITT-FALSE', async () => {
  const payload = buildStaticPixPayload();

  assert.ok(payload.startsWith('000201'));
  assert.ok(payload.includes('0014br.gov.bcb.pix'));
  assert.ok(payload.includes(`0136${PIX_DONATION_CONFIG.pixKey}`));
  assert.ok(payload.includes('5303986'));
  assert.ok(payload.includes('5802BR'));
  assert.ok(payload.includes('5917MATHEUS CANTALUPO'));
  assert.ok(payload.includes('6014RIO DE JANEIRO'));
  assert.ok(payload.includes('62070503***'));

  const crcPrefix = payload.slice(0, -4);
  const crcActual = payload.slice(-4);
  assert.ok(crcPrefix.endsWith('6304'));
  assert.equal(computeCrc16CcittFalse(crcPrefix), crcActual);

  // Offline QR generation produces valid SVG
  const svg = await QRCode.toString(payload, { type: 'svg' });
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'));
});

test('settings persistence saves, restores, and sanitizes values safely', () => {
  const memStore = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memStore.set(k, v);
    },
  };

  const custom = {
    chainringTeeth: 52,
    cogTeeth: 11,
    tyreId: 'mtb-29x2.3',
    crankLengthMm: 175,
    mode: 'cadence' as const,
    cadenceRpm: 110,
    speedKmh: 42.5,
    theme: 'dark' as const,
  };

  saveSettingsSync(custom, mockStorage);
  const restored = loadSettingsSync(mockStorage);
  assert.deepEqual(restored, custom);

  // Zero speed and null speed are preserved safely
  const zeroSpeed = sanitizeSettings({ mode: 'cadence', speedKmh: 0, cadenceRpm: 0 });
  assert.equal(zeroSpeed.speedKmh, 0);
  assert.equal(zeroSpeed.cadenceRpm, 0);

  const nullSpeed = sanitizeSettings({ mode: 'speed', speedKmh: null });
  assert.equal(nullSpeed.speedKmh, null);

  // Legacy v1.0.0 settings with inputValue migrate cleanly
  const legacyCadence = sanitizeSettings({ mode: 'cadence', inputValue: '42,5' });
  assert.equal(legacyCadence.speedKmh, 42.5);
  const legacySpeed = sanitizeSettings({ mode: 'speed', inputValue: '105' });
  assert.equal(legacySpeed.cadenceRpm, 105);

  // Invalid / out-of-range fields fall back safely
  const sanitized = sanitizeSettings({
    chainringTeeth: 999,
    cogTeeth: 1,
    tyreId: 'non-existent',
    crankLengthMm: 123,
    mode: 'cadence',
    cadenceRpm: 999,
    speedKmh: -15,
    theme: 'light',
  });
  assert.equal(sanitized.chainringTeeth, 130);
  assert.equal(sanitized.cogTeeth, 9);
  assert.equal(sanitized.tyreId, DEFAULT_SETTINGS.tyreId);
  assert.equal(sanitized.crankLengthMm, DEFAULT_SETTINGS.crankLengthMm);
  assert.equal(sanitized.mode, 'cadence');
  assert.equal(sanitized.cadenceRpm, 300);
  assert.equal(sanitized.speedKmh, null);
  assert.equal(sanitized.theme, 'light');
});
