import type { ReactNode } from 'react'

const TEXT = 'fill-muted-foreground text-[9px]'
const CODE = 'fill-foreground font-mono text-[9px]'
const LINE = 'fill-muted-foreground/40'

// Drawn here, not screenshots: a real one would show the art of a project.
function Picture({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 130"
      className="w-full max-w-72 shrink-0 self-start rounded-md border bg-muted/30 sm:w-60"
    >
      {children}
    </svg>
  )
}

function Pointer({ x, y }: { x: number; y: number }) {
  return (
    <path
      d="M0 0v16l4-4 3 7 3-1-3-7h6z"
      transform={`translate(${x} ${y})`}
      className="fill-foreground stroke-background"
    />
  )
}

function Browser({ children }: { children?: ReactNode }) {
  return (
    <>
      <rect width="240" height="24" className="fill-muted" />
      <rect x="36" y="6" width="192" height="12" rx="6" className="fill-background" />
      <text x="44" y="15" className={TEXT}>
        untitled.stream/library/project/...
      </text>
      <path
        d="M22 8a5 5 0 1 0 1.5 5M22.5 5v4h-4"
        className="fill-none stroke-foreground"
        strokeWidth="1.5"
      />
      {children}
    </>
  )
}

function Key({ x, y, width, name }: { x: number; y: number; width: number; name: string }) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width={width}
        height="17"
        rx="3"
        className="fill-muted stroke-foreground/40"
      />
      <text x={x + width / 2} y={y + 12} textAnchor="middle" className={CODE}>
        {name}
      </text>
    </>
  )
}

export function ReloadPicture() {
  return (
    <Picture>
      <Browser>
        <circle cx="19" cy="12" r="10" className="fill-none stroke-primary" strokeWidth="2" />
        <Pointer x={22} y={18} />
        <rect x="84" y="42" width="72" height="72" rx="6" className="fill-muted" />
        <path
          d="M133 66a15 15 0 1 0 2 14M134 56v11h-11"
          className="fill-none stroke-primary"
          strokeWidth="3"
        />
      </Browser>
    </Picture>
  )
}

export function CoverPicture() {
  return (
    <Picture>
      <Browser>
        <rect x="70" y="30" width="100" height="94" rx="6" className="fill-muted" />
        <circle cx="120" cy="77" r="34" className="fill-background/60" />
        <circle cx="120" cy="77" r="9" className="fill-muted-foreground/50" />
        <rect x="64" y="66" width="112" height="22" rx="4" className="fill-foreground/85" />
        <path d="M68 66h12v22H68a4 4 0 0 1-4-4V70a4 4 0 0 1 4-4" className="fill-primary" />
        <text x="129" y="80" textAnchor="middle" className="fill-background text-[8px]">
          click anywhere to open
        </text>
        <Pointer x={166} y={86} />
      </Browser>
    </Picture>
  )
}

export function ConsolePicture() {
  return (
    <Picture>
      <rect width="240" height="22" className="fill-muted" />
      <text x="12" y="14" className={TEXT}>
        Elements
      </text>
      <text x="64" y="14" className="fill-foreground text-[9px]">
        Console
      </text>
      <rect x="62" y="20" width="38" height="2" className="fill-primary" />
      <text x="12" y="44" className="fill-primary font-mono text-[11px]">
        &gt;
      </text>
      <rect x="24" y="35" width="170" height="11" rx="2" className="fill-primary/25" />
      <text x="28" y="44" className={CODE}>
        ;(() =&gt; {'{'} ...script... {'}'})()
      </text>
      <Key x={24} y={86} width={32} name="F12" />
      <text x="66" y="98" className={TEXT}>
        →
      </text>
      <Key x={84} y={86} width={56} name="Ctrl + V" />
      <text x="150" y="98" className={TEXT}>
        →
      </text>
      <Key x={168} y={86} width={44} name="Enter" />
    </Picture>
  )
}

export function TracksPicture() {
  return (
    <Picture>
      {[0, 1, 2, 3].map((row) => {
        const isDone = row < 2
        const y = 12 + row * 20
        return (
          <g key={row}>
            {row === 2 && (
              <rect x="8" y={y - 3} width="224" height="19" rx="3" className="fill-primary/20" />
            )}
            <text x="18" y={y + 10} className={TEXT}>
              {row + 1}
            </text>
            <rect x="34" y={y + 3} width={110 - row * 14} height="7" rx="3" className={LINE} />
            {isDone && (
              <path
                d={`M212 ${y + 6}l4 4 7-8`}
                className="fill-none stroke-primary"
                strokeWidth="2"
              />
            )}
          </g>
        )
      })}
      <Pointer x={96} y={60} />
      <rect y="96" width="240" height="34" className="fill-muted" />
      <text x="12" y="116" className={CODE}>
        [3/4] ...
      </text>
      <rect x="70" y="110" width="156" height="6" rx="3" className="fill-background" />
      <rect x="70" y="110" width="100" height="6" rx="3" className="fill-primary" />
    </Picture>
  )
}

export function CopyPicture() {
  return (
    <Picture>
      <text x="12" y="22" className={TEXT}>
        [4/4] ...
      </text>
      <rect x="8" y="34" width="224" height="22" rx="3" className="fill-primary/25" />
      <text x="14" y="48" className={CODE}>
        {'{"project":"...","tracks":[...'}
      </text>
      <rect x="186" y="37" width="42" height="16" rx="3" className="fill-primary" />
      <text x="207" y="48" textAnchor="middle" className="fill-primary-foreground text-[9px]">
        Copy
      </text>
      <Pointer x={221} y={50} />
      <text x="12" y="82" className={TEXT}>
        With link: 4 of 4
      </text>
      <Key x={92} y={98} width={56} name="Ctrl + C" />
    </Picture>
  )
}

export function PastePicture() {
  return (
    <Picture>
      <rect
        x="12"
        y="20"
        width="142"
        height="22"
        rx="4"
        className="fill-background stroke-primary"
      />
      <text x="20" y="34" className="fill-foreground text-[9px]">
        4 de 4 faixas com link
      </text>
      <rect x="160" y="20" width="68" height="22" rx="4" className="fill-primary" />
      <text x="194" y="34" textAnchor="middle" className="fill-primary-foreground text-[9px]">
        Baixar projeto
      </text>
      {[0, 1].map((row) => (
        <g key={row}>
          <rect x="12" y={56 + row * 18} width="10" height="10" rx="2" className="fill-primary" />
          <rect
            x="30"
            y={58 + row * 18}
            width={120 - row * 30}
            height="6"
            rx="3"
            className={LINE}
          />
        </g>
      ))}
      <Key x={92} y={98} width={56} name="Ctrl + V" />
    </Picture>
  )
}
