import type { ProductArt as Art } from "../products";

/** Ilustración de cada producto, con los colores del logo. Se adapta al tema claro u oscuro. */
export function ProductArt({ art }: { art: Art }) {
  return (
    <svg className={`product-art art-${art}`} viewBox="0 0 320 180" role="img" aria-label={LABELS[art]}>
      {art === "web" && <WebArt />}
      {art === "whatsapp" && <WhatsAppArt />}
      {art === "ia" && <IaArt />}
    </svg>
  );
}

const LABELS: Record<Art, string> = {
  web: "Una página web en la computadora y en el celular",
  whatsapp: "Un chat de WhatsApp con un bot que responde",
  ia: "Una página web y un cuadro donde el cliente pide un cambio a la IA",
};

/** Ventana de navegador con barra y puntitos. */
function Browser({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" className="a-surface" />
      <path d={`M${x} ${y + 8} a8 8 0 0 1 8 -8 h${w - 16} a8 8 0 0 1 8 8 v8 h-${w} z`} className="a-bar" />
      <circle cx={x + 10} cy={y + 8} r="2.4" fill="var(--magenta)" />
      <circle cx={x + 18} cy={y + 8} r="2.4" fill="var(--yellow)" />
      <circle cx={x + 26} cy={y + 8} r="2.4" fill="var(--cyan)" />
      <rect x={x + 36} y={y + 5} width={Math.min(110, w - 50)} height="6" rx="3" className="a-faint" />
    </g>
  );
}

function WebArt() {
  return (
    <g>
      <Waves />
      <Browser x={34} y={22} w={200} h={138} />
      {/* Portada con foto */}
      <rect x={42} y={46} width={184} height={52} rx="5" fill="var(--cyan)" opacity=".85" />
      <path d="M42 86 l34 -22 l26 16 l22 -12 l44 30 h-126 z" fill="var(--key)" opacity=".25" />
      <circle cx={196} cy={60} r="7" fill="var(--yellow)" />
      <rect x={52} y={56} width={70} height="7" rx="3.5" fill="#fff" />
      <rect x={52} y={67} width={46} height="5" rx="2.5" fill="#fff" opacity=".8" />
      {/* Bloques */}
      <rect x={42} y={106} width={56} height={30} rx="4" className="a-faint" />
      <rect x={106} y={106} width={56} height={30} rx="4" className="a-faint" />
      <rect x={170} y={106} width={56} height={30} rx="4" className="a-faint" />
      <rect x={42} y={142} width={70} height="10" rx="5" fill="var(--magenta)" />
      {/* Celular */}
      <rect x={222} y={54} width={66} height={116} rx="11" className="a-phone" />
      <rect x={227} y={62} width={56} height={100} rx="6" className="a-surface" />
      <rect x={227} y={62} width={56} height={34} rx="6" fill="var(--magenta)" opacity=".85" />
      <rect x={233} y={74} width={32} height="5" rx="2.5" fill="#fff" />
      <rect x={233} y={102} width={44} height="5" rx="2.5" className="a-faint" />
      <rect x={233} y={111} width={36} height="5" rx="2.5" className="a-faint" />
      <rect x={233} y={124} width={44} height={14} rx="7" fill="#25d366" />
      <rect x={233} y={143} width={44} height={12} rx="3" className="a-faint" />
      {/* Dominio */}
      <g transform="translate(150 6)">
        <rect width={118} height={20} rx="10" fill="#1a1a1a" stroke="var(--line)" />
        <text x={59} y={14} textAnchor="middle" className="a-label">tunegocio.com</text>
      </g>
    </g>
  );
}

function WhatsAppArt() {
  return (
    <g>
      <Waves />
      {/* Celular */}
      <rect x={96} y={8} width={128} height={170} rx="16" className="a-phone" />
      <rect x={103} y={18} width={114} height={154} rx="9" className="a-chat" />
      <rect x={103} y={18} width={114} height={26} rx="9" fill="#128c7e" />
      <rect x={103} y={34} width={114} height={10} fill="#128c7e" />
      <circle cx={117} cy={31} r="7" fill="#fff" opacity=".9" />
      <rect x={128} y={26} width={48} height="5" rx="2.5" fill="#fff" />
      <rect x={128} y={34} width={30} height="4" rx="2" fill="#fff" opacity=".7" />
      {/* Cliente */}
      <rect x={156} y={52} width={54} height={16} rx="6" fill="#d9fdd3" />
      <rect x={162} y={58} width={38} height="4" rx="2" fill="#3b4a54" opacity=".6" />
      {/* Bot */}
      <rect x={110} y={74} width={82} height={26} rx="6" fill="#fff" />
      <rect x={116} y={80} width={64} height="4" rx="2" fill="#3b4a54" opacity=".6" />
      <rect x={116} y={88} width={44} height="4" rx="2" fill="#3b4a54" opacity=".4" />
      {/* Botones de opciones */}
      <rect x={110} y={104} width={82} height={13} rx="4" fill="#fff" />
      <rect x={128} y={109} width={46} height="3.5" rx="1.75" fill="#027eb5" />
      <rect x={110} y={120} width={82} height={13} rx="4" fill="#fff" />
      <rect x={132} y={125} width={38} height="3.5" rx="1.75" fill="#027eb5" />
      <rect x={110} y={136} width={82} height={13} rx="4" fill="#fff" />
      <rect x={126} y={141} width={50} height="3.5" rx="1.75" fill="#027eb5" />
      {/* Escribiendo */}
      <rect x={110} y={154} width={34} height={13} rx="6" fill="#fff" />
      <circle cx={119} cy={160.5} r="2" fill="#8696a0" />
      <circle cx={127} cy={160.5} r="2" fill="#8696a0" />
      <circle cx={135} cy={160.5} r="2" fill="#8696a0" />
      {/* Globos alrededor */}
      <g transform="translate(232 40)">
        <rect width={70} height={30} rx="10" fill="var(--magenta)" />
        <path d="M8 30 l-6 9 l14 -9 z" fill="var(--magenta)" />
        <text x={35} y={19} textAnchor="middle" className="a-label">Turnos</text>
      </g>
      <g transform="translate(22 96)">
        <rect width={66} height={30} rx="10" fill="var(--cyan)" />
        <path d="M58 30 l6 9 l-14 -9 z" fill="var(--cyan)" />
        <text x={33} y={19} textAnchor="middle" className="a-label">24 h</text>
      </g>
      <g transform="translate(240 118)">
        <circle r="16" cx="16" cy="16" fill="#25d366" />
        <path d="M9 17 l5 5 l10 -11" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>
  );
}

function IaArt() {
  return (
    <g>
      <Waves />
      <Browser x={24} y={18} w={196} h={128} />
      <rect x={32} y={42} width={180} height={40} rx="5" fill="var(--yellow)" opacity=".9" />
      <rect x={42} y={52} width={78} height="7" rx="3.5" fill="var(--key)" opacity=".75" />
      <rect x={42} y={63} width={52} height="5" rx="2.5" fill="var(--key)" opacity=".5" />
      {/* Horario que cambia */}
      <rect x={32} y={90} width={84} height={46} rx="5" className="a-faint" />
      <rect x={40} y={98} width={40} height="5" rx="2.5" className="a-ink" />
      <rect x={40} y={109} width={58} height="5" rx="2.5" className="a-ink" opacity=".5" />
      <rect x={38} y={117} width={72} height={13} rx="4" fill="var(--magenta)" opacity=".18" />
      <rect x={42} y={121} width={50} height="5" rx="2.5" fill="var(--magenta)" />
      <rect x={124} y={90} width={88} height={46} rx="5" className="a-faint" />
      {/* Cuadro de pedido */}
      <g transform="translate(120 112)">
        <rect width={186} height={54} rx="12" className="a-surface a-prompt" />
        <text x={14} y={22} className="a-prompt-text">Cambiá el sábado a 9 a 13 h</text>
        <rect x={14} y={32} width={110} height="5" rx="2.5" className="a-faint" />
        <circle cx={166} cy={34} r="11" fill="var(--magenta)" />
        <path d="M161 34 h10 m-4 -4 l4 4 l-4 4" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* Chispa de IA */}
      <g transform="translate(262 40)">
        <path d="M18 0 C20 12 24 16 36 18 C24 20 20 24 18 36 C16 24 12 20 0 18 C12 16 16 12 18 0 z" fill="var(--cyan)" />
        <path d="M40 34 C41 39 43 41 48 42 C43 43 41 45 40 50 C39 45 37 43 32 42 C37 41 39 39 40 34 z" fill="var(--magenta)" />
      </g>
    </g>
  );
}

/** Olas de fondo, como las del logo. */
function Waves() {
  return (
    <g opacity=".14">
      <path d="M0 150 C60 120 110 170 170 145 S280 120 320 140 V180 H0 z" fill="var(--cyan)" />
      <path d="M0 162 C70 138 120 182 180 158 S280 140 320 156 V180 H0 z" fill="var(--magenta)" />
      <path d="M0 172 C70 154 130 186 190 170 S290 160 320 170 V180 H0 z" fill="var(--yellow)" />
    </g>
  );
}
