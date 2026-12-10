# Arquitectura — UTTT-Go Móvil

**Versión:** 1.2.1  
**Fecha:** 2026-12-08

---

## Stack tecnológico

| Categoría | Tecnología | Versión |
|-----------|-----------|---------|
| Framework | React Native + Expo | SDK 58 (~58.1.x) |
| Lenguaje | TypeScript | ~6.0.3 (strict mode) |
| Navegación | Expo Router (file-based, typedRoutes) | ~58.0.34 |
| Estado | React Context API (AuthContext, CartContext) | — |
| Estilos | StyleSheet + Theme system | — |
| Tipografía | Poppins (@expo-google-fonts/poppins) | ^0.4.1 |
| Iconos | Ionicons (@expo/vector-icons) | ^15.1.1 |
| Almacenamiento | expo-secure-store (JWT); AsyncStorage legacy (sin autoridad de sesión) | ~58.0.3 |
| Backend | Supabase | @supabase/supabase-js 2.119.0 |
| Notificaciones | expo-notifications (FCM) | ~58.1.11 |
| Cámara | expo-camera | ~58.0.14 |
| Imágenes | expo-image, expo-image-picker, expo-file-system | ~58.0.x |
| Ejecución | Expo Go (Android) | — |

---

## Estructura de directorios

```
src/
├── app/                    # Pantallas (Expo Router file-based routing)
│   ├── _layout.tsx         # Root Stack + providers
│   ├── index.tsx           # Splash
│   ├── (auth)/             # Route group: autenticación (login, register, verify-email, forgot-password, welcome)
│   ├── buyer/              # Flujo comprador (16 pantallas)
│   └── seller/             # Flujo vendedor (activación, productos, pedidos)
├── components/ui/          # 14 componentes base reutilizables
├── components/account/     # Componentes de cuenta (eliminación, perfil)
├── components/catalog/     # Componentes de catálogo (productos, filtros, QR)
├── components/navigation/  # Componentes de navegación (tab bar, error boundary, require session)
├── components/push/        # Componentes de notificaciones push
├── components/seller/      # Componentes vendedor (scanner, foto, presentación)
├── context/                # AuthContext, CartContext
├── data/mock/              # Datos simulados tipados (categorías, alimentos, pedidos, notificaciones)
├── hooks/                  # Hooks personalizados (useAuth, useCart, useResponsive, etc.)
├── navigation/             # Rutas tipadas (buyerRoutes, routes, diagnostics)
├── services/               # Capa de servicios (API, mock, auth, sesión, pedidos, cuenta, medios)
├── services/api/           # Servicios de API (auth, catalog, order, user, seller, media, device push, health)
├── theme/                  # Colores, espaciado, tipografía, sombras
├── types/                  # Modelos TypeScript compartidos
└── utils/                  # Formateo (currency, dates), helpers
```

---

## Diagrama de arquitectura (Mermaid)

```mermaid
graph TD
    %% Capa de presentación
    UI[UI Layer: Expo Router + Components] --> CTX[Context Layer: AuthContext + CartContext]
    
    %% Capa de servicios
    CTX --> SVC[Service Layer: src/services/]
    SVC --> API[API Services: src/services/api/]
    SVC --> MOCK[Mock Services: src/services/mock.ts]
    
    %% Backend externo
    API --> SUPABASE[(Supabase Backend)]
    API --> FCM[(Firebase Cloud Messaging)]
    
    %% Almacenamiento local
    CTX --> SECURESTORE[(expo-secure-store: JWT)]
    CTX --> ASYNC[(AsyncStorage: legacy, sin autoridad de sesión)]
    
    %% Plataforma
    UI --> EXPO[Expo SDK 58]
    EXPO --> ANDROID[Android SDK 37]
    
    %% CI/CD
    CI[GitHub Actions CI] --> TYPECHECK[TypeScript]
    CI --> LINT[ESLint]
    CI --> TESTS[Jest Tests]
    CI --> DOCTOR[Expo Doctor]
    
    %% Release
    REL[Gradle Release Build] --> AAB[AAB firmado]
    AAB --> PLAY[Google Play Closed Testing - Manual]
```

---

## Capas y responsabilidades

### 1. Presentation Layer (`src/app/`, `src/components/`)
- Pantallas definidas por Expo Router (file-based routing).
- Componentes UI base (14 componentes en `src/components/ui/`).
- Componentes específicos de cuenta, catálogo, navegación, push y vendedor.

### 2. Context Layer (`src/context/`)
- `AuthContext`: autenticación, sesión, perfil, pedidos, productos, vendedor, eliminación de cuenta, push tokens.
- `CartContext`: carrito de compras (single-vendor).

### 3. Service Layer (`src/services/`)
- `src/services/api/`: clientes de API REST (Supabase), contratos tipados, diagnóstico de salud.
- `src/services/mock.ts`: datos simulados para desarrollo sin backend.
- `src/services/authSession.ts`: creación y gestión de sesiones de autenticación.
- `src/services/sessionStorage.ts`: persistencia en SecureStore.
- `src/services/accountDeletion.ts`: flujo de eliminación de cuenta.

### 4. Storage Layer
- `expo-secure-store`: JWT y tokens de sesión (cifrado nativo).
- `AsyncStorage`: legacy, conservado pero sin autoridad de sesión.

### 5. Backend Layer (externo)
- **Supabase**: base de datos, autenticación, almacenamiento.
- **Firebase (FCM)**: notificaciones push para pedidos.

### 6. Build & Release
- Gradle release build con upload key oficial.
- AAB firmado para Google Play Closed Testing.
- Publicación manual (no CD automático).

---

## Flujos de datos clave

### Autenticación
```
Usuario ingresa credenciales → AuthContext.login() → session.login() → Supabase/Auth → JWT → SecureStore → estado='authenticated'
```

### Restauración de sesión
```
App monta → AuthProvider useEffect → session.restore() → SecureStore → estado='authenticated'/'anonymous'/'blocked'
```

### Creación de pedido
```
Comprador prepara producto → AuthContext.prepareOrder() → submitOrder() → session.createOrder() → POST /orders → Orden creada
```

### Notificación push
```
Evento de pedido → FCM → expo-notifications → orden push status → validatePushOrder() → validación de ownership antes de navegar
```

### Eliminación de cuenta
```
Usuario solicita eliminación → reauthenticateDeletion() → submitDeletion() → DELETE /account → estado='anonymous' → logout automático
```

---

## Decisiones arquitectónicas documentadas

| Decisión | Justificación | Documento |
|----------|--------------|-----------|
| Single-vendor cart | Regla de negocio: un vendedor por compra | AGENTS.md |
| SecureStore para JWT | Cifrado nativo, no AsyncStorage para sesión | AGENTS.md |
| AsyncStorage legacy conservado | No borrar automáticamente datos locales no sensibles | AGENTS.md |
| Login bloqueado hasta HTTPS | Etapa 005: AWS API integration requiere contrato verificado | specs/005-aws-api-integration |
| Release firmada con upload key | Verificada contra Google Play Console | docs/audit/RELEASE_1.2.1.md |
| Tres permisos bloqueados en producción | SYSTEM_ALERT_WINDOW, READ/WRITE_EXTERNAL_STORAGE no necesarios | app.config.ts |