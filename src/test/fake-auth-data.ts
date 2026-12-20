// Las cuentas falsas y el código fijo del AuthService en memoria (`fake-auth-service.ts`).

export interface FakeAccount {
  email: string;
  password: string;
  confirmed?: boolean;
}

export const FAKE_PASSWORD = 'password123';
export const FAKE_CODE = '123456';

// Sus espacios están en `fake-tenancy-source.ts`. `nobody-yet@` no tiene ninguno.
export const FAKE_ACCOUNTS: readonly FakeAccount[] = [
  { email: 'coach@example.test', password: FAKE_PASSWORD },
  { email: 'client@example.test', password: FAKE_PASSWORD },
  { email: 'norte-client@example.test', password: FAKE_PASSWORD },
  { email: 'dual@example.test', password: FAKE_PASSWORD },
  { email: 'archived@example.test', password: FAKE_PASSWORD },
  { email: 'norte-coach@example.test', password: FAKE_PASSWORD },
  { email: 'nobody-yet@example.test', password: FAKE_PASSWORD },
  { email: 'pending@example.test', password: FAKE_PASSWORD, confirmed: false },
];

export type FakeCodeKind = 'sign-in' | 'reset' | 'signup';
