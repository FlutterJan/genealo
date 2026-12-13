import { ImageResponse } from 'next/og';

export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#F7F3E6',
          borderRadius: 112,
          border: '16px solid #1F1E1B',
          color: '#1F1E1B',
          fontSize: 230,
          fontWeight: 700,
          letterSpacing: '-0.05em',
        }}
      >
        g
      </div>
    ),
    { ...size }
  );
}
