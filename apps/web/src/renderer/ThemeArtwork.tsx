import { DEFAULT_THEME_APPEARANCE, type ThemeDto } from "@qub/shared";

export function ThemeArtwork({ theme, compact = false }: { theme: ThemeDto; compact?: boolean }) {
  const appearance = { ...DEFAULT_THEME_APPEARANCE, ...theme.appearance };
  if (appearance.artworkStyle === "none") return null;

  return (
    <div
      aria-hidden
      className="q-theme-artwork"
      data-artwork-style={appearance.artworkStyle}
      data-artwork-placement={appearance.artworkPlacement}
      data-artwork-intensity={appearance.artworkIntensity}
      data-compact={compact || undefined}
    >
      {appearance.artworkStyle === "line-orb" ? <LineOrb /> : null}
      {appearance.artworkStyle === "landscape" ? <Landscape /> : null}
      {appearance.artworkStyle === "organic" ? <Organic /> : null}
      {appearance.artworkStyle === "botanical" ? <Botanical /> : null}
      {appearance.artworkStyle === "constellation" ? <Constellation /> : null}
    </div>
  );
}

function LineOrb() {
  return (
    <svg viewBox="0 0 640 640" preserveAspectRatio="xMidYMid meet">
      <g fill="none" stroke="var(--q-button)" strokeWidth="2">
        {Array.from({ length: 24 }, (_, i) => {
          const offset = i * 8;
          return (
            <path
              key={i}
              d={`M ${115 + offset * 0.45} 95 Q ${500 - offset * 0.2} ${80 + offset * 0.25} ${540 - offset * 0.25} ${315 + offset * 0.15} Q ${430 - offset * 0.35} ${560 - offset * 0.15} ${145 + offset * 0.3} ${520 - offset * 0.25} Q ${45 + offset * 0.25} ${285 + offset * 0.25} ${115 + offset * 0.45} 95`}
            />
          );
        })}
      </g>
    </svg>
  );
}

function Landscape() {
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="none">
      <path
        d="M0 180C210 195 265 105 430 105c220 0 385 245 770 430V0H0Z"
        fill="color-mix(in srgb, var(--q-button) 76%, white)"
      />
      <path
        d="M0 225c205 18 340 72 470 190 150 135 125 260-40 385H0Z"
        fill="color-mix(in srgb, var(--q-answer) 18%, var(--q-background))"
      />
      <path
        d="M225 200c145-105 260-135 390-78 175 77 350 298 585 445V800H430c165-125 190-250 40-385-75-68-155-118-245-150Z"
        fill="color-mix(in srgb, white 76%, var(--q-background))"
      />
    </svg>
  );
}

function Organic() {
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="none">
      <path d="M0 0h210c38 60 42 118-28 143-70 26-82 91-142 91L0 212Z" fill="var(--q-button)" />
      <path d="M1200 0v188c-92-3-158-32-142-91 18-67 88-47 117-97Z" fill="var(--q-answer)" />
      <path d="M1200 245v210c-65 61-154 74-190 16-34-55 10-105 2-161-7-48 65-66 188-65Z" fill="color-mix(in srgb, var(--q-answer) 72%, white)" />
      <path d="M1200 560v240h-175c-16-79 25-116 94-126 51-8 30-88 81-114Z" fill="color-mix(in srgb, var(--q-button) 55%, white)" />
      <path d="M0 690c76-27 147 8 168 110H0Z" fill="color-mix(in srgb, var(--q-button) 62%, white)" />
      <g transform="translate(835 545)" stroke="var(--q-question)" strokeWidth="8" strokeLinecap="round" fill="none">
        <path d="M0 255C85 175 108 83 130 0M70 196l-62-65M92 154l80-72M110 95l-44-72M42 224l-70-20" />
        <path d="M128 7c24 38 25 69 0 91-24-38-24-69 0-91ZM176 75c-2 43-20 70-54 79 3-43 21-69 54-79ZM67 18c31 28 42 58 23 88-31-28-42-58-23-88ZM7 126c38 14 57 38 49 72-38-14-57-38-49-72Z" fill="var(--q-question)" stroke="none" />
      </g>
    </svg>
  );
}

function Botanical() {
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="none">
      <g stroke="var(--q-answer)" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M0 755C110 695 166 605 190 480M55 720l-16-104M98 674l74-82M139 613l-22-98" />
        <path d="M1200 52c-125 42-197 132-235 260m171-211 16 112m-70-55-81 72m31 15 21 96" />
      </g>
      <g fill="var(--q-button)">
        <ellipse cx="40" cy="620" rx="28" ry="65" transform="rotate(-35 40 620)" />
        <ellipse cx="113" cy="590" rx="26" ry="62" transform="rotate(42 113 590)" />
        <ellipse cx="121" cy="510" rx="24" ry="58" transform="rotate(-22 121 510)" />
        <ellipse cx="1155" cy="180" rx="26" ry="66" transform="rotate(32 1155 180)" />
        <ellipse cx="1081" cy="215" rx="25" ry="62" transform="rotate(-42 1081 215)" />
        <ellipse cx="1032" cy="285" rx="23" ry="56" transform="rotate(25 1032 285)" />
      </g>
      <g fill="var(--q-answer)">
        <circle cx="220" cy="90" r="18" />
        <circle cx="255" cy="122" r="8" />
        <circle cx="930" cy="680" r="17" />
        <circle cx="973" cy="650" r="8" />
      </g>
    </svg>
  );
}

function Constellation() {
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="none">
      <g stroke="var(--q-answer)" strokeWidth="2" opacity=".75">
        <path d="M80 180 235 92l170 145 190-92 165 190 230-155 130 130" fill="none" />
        <path d="m145 620 140-155 175 105 148-170 185 120 210-160" fill="none" />
      </g>
      <g fill="var(--q-button)">
        {[
          [80, 180, 9], [235, 92, 15], [405, 237, 8], [595, 145, 13], [760, 335, 8],
          [990, 180, 16], [1120, 310, 7], [145, 620, 13], [285, 465, 7], [460, 570, 14],
          [608, 400, 8], [793, 520, 15], [1003, 360, 9],
        ].map(([cx, cy, r], i) => <circle key={i} cx={cx} cy={cy} r={r} />)}
      </g>
    </svg>
  );
}
