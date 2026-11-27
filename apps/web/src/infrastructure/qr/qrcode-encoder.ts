import QRCode from 'qrcode';
import type { QrEncoder } from '@/application/ports/gateways';

export const qrcodeEncoder: QrEncoder = {
  toSvg: (payload) =>
    QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, width: 160 }),
};
