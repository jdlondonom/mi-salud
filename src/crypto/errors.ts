/** La clave/KEK no puede descifrar el material: PIN o contraseña incorrectos. */
export class ClaveIncorrectaError extends Error {
  constructor(mensaje = 'La clave no puede descifrar estos datos.') {
    super(mensaje)
    this.name = 'ClaveIncorrectaError'
  }
}

/** El registro no se pudo descifrar o fue manipulado (falla del tag GCM/AAD). */
export class IntegridadError extends Error {
  constructor(mensaje = 'El registro no se pudo descifrar o fue alterado.') {
    super(mensaje)
    this.name = 'IntegridadError'
  }
}

/** El archivo de respaldo no tiene el formato esperado. */
export class RespaldoInvalidoError extends Error {
  constructor(mensaje = 'El archivo no es un respaldo válido de Mi Salud.') {
    super(mensaje)
    this.name = 'RespaldoInvalidoError'
  }
}

/** La contraseña del respaldo es incorrecta o el archivo está dañado. */
export class ContrasenaRespaldoError extends Error {
  constructor(
    mensaje = 'Contraseña incorrecta o archivo de respaldo dañado. No se modificó ningún dato.',
  ) {
    super(mensaje)
    this.name = 'ContrasenaRespaldoError'
  }
}
