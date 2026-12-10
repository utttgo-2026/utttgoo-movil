# Entrega del código móvil a la persona responsable de Play Console

Clona el repositorio privado con una cuenta que tenga acceso. La rama consolidada contiene ambas líneas de trabajo:

```powershell
git clone --branch feature/mobile-integration-complete https://github.com/JakZamora/uttt-go-movil-entrega.git
cd uttt-go-movil-entrega
npm ci
```

Usa Node.js 24 LTS y sigue [PLAY_STORE.md](PLAY_STORE.md) para `.env.example`, Android Studio, Firebase y los requisitos del futuro **AAB**. La configuración de Firebase, el acceso a Play Console y la clave de carga se coordinan por canal privado.

| Rama | Trabajo entregado |
| --- | --- |
| `feature/mobile-ai-integration` | Nova Lite, Guardrails de productos/negocios, Media con S3/Rekognition, Firebase y centro de Avisos. [IA y Media](MOBILE_AI_INTEGRATION.md) · [Avisos](BUYER_INBOX.md) |
| `feature/mobile-reviews` | Calificar pedidos, perfil público, Mis reseñas y `hasReview`. [Reseñas](REVIEWS_INTEGRATION.md) |

**Base de la consolidación:** `release/android-1.2.2-vc10` (`1f3aac9`), que ya incluye el endurecimiento y los permisos Android de `origin/main` (`ccc2c7c`). Los commits `9f3c015` (IA/Avisos) y `61dce35` (Reseñas) se conservaron en el historial. En `AuthContext` se mantuvieron los métodos y la invalidación de ambas funciones; en `errors.ts` quedó un decodificador compartido de moderación; en `httpClient.ts` se unieron las reglas de caché fresca y se conservó el `204` sin cuerpo. `authSession.ts` conserva las guardas y la limpieza por cuenta, los contratos de pedidos y los cambios de Guardrails. El Gradle conserva la versión base 1.2.2 y la firma de carga configurable; `5` es solo el código local por defecto cuando no se compila para Play.

**Entrega de desarrollo:** antes de autorizar publicación, falta validar la versión consolidada en Android con Buyer/Seller de prueba y un pedido autorizado (transiciones, push y persistencia de Avisos, lectura, entrega, reseña y reputación). Revalidar Media con imagen autorizada y usar un entorno controlado para rechazos de reseñas y cambios administrativos. No hay una APK ni un AAB de esta rama.

**Verificación de la rama consolidada:** Node.js 24.24.0, TypeScript sin errores, ESLint de `src` con 0 errores y 21 advertencias existentes, `git diff --check` limpio y **1,119 pruebas aprobadas en 83 suites** (87.68 % de cobertura de líneas). Expo exportó el bundle JavaScript Android con 2,498 módulos. Expo Doctor pasó 18 de 19 controles: recomienda React Native `0.88.2`, mientras que la base de release fija `0.88.1`. El ajuste se deja para una validación nativa independiente; se conservó la configuración de Doctor heredada. Excepción autorizada para subir esta entrega de desarrollo con ese hallazgo y la prueba física pendiente; no aplica para publicar.

En Play Console consulta el `versionCode` más alto realmente usado en todas las pistas; elige uno superior y verifica el certificado de carga del paquete `mx.edu.utt.uttgo`. Genera el AAB desde el SHA consolidado y probado, súbelo primero a **Prueba interna** y comprueba inicio de sesión, compra/entrega, Firebase, Avisos, reseñas y Media antes de promoverlo. Las capturas/logs locales de desarrollo, los archivos de firma y los artefactos generados no forman parte de la clonación.
