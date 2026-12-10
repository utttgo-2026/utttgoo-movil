# Android order push notifications

## Buyer inbox

The **Avisos** tab reads the authenticated, paginated `GET /api/v1/notifications` when opened or refreshed, and marks an entry read via `PATCH /api/v1/notifications/{notificationId}/read`. A tap on an order entry checks access to the order before navigation. FCM delivery and inbox persistence are independent: a received push appears in the inbox only if the backend returns the corresponding entry for the current account. The mobile client never creates a history record from the Android tray or from a test push.

## Direct delivery ANR — 2026-12-08 UTC

**Retest:** Android posted UTTT-Go notifications on `orders` at 06:52:28 and 06:53:10–11 UTC. The active notification dump contained the direct Firebase test title. UTTT-Go had no new ANR in the capture window and its PID was unchanged. This verifies direct background FCM delivery on the emulator, not the order-event dispatch or deep-link path. The generic test has no order payload; verify navigation with an authorized order event carrying all four data fields.

In the direct test, Google Play Services reached the Buyer app at 06:09:10 UTC. Android reported a broadcast timeout at `FirebaseInstanceIdReceiver` and killed the background process at 06:09:25 UTC. It subsequently restarted `ExpoFirebaseMessagingService`. No Android notification was posted. The stack capture exceeded its deadline; the later native sample found the main looper idle. At the ANR, Android reported 43% I/O wait, PSI full I/O 44.43% and full memory pressure 22.88% (`avg10`). This is evidence of emulator resource contention, but does not identify a single blocking stack or prove that the JS foreground authorization timed out. The Firebase Analytics warning is not evidence of a delivery failure.

The local test build uses the Expo SDK-compatible `expo-notifications` 58.1.11 and Firebase Messaging 25.0.1. Channel setup is shared across overlapping login, resume and token events and is not repeated after success. Continue checking real direct delivery under stable emulator conditions before testing the order again. If the emulator still ANRs, compare with an authorized standalone device before changing native dependencies. Do not count a local notification, a registration POST or the Outbox state as proof of remote presentation.

## Production incident and recovery — 2026-12-08 UTC

The backend team confirmed that the Firebase sender was disabled in EC2 during the `Accepted` test because its credential file was not mounted in the container. The team subsequently reported that it restored the mount and verified the sender was enabled on both instances.

The Android client registered the Buyer installation (`POST 201` at `04:36:10 UTC`), and Android displayed the local `orders` channel probe. Outbox marked `Accepted` as `Sent`, but backend confirmed no Firebase dispatch occurred for that attempt. After recovery, direct FCM delivery was verified on the Buyer emulator and the tester reported receiving a subsequent order push. A full transition-by-transition trace and authenticated inbox verification are still separate checks.

## Controlled delivery check (SDK 58)

1. Open **Avisos** in the Buyer Development Build and confirm order notifications are enabled for the device.
2. In Firebase Console, choose project `uttt-go` → Messaging → create a notification → **Send test message**. Use the current native registration token through the authorized Firebase workstation; obtain it securely from the authorized backend operator, never paste it into logs or the team chat. Send a generic test title/body while Buyer is in background; an untyped console probe is deliberately not presented by the foreground order handler.
3. After basic delivery, have an authorized operator send a `notification` + `data` test from Admin SDK using a real test order already owned by Buyer and a unique diagnostic `eventId`. Use `android.notification.channelId = orders`. Record UTC and the Firebase response ID. Test foreground, background, and a normal close from Recents (not force-stop); tap and verify order ownership and route. Use a different test event per scenario. Do not use the probe as evidence of an order transition.
4. Only then use a newly authorized order, one backend-confirmed transition at a time. Compare Outbox, selected installation, Firebase response and Android evidence.

Development logs tagged `[UTTT_FCM]` report sanitized JS observations. Background notifications can be rendered natively without a JS callback; inspect the Android tray and NotificationManager as well. A slow foreground order check suppresses the remote banner within Expo’s deadline; only after Expo acknowledges suppression and the same active session proves ownership may the app show a generic replacement. Navigation always revalidates the order. Never export raw Expo debug dumps: the dependency can print incoming payloads in Debug.

The app uses Android FCM device tokens directly; it does not use Expo Push Tokens. Notifications are limited to order events. Opening a notification triggers an authenticated order read and verifies the active buyer identity or seller business before navigation. Push payload data is treated as an untrusted hint, never as authorization.

## Runtime prerequisites

- Android development/preview build. Remote push is unavailable in Expo Go; normal Expo Go app flows remain guarded from native push calls.
- Firebase Android app whose package name exactly matches `app.json` (`mx.edu.utt.uttgo`). Download its `google-services.json` privately; do not commit it. The local app config uses `GOOGLE_SERVICES_JSON` only when it names an existing file. For EAS, provide the file through the EAS build environment/credentials and set that variable to its build-time path.
- No EAS project is needed for the local debug build below.
- Backend device-token routes available over HTTPS: `POST /api/v1/notifications/device-tokens` and `DELETE /api/v1/notifications/device-tokens/{deviceTokenId}`. The app sends its FCM token, stable installation UUID, `android` platform, and app version with the authenticated request.

## Supported event contract

- `order.created` with `Pending` targets the seller.
- `order.status.changed` with `Accepted`, `InPreparation`, `Ready`, `Delivered` or `Rejected` opens the buyer tracking route; `CancelledByBuyer` opens the seller detail route. These routes still require an authorized order read. `Ready` is a status; there is no `order.ready` event. The payload contract is `{eventType, orderId, status, eventId}`.
- Every event includes a stable `eventId`; the client uses it to suppress duplicate foreground banners and taps within the JS process. Native background presentation happens before JavaScript can check `eventId`; the backend must deduplicate sends (and can use a stable Android notification `tag` derived from `eventId` for retried delivery). The app does not repost an FCM message as a local notification.
- The app validates the 24-character order ID and event/status allowlist, fetches the order from the authenticated API, and checks buyer ownership or the active seller's `sellerId` before opening the existing order screen.
- Native Android presentation text is authored by the backend/FCM message. It must remain generic and omit names, order contents, identifiers, and other personal/order data; the app does not log notification contents or tokens.
- Backend PR #78 (`196689b831ecd3a95b636c28c37565db5a8f5307`) adds the QR-delivery event and stable ID. Its `CD-Deploy Backend (EC2)` run completed successfully for that SHA on 2026-11-30.

## Logout scope

The mobile client attempts to delete the current installation's `deviceTokenId` before server logout or an account switch while the old token is available. Only `204` confirms DELETE. Unconfirmed removals, including `404`, remain in a separate SecureStore slot per account across account changes. Retries use only that account's credentials for the same installation. If `SESSION_REPLACED` invalidates those credentials, the app records pending unlink without retrying with the rejected access token; backend cleanup/reassignment must be confirmed. An access-token refresh alone does not trigger another POST. The current backend's broader logout cleanup, if any, is outside the client's control.

## Development Build + Metro (Windows)

1. Put the genuine Firebase Android client file in `android/app/src/debug/google-services.json` (ignored by Git). The existing native project processes it for `debug`; local Expo config also references it when present. Setting `GOOGLE_SERVICES_JSON` alone does not place it in the native source set. The client must match project `uttt-go` and package `mx.edu.utt.uttgo`. Rebuild Debug after any native configuration change. Do not provide a Firebase service account to the mobile app.
2. Target a device that does **not** already have the non-debuggable `mx.edu.utt.uttgo`. For an emulator, choose an AVD with a Google Play system image. In Android Studio open `D:\MovilGO\android`, select the `debug` build variant and the safe device, then Run. To build without installing from PowerShell, use `android\gradlew.bat -p android :app:assembleDebug` from the project root with `JAVA_HOME` pointing to the Android Studio JBR (here `D:\Android\jbr`).
3. From `D:\MovilGO`, run `npx expo start --dev-client --localhost`, with `EXPO_PUBLIC_UTTGO_PRESENTATION_DEMO=0`. Use `D:\JDK\platform-tools\adb.exe -d reverse tcp:8081 tcp:8081` for USB or replace `-d` with `-s <emulator-serial>`. Open the Development Build and connect to `http://localhost:8081`.
4. To install alongside the existing app on the same phone, agree on a separate development application ID first and register that exact ID as an Android app in the Firebase project used by the backend. Never try a Debug install over an existing non-debuggable app without approval, even when signatures match.

## Real test matrix

1. **Interface only:** verify the status/permission controls in Buyer → Avisos and Seller → Pedidos recibidos. Local demos use a separate channel and are disabled when the demo flag is off.
2. **Registration:** use separate Buyer and Seller test accounts, ideally on the phone and a Google Play emulator. On each device enable notifications. Verify the backend accepted the authenticated registration, matching its installation ID and app version. Record only a sanitized correlation ID and status; never copy the FCM token or JWT into test evidence. Check retry, token rotation, logout, login with the other account, and `SESSION_REPLACED` without relying on cleared data.
3. **Sending:** ask backend to send through FCM to the verified test installation in the same Firebase project. Check foreground, background and normally closed (swiped from Recents, not force-stopped). In background/closed Android needs the notification portion of the message as well as data for the tap. Keep displayed text generic. A send accepted by FCM does not establish device delivery.
4. **E2E:** Buyer creates → Seller receives; Seller accepts / begins preparation / marks ready / rejects → Buyer receives (use a separate pending order for rejection); Seller confirms delivery via QR → Buyer receives; Buyer cancels a separate pending order → verify Seller receives. Exercise each supported event only after a committed backend transition. Tap from each app state, test a duplicate `eventId`, and verify a different/logged-out/replaced session cannot read the order.

Backend handoff (deployment SHA reported by backend: `945cae75e9cfc82c4f8133d41506fbaeddae8183`): resolve the EC2 Firebase credentials issue and enable FCM dispatch. Confirm server credentials match the mobile Firebase project, idempotent token upsert/reassignment, removal of superseded registrations on account switch or `SESSION_REPLACED`, and cleanup on invalid FCM tokens. Share sanitized evidence of transition commit, recipient resolution, dispatch and FCM response. Android token acquisition and authenticated registration are separate checks from sending, but also require the genuine Android client file and a safe Development Build.

Backend update: on 2026-12-06 the backend team reported Firebase Admin enabled and CD complete. The remaining backend work for testing is to provide authorized Buyer/Seller test data, verify routing and dispatch evidence, and confirm cleanup on session replacement. The Android client JSON was subsequently verified and processed by Gradle; its generated Debug resources match the supplied Android client. The isolated Google Play AVD booted as `emulator-5560`, but no new authenticated Development Build run or FCM delivery was observed.

Debug follow-up: Gradle `:app:assembleDebug` completed with Node 24 (`x86_64`, app version `1.0.0`). ADB installed the APK in `UTTTGo_Debug`. Metro answered over `adb reverse` and Firebase initialized. After initial emulator startup delays, the user signed into an authorized account and granted notification permission. The app showed notifications enabled, and the native-token registration returned HTTP `200` with a validated response. Remote delivery and tap navigation are pending coordination of an authorized order event.

## Local verification — 2026-12-06

- USB Android 16 with Google Play Services; `/status` returned `packager-status:running` both on the PC and through `adb reverse` on the phone. Metro was stopped after the check.
- The phone has a non-debuggable app with the same package and signing certificate as the previous Debug APK. No installation or data changes were made. The new `assembleDebug` run did not finish within the execution window; the Debug APK in the output directory predates this work. `google-services.json` remains absent.
- HTTPS `/health` returned 200 without credentials. Jest: 75 suites / 1036 tests, then 15 focused suites / 196 tests after UI cleanup. TypeScript passed; ESLint had 0 errors and 21 existing warnings. No real token registration, FCM delivery, Android runtime or E2E evidence yet.
