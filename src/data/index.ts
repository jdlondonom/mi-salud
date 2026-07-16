// API pública de la capa de datos. La UI importa SOLO desde aquí (o desde los
// módulos hermanos no-internos): todo lo que pasa por esta API cifra en reposo.
export {
  EsperaPorIntentosError,
  PinIncorrectoError,
  PinInvalidoError,
  SesionBloqueadaError,
} from './errors'
export { alBloquearSesion, sesionDesbloqueada } from './session'
export { activarBaseDeUsuario } from './internal/db'
export {
  actualizarConfigSeguridad,
  bloquear,
  cambiarPin,
  configurarPin,
  desbloquear,
  estadoIntentos,
  obtenerConfigSeguridad,
  seguridadConfigurada,
  type ConfigSeguridad,
  type EstadoIntentos,
} from './security'
export {
  adjuntosRepo,
  analitosRepo,
  citasRepo,
  entregasMedicamentoRepo,
  formulasRepo,
  medicamentosCatalogoRepo,
  medicamentosRecetadosRepo,
  ordenesExamenRepo,
  profesionalesRepo,
  resultadosAnalitoRepo,
  resultadosExamenRepo,
  tiposExamenRepo,
} from './repos'
export {
  solicitarAlmacenamientoPersistente,
  type EstadoAlmacenamiento,
} from './storage'
export {
  borrarTodosLosDatos,
  debeRecordarRespaldo,
  exportarRespaldoCifrado,
  exportarRespaldoSinCifrar,
  importarRespaldo,
  inspeccionarRespaldo,
  obtenerFechaUltimoRespaldo,
  posponerRecordatorioRespaldo,
  type ContenidoRespaldo,
} from './respaldo'
export { ContrasenaRespaldoError, RespaldoInvalidoError } from '../crypto'
export {
  BiometriaNoSoportadaError,
  biometriaConfigurada,
  biometriaSoportada,
  desbloquearConBiometria,
  enrolarBiometria,
  quitarBiometria,
} from './biometria'
