/**
 * D-Axis brand mark.
 * Used only on the landing page and the super-admin Control Panel.
 */
/* eslint-disable @next/next/no-img-element */
type Props = {
  size?: number
  className?: string
  /** Show the "D-Axis LMS" wordmark next to the mark */
  withText?: boolean
  text?: string
  textClassName?: string
}

export function DaxisLogo({ size = 32, className = '', withText = false, text = 'D-Axis LMS', textClassName = '' }: Props) {
  const src = size <= 64 ? '/brand/daxis-logo-128.png' : '/brand/daxis-logo.png'
  const img = (
    <img
      src={src}
      width={size}
      height={size}
      alt={withText ? '' : 'D-Axis LMS'}
      aria-hidden={withText ? true : undefined}
      className={`flex-none select-none ${withText ? '' : className}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  )
  if (!withText) return img
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {img}
      <span className={textClassName}>{text}</span>
    </span>
  )
}

export default DaxisLogo
