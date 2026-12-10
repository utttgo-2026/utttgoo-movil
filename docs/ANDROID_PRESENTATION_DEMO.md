# APK Android para demostración

Construye desde `D:\MovilGO` con `android\.gradle-user-home\build-presentation-demo.cmd`. El script activa `EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO=1` solo para ese build. `release-retry.cmd` sin esa variable genera la variante normal. La bandera no activa modos mock anteriores ni modifica la API. Usar cuentas Buyer y Seller de prueba ya autorizadas.

## Recorrido

1. **Avisos (Buyer):** abre Avisos, permite notificaciones y elige un escenario en **DEMO · Simular aviso local**. Comprueba el aviso en la bandeja Android. Tocarlo no abre un pedido. Para comprobar la actualización real, abre Mis pedidos antes del cambio; con el vendedor autorizado, ejecuta un cambio confirmado en un pedido de prueba y actualiza Mis pedidos como comprador. Volver a actualizar no debería repetir el aviso. Al pulsarlo se exige la misma cuenta y una lectura autorizada del detalle.
2. **Moderación (Seller):** Alimentos → Agregar alimento → panel de fotografía → **Simulación de moderación**. Prueba rechazo, error y aprobación. Observa el estado de análisis seguido por el resultado; el control de subida y la aprobación reales no cambian.
3. **Descripción (Seller):** escribe «Enchiladas verdes», selecciona una categoría y escribe «Cuatro piezas, con pollo» en las características. Pulsa **Sugerir descripción (demo)**. Puedes regenerar, descartar o copiar la sugerencia al campo editable. Si ya hay texto, se pide confirmar el reemplazo. No se publica al aceptar.

El canal local y los dos asistentes no necesitan Firebase. Los avisos locales reales dependen de una consulta Buyer autenticada y de un cambio observado en la sesión; no son un monitor con la aplicación cerrada. Para push remota se requiere el cliente Firebase correspondiente, permisos, registro FCM y dispatch del backend. El modo de demostración no invoca Rekognition ni Bedrock.

## Instalación

APK `android/app/build/outputs/apk/release/app-release.apk`. Actualiza con `adb install -r` y conserva la app existente si Android informa de una firma distinta. La variante utiliza el mismo paquete `mx.edu.utt.uttgo` y la clave de prueba existente.
