const base = (size = 18, className = '') => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': true
});

export function HomeIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1H10v-5.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V21h3.5a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export function MessageIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
    </svg>
  );
}

export function VideoIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="2" y="6" width="14" height="12" rx="2.5" />
      <path d="m22 8-6 4 6 4V8z" />
    </svg>
  );
}

export function UsersIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="3.5" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a3.5 3.5 0 0 1 0 6.75" />
    </svg>
  );
}

export function FileTextIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>
  );
}

export function CheckSquareIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="m8.5 12 2.4 2.5L15.8 9" />
    </svg>
  );
}

export function SparklesIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3l1.6 4.7a2 2 0 0 0 1.3 1.3L19.5 10.6l-4.6 1.6a2 2 0 0 0-1.3 1.3L12 18.2l-1.6-4.7a2 2 0 0 0-1.3-1.3L4.5 10.6l4.6-1.6a2 2 0 0 0 1.3-1.3L12 3z" />
      <path d="M19 3v3M20.5 4.5h-3" />
    </svg>
  );
}

export function SparkleSolidIcon({ size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2.5l1.95 5.65a2 2 0 0 0 1.25 1.25L20.85 11.35l-5.65 1.95a2 2 0 0 0-1.25 1.25L12 20.2l-1.95-5.65a2 2 0 0 0-1.25-1.25L3.15 11.35 8.8 9.4a2 2 0 0 0 1.25-1.25L12 2.5z" />
    </svg>
  );
}

export function FolderIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" />
    </svg>
  );
}

export function SearchIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function BellIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function RocketIcon({ size = 17, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
    </svg>
  );
}

export function ChevronsUpDownIcon({ size = 15, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 15, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function LogOutIcon({ size = 17, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

export function LockIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function EyeIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function EyeOffIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M10.7 5.6A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.5 3.3" />
      <path d="M6.6 6.6C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.4-.5 4.8-1.3" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

export function ShieldCheckIcon({ size = 17, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function ShieldIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 16, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function ArrowRightIcon({ size = 16, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function CheckIcon({ size = 14, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function PlusIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function UploadIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5" />
      <path d="M12 3v12" />
    </svg>
  );
}

export function RefreshIcon({ size = 15, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-6.36-2.64L3 16" />
      <path d="M3 21v-5h5" />
      <path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6.36 2.64L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

export function XIcon({ size = 16, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function WorkspaceWindowIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M3 9h18" />
      <path d="M9 9v11" />
    </svg>
  );
}

export function UserPlusIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="3.5" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

export function ClockIcon({ size = 16, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function EqualizerIcon({ className = '' }) {
  return (
    <svg width="18" height="16" viewBox="0 0 18 16" fill="currentColor" className={className} aria-hidden="true">
      <rect x="1" y="3" width="2.6" height="10" rx="1.3" className="eq-bar eq-1" />
      <rect x="5.5" y="1" width="2.6" height="14" rx="1.3" className="eq-bar eq-2" />
      <rect x="10" y="4" width="2.6" height="9" rx="1.3" className="eq-bar eq-3" />
      <rect x="14.5" y="2" width="2.6" height="12" rx="1.3" className="eq-bar eq-4" />
    </svg>
  );
}

export function MicIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="9" y="2.5" width="6" height="11" rx="3" />
      <path d="M5 10.5a7 7 0 0 0 14 0" />
      <path d="M12 17.5V21" />
      <path d="M8.5 21h7" />
    </svg>
  );
}

export function MicOffIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <line x1="2.5" y1="2.5" x2="21.5" y2="21.5" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 11.5v-1" />
      <path d="M5 10.5v1a7 7 0 0 0 12 4.95" />
      <path d="M15 9.34V5.5a3 3 0 0 0-5.94-.6" />
      <path d="M9 9v2.5a3 3 0 0 0 5.12 2.12" />
      <path d="M12 18.5V21" />
      <path d="M8.5 21h7" />
    </svg>
  );
}

export function VideoOffIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8" />
      <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

export function ScreenShareIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <rect x="2.5" y="3.5" width="19" height="13" rx="2.5" />
      <path d="M8.5 20.5h7" />
      <path d="M12 16.5v4" />
      <path d="m9.5 10.5 2.5-2.5 2.5 2.5" />
      <path d="M12 8v5" />
    </svg>
  );
}

export function HandIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
      <path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v6" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </svg>
  );
}

export function PhoneOffIcon({ size = 18, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
      <line x1="22" y1="2" x2="2" y2="22" />
    </svg>
  );
}

export function SendIcon({ size = 16, className = '' }) {
  return (
    <svg {...base(size, className)}>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  );
}
