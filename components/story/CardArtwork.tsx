import type { ReactElement } from 'react';
import type { CardKind } from '@/lib/story-cards';

interface CardArtworkProps {
  accent: string;
  ink: string;
  contour: string;
  kind: CardKind;
  variant?: number;
  className?: string;
  width?: number | string;
  height?: number | string;
}

/** Crisp print geometry, varied per card and shared by the story and poster. */
export function CardArtwork({ accent, ink, contour, kind, variant = 0, className, width = '100%', height = '100%' }: CardArtworkProps) {
  const motif = ((variant % 5) + 5) % 5;
  const shapes: ReactElement[] = [];

  if (kind === 'first-commit') {
    shapes.push(
      <path key="first-ticket" d="M11 13h78v74H11z" fill={accent} stroke={ink} strokeWidth="2" />,
      <path key="first-ticket-cut" d="M11 31h78M11 68h78" stroke={ink} strokeWidth="2" />,
      <path key="first-signal-burst" d="m52 35 5 10 11-1-7 8 6 9-11-3-6 9-2-11-11-3 10-5-1-11 8 7Z" fill={ink} />,
      <circle key="first-signal-center" cx="54" cy="52" r="5" fill={accent} />,
      <path key="first-calendar-marks" d="M19 22h8m7 0h8m7 0h8m7 0h8m7 0h8M19 77h12m7 0h7m8 0h12m7 0h7" stroke={ink} strokeWidth="2" />,
      <path key="first-registration" d="M4 8h13m66 84h13M87 7v13M4 79v13" stroke={ink} strokeWidth="2" />,
    );
  } else if (kind === 'streak') {
    shapes.push(
      <path key="streak-ribbon" d="M-8 71C8 71 9 26 25 26s14 48 29 48 15-53 30-53 9 31 16 31" fill="none" stroke={accent} strokeWidth="9" strokeLinecap="round" opacity="0.62" />,
      <path key="streak-thread" d="M-8 71C8 71 9 26 25 26s14 48 29 48 15-53 30-53 9 31 16 31" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />,
      <path key="streak-frame" d="M12 88h76M22 12h56" stroke={ink} strokeWidth="1" opacity="0.46" />,
      <circle key="streak-start" cx="27" cy="26" r="4" fill={accent} stroke={ink} strokeWidth="1.3" />,
      <circle key="streak-finish" cx="97" cy="52" r="4" fill={accent} stroke={ink} strokeWidth="1.3" />,
    );
  } else if (kind === 'languages') {
    shapes.push(
      <path key="language-code-back" d="M22 8h69v18H22zM9 74h71v18H9z" fill={ink} />,
      <path key="language-left-angle" d="m38 30-19 20 19 20" fill="none" stroke={accent} strokeWidth="10" strokeLinejoin="miter" />,
      <path key="language-left-register" d="m38 30-19 20 19 20" fill="none" stroke={ink} strokeWidth="1.5" strokeLinejoin="miter" />,
      <path key="language-slash" d="m58 67 17-34" fill="none" stroke={accent} strokeWidth="9" strokeLinecap="square" />,
      <path key="language-slash-register" d="m58 67 17-34" fill="none" stroke={ink} strokeWidth="1.5" />,
      <path key="language-right-angle" d="m78 30 19 20-19 20" fill="none" stroke={accent} strokeWidth="10" strokeLinejoin="miter" />,
      <path key="language-right-register" d="m78 30 19 20-19 20" fill="none" stroke={ink} strokeWidth="1.5" strokeLinejoin="miter" />,
      <path key="language-syntax-lines" d="M15 15h38m-38 8h22m33 53h22m-45 8h45" stroke={accent} strokeWidth="2" />,
    );
  } else if (kind === 'share') {
    shapes.push(
      <path key="share-frame-back" d="M24 8h56v76H24z" fill="none" stroke={accent} strokeWidth="4" />,
      <path key="share-frame-front" d="M16 16h56v76H16z" fill="none" stroke={ink} strokeWidth="1.5" opacity="0.72" />,
      <path key="share-header" d="M24 28h40M24 35h26M24 74h28" stroke={ink} strokeWidth="2" strokeLinecap="round" opacity="0.62" />,
      <circle key="share-seal" cx="68" cy="67" r="12" fill={accent} />,
      <path key="share-seal-mark" d="m63 67 4 4 7-8" fill="none" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />,
      <path key="share-corner" d="M8 25V8h17M75 92h17V75" fill="none" stroke={accent} strokeWidth="2" />,
    );
  } else if (kind === 'archetype') {
    shapes.push(
      <path key="archetype-burst" d="M50 2 61 28 88 14 74 40 99 50 74 60 88 86 61 72 50 98 39 72 12 86 26 60 1 50 26 40 12 14 39 28Z" fill={accent} stroke={ink} strokeWidth="1.5" />,
      <circle key="archetype-core" cx="50" cy="50" r="14" fill={ink} />,
      <circle key="archetype-core-dot" cx="50" cy="50" r="4" fill={accent} />,
      <path key="archetype-registration" d="M5 8h18M77 92h18M7 92h12" stroke={ink} strokeWidth="2" />,
    );
  } else if (kind === 'contributions') {
    shapes.push(
      <circle key="contributions-stamp" cx="50" cy="49" r="37" fill="none" stroke={accent} strokeWidth="8" />,
      <circle key="contributions-ring" cx="50" cy="49" r="25" fill="none" stroke={ink} strokeWidth="1.5" />,
      <path key="contributions-rays" d="M50 3v13m0 66v13M4 49h13m66 0h13M17 16l10 10m46 46 10 10M83 16 73 26M27 72 17 82" stroke={ink} strokeWidth="2" />,
      <path key="contributions-center" d="m50 32 5 12 13 5-13 5-5 13-5-13-13-5 13-5Z" fill={accent} stroke={ink} strokeWidth="1.5" />,
    );
  } else if (kind === 'rhythm') {
    for (let row = 0; row < 6; row += 1) {
      for (let column = 0; column < 10; column += 1) {
        if ((row + column) % 3 !== 1) {
          shapes.push(
            <rect
              key={`rhythm-pixel-${row}-${column}`}
              x={column * 12 - 4}
              y={row * 13 + 7}
              width={(row + column) % 2 === 0 ? 7 : 4}
              height={(row + column) % 2 === 0 ? 7 : 4}
              fill={(row + column) % 4 === 0 ? ink : accent}
            />,
          );
        }
      }
    }
    shapes.push(
      <path key="rhythm-outline" d="M7 12h86v76H7zM15 20h70v60H15z" fill="none" stroke={ink} strokeWidth="1.2" opacity="0.8" />,
      <path key="rhythm-cut" d="M0 70h21v12H0zm79-52h21v12H79z" fill={accent} />,
    );
  } else if (kind === 'repos') {
    shapes.push(
      <path key="repo-back" d="M17 20h30l7 8h31v45H17z" fill={accent} stroke={ink} strokeWidth="2" />,
      <path key="repo-middle" d="M10 30h31l7 8h34v37H10z" fill={ink} stroke={accent} strokeWidth="2" />,
      <path key="repo-front" d="M19 40h27l6 7h31v33H19z" fill={accent} stroke={ink} strokeWidth="2" />,
      <path key="repo-file-lines" d="M27 55h38M27 63h27M27 71h32" stroke={ink} strokeWidth="2" strokeLinecap="square" />,
      <path key="repo-corner" d="M5 10h18M77 91h18" stroke={ink} strokeWidth="2" />,
    );
  } else if (kind === 'beyond') {
    shapes.push(
      <path key="beyond-tile-a" d="M7 9h40v36H7z" fill={accent} stroke={ink} strokeWidth="2" />,
      <path key="beyond-tile-b" d="M53 9h40v36H53z" fill={ink} stroke={accent} strokeWidth="2" />,
      <path key="beyond-tile-c" d="M7 55h40v36H7z" fill={ink} stroke={accent} strokeWidth="2" />,
      <path key="beyond-tile-d" d="M53 55h40v36H53z" fill={accent} stroke={ink} strokeWidth="2" />,
      <circle key="beyond-dot-a" cx="27" cy="27" r="8" fill={ink} />,
      <path key="beyond-mark-b" d="M63 20h21m-21 8h15m-15 8h21" stroke={accent} strokeWidth="3" />,
      <path key="beyond-mark-c" d="m17 74 8-9 7 13 8-9" fill="none" stroke={accent} strokeWidth="3" strokeLinejoin="miter" />,
      <path key="beyond-mark-d" d="M62 65h23v17H62zM67 60v5m13-5v5" fill="none" stroke={ink} strokeWidth="2.5" />,
    );
  } else if (kind === 'week') {
    shapes.push(
      <path key="week-sun" d="M50 7v17M50 76v17M7 50h17m52 0h17M20 20l12 12m36 36 12 12M80 20 68 32M32 68 20 80" stroke={accent} strokeWidth="5" />,
      <circle key="week-orbit" cx="50" cy="50" r="29" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="5 4" />,
      <circle key="week-center" cx="50" cy="50" r="18" fill={accent} stroke={ink} strokeWidth="2" />,
      <path key="week-center-cut" d="M50 32a18 18 0 0 1 0 36Z" fill={ink} />,
      <path key="week-stripe" d="M7 89h25m10 0h10m10 0h31" stroke={ink} strokeWidth="2" />,
    );
  } else if (motif === 0) {
    shapes.push(
      <path key="wave-fill" d="M-8 88C10 57 15 8 40 12c22 4 20 48 43 44 13-2 19-22 25-38v92H-8Z" fill={accent} />,
      <path key="wave-line-a" d="M-8 53C13 28 24 4 42 10s20 40 39 39c13-1 23-20 35-39" fill="none" stroke={ink} strokeWidth="1.4" />,
      <path key="wave-line-b" d="M-8 76C13 51 26 30 43 34s20 36 39 34c13-1 23-18 34-34" fill="none" stroke={ink} strokeWidth="0.8" opacity="0.78" />,
    );
  } else if (motif === 1) {
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 11; column += 1) {
        if ((row + column) % 2 === 0) {
          shapes.push(
            <circle
              key={`dot-${row}-${column}`}
              cx={column * 11 - 4}
              cy={row * 16 + 2}
              r={(row + column) % 3 === 0 ? 5.2 : 3.6}
              fill={(row + column) % 4 === 0 ? ink : accent}
            />,
          );
        }
      }
    }
  } else if (motif === 2) {
    for (let row = 0; row < 8; row += 1) {
      for (let column = 0; column < 12; column += 1) {
        if ((row + column) % 2 === 0) {
          shapes.push(
            <rect
              key={`check-${row}-${column}`}
              x={column * 10 - 2}
              y={row * 14 - 2}
              width="10"
              height="14"
              fill={(row + column) % 4 === 0 ? ink : accent}
            />,
          );
        }
      }
    }
  } else if (motif === 3) {
    for (let index = 0; index < 11; index += 1) {
      const inset = index * 7;
      shapes.push(
        <path
          key={`rake-${index}`}
          d={`M${inset - 22} 108L${inset + 28} -8 M${inset - 6} 108L${inset + 44} -8`}
          fill="none"
          stroke={index % 3 === 0 ? ink : accent}
          strokeWidth={index % 3 === 0 ? 1.3 : 2.1}
        />,
      );
    }
  } else {
    for (let column = 0; column < 9; column += 1) {
      const x = column * 13 - 4;
      const widths = [7, 11, 5, 9];
      shapes.push(
        <rect
          key={`stripe-${column}`}
          x={x}
          y={0}
          width={widths[column % widths.length] ?? 7}
          height="100"
          fill={column % 3 === 0 ? ink : accent}
          opacity={column % 3 === 0 ? 0.92 : 0.82}
        />,
      );
    }
    shapes.push(<path key="stripe-block" d="M0 70h100v30H0Z" fill={accent} />);
  }

  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-card-art=""
    >
      {shapes}
      <path
        d={contour}
        fill="none"
        stroke={ink}
        strokeWidth="0.65"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        opacity="0.38"
      />
    </svg>
  );
}
