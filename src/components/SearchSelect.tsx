import { useRef, useState } from 'react'
import { Icon } from './Icon'
import { coincideTexto } from '../domain/texto'

interface Props<T> {
  label: string
  items: T[]
  value: string | null
  onChange: (id: string) => void
  displayFn: (item: T) => string
  idFn: (item: T) => string
  /** Por defecto busca sobre displayFn ignorando tildes y mayúsculas. */
  filterFn?: (item: T, query: string) => boolean
  onCreateNew?: () => void
  crearLabel?: string
  placeholder?: string
}

export function SearchSelect<T>({
  label,
  items,
  value,
  onChange,
  displayFn,
  idFn,
  filterFn = (item, query) => coincideTexto(displayFn(item), query),
  onCreateNew,
  crearLabel = '+ Crear nuevo',
  placeholder = 'Buscar…',
}: Props<T>) {
  const [query, setQuery] = useState('')
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const seleccionado = items.find((i) => idFn(i) === value)
  const filtrados = query
    ? items.filter((i) => filterFn(i, query))
    : items

  const seleccionar = (id: string) => {
    onChange(id)
    setQuery('')
    setAbierto(false)
  }

  return (
    <div ref={ref} className="relative">
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {!abierto && seleccionado ? (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-3 text-left text-base"
        >
          <span className="truncate">{displayFn(seleccionado)}</span>
          <Icon name="edit" size={16} className="shrink-0 text-slate-400" />
        </button>
      ) : (
        <div>
          <div className="relative">
            <Icon
              name="search"
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setAbierto(true)
              }}
              onFocus={() => setAbierto(true)}
              placeholder={placeholder}
              className="block w-full rounded-lg border border-slate-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
            />
          </div>
          {abierto && (
            <div className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
              {filtrados.map((item) => (
                <button
                  key={idFn(item)}
                  type="button"
                  onClick={() => seleccionar(idFn(item))}
                  className="block w-full px-4 py-3 text-left text-base active:bg-teal-50"
                >
                  {displayFn(item)}
                </button>
              ))}
              {filtrados.length === 0 && (
                <p className="px-4 py-3 text-sm text-slate-400">
                  Sin resultados
                </p>
              )}
              {onCreateNew && (
                <button
                  type="button"
                  onClick={() => {
                    setAbierto(false)
                    onCreateNew()
                  }}
                  className="block w-full border-t border-slate-100 px-4 py-3 text-left text-base font-medium text-teal-700 active:bg-teal-50"
                >
                  {crearLabel}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
