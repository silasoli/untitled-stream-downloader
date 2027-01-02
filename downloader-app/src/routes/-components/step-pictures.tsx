import type { ReactNode } from 'react'
import consolePrint from '@/assets/steps/console.webp'
import coverPrint from '@/assets/steps/cover.webp'
import pastePrint from '@/assets/steps/paste.webp'

const TEXT = 'fill-muted-foreground text-[9px]'
const CODE = 'fill-foreground font-mono text-[9px]'

const FRAME = 'aspect-24/13 w-full low:w-1/2 low:shrink-0 rounded-lg border bg-background'
const PRINT = `${FRAME} object-cover`

function Picture({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 130" className={FRAME}>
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
        <circle cx="19" cy="12" r="10" className="fill-none stroke-primary-text" strokeWidth="2" />
        <Pointer x={22} y={18} />
        <rect x="84" y="42" width="72" height="72" rx="6" className="fill-muted" />
        <path
          d="M133 66a15 15 0 1 0 2 14M134 56v11h-11"
          className="fill-none stroke-primary-text"
          strokeWidth="3"
        />
      </Browser>
    </Picture>
  )
}

export function TracksPicture() {
  const lines = ['Clicando em 38 faixas. Para parar, ...', '10 de 38', '20 de 38']
  return (
    <Picture>
      {lines.map((line, index) => (
        <text key={line} x="12" y={24 + index * 18} className={CODE}>
          {line}
        </text>
      ))}
      <rect x="12" y="92" width="216" height="8" rx="4" className="fill-muted" />
      <rect x="12" y="92" width="114" height="8" rx="4" className="fill-primary" />
    </Picture>
  )
}

// Drawn, since a screenshot of this step would show the signed links.
export function CopyPicture() {
  return (
    <Picture>
      <text x="12" y="20" className={TEXT}>
        Com link: 38 de 38
      </text>
      <text x="12" y="36" className={TEXT}>
        Copie a linha inteira abaixo e cole na página do app:
      </text>
      <rect x="8" y="46" width="224" height="22" rx="3" className="fill-primary/25" />
      <text x="14" y="60" className={CODE}>
        {'{"project":"...","tracks":[...'}
      </text>
      <rect x="186" y="49" width="42" height="16" rx="3" className="fill-primary" />
      <text x="207" y="60" textAnchor="middle" className="fill-primary-foreground text-[9px]">
        Copy
      </text>
      <Pointer x={221} y={62} />
      <Key x={92} y={96} width={56} name="Ctrl + C" />
    </Picture>
  )
}

export const CoverPicture = () => <img src={coverPrint} alt="" className={PRINT} />
export const ConsolePicture = () => <img src={consolePrint} alt="" className={PRINT} />
export const PastePicture = () => <img src={pastePrint} alt="" className={PRINT} />
