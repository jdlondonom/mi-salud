import { useState } from 'react'

interface Props {
  label: string
  value: string
  onChange: (v: string) => void
  tipo: 'pin' | 'frase'
  error?: string
  autoFocus?: boolean
  placeholder?: string
}

export function PinInput({
  label,
  value,
  onChange,
  tipo,
  error,
  autoFocus,
  placeholder,
}: Props) {
  const [visible, setVisible] = useState(false)

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          inputMode={tipo === 'pin' ? 'numeric' : 'text'}
          pattern={tipo === 'pin' ? '[0-9]*' : undefined}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          placeholder={placeholder}
          className={`block w-full rounded-lg border bg-white px-3 py-3 pr-20 text-lg outline-none focus:ring-1 ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
              : 'border-slate-300 focus:border-teal-500 focus:ring-teal-500'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-md px-3 py-2 text-sm font-medium text-teal-700 active:bg-teal-50"
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}
