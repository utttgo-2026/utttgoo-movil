# Renovación de sesión — Android Debug

Contrato consultado en `https://3.129.142.54.nip.io/openapi/v1.json` (HTTP 200):

| Operación | Solicitud | Respuestas publicadas |
| --- | --- | --- |
| `/api/v1/auth/login` | `POST` JSON `email`, `password` | `200`, `400`, `401`, `403`, `429`, `503` |
| `/api/v1/auth/refresh` | `POST` JSON `refreshToken` | `200`, `400`, `401`, `403`, `429`, `503` |
| `/api/v1/auth/logout` | `POST`, sin cuerpo documentado; el cliente conserva Bearer | `204`, `401`, `503` |
| `/api/v1/auth/me` | `GET`, el cliente conserva Bearer | `200` sin esquema de respuesta, `401` |

Login y refresh comparten `LoginResponse`: `accessToken`, `refreshToken`, `sessionId`, `tokenType`, `expiresIn` (int64 numérico o cadena) y `user` (`id`, `roles`, `accountStatus`), todos requeridos. El cliente valida `Bearer` y usa `expiresIn` como segundos, siguiendo la convención del cliente; OpenAPI no publica la unidad ni valores concretos, el TTL del refresh, la relación entre los `sessionId` de cada rotación, el comportamiento del refresh anterior, ni el alcance de la revocación de logout. `ApiError` publica `correlationId`, `status`, `code`, `message`; `SESSION_REPLACED` conserva su significado previo y solo se presenta cuando llega explícitamente. No aparece enumerado en el OpenAPI actual. La forma de `/auth/me` conserva el decodificador previo.

La pareja se guarda en un único registro SecureStore, con cuenta, origen HTTPS, generación persistente local y expiración. El acceso histórico sin refresh solo se restaura para su origen original; requiere login para obtener una pareja renovable. Hay una sola rotación concurrente; caducidad o `401` en una lectura autenticada pueden activar la renovación. Se repite a lo sumo una lectura, nunca el envío de una mutación. Si se recibió un `200` pero la rotación no se puede validar o guardar, se retira la pareja anterior. Red, `403` y `429` no confirman revocación. Logout cierra acceso local y efectúa una limpieza dirigida; una revocación remota sin `204` queda sin verificar. El flujo de eliminación de cuenta conserva su reautenticación por contraseña y sus diarios.

## Prueba con cuenta autorizada

1. Usar un emulador con Google Play sin el paquete instalado, o una Development Build autorizada en el teléfono. En Android Studio, abrir `D:\MovilGO\android`, seleccionar `debug` y un destino seguro. Ejecutar `npx expo start --dev-client --localhost` desde `D:\MovilGO` y `D:\JDK\platform-tools\adb.exe -s <serial> reverse tcp:8081 tcp:8081` en otra terminal.
2. Entrar con una cuenta de prueba dedicada. Comprobar restauración y luego dos renovaciones, al expirar el acceso o activando una condición de caducidad acordada con backend. Confirmar en trazas seguras los dos `200` y que se usó la pareja vigente en ambas operaciones.
3. Cerrar sesión, confirmar `204` y regreso a Login. Las pruebas posteriores con credenciales revocadas se hacen mediante una prueba autorizada de protocolo que solo conserva las credenciales en memoria, o con evidencia del compañero de backend. Registrar exclusivamente estados HTTP y correlaciones revisadas: nunca cabeceras, cuerpos o valores de credenciales.
4. Para sesión única, iniciar A y luego B con la misma cuenta de prueba. Confirmar que A deja de estar autorizado, que su refresh antiguo se rechaza y que B sigue operando. Verificar FCM por separado con Firebase real.

## Evidencia local — 2026-12-06

Jest: 75 suites y 1050 pruebas aprobadas con fixtures, incluida la secuencia de dos rotaciones. TypeScript sin errores; ESLint sin errores y 21 advertencias existentes. ADB detectó el teléfono y Metro respondió por USB. La app instalada para este paquete no es depurable y se conservó. La prueba autenticada no se ejecutó: no había una cuenta de prueba autorizada ni una Development Build instalada en un destino seguro.
