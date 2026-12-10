# UTTT-Go: configuración y publicación Android

Si recibiste las ramas de IA/Avisos y Reseñas, empieza por la [guía de entrega](ENTREGA_MOVIL.md) para clonar ambas y elegir la base vigente antes de generar el AAB.

Esta es la copia de entrega del cliente móvil. Usa Expo SDK 58 y el paquete `mx.edu.utt.uttgo`. El backend compartido no está en este repositorio. La APK de prueba instalada previamente tenía `versionCode 3`; el número válido para Play se consulta en Play Console, no en ese teléfono.

## 1. Clonar y ejecutar

1. Acepta la invitación de GitHub al repositorio privado y copia su URL desde **Code**.
2. Instala Git, Node.js **24 LTS**, Android Studio y selecciona su JDK integrado para Gradle. Si Gradle solicita Java 17 para una toolchain, instala también un JDK 17 disponible para Gradle. Instala los componentes SDK, Build Tools, NDK y CMake que Gradle solicite. Usa una ruta corta sin espacios en Windows, por ejemplo `C:\dev\uttt-go-movil-entrega`. Android Studio generará `android/local.properties` para tu equipo.
3. En la raíz clonada, ejecuta `npm ci` y `Copy-Item .env.example .env` (solo si todavía no existe `.env`). Completa la clave **publishable** de Supabase del entorno del equipo y conserva el origen HTTPS aprobado. No coloques datos de cuenta, claves de servidor ni contraseñas en `EXPO_PUBLIC_*`.
4. Obtén del equipo el `google-services.json` oficial para el proyecto `uttt-go` y el paquete `mx.edu.utt.uttgo`. Coloca una copia en `android/app/src/debug/google-services.json` y otra en `android/app/src/release/google-services.json`. Usa solo el archivo de cliente Android, no una cuenta de servicio de Firebase Admin. No hagas `expo prebuild --clean`: el repositorio contiene el proyecto nativo que se debe conservar.
5. Abre `android/` en Android Studio, selecciona la variante **debug** y un emulador Google Play que no tenga instalada una app del mismo paquete firmada con otra clave. En PowerShell, desde la raíz:

   ```powershell
   adb devices -l
   adb -s SERIAL reverse tcp:8081 tcp:8081
   npx expo start --dev-client --localhost
   ```

   Sustituye `SERIAL` por el dispositivo y ejecuta **Run** para instalar Debug. Puedes usar `./android/gradlew.bat -p android :app:assembleDebug` para compilar sin instalar. La prueba FCM requiere Development Build y Google Play Services; Expo Go no sustituye esa prueba. Antes de editar o publicar ejecuta `npm run typecheck`, `npm run lint`, `npm run test:ci` y `npx expo-doctor`.

## 2. Preparar Play Console

- Abre la **ficha existente** y confirma que su paquete sea `mx.edu.utt.uttgo`. En **Integridad de la aplicación**, revisa Play App Signing y el SHA-256 del **certificado de carga**. Usa el keystore de carga correspondiente. Si no está disponible, sigue el procedimiento oficial de restablecimiento de la clave de carga desde Play Console; no sustituyas la firma de una actualización por la clave de prueba. La clave de carga y la firma con la que Google distribuye la app pueden ser distintas.
- Elige un `versionCode` mayor que el máximo usado en esa ficha, revisando todas las pistas, incluido el historial de bundles. Revisa en Play Console los requisitos vigentes de API objetivo y compatibilidad de páginas de 16 KB; actualiza SDK o dependencias si la consola lo requiere. El AAB para Play se construye sin restringirlo a la ABI de nuestro teléfono de prueba.
- Completa y verifica en la consola privacidad, seguridad de los datos, eliminación de cuenta y acceso para revisión, según lo que realmente hace la app desplegada. Las credenciales de revisión, si se requieren, van solo en Play Console.

## 3. Generar el AAB firmado

`android/` es la fuente de verdad de Release. El manifest de `src/release/` elimina los permisos de superposición y almacenamiento heredado sin cambiar Debug. Verifica el manifest combinado y el del AAB: deben conservar cámara y notificaciones, pero no `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` ni `WRITE_EXTERNAL_STORAGE`. El splash Android de Expo usa un recorte exacto del drawable nativo `xxxhdpi`, con fondo blanco y marca de 96 dp.

Desde la raíz, en una sesión de PowerShell dedicada y sin mostrar contraseñas en la terminal:

```powershell
$env:UTTGO_UPLOAD_STORE_FILE = Read-Host 'Ruta absoluta del keystore de carga'
$env:UTTGO_UPLOAD_KEY_ALIAS = Read-Host 'Alias de carga'
$env:UTTGO_UPLOAD_STORE_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Contraseña del keystore' -AsSecureString)).Password
$env:UTTGO_UPLOAD_KEY_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Contraseña de la clave' -AsSecureString)).Password
$code = Read-Host 'Siguiente versionCode libre en Play Console'
try {
    .\android\gradlew.bat -p android :app:bundleRelease -PuttgoPlayRelease=true "-PuttgoVersionCode=$code"
    if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación Android' }
} finally {
    Remove-Item Env:UTTGO_UPLOAD_STORE_FILE, Env:UTTGO_UPLOAD_KEY_ALIAS, Env:UTTGO_UPLOAD_STORE_PASSWORD, Env:UTTGO_UPLOAD_KEY_PASSWORD -ErrorAction SilentlyContinue
}
```

Resultado: `android/app/build/outputs/bundle/release/app-release.aab`. Comprueba el certificado con `keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab` y compáralo con el certificado de carga de Play Console. Sube primero el AAB a **Prueba interna** en la ficha existente. Instala desde esa pista y verifica login, Buyer/Seller y FCM con cuentas de prueba distintas antes de promoverlo. La APK personal que usa la firma debug es para instalación local, no para Play. La compilación AAB de Play no se ejecuta desde los workflows de este repositorio.

## Archivos que deben llegar por un canal privado

La configuración local `.env`, los JSON de Firebase, el keystore de carga y sus credenciales quedan fuera de Git. La dueña de Play Console necesita acceso independiente al repositorio privado, a Firebase y a la clave de carga de su ficha. Los builds, cachés y el SDK local se reconstruyen en cada laptop.
