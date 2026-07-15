import { useCallback, useEffect, useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ContrasenaRespaldoError,
  RespaldoInvalidoError,
  exportarRespaldoCifrado,
  exportarRespaldoSinCifrar,
  importarRespaldo,
  inspeccionarRespaldo,
  obtenerFechaUltimoRespaldo,
} from '../../data'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'

function descargarArchivo(nombre: string, contenido: string) {
  const blob = new Blob([contenido], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const nombreArchivoHoy = () =>
  `mi-salud-respaldo-${format(new Date(), 'yyyy-MM-dd')}.json`

export function RespaldoSection({
  onDatosImportados,
}: {
  onDatosImportados?: () => void
}) {
  const [fechaUltimo, setFechaUltimo] = useState<string | null>(null)
  const [modal, setModal] = useState<
    'exportar' | 'exportar-plano' | 'importar' | null
  >(null)

  const refrescarFecha = useCallback(async () => {
    setFechaUltimo(await obtenerFechaUltimoRespaldo())
  }, [])

  useEffect(() => {
    void refrescarFecha()
  }, [refrescarFecha])

  const cerrar = async () => {
    setModal(null)
    await refrescarFecha()
  }

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Respaldo
      </h2>
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3">
          <p className="text-sm text-slate-500">
            Último respaldo:{' '}
            <span className="font-medium text-slate-900">
              {fechaUltimo
                ? format(parseISO(fechaUltimo), "d MMM yyyy, HH:mm", {
                    locale: es,
                  })
                : 'nunca'}
            </span>
          </p>
        </div>
        <button
          onClick={() => setModal('exportar')}
          className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-slate-50"
        >
          <Icon name="download" size={20} className="text-teal-700" />
          <span className="flex-1 text-base text-slate-900">
            Exportar respaldo cifrado
          </span>
          <Icon name="chevronR" size={18} className="text-slate-400" />
        </button>
        <button
          onClick={() => setModal('importar')}
          className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-3 text-left active:bg-slate-50"
        >
          <Icon name="refresh" size={20} className="text-slate-500" />
          <span className="flex-1 text-base text-slate-900">
            Importar respaldo
          </span>
          <Icon name="chevronR" size={18} className="text-slate-400" />
        </button>
        <button
          onClick={() => setModal('exportar-plano')}
          className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-3 text-left active:bg-slate-50"
        >
          <Icon name="alert" size={20} className="text-amber-500" />
          <span className="flex-1 text-base text-slate-600">
            Exportar sin cifrar
          </span>
          <Icon name="chevronR" size={18} className="text-slate-400" />
        </button>
      </div>

      {modal === 'exportar' && <ExportarModal onCerrar={() => void cerrar()} />}
      {modal === 'exportar-plano' && (
        <ExportarPlanoModal onCerrar={() => void cerrar()} />
      )}
      {modal === 'importar' && (
        <ImportarModal
          onCerrar={() => void cerrar()}
          onImportado={onDatosImportados}
        />
      )}
    </section>
  )
}

function ExportarModal({ onCerrar }: { onCerrar: () => void }) {
  const [contrasena, setContrasena] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [ver, setVer] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [exito, setExito] = useState(false)
  const [error, setError] = useState('')

  const coinciden = contrasena === confirmar
  const valido = contrasena.length >= 6 && coinciden

  const exportar = async () => {
    if (!valido) return
    setError('')
    setCargando(true)
    try {
      const contenido = await exportarRespaldoCifrado(contrasena)
      descargarArchivo(nombreArchivoHoy(), contenido)
      setExito(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado')
    } finally {
      setCargando(false)
    }
  }

  const cls =
    'block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500'

  return (
    <Modal titulo="Exportar respaldo cifrado" abierto onCerrar={onCerrar}>
      {exito ? (
        <div className="py-6 text-center">
          <Icon name="check" size={48} className="mx-auto text-emerald-500" />
          <p className="mt-2 text-lg font-semibold text-emerald-700">
            Respaldo descargado
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Guárdalo en un lugar seguro (otro dispositivo, nube personal).
            Necesitarás la contraseña para restaurarlo.
          </p>
          <button
            onClick={onCerrar}
            className="mt-4 w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800"
          >
            Listo
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            Define una contraseña para este respaldo. Es independiente de tu
            PIN/frase: <strong>sin ella el archivo no se puede restaurar</strong>.
          </p>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Contraseña del respaldo
            </span>
            <div className="relative">
              <input
                type={ver ? 'text' : 'password'}
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className={cls}
              />
              <button
                type="button"
                onClick={() => setVer(!ver)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-slate-500"
              >
                {ver ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Confirma la contraseña
            </span>
            <input
              type={ver ? 'text' : 'password'}
              value={confirmar}
              onChange={(e) => setConfirmar(e.target.value)}
              placeholder="Repite aquí"
              className={cls}
            />
            {confirmar.length > 0 && !coinciden && (
              <span className="mt-1 block text-xs text-red-600">
                No coincide
              </span>
            )}
          </label>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            onClick={() => void exportar()}
            disabled={!valido || cargando}
            className="w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500"
          >
            {cargando ? 'Cifrando…' : 'Exportar'}
          </button>
        </div>
      )}
    </Modal>
  )
}

function ExportarPlanoModal({ onCerrar }: { onCerrar: () => void }) {
  const [cargando, setCargando] = useState(false)

  const exportar = async () => {
    setCargando(true)
    try {
      const contenido = await exportarRespaldoSinCifrar()
      descargarArchivo(
        `mi-salud-respaldo-SIN-CIFRAR-${format(new Date(), 'yyyy-MM-dd')}.json`,
        contenido,
      )
      onCerrar()
    } finally {
      setCargando(false)
    }
  }

  return (
    <Modal titulo="Exportar sin cifrar" abierto onCerrar={onCerrar}>
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="flex gap-2">
            <Icon
              name="alert"
              size={20}
              className="mt-0.5 shrink-0 text-amber-600"
            />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">
                El archivo contendrá tu información de salud en texto legible
              </p>
              <p className="mt-1">
                Cualquiera que acceda al archivo podrá leer tus citas,
                medicamentos y resultados. Úsalo solo si sabes lo que haces;
                para respaldos normales usa la opción cifrada.
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={() => void exportar()}
          disabled={cargando}
          className="w-full rounded-lg bg-amber-600 px-4 py-3 text-base font-semibold text-white active:bg-amber-700 disabled:bg-slate-300"
        >
          {cargando ? 'Exportando…' : 'Entiendo el riesgo, exportar sin cifrar'}
        </button>
        <button
          onClick={onCerrar}
          className="w-full rounded-lg bg-slate-100 px-4 py-3 text-base font-medium text-slate-700 active:bg-slate-200"
        >
          Cancelar
        </button>
      </div>
    </Modal>
  )
}

function ImportarModal({
  onCerrar,
  onImportado,
}: {
  onCerrar: () => void
  onImportado?: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [texto, setTexto] = useState<string | null>(null)
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [requiereContrasena, setRequiereContrasena] = useState(false)
  const [contrasena, setContrasena] = useState('')
  const [cargando, setCargando] = useState(false)
  const [exito, setExito] = useState(false)
  const [error, setError] = useState('')

  const elegirArchivo = async (archivo: File | undefined) => {
    setError('')
    if (!archivo) return
    const contenido = await archivo.text()
    try {
      const { cifrado } = inspeccionarRespaldo(contenido)
      setTexto(contenido)
      setNombreArchivo(archivo.name)
      setRequiereContrasena(cifrado)
    } catch {
      setTexto(null)
      setError('El archivo no es un respaldo de Mi Salud válido.')
    }
  }

  const importar = async () => {
    if (!texto) return
    setError('')
    setCargando(true)
    try {
      await importarRespaldo(texto, contrasena || undefined)
      setExito(true)
      onImportado?.()
    } catch (e) {
      if (e instanceof ContrasenaRespaldoError) {
        setError('Contraseña incorrecta. Tus datos actuales no se modificaron.')
      } else if (e instanceof RespaldoInvalidoError) {
        setError(
          'El archivo no es un respaldo válido. Tus datos actuales no se modificaron.',
        )
      } else {
        setError(e instanceof Error ? e.message : 'Error inesperado')
      }
    } finally {
      setCargando(false)
    }
  }

  const listo = texto && (!requiereContrasena || contrasena.length > 0)

  return (
    <Modal titulo="Importar respaldo" abierto onCerrar={onCerrar}>
      {exito ? (
        <div className="py-6 text-center">
          <Icon name="check" size={48} className="mx-auto text-emerald-500" />
          <p className="mt-2 text-lg font-semibold text-emerald-700">
            Respaldo restaurado
          </p>
          <button
            onClick={onCerrar}
            className="mt-4 w-full rounded-lg bg-teal-700 px-4 py-3 text-base font-semibold text-white active:bg-teal-800"
          >
            Listo
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3">
            <div className="flex gap-2">
              <Icon
                name="alert"
                size={20}
                className="mt-0.5 shrink-0 text-red-600"
              />
              <p className="text-sm text-red-900">
                Importar <strong>reemplaza todos los datos actuales</strong> de
                la app por los del respaldo. Esta acción no se puede deshacer.
              </p>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void elegirArchivo(e.target.files?.[0])}
            className="hidden"
          />
          <button
            onClick={() => inputRef.current?.click()}
            className="w-full rounded-lg border-2 border-dashed border-slate-300 px-4 py-4 text-sm font-medium text-slate-600 active:bg-slate-50"
          >
            {texto ? nombreArchivo : 'Elegir archivo de respaldo…'}
          </button>

          {texto && requiereContrasena && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Contraseña del respaldo
              </span>
              <input
                type="password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
              />
            </label>
          )}
          {texto && !requiereContrasena && (
            <p className="text-xs text-slate-500">
              Este respaldo no está cifrado; no requiere contraseña.
            </p>
          )}

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            onClick={() => void importar()}
            disabled={!listo || cargando}
            className="w-full rounded-lg bg-red-600 px-4 py-3 text-base font-semibold text-white active:bg-red-700 disabled:bg-slate-300 disabled:text-slate-500"
          >
            {cargando ? 'Restaurando…' : 'Reemplazar mis datos con este respaldo'}
          </button>
        </div>
      )}
    </Modal>
  )
}
