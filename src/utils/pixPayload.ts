import { PIX_DONATION_CONFIG } from '../config/pix';

function formatEmvField(id: string, value: string): string {
  const byteLength = new TextEncoder().encode(value).length;
  const lengthStr = String(byteLength).padStart(2, '0');
  return `${id}${lengthStr}${value}`;
}

/**
 * Computes CRC16-CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF, no reflection, no final XOR).
 */
export function computeCrc16CcittFalse(payload: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(payload);

  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixPayloadInput {
  pixKey?: string;
  merchantName?: string;
  merchantCity?: string;
  countryCode?: string;
  currencyCode?: string;
  txid?: string;
}

/**
 * Generates an EMVCo / Banco Central do Brasil static BR Code Pix payload (Copia e Cola).
 */
export function buildStaticPixPayload(input: PixPayloadInput = {}): string {
  const pixKey = (input.pixKey ?? PIX_DONATION_CONFIG.pixKey).trim();
  const merchantName = (input.merchantName ?? PIX_DONATION_CONFIG.merchantNamePayload)
    .trim()
    .slice(0, 25);
  const merchantCity = (input.merchantCity ?? PIX_DONATION_CONFIG.city)
    .trim()
    .slice(0, 15);
  const countryCode = (input.countryCode ?? PIX_DONATION_CONFIG.countryCode).trim();
  const currencyCode = (input.currencyCode ?? PIX_DONATION_CONFIG.currencyCode).trim();
  const txid = (input.txid ?? PIX_DONATION_CONFIG.txid).trim().slice(0, 25) || '***';

  // Tag 26: Merchant Account Information (GUI + Pix Key)
  const merchantAccountInfo =
    formatEmvField('00', 'br.gov.bcb.pix') + formatEmvField('01', pixKey);

  // Tag 62: Additional Data Field Template (Reference Label / TXID)
  const additionalDataField = formatEmvField('05', txid);

  const payloadWithoutCrc =
    formatEmvField('00', '01') +
    formatEmvField('26', merchantAccountInfo) +
    formatEmvField('52', '0000') +
    formatEmvField('53', currencyCode) +
    formatEmvField('58', countryCode) +
    formatEmvField('59', merchantName) +
    formatEmvField('60', merchantCity) +
    formatEmvField('62', additionalDataField) +
    '6304';

  const crc = computeCrc16CcittFalse(payloadWithoutCrc);
  return `${payloadWithoutCrc}${crc}`;
}
