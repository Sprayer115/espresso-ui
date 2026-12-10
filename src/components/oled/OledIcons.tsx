import type { CSSProperties, ReactNode } from 'react';

export type OledIconName =
  | 'cup-single'
  | 'cup-double'
  | 'steam'
  | 'gear'
  | 'arrow-left'
  | 'play'
  | 'stop'
  | 'check'
  | 'x'
  | 'lock'
  | 'repeat'
  | 'droplet'
  | 'thermometer'
  | 'scale'
  | 'gauge'
  | 'descale'
  | 'backflush'
  | 'tank-empty'
  | 'sound'
  | 'dial-in'
  | 'wrench'
  | 'alert'
  | 'clock'
  | 'power'
  | 'flush'
  | 'thermometer-heat'
  | 'thermometer-cool'
  | 'hourglass'
  | 'home'
  | 'mode';

export interface OledIconProps {
  name: OledIconName;
  size?: 20 | 24 | 32 | 40 | 56 | 64 | 72 | number;
  color?: string;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
}

const paths: Record<OledIconName, ReactNode> = {
  'cup-single': (
    <>
      <path d="M4 9h12v4.2A5.8 5.8 0 0 1 10.2 19h-.4A5.8 5.8 0 0 1 4 13.2V9Z" />
      <path d="M16 10h1.4a2.6 2.6 0 0 1 0 5.2H16M3 21h15" />
    </>
  ),
  'cup-double': (
    <>
      <path d="M2.5 9h9v3.5a4.5 4.5 0 0 1-4.5 4.5h-.5a4.5 4.5 0 0 1-4-4.5V9Z" />
      <path d="M11.5 10h.8a2.2 2.2 0 0 1 0 4.4h-.8M12.5 9h9v3.5a4.5 4.5 0 0 1-4.5 4.5h-.5a4.5 4.5 0 0 1-4-4.5V9Z" />
      <path d="M21.5 10h.3a2.2 2.2 0 0 1 0 4.4h-.3M1.5 20h10m1 0h10" />
    </>
  ),
  steam: (
    <path d="M6 21c-3-3 3-5 0-8s3-5 0-10m6 18c-3-3 3-5 0-8s3-5 0-10m6 18c-3-3 3-5 0-8s3-5 0-10" />
  ),
  gear: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'arrow-left': <path d="m10 5-7 7 7 7M3 12h18" />,
  play: <path d="m8 5 11 7-11 7V5Z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="0.5" fill="currentColor" stroke="none" />,
  check: <path d="m4 12 5 5L20 6" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
    </>
  ),
  repeat: (
    <>
      <path d="M19 8a8 8 0 0 0-13.5-2.5L3 8m0-5v5h5m-3 8a8 8 0 0 0 13.5 2.5L21 16m0 5v-5h-5" />
    </>
  ),
  droplet: <path d="M12 2.8S5.5 10.2 5.5 14.7a6.5 6.5 0 0 0 13 0C18.5 10.2 12 2.8 12 2.8Z" />,
  thermometer: (
    <>
      <path d="M9 14.5V5a3 3 0 0 1 6 0v9.5a5 5 0 1 1-6 0Z" />
      <path d="M12 8v10" />
      <circle cx="12" cy="18" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  scale: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M8 4V2.8h8V4M8 8h8M7 16h10" />
    </>
  ),
  gauge: (
    <>
      <path d="M4 17a9 9 0 1 1 16 0" />
      <path d="m12 14 4-5M6.5 13.5l1 1M12 6v2m5.5 5.5-1 1" />
      <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  descale: (
    <>
      <path d="M9 3S3.5 9.4 3.5 13a5.5 5.5 0 0 0 11 0C14.5 9.4 9 3 9 3Z" />
      <circle cx="19" cy="8" r="1.5" />
      <circle cx="18" cy="14" r="1.2" />
      <circle cx="20" cy="19" r="1" />
    </>
  ),
  backflush: (
    <>
      <path d="M8 3v7m8-7v7M5 10h14v4H5zM8 14v3m8-3v3" />
      <path d="M4 21h16M7 17h10v4H7zM3 5l2-2m16 2-2-2" />
    </>
  ),
  'tank-empty': (
    <>
      <path d="M6 3h9v3h2v15H5V6h1V3Z" />
      <path d="M8 6h6M17 9h2v8h-2M8 13l5 5m0-5-5 5" />
    </>
  ),
  sound: (
    <>
      <path d="M4 9v6h4l5 4V5L8 9H4Z" />
      <path d="M16 8a6 6 0 0 1 0 8m2-11a10 10 0 0 1 0 14" />
    </>
  ),
  'dial-in': (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3" />
    </>
  ),
  wrench: <path d="M14.5 6.5a5 5 0 0 0-6.8 6.1L3 17.3 6.7 21l4.7-4.7a5 5 0 0 0 6.1-6.8l-3.2 3.2-3-3 3.2-3.2Z" />,
  alert: (
    <>
      <path d="m12 3 10 17H2L12 3Z" />
      <path d="M12 9v5m0 3v.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  power: (
    <>
      <path d="M12 3v8" />
      <path d="M6.4 6.6a8 8 0 1 0 11.2 0" />
    </>
  ),
  flush: (
    <>
      <path d="M5 4h14v3H5z" />
      <path d="M8 7v3m4-3v3m4-3v3" />
      <path d="M8 14v5m4-6v7m4-6v5" />
    </>
  ),
  'thermometer-heat': (
    <>
      <path d="M5.5 13.6V5.5a2.5 2.5 0 0 1 5 0v8.1a4.2 4.2 0 1 1-5 0Z" />
      <path d="M8 9v8" />
      <circle cx="8" cy="17" r="1.4" fill="currentColor" stroke="none" />
      <path d="M17.5 18V6m-2.75 2.75L17.5 6l2.75 2.75" />
    </>
  ),
  'thermometer-cool': (
    <>
      <path d="M5.5 13.6V5.5a2.5 2.5 0 0 1 5 0v8.1a4.2 4.2 0 1 1-5 0Z" />
      <path d="M8 9v8" />
      <circle cx="8" cy="17" r="1.4" fill="currentColor" stroke="none" />
      <path d="M17.5 6v12m-2.75-2.75L17.5 18l2.75-2.75" />
    </>
  ),
  hourglass: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M8 3v3.5l2.8 4.5v2L8 17.5V21" />
      <path d="M16 3v3.5L13.2 11v2l2.8 4.5V21" />
    </>
  ),
  home: <path d="m3 11 9-8 9 8M5.5 9.5V21h13V9.5M9.5 21v-7h5v7" />,
  mode: (
    <>
      <path d="M4 8h16M4 16h16" />
      <circle cx="9" cy="8" r="2.2" fill="#000" />
      <circle cx="15" cy="16" r="2.2" fill="#000" />
    </>
  ),
};

export function OledIcon({
  name,
  size = 24,
  color = 'currentColor',
  strokeWidth = 1.5,
  className,
  style,
}: OledIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      shapeRendering="geometricPrecision"
      style={style}
    >
      {paths[name]}
    </svg>
  );
}

export type DescaleIllustrationKind = 'tank' | 'container' | 'running' | 'rinse';
export type OledIllustrationName =
  | 'descale-tank'
  | 'descale-container'
  | 'descale-running'
  | 'descale-rinse';

export function DescaleIllustration({
  kind,
  size = 72,
  className,
  style,
}: {
  kind: DescaleIllustrationKind;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      shapeRendering="geometricPrecision"
      style={style}
    >
      {(kind === 'tank' || kind === 'rinse') && (
        <>
          <path d="M18 30h27v31H18zM22 30v-8h19v8M12 61h40" />
          {kind === 'tank' ? (
            <>
              <path d="M49 22h10v29H49M25 15h13v12H25zM28 11h7" />
              <path d="M53 8s-5 6-5 9a5 5 0 0 0 10 0c0-3-5-9-5-9Z" />
              <path d="M25 39h13M25 45h9" />
            </>
          ) : (
            <>
              <path d="M47 13v17H36M43 9h8v4h-8M28 39h7M28 45h7" />
              <path d="M36 28v5m-3-3 3 3 3-3" />
            </>
          )}
        </>
      )}
      {(kind === 'container' || kind === 'running') && (
        <>
          <path d="M23 9h28v8H23zM28 17v7m18-7v7M36 24v8" />
          <path d="M17 46h38l-4 17H21l-4-17ZM14 63h44" />
          <path d="M31 35h10M33 39h6" />
          {kind === 'running' && <path d="M36 29v7m-3-3 3 3 3-3" />}
        </>
      )}
    </svg>
  );
}
