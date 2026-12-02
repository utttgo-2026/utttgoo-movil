# Android order push notifications

The app uses Android FCM device tokens directly; it does not use Expo Push Tokens. Notifications are limited to order events. Opening a notification triggers an authenticated order read and verifies the active buyer identity or seller business before navigation. Push payload data is treated as an untrusted hint, never as authorization.

## Runtime prerequisites

- Android development/preview build. Remote push is unavailable in Expo Go; normal Expo Go app flows remain guarded from native push calls.
- Firebase Android app whose package name exactly matches `app.json` (`mx.edu.utt.uttgo`). Download its `google-services.json` privately; do not commit it. The local app config uses `GOOGLE_SERVICES_JSON` only when it names an existing file. For EAS, provide the file through the EAS build environment/credentials and set that variable to its build-time path.
- EAS project linked to this Expo app (`extra.eas.projectId`) before a remote build. No EAS project ID or Firebase file is currently configured in this repository.
- Backend device-token routes available over HTTPS: `POST /api/v1/notifications/device-tokens` and `DELETE /api/v1/notifications/device-tokens/{deviceTokenId}`. The app sends its FCM token, stable installation UUID, `android` platform, and app version with the authenticated request.

## Supported event contract

- `order.created` with `Pending` targets the seller.
- `order.status.changed` with `Accepted`, `InPreparation`, `Ready`, or `Delivered` targets the buyer. Every event includes a stable `eventId`; the client uses it to suppress duplicate foreground deliveries/taps.
- The app validates the 24-character order ID and event/status allowlist, fetches the order from the authenticated API, and checks buyer ownership or the active seller's `sellerId` before opening the existing order screen.
- Native Android presentation text is authored by the backend/FCM message. It must remain generic and omit names, order contents, identifiers, and other personal/order data; the app does not log notification contents or tokens.
- Backend PR #78 (`196689b831ecd3a95b636c28c37565db5a8f5307`) adds the QR-delivery event and stable ID. Its `CD-Deploy Backend (EC2)` run completed successfully for that SHA on 2026-11-30.

## Logout scope

The mobile client first deletes the current installation's `deviceTokenId`, then calls authenticated logout. PR #78's backend logout additionally removes **all** device tokens for that user before JWT revocation. This matches the deployed backend behavior but means logging out on one phone also stops push delivery to the user's other phones; retain this behavior only if account-wide token cleanup is intended.

## Current verification boundary

Unit tests use synthetic tokens and fixture API data. No Firebase project, real device token, remote EAS build, or physical device delivery was exercised. The Preview APK profile's command is `:app:assembleRelease` with `buildType: apk`; the project still needs an EAS project ID and the private Firebase file before `eas build --platform android --profile preview` can run.
