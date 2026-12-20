# src/app/coach

Carcasa del perfil **coach** (`/coach/...`): layout con menú lateral en escritorio y barra inferior en móvil, la página de inicio (con los primeros pasos, PR 1.12) y **Ajustes** (`/coach/settings`, PR 1.13 a 1.15): "Marca" y "Entrenamiento" (`TrainingSection`: RIR o RPE, PR 2.10b), solo para el dueño; "Marca" (`BrandSection`, con `LogoChoice`, `ColorChoice`, `ModeChoice` y `BrandPreviewCard`, que pinta un trozo de la app con la marca que se está editando), "Mis espacios" y "Mi cuenta" (en la raíz de `src/app/`), con cerrar sesión.

- **Qué va aquí:** solo el marco. El menú se construye con los manifests de los módulos.
- **Qué no va aquí:** las pantallas de cada función. Van en `src/modules/<función>/coach/`.
- No importa nada de `src/app/client/` (lo comprueba ESLint). Lo común a las dos carcasas vive en la raíz de `src/app/`.
- **Cuotas de clientes** (PR 6.9): `ClientFeesPage` (`/coach/client-fees`, enlazada desde Ajustes): cuotas mensuales, qué cuota tiene cada cliente y su estado de pago, y el bloqueo de quien no paga. Solo el dueño, solo en la web y con el flag `client_payments`; en la app del móvil ni el enlace ni la pantalla. "Conectar la cuenta" sale desactivado hasta el 6.14.
