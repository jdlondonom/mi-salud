export { fromBase64, toBase64, utf8Decode, utf8Encode } from './bytes'
export { nuevoId, randomBytes } from './random'
export {
  ClaveIncorrectaError,
  ContrasenaRespaldoError,
  IntegridadError,
  RespaldoInvalidoError,
} from './errors'
export { derivarKek, derivarKekAsync, KDF_POR_DEFECTO } from './kdf'
export {
  desenvolverClave,
  envolverClave,
  generarClaveMaestraBytes,
  importarClaveMaestra,
  reenvolverClave,
  type ClaveEnvuelta,
} from './keys'
export {
  cifrarBytes,
  cifrarRegistro,
  descifrarBytes,
  descifrarRegistro,
  type RegistroCifrado,
} from './records'
export {
  cifrarRespaldo,
  descifrarRespaldo,
  type ArchivoRespaldo,
} from './backup'
export { derivarKekBiometrica } from './prf'
