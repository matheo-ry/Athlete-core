# Refactor — repartir `fake-auth-service.ts`

- **Fecha:** 2026-12-21
- **Encargo:** estructura de los dobles de test. Solo reparto: **no cambia el comportamiento** y no se toca ningún test.

## Qué cambió

Los datos de `src/test/fake-auth-service.ts` (cuentas falsas, contraseña y código fijos, tipos `FakeAccount` y `FakeCodeKind`) pasan a `fake-auth-data.ts`. `fake-auth-service.ts` los reexporta, así que ningún import cambia, y conserva la fábrica `createFakeAuthService`.

## Decisiones

### D-refactor-fake-auth-1 · La fábrica no se parte
- **Decisión:** los métodos siguen juntos (~285 líneas tras sacar los datos).
- **Por qué:** todos comparten `current`, `store`, `listeners` y `sentCodes`; partirlos obligaría a pasar ese estado a mano para ganar poco.
- **Quién:** decidida por Claude por delegación; el propietario la revisa al final de la Fase 6.

## Deuda

- Ninguna.
