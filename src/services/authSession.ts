import type { User } from '@/types/models';
import type { SellerActivationRequest, SellerActiveResponse, SellerPatch, UserPatch, CreateProductRequest, ProductResponse, ProductPatch, CreateOrderRequest, ProductAvailabilityRequest } from '@/types/api';
import { institutionalEmail, requirePassword, sellerProfilePatchBody, userPatchBody } from '@/utils/apiValidation';

import { authService } from './api/authService';
import { ApiError } from './api/errors';
import { httpClient } from './api/httpClient';
import { registrationDiagnostic } from './api/registrationDiagnostics';
import { requireProfileContract, requireSessionContract, sessionContract, type SessionContract } from './api/sessionContract';
import { userService } from './api/userService';
import { sessionStorage, type SessionStorage } from './sessionStorage';
import { pendingRegistration } from './pendingRegistration';
import { sellerService } from './api/sellerService';
import { activationBody } from '@/utils/sellerValidation';
import { createProductBody, productPatchBody, productAvailabilityBody, productService, MAX_PRODUCT_PAGE_SIZE } from './api/productService';
import { categoryService } from './api/categoryService';
import { sellerActiveResponse } from './api/catalogContracts';
import { createOrderBody, orderService } from './api/orderService';
import { mediaPr33Client, requireRealProductMedia } from './api/mediaPr33Client';
import type { LocalProductPhoto } from './productPhoto';
import * as Crypto from 'expo-crypto';
import { sellerOrderTransitions, validDeliveryToken, type OrderPr27, type OrderStatus, type SellerOrderTarget } from './api/orderContractsPr27';
import { orderDiagnostic } from './api/orderDiagnostics';
import { authDiagnostic } from './authDiagnostics';
import { orderJournal, type OrderIntent, type OrderJournal } from './orderJournal';
import { AccountDeletion, deletionAuthFreshness, deletionFingerprint, deletionStore, type DeletionStore } from './accountDeletion';
import type { DeletionTransport } from './api/accountDeletionTransport';
import { getApiBaseUrl } from './api/config';
import { createAccountDeletionService } from './api/accountDeletionService';
import { DeletionReauthError, deletionReauthError, type ReauthStage } from './api/deletionReauthError';
import { devicePushService } from './api/devicePushService';
import type { PushStatus, PushPermissionStatus } from './push/devicePushRegistration';

interface AuthSessionDependencies {
  storage: SessionStorage;
  auth: Omit<typeof authService, 'logout'> & Partial<Pick<typeof authService, 'logout'>>;
  journal: OrderJournal;
  users: typeof userService;
  contract: SessionContract | null;
  assertSecureTransport: () => void;
  deletion?: { store: DeletionStore; transport?: DeletionTransport; origin: () => string; reauthenticate?: (email: string, password: string) => ReturnType<typeof authService.login> };
  push?: typeof devicePushService;
}
export type SellerSessionResult = { kind: 'missing'; status: 404; roleSynced: false; seller?: never; user?: never } |
  { kind: 'active'; status: number; seller: SellerActiveResponse; roleSynced: boolean; user?: User; reconciled?: true };
export interface SellerSubmissionState { received: boolean; uncertain: boolean }

/** Coordinador del único AuthContext. No mantiene una segunda copia de User ni sesión demo. */
export class AuthSession {
  private generation = 0;
  private registrationInFlight = false;
  private readonly unresolvedRegistrationEmails = new Set<string>();
  private token: string | null = null;
  private logoutInFlight?: Promise<{ revocationPending: boolean }>;
  private profileRevision = 0;
  private sellerBusy = false;
  private sellerSubmitted = false;
  private sellerOutcomeUnknown = false;
  private sellerLookup?: { generation: number; promise: Promise<SellerSessionResult> };
  private commerceBusy = false;
  private readonly submitted = new Set<string>();
  private readonly uncertain = new Set<string>();
  private readonly productOwners = new Map<string, string>();
  private mediaAttempt?: { generation: number; mediaAssetId?: string };
  private readonly confirmedOrders = new Set<string>();
  private readonly scannedCredentials = new Set<string>(); // Digests only, never raw QR tokens.
  private readonly qrIssues = new Map<string, { started: number; count: number; last: number }>();
  private pushStatus: PushStatus = 'unsupported';

  readonly deletion?: AccountDeletion;
  private deletionReauth?: { identity: User; generation: number; token: string; activeToken: string; passwordLoginStartedAt: number };
  private deletionReauthRevision = 0;

  constructor(private readonly deps: AuthSessionDependencies) {
    const config = deps.deletion;
    if (config) this.deletion = new AccountDeletion(config.store, config.transport, async ({ fingerprint, origin, account }) => {
      if (config.origin() !== origin || !deps.storage.retireMatching) throw new Error('No pudimos retirar la sesión de la cuenta.');
      const generation = this.generation;
      const active = this.token;
      const matches = active !== null && await deletionFingerprint(active) === fingerprint;
      this.checkCurrent(generation);
      await deps.storage.retireMatching(fingerprint, deletionFingerprint);
      this.checkCurrent(generation);
      await deps.journal.clearAccount?.(account);
      this.checkCurrent(generation);
      await devicePushService.forgetAccount(account);
      this.checkCurrent(generation);
      if (matches) {
        this.token = null; this.deletionReauth = undefined;
        this.productOwners.clear(); this.resetOrderSession(); this.mediaAttempt = undefined; pendingRegistration.reset();
      }
    });
  }

  async reauthenticateDeletion(account: string, email: string, password: string) {
    if (!this.deletion?.canStart(account) || this.deletion.restricted || this.deletion.busy) throw new DeletionReauthError('permit', 'permit');
    const active = this.token;
    if (!active) throw new DeletionReauthError('session', 'current-auth-me');
    const generation = this.generation;
    this.cancelDeletionReauth();
    const attempt = this.deletionReauthRevision;
    let phase: 'current' | 'login' | 'new' = 'current';
    let stage: ReauthStage = 'current-auth-me';
    try {
      this.checkCurrent(generation);
      this.deps.assertSecureTransport();
      const contract = requireSessionContract(this.deps.contract);
      const current = await this.validatedUser(active, contract, generation, undefined, undefined, (step) => {
        stage = step === 'identity-match' ? step : `current-${step}`;
      });
      stage = 'identity-match';
      if (current.id !== account || current.email !== institutionalEmail(email)) throw new DeletionReauthError('identity');
      phase = 'login';
      stage = 'login';
      const validatedPassword = requirePassword(password);
      const reauthenticate = this.deps.deletion?.reauthenticate;
      const passwordLoginStartedAt = Date.now() / 1000;
      const response = await (reauthenticate ? reauthenticate(current.email, validatedPassword) : this.deps.auth.login({ email: current.email, password: validatedPassword }));
      this.checkCurrent(generation);
      stage = 'login-response';
      const token = contract.decodeLogin(response.data);
      stage = 'jwt-auth-time';
      const freshness = deletionAuthFreshness(token, Date.now() / 1000, passwordLoginStartedAt);
      if (freshness !== 'recent' && freshness !== 'recent-password-iat') throw new DeletionReauthError(freshness === 'missing' ? 'authTimeMissing' : freshness === 'stale' ? 'authTimeStale' : 'freshness');
      phase = 'new';
      await this.validatedUser(token, contract, generation, current, undefined, (step) => {
        stage = step === 'identity-match' ? step : `new-${step}`;
      });
      stage = 'final-check';
      if (attempt !== this.deletionReauthRevision) throw new DeletionReauthError('cancelled');
      if (!this.deletion.canStart(account) || this.deletion.restricted || this.deletion.busy) throw new DeletionReauthError('permit');
      // The server requires a password-login marker for this exact token (PR #77).
      this.deletionReauth = { identity: current, generation, token, activeToken: active, passwordLoginStartedAt };
      return 'verified' as const;
    } catch (error) { throw deletionReauthError(error, phase, stage); }
  }

  cancelDeletionReauth() { ++this.deletionReauthRevision; this.deletionReauth = undefined; }

  async submitDeletion(account: string) {
    if (!this.deletion?.canStart(account) || !this.deps.deletion) throw new Error('La eliminación de cuenta no está habilitada.');
    const proofOfAuth = this.deletionReauth;
    this.deletionReauth = undefined;
    const active = this.token;
    if (!active || !proofOfAuth || proofOfAuth.identity.id !== account || this.commerceBusy || this.sellerBusy) throw new Error('Confirma de nuevo tu sesión antes de continuar.');
    const revision = this.deletionReauthRevision;
    const check = () => {
      this.checkCurrent(proofOfAuth.generation);
      if (this.token !== proofOfAuth.activeToken || revision !== this.deletionReauthRevision) throw new DeletionReauthError('cancelled');
    };
    const fresh = () => {
      const result = deletionAuthFreshness(proofOfAuth.token, Date.now() / 1000, proofOfAuth.passwordLoginStartedAt);
      return result === 'recent' || result === 'recent-password-iat';
    };
    check();
    if (!fresh()) throw new Error('Vuelve a confirmar tu identidad.');
    await this.validatedUser(proofOfAuth.token, requireSessionContract(this.deps.contract), proofOfAuth.generation, proofOfAuth.identity);
    check();
    if (!fresh()) throw new Error('Vuelve a confirmar tu identidad.');
    const fingerprint = await deletionFingerprint(active);
    check();
    if (this.commerceBusy || this.sellerBusy) throw new Error('Espera a que termine la operación actual.');
    await this.deletion.submit({ account, token: proofOfAuth.token, origin: this.deps.deletion.origin(), fingerprint }, check,
      () => revision === this.deletionReauthRevision && fresh(), () => this.checkCurrent(proofOfAuth.generation));
  }

  async refreshDeletion() {
    const generation = this.generation;
    await this.deletion?.refresh(() => this.checkCurrent(generation));
  }

  async syncOrderPush(requestPermission: boolean, nativeToken?: string): Promise<PushStatus> {
    const token = this.token;
    if (!token || !devicePushService.isSupported()) return this.pushStatus = 'unsupported';
    const generation = this.generation;
    try {
      const user = await this.validatedUser(token, requireSessionContract(this.deps.contract), generation);
      this.checkCurrent(generation);
      const permission: PushPermissionStatus = await devicePushService.permission(requestPermission);
      this.checkCurrent(generation);
      if (permission !== 'granted') return this.pushStatus = devicePushService.statusFromPermission(permission);
      const fcmToken = nativeToken ?? await devicePushService.nativeToken();
      this.checkCurrent(generation);
      if (!fcmToken) return this.pushStatus = 'error';
      this.pushStatus = await devicePushService.sync(user.id, token, fcmToken);
      this.checkCurrent(generation);
      return this.pushStatus;
    } catch { return this.pushStatus = 'error'; }
  }

  async validatePushOrder(orderId: string, audience: 'buyer' | 'seller'): Promise<boolean> {
    if (!/^[a-f\d]{24}$/i.test(orderId)) return false;
    try {
      return await this.commerce('order', async (token, user, check) => {
        let sellerId: string | undefined;
        if (audience === 'seller') {
          if (user.role !== 'seller') throw new ApiError('http', 'El pedido no pertenece a un vendedor activo.', 403);
          sellerId = (await this.activeSeller(token, user, check)).sellerId;
        }
        const order = await orderService.detail(token, orderId, audience === 'seller' ? 'seller-order-detail' : 'buyer-order-detail');
        check();
        if ((audience === 'buyer' && order.buyerId !== user.id) ||
            (audience === 'seller' && user.role !== 'seller')) throw new ApiError('http', 'El pedido no pertenece a esta cuenta.', 403);
        if (audience === 'seller' && order.sellerId !== sellerId) throw new ApiError('http', 'El pedido no pertenece a este negocio.', 403);
        return true;
      }, undefined, true);
    } catch { return false; }
  }

  private assertNoDeletion() {
    if (this.deletion?.restricted || this.deletion?.busy) throw new Error('Primero revisa la solicitud de cierre de cuenta.');
  }

  private readonly invalidationListeners = new Set<() => void>();

  subscribeInvalidation(listener: () => void) {
    this.invalidationListeners.add(listener);
    return () => { this.invalidationListeners.delete(listener); };
  }

  private async invalidateUnauthorized(generation: number, error: unknown) {
    if (generation !== this.generation || !(error instanceof ApiError) || error.status !== 401 || error.code === 'S3_UPLOAD_FAILED') return;
    ++this.generation;
    this.token = null;
    this.productOwners.clear(); this.resetOrderSession(); this.mediaAttempt = undefined;
    pendingRegistration.reset();
    const clearing = this.deps.storage.clear();
    this.invalidationListeners.forEach((listener) => listener());
    await clearing;
  }

  private checkCurrent(generation: number, profileRevision?: number): void {
    if (generation !== this.generation || (profileRevision !== undefined && profileRevision !== this.profileRevision)) {
      throw new ApiError('cancelled', 'La operación de sesión fue cancelada.');
    }
  }

  /** Provider/Refresh teardown invalidates this coordinator's work without deleting the persisted JWT. */
  cancelPendingOperations(): void {
    ++this.generation;
    this.token = null;
    this.cancelDeletionReauth();
  }

  private async validatedUser(token: string, contract: SessionContract, generation: number, expected?: User, profileRevision?: number,
    reportStage?: (stage: 'auth-me' | 'users-me' | 'identity-match') => void): Promise<User> {
    const profileContract = requireProfileContract(contract);
    authDiagnostic('SESSION_VALIDATE_START');
    reportStage?.('auth-me');
    const authResponse = await this.deps.auth.getMe(token);
    this.checkCurrent(generation, profileRevision);
    const identity = profileContract.decodeIdentity(authResponse.data);
    if (expected && (expected.id !== identity.id || expected.email !== identity.email || expected.role !== identity.role)) {
      reportStage?.('identity-match');
      throw new ApiError('invalid_response', 'La identidad autenticada no coincide con la respuesta de login.');
    }
    reportStage?.('users-me');
    authDiagnostic('SESSION_VALIDATE_SUCCESS', { stage: 'identity' });
    authDiagnostic('PROFILE_LOAD_START');
    const profileResponse = await this.deps.users.getMe(token);
    this.checkCurrent(generation, profileRevision);
    const user = profileContract.decodeProfile(profileResponse.data, identity);
    authDiagnostic('PROFILE_LOAD_SUCCESS');
    return user;
  }

  async restore(): Promise<User | null> {
    authDiagnostic('AUTH_BOOT_START');
    try {
      const user = await this.restoreSession();
      authDiagnostic('AUTH_HYDRATION_COMPLETE', { authenticated: user !== null });
      return user;
    } catch (error) {
      authDiagnostic('AUTH_BOOT_ERROR', { operation: 'restore', kind: error instanceof ApiError ? error.kind : 'unexpected', status: error instanceof ApiError ? error.status : undefined });
      throw error;
    }
  }

  private async restoreSession(): Promise<User | null> {
    if (this.deletion?.busy) return null;
    const generation = ++this.generation;
    this.cancelDeletionReauth();
    this.sellerSubmitted = false; this.sellerOutcomeUnknown = false;
    // Restoring the same coordinator is not evidence that an uncertain POST failed.
    this.productOwners.clear();
    this.token = null;
    if (this.logoutInFlight) await this.logoutInFlight;
    this.checkCurrent(generation);
    if (this.deletion && !this.deps.deletion?.store.forAccount) {
      await this.deletion.restore(() => this.checkCurrent(generation));
      this.checkCurrent(generation);
      if (this.deletion.restricted || this.deletion.snapshot().kind === 'Completed') return null;
    }
    const token = await this.deps.storage.read();
    this.checkCurrent(generation);
    if (!token) {
      authDiagnostic('SESSION_NOT_FOUND');
      if (this.deletion && this.deps.deletion?.store.forAccount) {
        const account = await this.deletion.findPendingAccount(null, this.deps.deletion.origin());
        this.checkCurrent(generation);
        if (account) await this.deletion.selectAccount(account, this.deps.deletion.origin(), () => this.checkCurrent(generation));
      }
      return null;
    }
    authDiagnostic('SESSION_FOUND');
    this.deps.assertSecureTransport();
    const contract = requireSessionContract(this.deps.contract);
    if (this.deletion && this.deps.deletion?.store.forAccount) {
      const fingerprint = await deletionFingerprint(token);
      this.checkCurrent(generation);
      const pendingAccount = await this.deletion.findPendingAccount(fingerprint, this.deps.deletion.origin());
      this.checkCurrent(generation);
      if (pendingAccount) {
        await this.deletion.selectAccount(pendingAccount, this.deps.deletion.origin(), () => this.checkCurrent(generation));
        this.checkCurrent(generation);
        if (this.deletion.restricted || this.deletion.snapshot().kind === 'Completed') return null;
      }
    }
    try {
      const user = await this.validatedUser(token, contract, generation);
      this.checkCurrent(generation);
      if (this.deletion && this.deps.deletion?.store.forAccount) {
        await this.deletion.selectAccount(user.id, this.deps.deletion.origin(), () => this.checkCurrent(generation));
        this.checkCurrent(generation);
        if (this.deletion.restricted || this.deletion.snapshot().kind === 'Completed') return null;
      }
      this.token = token;
      return user;
    } catch (error) {
      this.checkCurrent(generation);
      // Timeout, 403 y errores de servidor no equivalen a token revocado.
      if (error instanceof ApiError && error.status === 401) {
        authDiagnostic('SESSION_VALIDATE_401');
        await this.deps.storage.clear();
      }
      throw error;
    }
  }

  async login(email: string, password: string): Promise<User> {
    if (this.deletion?.busy) throw new ApiError('validation', 'Espera a que termine la operación de cierre.');
    const generation = ++this.generation;
    this.cancelDeletionReauth();
    if (this.deletion && !this.deps.deletion?.store.forAccount) await this.deletion.assertOrdinarySession();
    this.checkCurrent(generation);
    this.sellerSubmitted = false; this.sellerOutcomeUnknown = false;
    this.submitted.clear(); this.uncertain.clear();
    this.productOwners.clear();
    this.resetOrderSession();
    this.token = null;
    if (this.logoutInFlight) await this.logoutInFlight.catch(() => undefined);
    this.checkCurrent(generation);
    if (this.deps.storage.retireForLogin) await this.deps.storage.retireForLogin();
    this.checkCurrent(generation);
    const normalized = institutionalEmail(email);
    const validatedPassword = requirePassword(password);
    this.deps.assertSecureTransport();
    // No enviar un login que todavía no sabemos interpretar de forma segura.
    const contract = requireSessionContract(this.deps.contract);
    const response = await this.deps.auth.login({ email: normalized, password: validatedPassword });
    const token = contract.decodeLogin(response.data);
    this.checkCurrent(generation);
    const expected = contract.decodeLoginUser?.(response.data, normalized);
    const user = await this.validatedUser(token, contract, generation, expected);
    this.checkCurrent(generation);
    if (this.deletion && this.deps.deletion?.store.forAccount) {
      await this.deletion.selectAccount(user.id, this.deps.deletion.origin(), () => this.checkCurrent(generation));
      this.checkCurrent(generation);
      if (this.deletion.restricted || this.deletion.snapshot().kind === 'Completed') {
        throw new ApiError('validation', 'Esta cuenta tiene una solicitud de eliminación pendiente. Consulta el seguimiento antes de continuar.');
      }
    }
    await this.deps.storage.save(token);
    this.checkCurrent(generation);
    this.token = token;
    const pending = pendingRegistration.read();
    if (pending?.email === normalized) pendingRegistration.clear(pending.id);
    this.unresolvedRegistrationEmails.delete(normalized);
    return user;
  }

  async register(displayName: string, email: string, password: string): Promise<void> {
    this.assertNoDeletion();
    const normalized = institutionalEmail(email);
    const validatedPassword = requirePassword(password);
    if (this.unresolvedRegistrationEmails.has(normalized)) throw this.registrationUncertain();
    if (this.registrationInFlight || pendingRegistration.read()?.email === normalized) {
      throw new ApiError('validation', 'Ya solicitaste este registro. Revisa tu correo antes de volver a intentarlo.');
    }
    const generation = this.generation;
    let dispatched = false;
    this.registrationInFlight = true;
    try {
      this.deps.assertSecureTransport();
      dispatched = true;
      await this.deps.auth.register({ displayName, email: normalized, password: validatedPassword });
      this.checkCurrent(generation);
      pendingRegistration.begin(normalized);
      // Neither200 nor202 proves MongoDB persistence, email verification or a session.
      // No token, setUser, local OTP or assumed Supabase flow.
    } catch (error) {
      registrationDiagnostic({ event: 'failure', kind: error instanceof ApiError ? error.kind : 'unexpected' });
      if (dispatched && (!(error instanceof ApiError) || ['timeout', 'network', 'invalid_response', 'cancelled'].includes(error.kind) || (error.status ?? 0) >= 500)) {
        this.unresolvedRegistrationEmails.add(normalized);
        throw this.registrationUncertain();
      }
      throw error;
    } finally { this.registrationInFlight = false; }
  }

  private registrationUncertain() {
    const error = new ApiError('validation', 'No pudimos confirmar el registro. Revisa tu correo y consulta a soporte antes de volver a registrarte.');
    error.outcomeUncertain = true;
    return error;
  }

  async refreshProfile(patch?: UserPatch): Promise<User> {
    this.assertNoDeletion();
    this.deps.assertSecureTransport();
    const contract = requireSessionContract(this.deps.contract);
    if (!this.token) throw new ApiError('unauthenticated', 'Inicia sesión para consultar tu perfil.');
    requireProfileContract(contract);
    const generation = this.generation;
    const profileRevision = ++this.profileRevision;
    const token = this.token;
    try {
      if (patch) {
        await this.deps.users.updateMe(token, patch);
        this.checkCurrent(generation, profileRevision);
      }
      return await this.validatedUser(token, contract, generation, undefined, profileRevision);
    } catch (error) {
      this.checkCurrent(generation);
      await this.invalidateUnauthorized(generation, error);
      throw error;
    }
  }

  async logout(): Promise<{ revocationPending: boolean }> {
    this.assertNoDeletion();
    this.cancelDeletionReauth();
    if (this.logoutInFlight) return this.logoutInFlight;
    const token = this.token;
    ++this.generation;
    this.token = null;
    this.sellerSubmitted = false;
    this.sellerOutcomeUnknown = false;
    this.submitted.clear();
    this.uncertain.clear();
    this.productOwners.clear();
    this.mediaAttempt = undefined;
    this.resetOrderSession();
    pendingRegistration.reset();
    await (this.deps.push ?? devicePushService).markSignedOut().catch(() => undefined);
    const push = this.deps.push ?? devicePushService;
    const completion = (async () => {
      // Unlink with the active JWT before revoking it. A failed unlink stays in SecureStore for reconciliation.
      const unlinked = token ? await push.unregister(token).catch(() => false) : false;
      if (unlinked) await push.forgetCurrent().catch(() => undefined);
      const [local, remote] = await Promise.allSettled([
        this.deps.storage.clear(),
        token && this.deps.auth.logout ? this.deps.auth.logout(token) : Promise.resolve(),
      ]);
      if (local.status === 'rejected') throw local.reason;
      return { revocationPending: !unlinked || (remote.status === 'rejected' && !(remote.reason instanceof ApiError && remote.reason.status === 401)) };
    })();
    this.logoutInFlight = completion;
    try { return await completion; }
    finally { if (this.logoutInFlight === completion) this.logoutInFlight = undefined; }
  }

  /** Private commerce shares the AWS session; no JWT is returned to React. */
  private async commerce<T>(scope: 'product' | 'order', operation: (token: string, user: User, check: () => void, dispatch: () => void) => Promise<T>, postKey?: string, readOnly = false): Promise<T> {
    this.assertNoDeletion();
    this.deps.assertSecureTransport();
    if (!this.token) throw new ApiError('unauthenticated', 'Inicia sesión para continuar.');
    if (this.commerceBusy && !readOnly) throw new ApiError('validation', 'Ya hay una operación comercial en curso.');
    if (postKey && this.uncertain.has(scope)) {
      const error = new ApiError('validation', 'El resultado de un envío anterior no se pudo confirmar. Consulta tus pedidos o verifica con backend antes de repetir.');
      error.code = scope === 'order' ? 'ORDER_OUTCOME_UNCERTAIN' : 'PRODUCT_OUTCOME_UNCERTAIN';
      throw error;
    }
    if (postKey && this.submitted.has(postKey)) {
      const error = new ApiError('validation', 'Este intento ya fue confirmado. No se enviará nuevamente.');
      error.code = scope === 'order' ? 'ORDER_ALREADY_CONFIRMED' : 'PRODUCT_ALREADY_CONFIRMED';
      throw error;
    }
    const generation = this.generation;
    const token = this.token;
    const check = () => {
      this.checkCurrent(generation);
      if (this.deletion?.restricted) throw new ApiError('cancelled', 'La cuenta tiene una solicitud de cierre en curso.');
    };
    let dispatched = false;
    if (!readOnly) this.commerceBusy = true;
    try {
      const user = await this.validatedUser(token, requireSessionContract(this.deps.contract), generation);
      check();
      const result = await operation(token, user, check, () => { check(); dispatched = true; });
      check();
      if (postKey) this.submitted.add(postKey);
      return result;
    } catch (error) {
      check();
      if (postKey && dispatched && (!(error instanceof ApiError) || ['network', 'timeout', 'invalid_response'].includes(error.kind) || (error.status ?? 0) >= 500)) {
        this.uncertain.add(scope);
        if (scope === 'product' && error instanceof ApiError) error.outcomeUncertain = true;
        if (scope === 'order') {
          const uncertainError = new ApiError('invalid_response', 'No se pudo confirmar si AWS creó el pedido. Consulta Mis pedidos y verifica antes de intentar nuevamente.');
          uncertainError.code = 'ORDER_OUTCOME_UNCERTAIN';
          throw uncertainError;
        }
      }
      await this.invalidateUnauthorized(generation, error);
      throw error;
    } finally { if (!readOnly) this.commerceBusy = false; }
  }

  private async activeSeller(token: string, user: User, check: () => void): Promise<SellerActiveResponse> {
    if (user.role !== 'seller') throw new ApiError('http', 'Tu sesión AWS aún no tiene el rol Seller. Vuelve a iniciar sesión.', 403);
    const response = await sellerService.getMe(token);
    check();
    return response.data;
  }

  async editOwnProfile(expectedAccount: string, patch?: UserPatch) {
    const body = patch === undefined ? undefined : userPatchBody(patch);
    return this.commerce('product', async (token, user, check) => {
      if (user.id !== expectedAccount) throw new ApiError('cancelled', 'La cuenta cambió. Abre de nuevo tu perfil.');
      if (!body) return user;
      const contract = requireSessionContract(this.deps.contract);
      const matches = (value: User) => (body.displayName === undefined || value.fullName === body.displayName) && (body.phone === undefined || value.phone === body.phone);
      return this.checkedProfileWrite(async (acknowledge) => {
        const response = await this.deps.users.updateMe(token, body); acknowledge(); check();
        const accepted = requireProfileContract(contract).decodeProfile(response.data, user);
        const latest = await this.validatedUser(token, contract, this.generation, user); check();
        if (!matches(accepted) || !matches(latest)) throw new ApiError('invalid_response', 'No se confirmaron todos los cambios del perfil.');
        return latest;
      }, check);
    }, undefined, !body);
  }

  async editOwnBusiness(expectedAccount: string, patch?: SellerPatch, expectedSeller?: string) {
    const body = patch === undefined ? undefined : sellerProfilePatchBody(patch);
    return this.commerce('product', async (token, user, check) => {
      if (user.id !== expectedAccount) throw new ApiError('cancelled', 'La cuenta cambió. Abre de nuevo tu negocio.');
      const before = await this.activeSeller(token, user, check); check();
      if (!body) return before;
      if (before.sellerId !== expectedSeller) throw new ApiError('http', 'El negocio cambió. Vuelve a consultarlo.', 403);
      const matches = (value: SellerActiveResponse) => value.sellerId === before.sellerId &&
        (['storeName', 'description', 'phone'] as const).every((field) => body[field] === undefined || value[field] === body[field]);
      return this.checkedProfileWrite(async (acknowledge) => {
        const response = await sellerService.updateMe(token, body); acknowledge(); check();
        const accepted = sellerActiveResponse(response.data);
        const latest = await this.activeSeller(token, user, check); check();
        if (!matches(accepted) || !matches(latest)) throw new ApiError('invalid_response', 'No se confirmaron todos los cambios del negocio.');
        return latest;
      }, check);
    }, undefined, !body);
  }

  private async checkedProfileWrite<T>(operation: (acknowledge: () => void) => Promise<T>, check: () => void) {
    let acknowledged = false;
    try { return await operation(() => { acknowledged = true; }); }
    catch (error) {
      check();
      if (error instanceof ApiError && (error.status === 401 || (!acknowledged && this.definitiveOrderRejection(error)))) throw error;
      const failure = new ApiError('invalid_response', 'No pudimos confirmar los cambios. Consulta los datos antes de volver a guardar.');
      failure.outcomeUncertain = true;
      throw failure;
    }
  }

  async createProduct(input: CreateProductRequest) {
    // Validate before taking the mutation path; actual category membership comes from AWS.
    const body = createProductBody(input, [input.categoryId]);
    return this.commerce('product', async (token, user, check, dispatch) => {
      const seller = await this.activeSeller(token, user, check);
      const categories = await categoryService.getAll(); check();
      createProductBody(body, categories.map((item) => item.id));
      if (body.mediaAssetId) {
        const asset = await mediaPr33Client.status(token, body.mediaAssetId); check();
        if (asset.status !== 'Approved') throw new ApiError('validation', 'La fotografía no está aprobada.');
      }
      dispatch();
      const product = await productService.create(token, body, categories.map((item) => item.id)); check();
      if (product.sellerId !== seller.sellerId) throw new ApiError('invalid_response', 'El producto devuelto no pertenece al negocio autenticado.');
      this.productOwners.set(product.id, product.sellerId);
      if (body.mediaAssetId) this.mediaAttempt = undefined;
      return product;
    }, `product:${JSON.stringify(body)}`);
  }

  async ownProduct(id: string, patch?: ProductPatch) {
    const body = patch ? productPatchBody(patch) : undefined;
    return this.commerce('product', async (token, user, check, dispatch) => {
      const seller = await this.activeSeller(token, user, check);
      const product = await productService.getById(id, 'seller-editor'); check();
      if (product.sellerId !== seller.sellerId) throw new ApiError('http', 'Este producto no pertenece a tu negocio.', 403);
      this.productOwners.set(product.id, product.sellerId);
      if (!body) return product;
      if (body.mediaAssetId) {
        const asset = await mediaPr33Client.status(token, body.mediaAssetId); check();
        if (asset.status !== 'Approved') throw new ApiError('validation', 'La fotografía no está aprobada.');
      }
      dispatch();
      const updated = await productService.update(token, id, body); check();
      if (updated.sellerId !== seller.sellerId) throw new ApiError('invalid_response', 'El producto devuelto no pertenece al negocio autenticado.');
      if ('mediaAssetId' in body) this.mediaAttempt = undefined;
      return updated;
    });
  }

  /** Public catalogue is only a partial view of the seller inventory, never a private listing. */
  async visibleSellerProducts() {
    return this.commerce('product', async (token, user, check) => {
      const seller = await this.activeSeller(token, user, check);
      const products: ProductResponse[] = [];
      const ids = new Set<string>();
      let total: number | undefined;
      for (let page = 1; page <= 100; page++) {
        const result = await productService.getPage({ page, pageSize: MAX_PRODUCT_PAGE_SIZE }, 'seller-products'); check();
        if (total !== undefined && total !== result.totalCount) throw new ApiError('invalid_response', 'El catálogo cambió durante la consulta. Actualiza e intenta de nuevo.');
        total = result.totalCount;
        for (const item of result.items) {
          if (ids.has(item.id)) throw new ApiError('invalid_response', 'El catálogo cambió durante la consulta. Actualiza e intenta de nuevo.');
          ids.add(item.id);
          if (item.sellerId === seller.sellerId) products.push(item);
        }
        if (ids.size === total) return products;
        if (ids.size > total || !result.items.length) break;
      }
      throw new ApiError('invalid_response', 'No se pudo consultar todo el catálogo público. Intenta de nuevo.');
    });
  }

  async productPhotoOperation(operation: 'upload' | 'confirm' | 'status', photo?: LocalProductPhoto) {
    requireRealProductMedia(); // Closed before ANY session/API request until deployment is authorized.
    return this.commerce('product', async (token, user, check) => {
      await this.activeSeller(token, user, check);
      if (operation === 'upload') {
        // UI upload is explicit; a completed PUT may be replaced by a newly selected photo.
        // An unknown PUT result is never cleared just to resend it.
        if (!photo || (this.mediaAttempt?.generation === this.generation && !this.mediaAttempt.mediaAssetId)) throw new ApiError('validation', 'Selecciona una fotografía nueva o verifica el intento anterior.');
        const attempt = { generation: this.generation, mediaAssetId: undefined as string | undefined };
        this.mediaAttempt = attempt;
        attempt.mediaAssetId = await mediaPr33Client.upload(token, photo, check); check();
        return { mediaAssetId: attempt.mediaAssetId, status: 'PendingUpload' as const };
      }
      const attempt = this.mediaAttempt;
      if (attempt?.generation !== this.generation || !attempt.mediaAssetId) throw new ApiError('validation', 'No hay una subida confirmable en esta sesión.');
      const result = operation === 'confirm' ? await mediaPr33Client.confirm(token, attempt.mediaAssetId) : await mediaPr33Client.status(token, attempt.mediaAssetId);
      check(); return result;
    });
  }

  async updateProductStatus(id: string, input: ProductAvailabilityRequest) {
    const body = productAvailabilityBody(input);
    return this.commerce('product', async (token, user, check, dispatch) => {
      const seller = await this.activeSeller(token, user, check);
      // Paused products may no longer be public. Only ownership from validated responses in THIS session is cached.
      let owner = this.productOwners.get(id);
      if (!owner) { const product = await productService.getById(id); check(); owner = product.sellerId; }
      if (owner !== seller.sellerId) throw new ApiError('http', 'Este producto no pertenece a tu negocio.', 403);
      dispatch();
      const updated = await productService.updateStatus(token, id, body); check();
      if (updated.sellerId !== seller.sellerId) throw new ApiError('invalid_response', 'El producto devuelto no pertenece al negocio autenticado.');
      this.productOwners.set(updated.id, updated.sellerId);
      return updated;
    });
  }

  async createOrder(input: CreateOrderRequest, preparationId: string) {
    const body = createOrderBody(input);
    return this.commerce('order', async (token, user, check, dispatch) => {
      if (await this.deps.journal.read(user.id)) throw this.pendingOrder();
      check();
      const product = await productService.getById(body.productId); check();
      if (!product.isAvailable || product.status !== 'Active' || body.quantity > product.stock) throw new ApiError('validation', 'El producto no está disponible en la cantidad solicitada.');
      const key = this.newIntentKey();
      if (!await this.deps.journal.reserve(user.id, { key, kind: 'purchase' })) throw this.pendingOrder();
      dispatch();
      let order: OrderPr27;
      try { order = await orderService.create(token, body, key); }
      catch (error) {
        if (this.definitiveOrderRejection(error)) await this.deps.journal.resolve(user.id, key);
        throw error;
      }
      check();
      if (order.buyerId !== user.id || order.sellerId !== product.sellerId) throw new ApiError('invalid_response', 'El pedido no corresponde a la identidad o al producto seleccionado.');
      await this.deps.journal.resolve(user.id, key); check();
      this.confirmedOrders.clear(); // Only the most recent purchase is expected on the newest page.
      this.confirmedOrders.add(order.orderId);
      return order;
    }, `order:${preparationId}`);
  }

  private newIntentKey() {
    const key = Crypto.randomUUID();
    if (typeof key !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(key)) throw new ApiError('configuration', 'No se pudo preparar la operación del pedido.');
    return key;
  }

  private pendingOrder() {
    const error = new ApiError('validation', 'Hay un pedido sin confirmar. Consulta tus pedidos y verifica el resultado con soporte antes de volver a enviar.');
    error.code = 'ORDER_OUTCOME_UNCERTAIN';
    return error;
  }

  private definitiveOrderRejection(error: unknown) {
    return error instanceof ApiError && error.kind === 'http' && [400, 403, 404, 409, 422, 429].includes(error.status ?? 0);
  }

  async listBuyerOrders(page: number) {
    return this.commerce('order', async (token, user, check) => {
      const result = await orderService.mine(token, page); check();
      if (result.items.some((item) => item.role !== 'buyer' || item.buyerId !== user.id)) throw new ApiError('invalid_response', 'El historial no corresponde a la sesión.');
      const items = result.items.filter((item, index, all) => all.findIndex((other) => other.orderId === item.orderId) === index);
      if (page === 1 && this.confirmedOrders.size) {
        const ids = new Set(items.map((item) => item.orderId));
        const missingConfirmed = [...this.confirmedOrders].filter((id) => !ids.has(id)).length;
        if (missingConfirmed) orderDiagnostic('buyer-list', undefined, { page, pageSize: result.pageSize, received: items.length, totalCount: result.totalCount, missingConfirmed });
      }
      return { ...result, items };
    }, undefined, true);
  }

  async buyerOrder(orderId: string) {
    return this.commerce('order', async (token, user, check) => {
      const intent = await this.deps.journal.read(user.id, orderId); check();
      const result = await orderService.detail(token, orderId); check();
      if (result.buyerId !== user.id) throw new ApiError('invalid_response', 'El pedido no corresponde a la sesión.');
      await this.reconcileTransition(user.id, orderId, intent, result); check();
      return result;
    }, undefined, true);
  }

  async listSellerOrders(page: number, status?: OrderStatus) {
    return this.commerce('order', async (token, user, check) => {
      const seller = await this.activeSeller(token, user, check);
      const result = await (status === undefined ? orderService.sellerMine(token, page) : orderService.sellerMine(token, page, 20, status)); check();
      if (result.items.some((item) => item.role !== 'seller' || item.sellerId !== seller.sellerId)) throw new ApiError('invalid_response', 'Los pedidos no corresponden a tu negocio.');
      return { ...result, items: result.items.filter((item, index, all) => all.findIndex((other) => other.orderId === item.orderId) === index) };
    }, undefined, true);
  }

  private resetOrderSession() {
    this.confirmedOrders.clear(); this.scannedCredentials.clear(); this.qrIssues.clear();
  }

  private async participantOrder(token: string, user: User, check: () => void, id: string, seller: boolean) {
    const owner = seller ? (await this.activeSeller(token, user, check)).sellerId : user.id;
    check();
    const order = await orderService.detail(token, id, seller ? 'seller-order-detail' : 'buyer-order-detail'); check();
    if ((seller ? order.sellerId : order.buyerId) !== owner) throw new ApiError('http', 'No tienes acceso a este pedido.', 403);
    return order;
  }
  async sellerOrder(id: string) {
    return this.commerce('order', async (token, user, check) => {
      const intent = await this.deps.journal.read(user.id, id); check();
      const order = await this.participantOrder(token, user, check, id, true);
      await this.reconcileTransition(user.id, id, intent, order); check(); return order;
    }, undefined, true);
  }

  private async reconcileTransition(account: string, id: string, intent: OrderIntent | null, result: OrderPr27) {
    if (intent?.kind === 'transition' && result.orderId === id && result.status === intent.target && result.version > intent.version) {
      await this.deps.journal.resolve(account, intent.key, id);
    }
  }
  async issueDeliveryToken(id: string) {
    return this.commerce('order', async (token, user, check) => {
      const order = await this.participantOrder(token, user, check, id, false);
      if (order.status !== 'Ready') throw new ApiError('validation', 'El código de entrega estará disponible cuando el pedido esté listo.');
      const now = Date.now(), previous = this.qrIssues.get(id);
      const window = previous && now - previous.started < 300000 ? previous : { started: now, count: 0, last: -Infinity };
      if (window.count >= 3 || now - window.last < 30000) throw new ApiError('validation', 'Espera un momento antes de solicitar otro código de entrega.');
      window.count++; window.last = now; this.qrIssues.set(id, window);
      const credential = await orderService.deliveryToken(token, id); check();
      return credential;
    });
  }

  private async mutateOrder(id: string, seller: boolean, target: OrderPr27['status'], run: (token: string, order: OrderPr27) => Promise<{ version: number }>) {
    return this.commerce('order', async (token, user, check) => {
      if (await this.deps.journal.read(user.id, id)) {
        const failure = new ApiError('validation', 'El cambio anterior sigue sin confirmar. Actualiza el pedido o consulta a soporte antes de volver a intentar.');
        failure.outcomeUncertain = true; throw failure;
      }
      check();
      const before = await this.participantOrder(token, user, check, id, seller);
      if (target === 'CancelledByBuyer' ? before.status !== 'Pending' : target === 'Delivered' ? before.status !== 'Ready' : !sellerOrderTransitions[before.status]?.includes(target as SellerOrderTarget)) {
        const failure = new ApiError('validation', 'Esta acción ya no está disponible. El estado del pedido cambió.');
        failure.code = 'ORDER_STATE_CONFLICT'; throw failure;
      }
      let writeAccepted = false;
      const intent: OrderIntent = { key: this.newIntentKey(), kind: 'transition', version: before.version, target };
      if (!await this.deps.journal.reserve(user.id, intent, id)) throw this.pendingOrder();
      check();
      try {
        const written = await run(token, before); check(); writeAccepted = true;
        const after = await this.participantOrder(token, user, check, id, seller);
        if (written.version <= before.version || after.version < written.version || after.version <= before.version || after.status !== target) {
          const failure = new ApiError('invalid_response', 'No pudimos verificar el cambio. Actualiza el pedido.');
          orderDiagnostic(target === 'Delivered' ? 'delivery-confirmation' : seller ? 'status' : 'cancel', failure, undefined, { phase: 'readback-mismatch', transition: target, orderVersion: before.version });
          throw failure;
        }
        await this.deps.journal.resolve(user.id, intent.key, id); check();
        return after;
      } catch (cause) {
        check();
        if (cause instanceof ApiError && cause.status === 401) throw cause;
        if (writeAccepted || !this.definitiveOrderRejection(cause)) {
          const failure = new ApiError('invalid_response', 'No pudimos confirmar el resultado. Actualiza el pedido antes de continuar.'); failure.outcomeUncertain = true; throw failure;
        }
        await this.deps.journal.resolve(user.id, intent.key, id);
        throw cause;
      }
    });
  }
  cancelBuyerOrder(id: string) { return this.mutateOrder(id, false, 'CancelledByBuyer', (token) => orderService.cancel(token, id)); }
  async changeSellerOrder(id: string, target: SellerOrderTarget) {
    let attempted = false;
    try {
      return await this.mutateOrder(id, true, target, (token, order) => {
        attempted = true;
        return orderService.updateStatus(token, id, target, order.version);
      });
    } catch (cause) {
      if (!attempted) orderDiagnostic('status', cause, undefined, { phase: 'blocked', transition: target });
      throw cause;
    }
  }
  async confirmOrderDelivery(id: string, credential: string) {
    if (!validDeliveryToken(credential)) throw new ApiError('validation', 'Este código QR no es válido.');
    const generation = this.generation;
    const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, credential);
    this.checkCurrent(generation);
    const key = `${id}:${hash}`;
    if (this.scannedCredentials.has(key)) throw new ApiError('validation', 'Este código ya se intentó. Actualiza el pedido y solicita un código nuevo si aún no fue entregado.');
    return this.mutateOrder(id, true, 'Delivered', (token) => {
      this.scannedCredentials.add(key);
      return orderService.confirmDelivery(token, id, credential);
    });
  }

  sellerSubmissionState(): SellerSubmissionState { return { received: this.sellerSubmitted, uncertain: this.sellerOutcomeUnknown }; }

  /** Coalesce the complete lookup (including identity checks), not just its first HTTP request. */
  async sellerOperation(input?: SellerActivationRequest): Promise<SellerSessionResult> {
    this.assertNoDeletion();
    this.deps.assertSecureTransport();
    if (!this.token) throw new ApiError('unauthenticated', 'Inicia sesión para administrar tu solicitud de vendedor.');
    if (!input && this.sellerLookup?.generation === this.generation) return this.sellerLookup.promise;
    if (this.sellerBusy) throw new ApiError('validation', 'Ya hay una operación de vendedor en curso.');
    if (input && this.sellerLookup?.generation === this.generation) throw new ApiError('validation', 'Espera la consulta de tu negocio antes de enviar el alta.');
    if (input && this.sellerSubmitted) throw new ApiError('validation', 'La solicitud ya fue recibida en esta sesión. Consulta con backend antes de repetirla.');
    if (input && this.sellerOutcomeUnknown) throw new ApiError('validation', 'El resultado anterior es incierto. Confirma su persistencia con backend antes de repetir.');
    const body = input ? activationBody(input) : undefined;
    if (body) return this.performSellerOperation(body);
    const promise = this.performSellerOperation();
    this.sellerLookup = { generation: this.generation, promise };
    const releaseLookup = () => { if (this.sellerLookup?.promise === promise) this.sellerLookup = undefined; };
    // Handle both outcomes of the cleanup branch while returning the ORIGINAL promise to its caller.
    void promise.then(releaseLookup, releaseLookup);
    return promise;
  }

  /** No token leaves this coordinator. Seller role requires validated /me, never the business DTO alone. */
  private async performSellerOperation(body?: SellerActivationRequest): Promise<SellerSessionResult> {
    const generation = this.generation;
    const token = this.token;
    if (!token) throw new ApiError('unauthenticated', 'Inicia sesión para consultar tu negocio.');
    if (body) this.sellerBusy = true;
    let profileChecked = false;
    try {
      let accepted: SellerActiveResponse | undefined;
      let status = 200;
      if (body) {
        const response = await sellerService.requestActivation(token, body);
        this.checkCurrent(generation);
        this.sellerSubmitted = true;
        accepted = response.data; status = response.status;
      }
      profileChecked = true;
      const lookup = await sellerService.lookupMe(token);
      this.checkCurrent(generation);
      if (lookup.kind === 'missing') {
        if (body) throw new ApiError('invalid_response', 'Alta recibida; todavía no se pudo confirmar el perfil. Reconsulta sin repetir el alta.');
        return { kind: 'missing', status: 404, roleSynced: false };
      }
      if (accepted && accepted.sellerId !== lookup.seller.sellerId) throw new ApiError('invalid_response', 'El perfil consultado no coincide con el negocio creado.');
      return await this.confirmedSellerResult(lookup.seller, status, token, generation);
    } catch (error) {
      this.checkCurrent(generation);
      if (error instanceof ApiError && error.status === 401) {
        await this.invalidateUnauthorized(generation, error); throw error;
      }
      const uncertainActivation = body && (!(error instanceof ApiError) || ['network', 'timeout', 'invalid_response'].includes(error.kind) || (error.status ?? 0) >= 500);
      if (uncertainActivation) {
        this.sellerOutcomeUnknown = true;
        if (!profileChecked) {
          // POST may have persisted or its DTO may have failed. Reconcile once with GET, NEVER retry POST.
          try {
            const lookup = await sellerService.lookupMe(token);
            this.checkCurrent(generation);
            if (lookup.kind === 'active') {
              this.sellerSubmitted = true;
              const confirmed = await this.confirmedSellerResult(lookup.seller, lookup.status, token, generation);
              return { ...confirmed, reconciled: true };
            }
          } catch (verificationError) {
            this.checkCurrent(generation);
            if (verificationError instanceof ApiError && verificationError.status === 401) {
              await this.invalidateUnauthorized(generation, verificationError);
              throw verificationError;
            }
            // Preserve the POST failure and the uncertain marker when the read cannot verify persistence.
          }
        }
      }
      throw error;
    } finally { if (body) this.sellerBusy = false; }
  }

  private async confirmedSellerResult(seller: SellerActiveResponse, status: number, token: string, generation: number): Promise<Extract<SellerSessionResult, { kind: 'active' }>> {
    let user: User | undefined;
    try {
      user = await this.validatedUser(token, requireSessionContract(this.deps.contract), generation);
      this.checkCurrent(generation);
    } catch (error) {
      this.checkCurrent(generation);
      if (error instanceof ApiError && error.status === 401) throw error;
      // A confirmed seller profile alone is insufficient to grant Seller privileges.
    }
    return { kind: 'active', status, seller, roleSynced: user?.role === 'seller', user };
  }
}

export function createAuthSession(): AuthSession {
  return new AuthSession({
    storage: sessionStorage,
    journal: orderJournal,
    auth: authService,
    users: userService,
    contract: sessionContract,
    assertSecureTransport: () => httpClient.assertSecureTransport(),
    deletion: { store: deletionStore, origin: getApiBaseUrl, ...createAccountDeletionService() },
  });
}
