# Evidencia de Pruebas — UTTT-Go Móvil

**Fecha:** 2026-12-09
**Versión:** 1.2.3 / VC11

---

## Resumen ejecutivo

| Métrica | Valor |
|---------|-------|
| Suites de prueba | 83 |
| Suites PASS | 83 |
| Tests totales | 1119 |
| Tests PASS | 1119 |
| Tests fallidos | 0 |
| Tests omitidos | 0 |
| Framework | Jest + jest-expo + @testing-library/react-native + @testing-library/jest-native |
| Entorno | Node.js (no dispositivo físico) |

## DevSecOps post-integración

| Control | Resultado |
|---------|-----------|
| TypeScript | PASS — 0 errors |
| Lint | PASS — 0 errors, 21 warnings |
| `test:security` | PASS — 11 suites, 183 tests |
| `audit:mobile` | PASS — 95 PASS, 0 WARN, 0 FAIL |
| `npm audit --audit-level=high` | PASS — 0 critical, 0 high, 31 moderate |
| Gitleaks | PASS — 0 leaks, v8.30.1 |
| Semgrep | PASS — Semgrep 1.188.0, 0 blocking findings; workflow is blocking |
| CodeQL | NOT AVAILABLE — GitHub Code Security limitation; historical SARIF upload rejected |

> Medición real post-integración `feature/mobile-ai-integration` (2026-12-08). Incluye las suites nuevas de `ProductDescriptionAssistant` y `productDescriptionService`. Los conteos anteriores (75/1054) corresponden al corte previo a la integración.

---

## Pruebas por categoría

| Categoría | Descripción | Estado | Evidencia |
|-----------|-------------|--------|-----------|
| Unit | Pruebas de componentes UI, hooks, servicios individuales | CUMPLE | src/**/__tests__/ |
| Integration | Pruebas de navegación, flujos de compra, autenticación, catálogo | CUMPLE PARCIALMENTE | src/navigation/__tests__/, src/services/__tests__/ |
| Security | Subconjunto real de tests existentes: AuthContext, sessionStorage, accountDeletion, authSession, authRouterFlow, awsLoginFlow, awsOrderFlow, RequireSession, otpLoginTransition, cryptoBootstrap | CUMPLE (configurado) | `npm.cmd run test:security` |
| Screens | Pruebas de pantallas reales (registrationFlow, realPhotoScreens, pr33Screens) | CUMPLE | src/services/__tests__/ |
| Flows | Flujos de comprador, vendedor, pedidos, navegación | CUMPLE | src/navigation/__tests__/ |
| Contracts | Pruebas de contratos de API (catalogContracts, sessionContract) | CUMPLE PARCIALMENTE | src/services/api/ |
| Native/Static | TypeScript, lint, Expo Doctor | CUMPLE | tsc --noEmit, expo lint, expo-doctor |
| Manual/Device | Pruebas en dispositivo físico | NO CUMPLE | Documentado como P1 |

---

## Archivos de prueba principales

| Archivo | Descripción |
|---------|-------------|
| src/context/__tests__/AuthContext.test.tsx | Autenticación, sesión, logout, perfil |
| src/context/__tests__/sellerRefresh.test.tsx | Refresco de sesión vendedor |
| src/navigation/__tests__/buyerFlow.test.tsx | Flujo de navegación comprador |
| src/navigation/__tests__/catalogRefresh.test.tsx | Refresco de catálogo |
| src/navigation/__tests__/completedOrderNavigation.test.tsx | Navegación pedido completado |
| src/navigation/__tests__/orderRefresh.test.tsx | Refresco de pedidos |
| src/navigation/__tests__/tabMotionFlow.test.tsx | Flujo de pestañas con animación |
| src/navigation/__tests__/useSafeBack.test.tsx | Navegación segura hacia atrás |
| src/navigation/__tests__/navigation.test.ts | Pruebas de rutas |
| src/services/__tests__/pr33Screens.test.tsx | Pantallas PR33 |
| src/services/__tests__/realPhotoScreens.test.tsx | Pantallas con fotos reales |
| src/services/__tests__/registrationFlow.test.tsx | Flujo de registro |
| src/hooks/__tests__/responsive.test.ts | Hook de responsividad |
| src/components/navigation/__tests__/RequireSession.test.tsx | Requisito de sesión / acceso no autenticado |
| src/services/__tests__/sessionStorage.test.ts | Persistencia segura en SecureStore (JWT, sin tokens en claro) |
| src/services/__tests__/accountDeletion.test.ts | Eliminación de cuenta con reautenticación |
| src/services/__tests__/accountDeletionJournal.test.ts | Diario de eliminación de cuenta |
| src/services/__tests__/authSession.test.ts | Sesión de autenticación |
| src/services/__tests__/authRouterFlow.test.tsx | Flujo de enrutamiento de auth |
| src/services/__tests__/awsLoginFlow.test.tsx | Flujo de login |
| src/services/__tests__/awsOrderFlow.test.tsx | Flujo de pedidos / propiedad de notificaciones |
| src/services/__tests__/otpLoginTransition.test.tsx | Transición de login OTP |
| src/services/__tests__/cryptoBootstrap.test.ts | Bootstrap criptográfico |
| src/components/seller/__tests__/ProductDescriptionAssistant.test.tsx | Asistente IA: confirmación explícita, doble envío y cancelación |
| src/services/api/__tests__/productDescriptionService.test.ts | Contrato de generación de descripción (validación, 429, 503, sin retry) |
| src/services/api/__tests__/mediaPr33Client.test.ts | Cliente Media: completo de subida y estados |
| src/services/api/__tests__/mediaPr33Transport.test.ts | Transporte Media: upload-url, PUT S3 y `complete` |

---

## Configuración de Jest (package.json)

```json
"jest": {
  "preset": "jest-expo",
  "roots": ["<rootDir>/src"],
  "maxWorkers": 2,
  "moduleNameMapper": { "^@/(.*)$": "<rootDir>/src/$1" },
  "setupFilesAfterEnv": ["@testing-library/jest-native/extend-expect"],
  "testMatch": ["**/__tests__/**/*.[jt]s?(x)", "**/?(*.)+(spec|test).[jt]s?(x)"],
  "testPathIgnorePatterns": ["/node_modules/", "<rootDir>/android/"],
  "collectCoverageFrom": ["src/**/*.{ts,tsx}", "!src/**/*.d.ts"]
}
```

---

## Comandos de reproducción

```powershell
# Ejecutar todos los tests en modo CI con cobertura
npm.cmd run test:ci -- --runInBand

# Ejecutar tests en modo watch
npm.cmd run test:watch

# Ejecutar tests básicos
npm.cmd test
```

---

## Limitaciones

- No hay pruebas E2E en dispositivo físico Android.
- No hay pruebas de DAST móvil (MobSF, MASTG, testing dinámico).
- No hay pruebas de rendimiento ni de estrés.
- Las pruebas de notificaciones push y cámara requieren dispositivo físico.
- CodeQL y Gitleaks están configurados pero su ejecución en GitHub aún no tiene evidencia (EXECUTION VERIFIED = false).

---

## Pendientes (P1)

- Automatizar pruebas en dispositivo físico con Expo Go.
- Ejecutar CodeQL y Gitleaks en GitHub Actions (evidencia de EXECUTION VERIFIED).
- Validar FCM en dispositivo real.
