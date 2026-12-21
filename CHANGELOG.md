# Changelog

## v0.8.0 - Módulo Social: Amistades y Chat 1-a-1 [SUB-26-1] [SUB-26-2]

### Añadido
- **[SUB-26-1]** Nuevos modelos `Friendship` (`friendships`) y `DirectMessage` (`direct_messages`) en `prisma/schema.prisma`, junto con sus relaciones en `User` (`sentFriendships`, `receivedFriendships`, `sentMessages`, `receivedMessages`), restricción única `@@unique([requesterId, addresseeId])` e índices para consultas sociales y de chat.
- **[SUB-26-2]** Nuevo módulo `src/modules/friends/` (`friends.types.ts`, `friends.repository.ts`, `friends.service.ts`, `friends.controller.ts`, `friends.routes.ts`) montado en `${env.API_PREFIX}/friends`, `/api/friends` y `/friends`.
- **[SUB-26-2]** Nuevo módulo `src/modules/chat/` (`chat.types.ts`, `chat.repository.ts`, `chat.service.ts`, `chat.controller.ts`, `chat.routes.ts`) montado en `${env.API_PREFIX}/chat`, `/api/chat` y `/chat`.
- Suites de pruebas unitarias en `src/modules/friends/friends.test.ts` (5 pruebas) y `src/modules/chat/chat.test.ts` (4 pruebas) validando búsqueda, solicitudes, aceptación/rechazo, bloqueo de chat a no amigos, validación de contenido y marcado de mensajes leídos.

### Endpoints
- `GET /api/v1/friends` - Lista amigos aceptados con nivel, bio, sprites de equipo y contador `unreadMessages`.
- `GET /api/v1/friends/requests` - Lista solicitudes pendientes `incoming` y `outgoing`.
- `GET /api/v1/friends/search?q=...` - Busca entrenadores por UID o username (excluyendo al propio usuario) indicando `friendshipStatus`.
- `POST /api/v1/friends/request` - Envía una solicitud de amistad (rechaza auto-solicitudes y duplicados; permite reenviar si fue rechazada).
- `POST /api/v1/friends/requests/:id/accept` y `POST /api/v1/friends/requests/:id/reject` - Acepta o rechaza una solicitud pendiente validando destinatario.
- `DELETE /api/v1/friends/:friendId` - Elimina una amistad aceptada.
- `GET /api/v1/chat/:friendId` - Devuelve historial de mensajes 1-a-1 entre amigos y marca como leídos los recibidos.
- `POST /api/v1/chat/:friendId` - Envía un mensaje de chat 1-a-1 validando amistad activa.

### Archivos creados y modificados
- `prisma/schema.prisma` - Modelos `Friendship`, `DirectMessage` y relaciones en `User`.
- `src/modules/friends/*` y `src/modules/chat/*` - Módulos sociales y pruebas unitarias.
- `src/app.ts` - Registro de rutas de `/friends` y `/chat`.

---

## v0.7.0 - Servicios Transaccionales de Intercambio Online y Límite Mensual [SUB-20-1]

### Añadido
- Nuevo módulo `src/modules/trades/` (`trades.types.ts`, `trades.service.ts`, `trades.repository.ts`, `trades.controller.ts`, `trades.routes.ts`) montado en `${env.API_PREFIX}/trades`, `/api/trades` y `/trades`.
- Control estricto de límite mensual (máximo 3 intercambios completados al mes por cuenta) mediante `monthlyWebTradesLeft` y `lastTradeResetDate` con reseteo automático al iniciar un nuevo mes (`resolveMonthlyTradesLeft`).
- Bloqueo de criaturas que están andando en el móvil (`isWalking: true`) tanto al crear ofertas como al aceptarlas (`409 Conflict`).
- Transacción atómica en `TradesPrismaRepository.acceptTrade` con bloqueo ordenado de ambos usuarios (`FOR UPDATE`), intercambio simultáneo del `userId` de ambos Digimons (reubicándolos en el PC con `isFarmWalking: false` y `farmMap: 'default'`), registro en `UserEncyclopedia` y descuento simultáneo de cupo mensual.
- Suite de 5 pruebas unitarias en `src/modules/trades/trades.test.ts` validando reseteo de mes, intercambio atómico, bloqueo de criaturas en paseo, límite mensual y rechazo/cancelación.

### Endpoints
- `POST /api/v1/trades/offer` - Envía una oferta de intercambio `WEB` pendiente a otro entrenador.
- `GET /api/v1/trades/pending` - Lista ofertas recibidas, enviadas, historial y el contador `monthlyWebTradesLeft`.
- `POST /api/v1/trades/accept` - Acepta un intercambio pendiente e intercambia ambos Digimons de forma atómica.
- `POST /api/v1/trades/reject` - Rechaza (receptor) o cancela (emisor) un intercambio pendiente.
- `GET /api/v1/trades/partners` - Busca entrenadores por username y lista sus Digimons disponibles para intercambio.

### Archivos creados y modificados
- `src/modules/trades/trades.types.ts`, `trades.service.ts`, `trades.repository.ts`, `trades.controller.ts`, `trades.routes.ts`, `trades.test.ts` - Módulo completo de intercambios online.
- `src/app.ts` - Registro de rutas de `/trades`.

---

## v0.6.0 - Sincronización Offline-First de Sesiones Walker con Idempotencia [SUB-18-3]

### Añadido
- Nuevo módulo `src/modules/sync/` (`sync.types.ts`, `sync.repository.ts`, `sync.service.ts`, `sync.controller.ts`, `sync.routes.ts`) montado en `/api/sync` y `${env.API_PREFIX}/sync`.
- Endpoint transaccional `POST /api/sync/walker` protegido por `authMiddleware`:
  - Verifica idempotencia en `WalkLog` por `sessionId`: si ya fue sincronizada por ese usuario devuelve `200 OK` (`Walk session already synchronized`) sin duplicar recompensas.
  - Ejecuta en una única transacción `prisma.$transaction` con bloqueo `FOR UPDATE`: inserción en `WalkLog`, búsqueda del Digimon activo (`isWalking: true`), incremento de `currentExp` con subida de nivel (`level * 100`) y aumento de `friendship` acotado a `100`.
- Suite de 4 pruebas unitarias en `src/modules/sync/sync.test.ts` validando sincronización inicial, subida de nivel, tope de amistad, idempotencia y rechazo `400` ante datos inválidos.

### Endpoints
- `POST /api/sync/walker` - Sincroniza sesiones de pasos offline y actualiza EXP/nivel/amistad del Digimon activo con idempotencia.

### Archivos creados y modificados
- `src/modules/sync/sync.types.ts`, `sync.repository.ts`, `sync.service.ts`, `sync.controller.ts`, `sync.routes.ts`, `sync.test.ts` - Módulo completo de sincronización Walker.
- `src/app.ts` - Registro de rutas `/api/sync/walker` y `/api/v1/sync/walker`.

---

## v0.5.0 - Soporte de Mapas Independientes de Granja por Digimon [US-15]

### Añadido
- Campo `farmMap` (`farm_map`, por defecto `'default'`) en el modelo `UserDigimon` de `prisma/schema.prisma` con valores permitidos `'default'`, `'beast'`, `'bird'` y `'dragon'` para asignar cada Digimon a un escenario independiente.
- Exposición de `farmMap` en `UserDigimonSummary` (`GET /api/v1/digimons/mine`) y soporte en `EvolutionService.toUserDigimonSummary`.
- Validación y persistencia de `farmMap` en `PATCH /api/v1/digimons/:id` (`DigimonController.updateDigimon`, `DigimonService.updateDigimon`, `DigimonRepository.updateDigimon`), rechazando valores no válidos con HTTP 400.

### Archivos modificados
- `prisma/schema.prisma` y `prisma/migrations/20261202164017_add_digimon_farm_map/` - Columna `farm_map` en `user_digimons`.
- `src/modules/digimon/digimon.types.ts` - Tipo `FarmMapId` y constante `VALID_FARM_MAPS`.
- `src/modules/digimon/digimon.repository.ts`, `digimon.service.ts`, `digimon.controller.ts` - Lectura, validación y guardado de `farmMap`.
- `src/modules/evolution/evolution.service.ts` - Inclusión de `farmMap` en el resumen tras evolución.

---

## v0.4.0 - Sistema Económico, Tienda y Control de Concurrencia [SUB-14-2]

### Añadido
- Módulo completo de economía y tienda (`src/modules/shop/`) con arquitectura por capas (`types`, `repository`, `service`, `controller`, `routes`) montado en `src/app.ts`.
- Campos `currencyType` (`FREE` para Bits / `PREMIUM` para Digirubíes) y `bundleItems` (`Json?` para paquetes de múltiples objetos) en el modelo `Item` de `prisma/schema.prisma`, junto con ampliación de `iconUrl` a `@db.Text`.
- Transacciones atómicas en `ShopPrismaRepository.executePurchaseTransaction` mediante `prisma.$transaction` y bloqueo de fila (`SELECT "id" FROM "users" WHERE "id" = ... FOR UPDATE`) para evitar condiciones de carrera y doble gasto.
- Soporte para compra de ítems individuales y paquetes (`MEGA_OFERTA`, `PAQUETE_INICIO`, `PAQUETE_DIGIMON`, `PAQUETE_RECURSOS`, `PAQUETE_GRANJERO`, `PAQUETE_COLECCIONISTA`), validando saldo suficiente (`400 Bad Request`) y límite de `maxStack` antes de confirmar en `UserInventory`.
- Catálogo inicial poblado en `prisma/seed.ts` con todos los consumibles, huevos, accesorios, el cofre de Mega Oferta y los paquetes de cada categoría, ajustando `BATCH_SIZE = 5` para compatibilidad con el pool de Supabase.
- Suite de 5 pruebas unitarias y de concurrencia en `src/modules/shop/shop.test.ts` (38 tests pasando en total), validando compras `FREE`/`PREMIUM`, entrega de paquetes, rechazo por saldo insuficiente y bloqueo ante compras paralelas.

### Endpoints
- `GET /api/v1/shop/items` - Devuelve el catálogo de la tienda (con soporte opcional `?category=...`) enriquecido con los nombres de los objetos de cada paquete.
- `POST /api/v1/shop/buy` - Procesa una compra segura con validación de saldo, cantidad (`1–99`) y bloqueo transaccional `FOR UPDATE`.
- `GET /api/v1/users/balance` - Consulta el saldo actualizado de `freeCurrency` (Bits) y `premiumCurrency` (Digirubíes) del usuario autenticado.

### Archivos creados y modificados
- `src/modules/shop/shop.types.ts` - Contratos y DTOs del módulo de tienda.
- `src/modules/shop/shop.repository.ts` - Repositorio Prisma con transacción `FOR UPDATE`.
- `src/modules/shop/shop.service.ts` - Validación de negocio y enriquecimiento del catálogo.
- `src/modules/shop/shop.controller.ts` - Controladores HTTP para catálogo, balance y compra.
- `src/modules/shop/shop.routes.ts` - Rutas protegidas por `authMiddleware`.
- `src/modules/shop/shop.test.ts` - Pruebas unitarias y test de concurrencia de doble gasto.
- `src/app.ts` - Registro de rutas `/shop` y `/users/balance`.
- `prisma/schema.prisma` y `prisma/seed.ts` - Actualización de esquema y catálogo inicial.

---

## v0.3.3 - Rutinas de Entrenamiento Físico y Mental, Descanso y Cálculo de Estadísticas [SUB-07-3]

### Añadido
- Endpoint transaccional `POST /api/v1/digimons/:id/train` protegido por autenticación Bearer (`authMiddleware`) para rutinas de entrenamiento de atributos específicos (HP, SP, ATK, DEF, INT, SPI, SPD).
- Endpoint de descanso `POST /api/v1/digimons/:id/rest` protegido con `authMiddleware` para recuperación activa de fatiga (-40 puntos de fatiga por sesión de descanso acotado a 0).
- Implementación de la fórmula matemática de estadísticas totales:
  $$\text{totalStat} = \text{level} \times (\text{baseStat} + \text{npStat}) + \text{bonusStat}$$
  calculada para los 7 atributos y expuesta en tiempo real en los resultados de entrenamiento, descanso y consulta de estado (`totalStats`).
- Lógica de reemplazo determinista de estadísticas: al entrenar un atributo, el valor alcanzado reemplaza el registro anterior en lugar de acumularse/sumarse, permitiendo actualizar marcas de rendimiento personal.
- Validación de reglas de negocio vitales:
  - Bloqueo de sesiones de entrenamiento si la fatiga es $\ge 100$ (`400 Bad Request` indicando necesidad de descanso).
  - Bloqueo de sesiones de entrenamiento si el hambre es $\ge 100$ (`400 Bad Request` indicando inanición).
  - Desgaste físico/mental por entrenamiento (+20 puntos de fatiga, +10 puntos de hambre) acotados al rango [0, 100].
- Evaluación de degradación temporal pasiva previa antes de ejecutar entrenamientos o descansos.
- Soporte para desahogo de fatiga: un Digimon agotado recupera energía con `rest` y puede volver a entrenar de inmediato.
- Batería de pruebas automatizadas ampliada a 33 tests unitarios y de integración HTTP (100% de tests aprobados), con una cobertura global del 82.83% de líneas y superior al 88% en el servicio de crianza.

### Endpoints
- `POST /api/v1/digimons/:id/train` - Realiza una sesión de entrenamiento sobre una estadística específica (HP, SP, ATK, DEF, INT, SPI, SPD), actualiza el bono/total y aumenta fatiga y hambre.
- `POST /api/v1/digimons/:id/rest` - Ordena descansar al Digimon para reducir activamente 40 puntos de fatiga acumulada.

### Archivos modificados
- `src/modules/raising/raising.types.ts` - Tipos `TrainableStat`, `DigimonTotalStats`, `TrainRequestDto`, `TrainResult`, `RestResult` y función pura `calculateTotalStats`.
- `src/modules/raising/raisingCalculator.ts` - Métodos utilitarios `calculateStatTotal` y `calculateBonusFromTotal`.
- `src/modules/raising/raising.repository.ts` - Métodos transaccionales `executeTrainTransaction` y `executeRestTransaction`.
- `src/modules/raising/raising.service.ts` - Implementación de `trainDigimon`, `restDigimon` y exposición de `totalStats` en `getDigimonStatus`.
- `src/modules/raising/raising.controller.ts` - Controladores `train` y `rest` con validación exhaustiva de parámetros y códigos semánticos.
- `src/modules/raising/raising.routes.ts` - Registro de rutas protegidas `POST /:id/train` y `POST /:id/rest`.
- `src/modules/raising/raising.test.ts` - Suites completas de pruebas unitarias y de integración para entrenamiento y descanso (33 tests).

---

## v0.3.2 - Endpoint Transaccional de Alimentación y Deducción de Inventario [SUB-07-2]

### Añadido
- Endpoint transaccional `POST /api/v1/digimons/:id/feed` protegido por autenticación Bearer (`authMiddleware`).
- Endpoint de consulta de estado fisiológico actualizado `GET /api/v1/digimons/:id/status`.
- Integración del cálculo de degradación temporal previo ($\Delta t$) con `RaisingCalculator` antes de aplicar los efectos nutricionales del alimento.
- Lógica de alimentación con reducción de hambre según `hungerRestore` (acotado con límite inferior a $\ge 0$) e incremento de amistad según `friendshipGain` (acotado con límite superior a $\le 100$).
- Consumo atómico de 1 unidad del inventario del usuario (`remainingQuantity`) y validación de existencias.
- Catálogo de alimentos desacoplado (`src/modules/raising/items.catalog.ts`) con simulación de ítems (`meat_common`, `meat_giant`, `sirloin`) listo para migración transparente a PostgreSQL/Prisma.
- Capa de persistencia desacoplada `RaisingRepository` (`src/modules/raising/raising.repository.ts`) con soporte transaccional para actualizar el estado del Digimon y descontar el ítem de forma indivisible.
- Controlador `RaisingController` (`src/modules/raising/raising.controller.ts`) y enrutador `raisingRoutes` (`src/modules/raising/raising.routes.ts`) con manejo de errores centralizado y validaciones exhaustivas de entrada (400, 401, 403, 404).
- Modelos TypeScript alineados con las data classes de Android/DGWalker: `PlayerDigimon` (con `slotNumber: number | null` desacoplado de la granja) y `UserInventoryItem`.
- Batería de 10 nuevas pruebas (unitarias e integración HTTP completa con servidor Express en tiempo de ejecución), totalizando 24 pruebas que cubren más del 85% de las líneas del módulo de crianza.

### Endpoints
- `POST /api/v1/digimons/:id/feed` - Alimenta a un Digimon deduciendo 1 unidad del inventario del usuario y calculando la degradación previa.
- `GET /api/v1/digimons/:id/status` - Obtiene el estado actual del Digimon con la degradación temporal aplicada al instante de consulta.

### Archivos creados
- `src/modules/raising/items.catalog.ts` - Catálogo tipado de alimentos con propiedades nutricionales y función de búsqueda
- `src/modules/raising/raising.repository.ts` - Repositorio en memoria con ejecución transaccional atómica de alimentación
- `src/modules/raising/raising.controller.ts` - Controlador REST con validaciones de usuario, parámetros y cuerpo de petición
- `src/modules/raising/raising.routes.ts` - Enrutador protegido por `authMiddleware`

### Archivos modificados
- `src/modules/raising/raising.types.ts` - Definición de interfaces `PlayerDigimon`, `UserInventoryItem`, `FeedRequestDto` y `FeedResult`
- `src/modules/raising/raising.service.ts` - Implementación de `feedDigimon` y `getDigimonStatus` con evaluación de degradación
- `src/modules/raising/raising.test.ts` - Nuevas suites de pruebas unitarias y de integración HTTP
- `src/app.ts` - Montaje de las rutas de crianza en `${env.API_PREFIX}/digimons`, `/api/digimons` y `/digimons`

---

## v0.3.1 - Motor de Cálculo de Degradación Temporal y Recuperación de Energía [SUB-07-1]

### Añadido
- Módulo de crianza en `src/modules/raising/` con arquitectura desacoplada para simulación del ciclo de vida y desgaste fisiológico.
- Motor de cálculo temporal determinista `RaisingCalculator` (`src/modules/raising/raisingCalculator.ts`) basado en evaluación delta bajo demanda ($\Delta t = \text{targetTime} - \text{lastCalculatedAt}$).
- Fórmulas de balance numérico con incremento pasivo de hambre (+10 puntos/hora) y recuperación pasiva de fatiga en reposo (-15 puntos/hora).
- Normalización y acotamiento de valores (*clamping*) dentro del rango estricto [0, 100] y protección contra marcas de tiempo desincronizadas.
- Detección de estados fisiológicos críticos mediante banderas booleanas (`isStarving` ante hambre $\ge 100$ e `isExhausted` ante fatiga $\ge 100$).
- Constantes de balance tipadas `RAISING_BALANCE` e interfaces en `src/modules/raising/raising.types.ts` con soporte para inyección de configuraciones personalizadas.
- Servicio `RaisingService` (`src/modules/raising/raising.service.ts`) con método `processTemporalDecay` y evaluador de condiciones de entrenamiento `checkTrainingEligibility`.
- Batería de 9 pruebas unitarias automatizadas en `src/modules/raising/raising.test.ts` con un 92.97% de cobertura de líneas, superando el 80% requerido en la Definition of Done.

### Archivos creados
- `src/modules/raising/raising.types.ts` - Constantes de balance e interfaces de estado y resultados temporales
- `src/modules/raising/raisingCalculator.ts` - Motor matemático de cálculo delta, clamping y elegibilidad de entrenamiento
- `src/modules/raising/raising.service.ts` - Capa de servicio para procesamiento de degradación y reglas de negocio
- `src/modules/raising/raising.test.ts` - Suite de pruebas unitarias del motor de cálculo temporal

---

## v0.3.0 - Modelado de Especies, Sistema de Evoluciones y Seed Masivo de Digimon

### Añadido
- Modelos relacionales en Prisma (`prisma/schema.prisma`) para `DigimonSpecies` y `EvolutionPath` con soporte para relaciones de evolución ramificadas.
- Dataset completo de 704 especies y 4.546 rutas de evolución en `prisma/digimons_data.json` con metadatos completos (nombres, niveles, atributos, tipos, sprites, imágenes oficiales y estadísticas base de HP, SP, ATK, DEF, INT, SPI, SPD).
- Script de sembrado masivo (`prisma/seed.ts`) con inserción por lotes (*batching*) mediante `createMany` e idempotencia con `skipDuplicates`.
- Script de ejecución de seed `"seed": "tsx prisma/seed.ts"` en `package.json`.
- Integración completa con el sistema de autenticación JWT y migraciones traídas de la rama `dev`.
- Escucha del servidor Express en `0.0.0.0` (`src/index.ts`) para aceptar conexiones tanto locales como de interfaces de red externas (dispositivos móviles / emuladores).

### Base de datos
- **Tabla `digimon_species`**:
  - Clave primaria `species_id` (`VARCHAR(50)`).
  - Metadatos: `name` (`VARCHAR(100)`), `generation` (`VARCHAR(50)`), `attribute` (`VARCHAR(50)` con soporte para atributos compuestos), `type` (`VARCHAR(100)`), `sprite_url` y `full_image_url`.
  - Estadísticas de combate: `base_hp`, `base_sp`, `base_atk`, `base_def`, `base_int`, `base_spi`, `base_spd`.
  - Campo de descripción de texto largo `description`.
- **Tabla `evolution_paths`**:
  - Identificador autoincremental `id`.
  - Claves foráneas `from_species_id` y `to_species_id` vinculadas a `digimon_species` con eliminación en cascada (`onDelete: Cascade`).
  - Requisitos de evolución: `min_level`, `min_friendship`, estadísticas mínimas (`min_hp`, `min_sp`, `min_atk`, etc.) e ítem requerido opcional (`required_item_id`).
  - Índices en `from_species_id` y `to_species_id` para optimizar consultas de árbol evolutivo.

### Scripts configurados
```bash
npm run seed  # Carga de especies y rutas de evolución en PostgreSQL
```

### Archivos creados
- `prisma/digimons_data.json` - Datos estructurados de 704 especies y 4.546 evoluciones
- `prisma/seed.ts` - Script de carga masiva de datos en PostgreSQL

### Archivos modificados
- `prisma/schema.prisma` - Incorporación de los modelos `DigimonSpecies` y `EvolutionPath` junto a `User` y `Credential`
- `package.json` - Añadido el script `seed`
- `src/index.ts` - Configurado `app.listen` con host `0.0.0.0`

---

## v0.2.3 - Middleware de Autenticación Bearer y Endpoint de Perfil [SUB-02-3]

### Añadido
- Middleware de autenticación `authMiddleware` (`src/middleware/authMiddleware.ts`) para intercepción y validación del header `Authorization: Bearer <token>`
- Decodificación y verificación criptográfica de tokens JWT mediante `jwt.verify`
- Manejo estricto de rechazo con código `401 Unauthorized` ante tokens ausentes, malformados o expirados
- Extensión del espacio de nombres de Express para tipado de `req.user` con la interfaz `JwtPayload`
- Método `getProfile` en `AuthService` para recuperar la información del usuario autenticado en base de datos
- Método `me` en `AuthController` para resolver la identidad del usuario actual
- Pruebas unitarias en `src/modules/auth/auth.test.ts` para verificar la protección del middleware (rechazo de peticiones sin cabecera, rechazo de tokens corruptos y paso exitoso con token firmado)

### Endpoints
- `GET /api/v1/auth/me` - Ruta protegida mediante `authMiddleware` que devuelve los datos del perfil activo

### Archivos creados
- `src/middleware/authMiddleware.ts` - Middleware de verificación y decodificación de tokens Bearer

### Archivos modificados
- `src/modules/auth/auth.service.ts` - Implementación del método `getProfile`
- `src/modules/auth/auth.controller.ts` - Implementación del método `me`
- `src/modules/auth/auth.routes.ts` - Registro de la ruta protegida `GET /me`
- `src/modules/auth/auth.test.ts` - Casos de prueba unitarios para el middleware de autenticación

---

## v0.2.2 - Endpoints y Servicios de Registro y Login con JWT [SUB-02-2]

### Añadido
- Módulo de autenticación en `src/modules/auth/` organizado en arquitectura por capas (rutas, controlador, servicio y DTOs)
- Servicio `AuthService` con métodos de registro (`register`) e inicio de sesión (`login`)
- Hashing unidireccional de contraseñas mediante `bcryptjs` con factor de coste de salt 10
- Creación atómica de usuario y credencial dentro de una transacción con `prisma.$transaction`
- Generación y firma de tokens JWT Bearer con tiempo de expiración extendido (30 días)
- Controlador `AuthController` con validaciones de campos obligatorios, formato de email y longitud mínima de credenciales
- Manejo de códigos HTTP semánticos (`201 Created` para registro, `200 OK` para login, `400 Bad Request`, `401 Unauthorized` y `409 Conflict`)
- Clase utilitaria `AppError` en `src/utils/errors.ts` para propagación estructurada de errores con código de estado HTTP
- Pruebas unitarias en `src/modules/auth/auth.test.ts` con el ejecutor nativo de Node.js y `tsx`
- Script `npm test` en `package.json` para ejecución automatizada de pruebas

### Endpoints
- `POST /api/v1/auth/register` - Registro de nuevos usuarios con email, nombre de usuario y contraseña
- `POST /api/v1/auth/login` - Inicio de sesión mediante identificador (correo o usuario) y contraseña

### Archivos creados
- `src/modules/auth/auth.types.ts` - DTOs e interfaces TypeScript para autenticación y payload JWT
- `src/modules/auth/auth.service.ts` - Lógica de negocio de registro, login, hashing y firma JWT
- `src/modules/auth/auth.controller.ts` - Controlador HTTP y validaciones de entrada
- `src/modules/auth/auth.routes.ts` - Definición de rutas públicas de autenticación
- `src/modules/auth/auth.test.ts` - Suite de pruebas unitarias de hashing y generación de token
- `src/utils/errors.ts` - Clase de error personalizada con soporte para códigos de estado HTTP

### Archivos modificados
- `src/app.ts` - Montaje del enrutador de autenticación bajo el prefijo de API
- `src/config/env.ts` - Tipado y exposición de variables de configuración para JWT
- `package.json` - Añadido script de test unitario

---

## v0.2.1 - Modelo de Datos de Autenticación, Migración de Usuarios y Credenciales [SUB-02-1]

### Añadido
- Modelado relacional en Prisma (`prisma/schema.prisma`) para las entidades `User` y `Credential`
- Relación 1 a N entre usuarios y múltiples credenciales con eliminación en cascada (`onDelete: Cascade`)
- Restricciones de unicidad en base de datos para `users.email`, `users.username` y la tupla compuesta `credentials(user_id, provider)`
- Mapeo declarativo de modelos a tablas (`users`, `credentials`) y columnas a convención PostgreSQL snake_case (`created_at`, `updated_at`, `user_id`)
- Script de migración SQL inicial (`prisma/migrations/20261110182000_init_users/migration.sql`) con DDL para PostgreSQL
- Configuración de variables de entorno para autenticación (`JWT_SECRET` y `JWT_EXPIRES_IN=30d`) en `.env` y `.env.example`
- Instalación de librerías para hashing seguro y tokens: `bcryptjs` y `jsonwebtoken`
- Tipado estricto para dependencias criptográficas con `@types/bcryptjs` y `@types/jsonwebtoken`
- Generación del cliente tipado de Prisma (`@prisma/client`) con soporte para consultas sobre `prisma.user` y `prisma.credential`

### Base de datos y persistencia
- **Tablas creadas en la migración inicial**:
  - `users`: Identificador único (CUID), email único, username único, marcas de tiempo de creación (`created_at`) y actualización (`updated_at`)
  - `credentials`: Identificador único (CUID), referencia al usuario (`user_id`), tipo de proveedor (`provider`), hash secreto (`secret`), marcas de tiempo
- **Integridad referencial y restricciones**:
  - Clave foránea `credentials_user_id_fkey` con `ON DELETE CASCADE` y `ON UPDATE CASCADE`
  - Índices únicos `users_email_key`, `users_username_key` y `credentials_user_id_provider_key`

### Archivos creados
- `prisma/migrations/20261110182000_init_users/migration.sql` - Script SQL DDL de la migración inicial
- `.env` - Configuración de variables de entorno locales (puerto, base de datos y JWT)

### Archivos modificados
- `prisma/schema.prisma` - Definición declarativa de los modelos `User` y `Credential`
- `.env.example` - Plantilla con las nuevas variables de entorno para JWT
- `package.json` - Inclusión de `bcryptjs`, `jsonwebtoken` y tipos de desarrollo

### Dependencias añadidas
```json
{
  "dependencies": {
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/jsonwebtoken": "^9.0.8"
  }
}
```

---

## v0.2.0 - Express básico, PostgreSQL con Docker, Prisma ORM y Winston

### Añadido
- Servidor Express configurado con `helmet` y `cors`
- Contenedor PostgreSQL 16 en `docker-compose.yml` con healthcheck
- Prisma ORM configurado con datasource PostgreSQL
- Cliente Prisma en `src/config/db.ts` con función de verificación de conexión
- Logger Winston con niveles personalizados (error, warn, info, http, debug) y colores
- Persistencia de logs en archivos (`logs/all.log` y `logs/error.log`)
- Middleware de logging de peticiones HTTP (`src/middleware/requestLogger.ts`)
- Manejo centralizado de errores (`src/middleware/error.ts`) y captura de rutas 404
- Módulo `health` (`src/modules/health/`) con consulta activa a base de datos y medición de latencia
- Endpoint rápido `/health` y endpoint completo `/api/v1/health`
- Gestión de variables de entorno con `dotenv` en `src/config/env.ts`
- Cierre limpio del servidor (*graceful shutdown*) ante señales `SIGTERM` y `SIGINT`

### Endpoints
- `GET /health` - Comprobación rápida de disponibilidad (`{ ok: true }`)
- `GET /api/v1/health` - Comprobación detallada con estado de PostgreSQL, versión, uptime y latencia

### Base de datos
- **Servicio PostgreSQL 16 en Docker Compose**
- Healthcheck activo (`pg_isready -U postgres`)
- Volumen persistente `postgres_data`
- Configuración de Prisma schema con provider `postgresql`

### Logging y monitoreo
- **Winston Logger**:
  - Niveles: `error`, `warn`, `info`, `http`, `debug`
  - Transports: Consola coloreada, `logs/all.log` y `logs/error.log`
  - Formato: timestamp (`YYYY-MM-DD HH:mm:ss`) + nivel + mensaje
- Registro automático de peticiones HTTP con método, ruta, status code y tiempo de respuesta en ms

### Archivos creados
- `src/index.ts` - Punto de entrada del servidor y graceful shutdown
- `src/app.ts` - Configuración de Express, middlewares y rutas
- `src/config/env.ts` - Carga y tipado de variables de entorno
- `src/config/db.ts` - Instancia de Prisma Client y comprobación de conexión
- `src/utils/logger.ts` - Configuración del logger Winston
- `src/middleware/requestLogger.ts` - Middleware de log de peticiones
- `src/middleware/error.ts` - Middleware de manejo global de errores
- `src/modules/health/health.controller.ts` - Controlador del healthcheck
- `src/modules/health/health.routes.ts` - Rutas del módulo health
- `src/modules/health/health.service.ts` - Servicio con consulta SQL a PostgreSQL mediante Prisma
- `docker-compose.yml` - Orquestación del servicio PostgreSQL
- `.env.example` - Plantilla de variables de entorno

### Dependencias instaladas
```json
{
  "dependencies": {
    "@prisma/client": "^6.4.0",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^4.21.2",
    "helmet": "^8.0.0",
    "winston": "^3.17.0"
  },
  "devDependencies": {
    "nodemon": "^3.1.14",
    "prisma": "^6.4.0",
    "tsx": "^4.23.15"
  }
}
```

---

## v0.1.0 - Proyecto base

### Añadido
- Inicialización del proyecto npm (`package.json`)
- Configuración estricta de TypeScript (`tsconfig.json`)
- Configuración de nodemon con ejecutor `tsx` (`nodemon.json`)
- Estructura de carpetas modular (`src/config`, `src/middleware`, `src/modules`, `src/utils`)
- Scripts de desarrollo (`npm run dev`), compilación (`npm run build`) y producción (`npm start`)
- Archivo `.gitignore` configurado para ignorar `node_modules/`, `dist/`, `logs/` y `.env`

### Scripts configurados
```bash
npm run dev   # Ejecución en desarrollo con nodemon y tsx
npm run build # Compilación de TypeScript con tsc
npm start     # Arranque de la versión compilada en dist/index.js
```

### Archivos creados
- `package.json` - Definición del paquete y scripts
- `tsconfig.json` - Configuración del compilador TypeScript
- `nodemon.json` - Configuración de recarga en desarrollo con tsx
- `.gitignore` - Reglas de exclusión de Git
