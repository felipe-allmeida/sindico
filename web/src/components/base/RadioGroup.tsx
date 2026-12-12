import type { ReactElement } from 'react'

export type RadioGroupProps<T extends string> = {
  name: string
  value: T
  onChange: (value: T) => void
  /** Each choice as its value and its label. */
  options: readonly (readonly [T, string])[]
}

/** One choice among a few, all in sight. */
export function RadioGroup<T extends string>({ name, value, onChange, options }: RadioGroupProps<T>): ReactElement {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-body">
      {options.map(([option, label]) => (
        <label key={option} className="flex items-center gap-2">
          <input type="radio" name={name} className="size-4 accent-accent" checked={value === option} onChange={() => onChange(option)} />
          {label}
        </label>
      ))}
    </div>
  )
}
