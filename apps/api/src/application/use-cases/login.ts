import { UnauthorizedError } from '../../domain/shared/errors.js';
import { toPublicUser, type PublicUser } from '../../domain/user/user.js';
import type { UserRepository } from '../ports/repositories.js';
import type { PasswordHasher, TokenIssuer } from '../ports/services.js';

export interface LoginResult {
  token: string;
  user: PublicUser;
}

export class LoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute(input: { email: string; password: string }): Promise<LoginResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    // Mismo mensaje para usuario inexistente o clave errada: no filtra qué correos existen.
    const valid = user?.active && (await this.hasher.verify(input.password, user.passwordHash));
    if (!user || !valid) throw new UnauthorizedError('Correo o contraseña incorrectos.');

    const token = await this.tokens.issue({ sub: user.id, role: user.role, name: user.name });
    return { token, user: toPublicUser(user) };
  }
}
