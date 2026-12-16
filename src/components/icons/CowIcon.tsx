import type { SVGProps } from 'react'

/**
 * Ícone vetorial frontal de cabeça bovina no padrão de traço do projeto.
 */
export function CowIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      {/* Chifres */}
      <path d="M8 5.2C5.8 4.8 3.6 3.7 2 2.2c.6 2.3 2.1 4.4 4.5 5.8" />
      <path d="M16 5.2c2.2-.4 4.4-1.5 6-3-.6 2.3-2.1 4.4-4.5 5.8" />
      {/* Orelhas */}
      <path d="M6.5 8c-2 .2-3.7 1-4.5 2.2 1.2 1.3 2.8 2 4.5 1.8" />
      <path d="M17.5 8c2 .2 3.7 1 4.5 2.2-1.2 1.3-2.8 2-4.5 1.8" />
      {/* Contorno da cabeça e focinho */}
      <path d="M8 5.2h8c.4 1 .9 2 1.5 2.8.8 2.4.8 5.4-.7 7.8v3.4c0 1.7-1.6 2.8-4.8 2.8s-4.8-1.1-4.8-2.8v-3.4C5.7 13.4 5.7 10.4 6.5 8c.6-.8 1.1-1.8 1.5-2.8Z" />
      {/* Arcos dos olhos / face */}
      <path d="M6.5 8.2c2 .8 2.8 2.4 2.8 4.2 0 1.5-.8 2.6-2.1 3.4" />
      <path d="M17.5 8.2c-2 .8-2.8 2.4-2.8 4.2 0 1.5.8 2.6 2.1 3.4" />
      {/* Narinas */}
      <circle cx="10.2" cy="18.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="13.8" cy="18.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}
