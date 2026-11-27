import type { Role } from '../../domain/user/user.js';

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export interface AuthTokenPayload {
  sub: string;
  role: Role;
  name: string;
}

export interface TokenIssuer {
  issue(payload: AuthTokenPayload): Promise<string>;
}

/** Usuario autenticado que ejecuta un caso de uso. */
export interface Actor {
  id: string;
  role: Role;
}
