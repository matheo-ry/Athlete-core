# Módulo `progress`

- **Qué hace:** progreso de cada ejercicio y evolución corporal para el cliente y para el coach (D-129).
  - Ejercicios agrupados por rutina con su historial textual ("DIA 1: 45×8(1)..."), notas, marcas de récords y RM estimado (fórmula de Epley con RIR sumado, no con más de 12 reps).
  - Gráficas interactivas en SVG propio (sin librería, D-135): peso máximo, RM estimado, volumen y repeticiones. Periodos de 4 semanas, 3 meses o todo. % de progreso por RM. Al tocar un punto, desglose del entreno elegido con series y nota.
  - Peso corporal y medidas: pestaña dedicada con selector de métricas, evolución en gráfica y cambio en el periodo, condicionado al consentimiento de salud (D-126, D-127).
- **Resumen de la prueba gratuita (PR 5.6, lógica pura en `model/trial-*.ts`):** valida la respuesta de `get_trial_summary` (5.4) y calcula kilos levantados en total y por semana, días entrenados, el ejercicio que más mejoró y proyecciones prudentes a 4 semanas (tope del 10 % al mes, D-fase5-15). La pantalla de cierre llega en el 5.8.
- **Tarjetas de récords (PR 6.1, lógica pura en `model/share-card*.ts`):** qué puede compartir un cliente y qué se pinta en una imagen de 1080×1920. Sin datos de salud: en peso corporal solo lastre y repeticiones (D-fase6-6). Se dibuja en un `canvas` y se comparte desde la pestaña de logros (PR 6.2: `shared/ShareCardsSection.tsx`, `draw-share-card.ts`).
- **Racha, niveles y logros** (PR 3.17, D-3.17-1 a 3): se calculan sin tablas nuevas (`model/motivation.ts`, `client/StreakCard.tsx`), con el interruptor de motivación del dueño (D-130).
- **Tablas que usa:** `workouts`, `workout_exercises`, `workout_sets`, `programs`, `exercises`. El peso, las medidas y el consentimiento los lee con `useClientHealthData` del módulo `workouts` (D-127, D-147), solo al abrir la pestaña "Peso y medidas".
- **Rutas y vistas:**
  - Cliente: `/client/progress` (menú inferior con icono `chart`, orden 20).
  - Coach: Pestaña "Progreso" en la ficha del cliente (`/coach/clients/:id`).
- **Estado:** ampliado con gráficas y salud (PR 3.16), y exportación completa a Excel (PR 3.18, D-131, D-135, D-150) para cliente y coach.
- **Exportación Excel:** genera archivos `.xlsx` (`write-excel-file/universal`) con el formato de la app de apuntes del propietario: hoja "Día a día" cronológica, una hoja por rutina y hoja opcional "Peso corporal" (condicionada al consentimiento de salud). Compatible con web y compartir nativo en móvil (`core/native/share`).
