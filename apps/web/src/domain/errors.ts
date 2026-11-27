/** Error de negocio devuelto por la API, con un código estable para la UI. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'AppError';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}
