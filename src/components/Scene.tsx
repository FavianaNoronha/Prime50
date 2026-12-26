import { MotherAndSon } from "./People";

/** A Konkan morning: the sea, a fishing boat, and a mother and her grown-up son at their Goan house. Drawn in code, so nothing downloads. */
const FRONDS = [-172, -148, -118, -88, -58, -30, -6, 14];
function Palm({ x, y, h, lean, s = 1, far }: { x: number; y: number; h: number; lean: number; s?: number; far?: boolean }) {
  const tx = x + lean, ty = y - h, green = far ? ["#4f9a86", "#64ab95"] : ["#14604a", "#23805f"];
  return (
    <g>
      <path d={`M${x - 9 * s} ${y} Q${x + lean * 0.15} ${y - h * 0.55} ${tx - 4 * s} ${ty} L${tx + 5 * s} ${ty} Q${x + lean * 0.15 + 16 * s} ${y - h * 0.55} ${x + 11 * s} ${y}Z`} fill={far ? "#8d8f78" : "#7b5136"} />
      {!far && <path d={`M${x + 3 * s} ${y} Q${x + lean * 0.15 + 9 * s} ${y - h * 0.55} ${tx + 2 * s} ${ty} L${tx + 5 * s} ${ty} Q${x + lean * 0.15 + 16 * s} ${y - h * 0.55} ${x + 11 * s} ${y}Z`} fill="#5a3823" />}
      <g transform={`translate(${tx} ${ty}) scale(${s})`}>
        {FRONDS.map((a, i) => <g key={a} transform={`rotate(${a})`}><path d="M0 0 Q58 -40 142 12 Q72 -6 0 6Z" fill={green[i % 2]} transform={a < -90 ? "scale(1 -1)" : undefined} /></g>)}
        {!far && [[-9, 9], [7, 12], [-1, 18]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="9" fill="#c98a2b" />)}
      </g>
    </g>
  );
}
const Arch = ({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children: React.ReactNode }) => (
  <g transform={`translate(${x} ${y})`}><path d={`M-10 ${h + 8}V${w / 2}A${w / 2 + 10} ${w / 2 + 10} 0 0 1 ${w + 10} ${w / 2}V${h + 8}Z`} fill="#fffaf0" />{children}</g>
);
const BLOOMS = [[846, 296, 30], [880, 270, 34], [916, 292, 30], [866, 326, 28], [900, 330, 24], [838, 350, 22], [872, 366, 20], [846, 392, 15]];

export function Scene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-760 0 2200 760" preserveAspectRatio="xMaxYMax slice" className={`no-print block ${className}`} aria-hidden focusable="false">
      <defs>
        <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9dcd8" /><stop offset=".62" stopColor="#d9ecd6" /><stop offset="1" stopColor="#ffdf9e" /></linearGradient>
        <linearGradient id="sc-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#46ada3" /><stop offset="1" stopColor="#0f6a5e" /></linearGradient>
        <linearGradient id="sc-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f7bd4a" /><stop offset="1" stopColor="#eda42c" /></linearGradient>
        <pattern id="sc-tiles" width="28" height="24" patternUnits="userSpaceOnUse"><rect width="28" height="24" fill="#c4532f" /><path d="M0 0h28v12a14 12 0 0 1-28 0Z" fill="#d5653c" /><path d="M0 12a14 12 0 0 0 28 0" fill="none" stroke="#a13f21" strokeWidth="2" /></pattern>
      </defs>
      <rect x="-760" width="2200" height="480" fill="url(#sc-sky)" />
      <circle cx="716" cy="426" r="104" fill="#fff0bf" opacity=".7" /><circle cx="716" cy="426" r="66" fill="#fff8dc" />
      <path d="M470 150c14-26 52-26 62-4 22-14 50 0 48 22h-134c-4-10 8-20 24-18Z M-60 210c14-22 46-22 56-4 20-10 44 0 42 18H-88c-2-10 10-16 28-14Z" fill="#fff" opacity=".75" />
      <path d="M-760 446C-600 380-480 400-360 428S-120 372 40 404s200 34 330 42V480H-760Z" fill="#8fc4b8" />
      <path d="M-760 462C-560 424-420 440-240 452S20 440 170 462V480H-760Z" fill="#5fa597" />
      <rect x="-760" y="460" width="2200" height="170" fill="url(#sc-sea)" />
      <g stroke="#fff3cf" strokeWidth="4" strokeLinecap="round" opacity=".8"><path d="M672 474h92M688 490h60M660 508h50M726 508h44M680 530h84M646 552h40M716 556h70" /></g>
      <g stroke="#bfe6dc" strokeWidth="3" strokeLinecap="round" opacity=".6"><path d="M-600 500h80M-420 540h110M-200 496h70M-80 556h120M130 504h70M240 548h90M430 500h56" /></g>
      <g transform="translate(592 440) scale(.56)"><path d="M58-104C116-78 128-26 126 32H60Z" fill="#fffaf0" /><path d="M58-104C78-70 82-20 80 32H60Z" fill="#f2b13c" /><path d="M54-112h6V46h-6Z" fill="#5a3823" /><path d="M-22 34C20 50 100 50 152 26 140 66 118 76 92 76H28C2 76-14 58-22 34Z" fill="#c4532f" /><path d="M-22 34C20 50 100 50 152 26l-5 14C100 60 24 60-16 47Z" fill="#fffaf0" /></g>
      <path d="M-760 618C-420 588-60 640 260 604s440-26 640 0V760H-760Z" fill="#f6d391" /><path d="M-760 618C-420 588-60 640 260 604s440-26 640 0" fill="none" stroke="#fffaf0" strokeWidth="9" />
      <path d="M-760 700C-300 650 160 716 560 664s700-20 880-10V760H-760Z" fill="#2f8a63" /><path d="M-760 736C-240 690 220 748 620 704s640-14 820-6V760H-760Z" fill="#1c6b4d" />
      <Palm x={1390} y={330} h={230} lean={-40} s={1.05} far />
      {/* The house */}
      <rect x="930" y="330" width="510" height="330" fill="url(#sc-wall)" /><rect x="930" y="330" width="510" height="44" fill="#c97f16" opacity=".55" />
      <Arch x={1000} y={424} w={92} h={150}><path d="M0 150V46A46 46 0 0 1 92 46V150Z" fill="#0f6a5e" /><path d="M46 0V150M0 62H92" stroke="#fffaf0" strokeWidth="6" /><path d="M8 80h30M8 94h30M8 108h30M8 122h30M8 136h30M54 80h30M54 94h30M54 108h30M54 122h30M54 136h30" stroke="#0a4d44" strokeWidth="4" /></Arch>
      <Arch x={1180} y={410} w={112} h={242}><path d="M0 242V56A56 56 0 0 1 112 56V242Z" fill="#17486b" /><path d="M56 0V242" stroke="#0e334e" strokeWidth="5" /><path d="M0 62H112" stroke="#fffaf0" strokeWidth="6" /><path d="M14 82h28v60H14ZM70 82h28v60H70ZM14 158h28v68H14ZM70 158h28v68H70Z" fill="#23608a" /><circle cx="66" cy="152" r="5" fill="#f2b13c" /></Arch>
      <Arch x={1366} y={424} w={92} h={150}><path d="M0 150V46A46 46 0 0 1 92 46V150Z" fill="#0f6a5e" /><path d="M46 0V150" stroke="#fffaf0" strokeWidth="6" /></Arch>
      <path d="M930 172H1440V338H838Z" fill="url(#sc-tiles)" /><path d="M930 172H1440V190H920Z" fill="#8f361b" /><path d="M838 334H1440V350H846Z" fill="#fffaf0" /><path d="M850 350H1440V358H856Z" fill="#c97f16" />
      {[884, 1130, 1330].map((x) => <g key={x}><rect x={x} y="350" width="26" height="306" fill="#fffaf0" /><rect x={x + 17} y="350" width="9" height="306" fill="#e6d6b8" /><rect x={x - 7} y="350" width="40" height="14" fill="#fff" /><rect x={x - 7} y="640" width="40" height="16" fill="#fff" /></g>)}
      <rect x="850" y="656" width="590" height="20" fill="#d5653c" /><rect x="850" y="676" width="590" height="30" fill="#98391f" />
      {/* A mother and her grown-up son at the balcao wall, with the radio and the morning chai */}
      <g transform="translate(1040 470) scale(.98)"><MotherAndSon /></g>
      <rect x="850" y="620" width="590" height="84" fill="#fffaf0" /><path d="M880 640h90v46h-90ZM1000 640h90v46h-90ZM1120 640h90v46h-90ZM1240 640h90v46h-90ZM1360 640h80v46h-80Z" fill="#f0e2c6" /><rect x="842" y="702" width="598" height="22" fill="#c4532f" /><rect x="842" y="718" width="598" height="8" fill="#98391f" /><rect x="842" y="608" width="598" height="16" rx="4" fill="#fff" />
      <g transform="translate(900 608)"><path d="M50-40 74-80" stroke="#444" strokeWidth="3" /><rect x="0" y="-42" width="58" height="42" rx="6" fill="#a61b1b" /><circle cx="18" cy="-21" r="13" fill="#fff0d2" /><circle cx="18" cy="-21" r="7" fill="#d9b06a" /><path d="M36-33h16v10H36Z" fill="#fff0d2" /><circle cx="44" cy="-12" r="4" fill="#f2b13c" /></g>
      <g transform="translate(1100 608)"><path d="M0-30H26L22 0H4Z" fill="#c98343" /><path d="M0-30H26L25-23H1Z" fill="#fff6e0" /><path d="M8-38q-6-8 0-15t0-13M18-40q-5-7 0-13t0-13" fill="none" stroke="#fff" strokeWidth="3.500" strokeLinecap="round" /></g>
      {/* Bougainvillea */}
      <path d="M834 656C820 560 836 430 870 330" fill="none" stroke="#4a6b2f" strokeWidth="9" />
      {BLOOMS.map(([x, y, r]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r} fill="#b3205c" /><circle cx={x - r * 0.2} cy={y - r * 0.25} r={r * 0.72} fill="#dd3f7e" /><circle cx={x - r * 0.4} cy={y - r * 0.4} r={r * 0.24} fill="#ff9cc0" /></g>)}
      <Palm x={772} y={740} h={500} lean={62} s={1.12} />
      <path d="M560 760C580 700 640 700 650 760ZM640 760C650 676 730 680 742 760ZM1010 760C1030 712 1090 712 1104 760ZM1380 760C1390 700 1440 700 1440 716V760Z" fill="#0f4f39" />
    </svg>
  );
}
