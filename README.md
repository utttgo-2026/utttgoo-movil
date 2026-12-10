# UTTT-Go Móvil

Cliente Android de UTTT-Go para compra/venta de alimentos en la comunidad universitaria. React Native, **Expo SDK 58**, TypeScript y Expo Router.

## Clonar y trabajar desde casa

**Empieza por la [guía de clonación, Firebase y publicación en Play Console](docs/PLAY_STORE.md).** El repositorio incluye el proyecto nativo `android/`.

Requisitos: acceso al repositorio privado, Git, **Node.js 24 LTS** y Android Studio. Copia la URL de este repositorio desde **Code** y clona su rama `main`.

```powershell
git clone https://github.com/JakZamora/uttt-go-movil-entrega.git
cd uttt-go-movil-entrega
npm ci
Copy-Item -LiteralPath ".env.example" -Destination ".env"
```

Antes de iniciar, abre `.env` y completa **`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`** con la clave **publishable pública del proyecto del equipo**. La plantilla ya incluye los orígenes HTTPS de AWS y Supabase y el catálogo AWS. Solicita la clave pública al responsable; no uses `service_role`, claves secretas, credenciales SMTP ni JWT de usuarios.

Después:

```powershell
npx expo-doctor
npx expo start --dev-client --localhost
```

Compila e instala Debug desde Android Studio y configura `adb reverse` siguiendo la guía. Cada integrante ejecuta su propio Metro y consume el backend HTTPS compartido.

Para macOS/Linux, la copia de plantilla es `cp .env.example .env`. Con nvm compatible, `.nvmrc` permite seleccionar Node 24. Más detalles y modo túnel en la guía.

## Configuración

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Origen HTTPS de AWS, sin `/api/v1` al final |
| `EXPO_PUBLIC_SUPABASE_URL` | Proyecto Supabase asociado al backend |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública de cliente para confirmación de correo; completar localmente |
| `EXPO_PUBLIC_CATALOG_SOURCE` | `aws` para integración real; mock solo si se pide explícitamente en desarrollo |
| `EXPO_PUBLIC_BETA_REGISTRATION_ONLY` | `false` por defecto; `true` solo para reproducir el flujo interno registro→login acordado por el equipo |

El flag beta no verifica una cuenta ni concede permisos: AWS sigue exigiendo una cuenta institucional válida y autorización. Tras cambiar variables o actualizar el coordinador de sesión, reinicia Metro y haz **Reload**.

`.env` y sus variantes locales están ignoradas. Los valores `EXPO_PUBLIC_*` se incorporan al cliente y deben ser públicos; nunca colocar contraseñas, claves de servidor o secretos de firma allí.

## Estado funcional actual

- Autenticación AWS, confirmación de correo Supabase y JWT en SecureStore. No hay login demo ni autenticación por registros legacy de AsyncStorage.
- Catálogo y categorías AWS, búsqueda, detalle y paginación con `total`; fotografías no disponibles muestran placeholder local.
- Alta inmediata de vendedor con consulta posterior de estado y revalidación Buyer/Seller. Crear, consultar y modificar precio/stock; pausar y reactivar productos propios.
- Pedido de un solo producto con cantidad/notas, efectivo visual y recibo del identificador/total confirmado por AWS.
- Navegación y microinteracciones con Reduce Motion, rutas privadas y protección de sesiones.
- Historial y detalle de pedidos, cambios de estado Seller y entrega mediante QR. El cliente incluye renovación de sesión, registro FCM nativo y consulta de la bandeja remota desde Avisos. La disponibilidad de cada aviso depende de que el backend lo incluya en el historial de la cuenta.
- `created_desc` se bloquea por incompatibilidad observada del despliegue. Usar el orden predeterminado AWS.

Las etapas 003/005/006/007 continúan **EN PRUEBAS**. La confirmación física del hotfix `runSeller` no acredita todos los recorridos ni el arranque en una computadora nueva.

## Verificación local

```powershell
npx tsc --noEmit
npm run lint
npm run test:ci
npx expo-doctor
git diff --check
```

Consulta el resultado de CI del commit que vas a usar. Verifica el AAB firmado por separado con la [guía de Play Console](docs/PLAY_STORE.md).

## Organización

```text
src/app/                 Pantallas Expo Router (auth, buyer y seller)
src/components/          UI, catálogo, vendedor y navegación
src/context/             AuthContext y CartContext
src/services/            API HTTPS, sesión, SecureStore y Supabase
src/theme/               Diseño global
src/types/               DTOs y modelos compartidos
src/assets/images/       Recursos gráficos usados por la app
specs/, plans/, tasks/   SDD existente por etapa
docs/                    Guías de colaboración
```

Los recursos de ejecución y `package-lock.json` están en Git. Los PNG originales de Figma usados por el equipo están en una carpeta externa `../UTTT-Go/`; se solicitan al equipo para trabajo visual y no son necesarios para arrancar la app con sus assets versionados.

## Documentación y pruebas físicas

- [AGENTS.md](AGENTS.md) y [CONSTITUTION.md](CONSTITUTION.md): reglas del proyecto.
- [Matriz Figma actual](specs/006-figma-ui-navigation-fixes/figma-matrix.md).
- [Prueba de animaciones](specs/006-figma-ui-navigation-fixes/motion-expo-go.md).
- [Prueba vendedor/productos y hotfix runSeller](specs/007-seller-products/backend-handoff.md).
- [Memoria](memoria.md) y [changelog SDD](SDD_CHANGELOG.md).

## GitHub Actions y APK

CI ejecuta TypeScript, lint, Jest y Expo Doctor. El workflow histórico de preview es manual y no genera artefactos instalables sin vincular EAS. El AAB para Play se firma localmente con la clave de carga de la ficha existente.

## Auditoría y calidad

Para preparar el repositorio para revisión académica, ejecute los siguientes comandos desde la raíz:

```powershell
# Verificación de tipos TypeScript (0 errores obligatorio)
npm.cmd run typecheck

# Lint (0 errores; solo warnings de estilo)
npm.cmd run lint

# Pruebas completas (75 suites, 1054 tests)
npm.cmd run test:ci -- --runInBand

# Auditoría de dependencias (0 critical, 0 high)
npm.cmd audit --audit-level=high

# Expo Doctor
npx.cmd expo-doctor@latest

# Expo install check
npx.cmd expo install --check

# Script de auditoría móvil reproducible (sin secretos)
npm.cmd run audit:mobile

# Comando único de auditoría final (typecheck + lint + audit:mobile)
npm.cmd run audit:final

# Git: verificar que no hay secretos trackeados
git status --short
git ls-files

# Git: verificar espacios en blanco
git diff --check
```

### Documentación de auditoría

| Documento | Descripción |
|-----------|-------------|
| [docs/audit/README.md](docs/audit/README.md) | Índice central de auditoría y comandos verificables |
| [docs/audit/AUDITORIA_MOVIL_FINAL_2026-12-08.md](docs/audit/AUDITORIA_MOVIL_FINAL_2026-12-08.md) | Auditoría final móvil: 45 preguntas, respuestas, estados y evidencias |
| [docs/audit/OWASP_MASVS_MATRIX.md](docs/audit/OWASP_MASVS_MATRIX.md) | Matriz de controles MASVS (STORAGE, CRYPTO, AUTH, NETWORK, PLATFORM, CODE, RESILIENCE, PRIVACY) |
| [docs/audit/THREAT_MODEL.md](docs/audit/THREAT_MODEL.md) | Modelo de amenazas: activos, amenazas, controles y riesgo residual |
| [docs/audit/ANDROID_PERMISSIONS.md](docs/audit/ANDROID_PERMISSIONS.md) | Auditoría de permisos del merged Release manifest |
| [docs/audit/RELEASE_1.2.1.md](docs/audit/RELEASE_1.2.1.md) | Evidencia de release: versión, versionCode, firma, upload key |
| [docs/audit/TEST_EVIDENCE.md](docs/audit/TEST_EVIDENCE.md) | Evidencia de pruebas: suites, tests, tipos, cobertura |
| [docs/audit/TRACEABILITY_MATRIX.md](docs/audit/TRACEABILITY_MATRIX.md) | Matriz de trazabilidad feature → componente → servicio → test |
| [docs/audit/GOOD_PRACTICES.md](docs/audit/GOOD_PRACTICES.md) | Buenas prácticas de código y seguridad |
| [docs/audit/AI_TOOLING.md](docs/audit/AI_TOOLING.md) | Agentes, Skills, memoria, MCP configurados |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arquitectura real del proyecto |
| [SECURITY.md](SECURITY.md) | Política de seguridad del repositorio |

### Estado de la evidencia

- Código fuente: ✅ Verificable en `src/`
- Workflows CI: ✅ Verificables en `.github/workflows/ci.yml`
- Tests Jest: ✅ 75 suites / 1054 tests acreditados
- Documentación: ✅ En `docs/audit/` y `SECURITY.md`
- AAB firmado: ⚠️ Artefacto local, verificado con upload key oficial
- Despliegue a Google Play: Manual (no CD automático)

### Advertencias

- No se afirma "100% seguro", "nivel bancario" ni porcentajes de seguridad sin metodología explícita.
- No se inventan pentests, DAST, ML, IA o controles que no existan en el código.
- Los secretos (keystore, google-services.json, .env) no están trackeados en Git.
