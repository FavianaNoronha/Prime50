/** Original drawings of a parent and a grown-up child. Nobody real is shown, so no photo release is needed. */
const INK = "#2a1a14";
function Face({ skin, shade, glasses, age }: { skin: string; shade: string; glasses?: boolean; age?: boolean }) {
  return (
    <>
      <path d="M-19-20V34Q0 52 19 34V-20Z" fill={shade} />
      <circle cx="-45" cy="-54" r="10" fill={shade} /><circle cx="45" cy="-54" r="10" fill={skin} />
      <path d="M-45-66C-45-112-24-122 0-122S45-112 45-66C46-28 24 4 0 4S-46-28-45-66Z" fill={skin} />
      <path d="M-45-66C-46-28-24 4 0 4 6 4 12 2 18-2-10-6-32-34-31-100-40-92-45-82-45-66Z" fill={shade} opacity=".55" />
      <circle cx="-25" cy="-36" r="9" fill="#d9633f" opacity=".28" /><circle cx="27" cy="-36" r="9" fill="#d9633f" opacity=".28" />
      <path d="M-28-55q9-10 18 0M10-55q9-10 18 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M-30-74q10-7 20-2M10-76q10-5 20 2" fill="none" stroke={age ? "#8d8781" : INK} strokeWidth="4.500" strokeLinecap="round" />
      <path d="M1-54q7 14-3 17" fill="none" stroke={shade} strokeWidth="3.500" strokeLinecap="round" />
      {age && <path d="M-37-50l-5-4M-36-45h-6M37-50l5-4M36-45h6" stroke={shade} strokeWidth="2.500" strokeLinecap="round" />}
      {glasses && <g fill="#fff" fillOpacity=".16" stroke="#6b3a1c" strokeWidth="3"><rect x="-34" y="-70" width="29" height="25" rx="11" /><rect x="5" y="-70" width="29" height="25" rx="11" /><path d="M-5-60q5-4 10 0M-34-62l-10-2M34-62l10-2" fill="none" /></g>}
    </>
  );
}
const Smile = () => <path d="M-17-27Q0-20 17-27 12-8 0-8T-17-27Z" fill="#fff" stroke="#8c2f2a" strokeWidth="3" strokeLinejoin="round" />;

export const Mother = () => (
  <g>
    <circle cx="-42" cy="-14" r="25" fill="#8d8781" />{[[-62, -28], [-66, -14], [-61, 0], [-50, 10], [-36, 12]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="7" fill="#fff" />)}
    <path d="M-104 230C-106 98-82 58-24 34H24C82 58 106 98 104 230Z" fill="#fff0d2" />
    <path d="M-26 34Q0 74 26 34L19 24H-19Z" fill="#c78552" />
    <path d="M-104 230C-106 98-82 58-38 38L98 186 102 230Z" fill="#0f6a5e" /><path d="M-38 38-20 32 100 168 98 188Z" fill="#f5b941" /><path d="M-86 120 10 230M-94 170-44 230" stroke="#0a4d44" strokeWidth="5" />
    <Face skin="#c98a58" shade="#ad6f42" glasses age />
    <path d="M-47-54C-56-112-24-134 0-132S56-112 47-54C44-84 26-102 0-108-26-102-44-84-47-54Z" fill="#a9a39c" /><path d="M0-132V-108M-30-122C-40-108-44-92-46-72M30-122C40-108 44-92 46-72" fill="none" stroke="#dcd8d2" strokeWidth="4" />
    <circle cx="0" cy="-86" r="5" fill="#a61b1b" /><circle cx="45" cy="-38" r="5" fill="#f5b941" /><Smile />
    <path d="M-22 40Q0 70 22 40" fill="none" stroke="#f5b941" strokeWidth="4" />
  </g>
);
export const Son = () => (
  <g>
    <path d="M-124 230C-126 92-96 58-26 32H26C96 58 126 92 124 230Z" fill="#fffaf0" /><path d="M-124 230C-126 92-96 58-60 44-84 90-88 150-86 230Z" fill="#e4d6bb" />
    <path d="M-26 32Q0 56 26 32L30 44 0 72-30 44Z" fill="#e4d6bb" /><path d="M0 66V150" stroke="#c9b68f" strokeWidth="5" /><circle cx="0" cy="86" r="4" fill="#0f6a5e" /><circle cx="0" cy="112" r="4" fill="#0f6a5e" />
    <Face skin="#bd7c4b" shade="#a0633a" />
    <path d="M-46-60C-46-14-26 8 0 8S46-14 46-60C42-40 34-36 22-38Q0-46-22-38C-34-36-42-40-46-60Z" fill="#33211a" /><Smile />
    <path d="M-48-58C-60-124-20-146 10-138 48-140 60-100 48-58 44-82 40-94 28-100 6-90-20-94-34-104-44-90-45-76-48-58Z" fill="#33211a" /><path d="M-24-124C-8-136 14-134 28-124" fill="none" stroke="#5a3d30" strokeWidth="5" strokeLinecap="round" />
  </g>
);
export const Father = () => (
  <g>
    <path d="M-118 230C-120 92-92 58-26 32H26C92 58 120 92 118 230Z" fill="#7fc3d6" /><path d="M-80 54V230M-40 42V230M0 74V230M40 42V230M80 54V230M-104 120H104M-113 170H113" stroke="#4d9db5" strokeWidth="4" />
    <path d="M-28 30Q0 58 28 30L38 50 8 78 0 60-8 78-38 50Z" fill="#fff" />
    <Face skin="#b97848" shade="#9b6038" glasses age />
    <path d="M-47-50C-58-96-46-122-34-126-40-104-40-84-42-66ZM47-50C58-96 46-122 34-126 40-104 40-84 42-66Z" fill="#dcd8d2" /><path d="M-36-124C-14-142 20-142 36-124 38-108 20-112-20-112-36-108Z" fill="#dcd8d2" />
    <Smile /><path d="M-24-24C-20-38-6-38 0-33 6-38 20-38 24-24 12-30 6-27 0-27S-12-30-24-24Z" fill="#dcd8d2" />
  </g>
);
export const Daughter = () => (
  <g>
    <path d="M-54-70C-64-150 64-150 54-70 58-20 78 40 66 104H-66C-78 40-58-20-54-70Z" fill="#33211a" />
    <path d="M-104 230C-106 96-82 58-24 34H24C82 58 106 96 104 230Z" fill="#d5653c" /><path d="M-26 34Q0 84 26 34L19 24H-19Z" fill="#c98a58" /><path d="M-30 36Q0 98 30 36" fill="none" stroke="#f5b941" strokeWidth="7" />
    <Face skin="#c98a58" shade="#ad6f42" />
    <path d="M-48-50C-58-116-26-140 4-136 40-138 58-108 48-50 44-84 30-104 6-116-14-98-42-88-48-50Z" fill="#33211a" /><circle cx="-45" cy="-36" r="5" fill="#f5b941" /><circle cx="45" cy="-36" r="5" fill="#f5b941" /><Smile />
    <path d="M-58 30C-76 70-74 110-64 140L-46 136C-56 100-54 66-44 40Z" fill="#33211a" />
  </g>
);
export const MotherAndSon = () => <g><g transform="translate(196 -22) rotate(-5) scale(1.06)"><Son /></g><g transform="translate(26 6) rotate(4)"><Mother /></g></g>;
export const FatherAndDaughter = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 460 390" className={className} role="img" aria-label="Drawing of a father and his grown-up daughter, smiling">
    <circle cx="236" cy="210" r="180" fill="#f5b941" /><g transform="translate(320 176) rotate(-6)"><Daughter /></g><g transform="translate(150 160) rotate(4) scale(1.03)"><Father /></g>
  </svg>
);
