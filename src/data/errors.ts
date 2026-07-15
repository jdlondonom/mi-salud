/** Se intentó tocar datos con la app bloqueada. */
export class SesionBloqueadaError extends Error {
  constructor(mensaje = 'La sesión está bloqueada. Desbloquea con tu PIN.') {
    super(mensaje)
    this.name = 'SesionBloqueadaError'
  }
}

export class PinInvalidoError extends Error {
  constructor(mensaje = 'El PIN o frase debe tener al menos 6 caracteres.') {
    super(mensaje)
    this.name = 'PinInvalidoError'
  }
}

export class PinIncorrectoError extends Error {
  constructor(
    public intentosFallidos: number,
    public proximoIntentoTs: number,
  ) {
    super('PIN incorrecto.')
    this.name = 'PinIncorrectoError'
  }
}

export class EsperaPorIntentosError extends Error {
  constructor(
    public intentosFallidos: number,
    public proximoIntentoTs: number,
  ) {
    super('Demasiados intentos fallidos. Espera antes de volver a intentar.')
    this.name = 'EsperaPorIntentosError'
  }
}
