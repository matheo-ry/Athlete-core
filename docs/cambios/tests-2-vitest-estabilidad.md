# Tests 2 — Vitest: búsquedas ambiguas y negativos que no probaban nada

- **Fecha:** 2026-12-07
- **Rama:** `fix/vitest-estabilidad` (lote de estabilidad de tests, carril A)

## Qué cambió

- **`findByRole('status')` ambiguo** (varios avisos `role="status"` a la vez: el aviso del propio mensaje, el del modo sin conexión, etc.): ahora se busca por el texto del aviso (`findByText(/…/)`) en `ExerciseActions`, `ExercisePanel`, `AssignDialog` y `TemplateListPage`. En `ExercisePanel` el caso que solo comprobaba `toBeVisible()` ahora comprueba el texto "guardado".
- **`waitFor` en negativo que se cumplía al instante** (`expect(x).not…` dentro de `waitFor` pasa antes de que la pantalla haya decidido nada y no prueba nada):
  - `BallastTotal.test` (sin consentimiento y retirado) y `MotivationUI.test` (3 casos con los logros apagados): se espera con el nuevo `src/test/query-settled.ts` (`waitForQueriesSettled`) a que llegue el dato que decide (consentimiento o ajustes del negocio) y **después** se comprueba lo negativo.
  - `FinishedScreen.test` (sin permiso no se guarda la nota): se espera a que se vuelva a pedir el permiso al guardar (2.ª llamada a `ensure`) y después se comprueba que no se guardó.
- `src/test/README.md` lo apunta.

## Decisiones

- **D-tests-2-1:** no se tocan `testTimeout` ni `asyncUtilTimeout`: tras estos arreglos no hay un fallo que lo pida (la auditoría del grupo 4 lo vuelve a mirar con datos). Subir tiempos sin una causa solo esconde fallos (regla 11).
- **D-tests-2-2:** el ayudante espera a que **alguna** consulta con ese prefijo haya llegado y ninguna esté en curso; las que no se lanzan (clave con el negocio todavía sin saber) no cuentan.

## Deuda

- Quedan `queryByRole('status')` en negativo en `ShareCardsSection.test` (comprobado: no es ambiguo, es un `not.toBeInTheDocument()` tras un `findBy` de otra cosa).
