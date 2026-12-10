// @refresh reset
// Recreate the class coordinator on module refresh; JWT restoration still follows the existing flow.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ApiError, errorMessage, sessionReplacedMessage, type ApiErrorKind, type RejectedTextField } from '@/services/api/errors';
import { createAuthSession, type SellerSessionResult, type SellerSubmissionState } from '@/services/authSession';
import type { SellerActivationRequest, SellerActiveResponse, SellerPatch, UserPatch, CreateProductRequest, ProductResponse, ProductPatch, ApiPage, ProductAvailabilityRequest } from '@/types/api';
import type { DeliveryCredential, OrderPr27, OrderStatus, OrderSummaryPr27, SellerOrderTarget } from '@/services/api/orderContractsPr27';
import { orderNotes } from '@/services/api/orderService';
import { reviewFailure, type CreatedReview, type ReviewInput, type ReviewPage } from '@/services/api/reviewService';
import type { InboxNotice, InboxPage } from '@/services/api/notificationService';
import type { DescriptionInput, DescriptionSuggestion } from '@/services/api/productDescriptionService';
import type { User, UserRole } from '@/types/models';
import type { LocalProductPhoto } from '@/services/productPhoto';
import type { ProductPhotoScope } from '@/services/api/mediaPr33Client';
import type { Pr33MediaStatus } from '@/services/api/mediaPr33Simulation';
import type { DeletionView } from '@/services/accountDeletion';
import type { PushStatus } from '@/services/push/devicePushRegistration';

type AuthResult = { success: boolean; error?: string; warning?: string };
type SessionStatus = 'restoring' | 'anonymous' | 'authenticated' | 'blocked';
export type SellerOperationResult = ({ success: true; received: boolean; uncertain: boolean } & SellerSessionResult) |
  { success: false; error: string; status?: number; code?: string; rejectedFields?: readonly RejectedTextField[]; received?: boolean; uncertain?: boolean };
export type CommerceResult<T> = { success: true; data: T } | { success: false; error: string; reason?: 'uncertain' | 'confirmed' | 'conflict'; status?: number; code?: string; retryAfterMs?: number; kind?: ApiErrorKind; rejectedFields?: readonly RejectedTextField[] };
export interface OrderPreparation { product: ProductResponse; quantity: number; key: string; notes: string }

interface AuthContextValue {
  ownReviews: (page: number, signal: AbortSignal) => Promise<CommerceResult<ReviewPage>>;
  publishReview: (orderId: string, input: ReviewInput, signal: AbortSignal) => Promise<CommerceResult<CreatedReview> & { reviewIssue?: ReturnType<typeof reviewFailure> }>;
  user: User | null;
  role: UserRole | null;
  status: SessionStatus;
  sessionError?: string;
  invalidationRevision: number;
  logoutRetryRequired: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (fullName: string, email: string, password: string) => Promise<AuthResult>;
  restoreSession: () => Promise<void>;
  refreshProfile: () => Promise<AuthResult>;
  updateProfile: (patch: UserPatch) => Promise<AuthResult>;
  editOwnProfile: (account: string, patch?: UserPatch) => Promise<CommerceResult<User>>;
  editOwnBusiness: (account: string, patch?: SellerPatch, seller?: string) => Promise<CommerceResult<SellerActiveResponse>>;
  businessRevision: number;
  deletionView: DeletionView;
  deletionRestricted: boolean;
  deletionEnabled: boolean;
  deletionTrackingAvailable: boolean;
  leaveDeletionTracking: () => void;
  orderPushStatus: PushStatus;
  enableOrderPush: () => Promise<PushStatus>;
  syncOrderPushToken: (token?: string) => Promise<PushStatus>;
  validatePushOrder: (orderId: string, audience: 'buyer' | 'seller') => Promise<boolean>;
  listNotifications: (page: number, unread?: boolean, signal?: AbortSignal) => Promise<CommerceResult<InboxPage>>;
  notificationUnreadCount: (signal?: AbortSignal) => Promise<CommerceResult<number>>;
  markAllNotificationsRead: () => Promise<CommerceResult<{ updatedCount: number; unreadCount: number } | null>>;
  markNotificationRead: (id: string) => Promise<CommerceResult<InboxNotice | null>>;
  reauthenticateDeletion: (account: string, email: string, password: string) => Promise<'verified'>;
  cancelDeletionReauth: () => void;
  submitDeletion: (account: string) => Promise<void>;
  refreshDeletion: () => Promise<void>;
  dismissDeletionReceipt: () => void;
  logout: () => Promise<AuthResult>;
  requestSellerActivation: (input: SellerActivationRequest) => Promise<SellerOperationResult>;
  consultSeller: () => Promise<SellerOperationResult>;
  sessionProducts: ProductResponse[];
  createProduct: (input: CreateProductRequest, scope?: ProductPhotoScope) => Promise<CommerceResult<ProductResponse>>;
  suggestProductDescription: (input: DescriptionInput, signal: AbortSignal) => Promise<CommerceResult<DescriptionSuggestion>>;
  consultProduct: (id: string, patch?: ProductPatch, scope?: ProductPhotoScope) => Promise<CommerceResult<ProductResponse>>;
  visibleSellerProducts: () => Promise<CommerceResult<ProductResponse[]>>;
  productPhotoSessionRevision: number;
  productPhotoOperation: (operation: 'upload' | 'confirm' | 'status', scope: ProductPhotoScope, photo?: LocalProductPhoto, onUploadStart?: () => void, signal?: AbortSignal) => Promise<CommerceResult<{ mediaAssetId: string; status: Pr33MediaStatus }>>;
  updateProductStatus: (id: string, input: ProductAvailabilityRequest) => Promise<CommerceResult<ProductResponse>>;
  orderPreparation: OrderPreparation | null;
  lastOrder: OrderPr27 | null;
  prepareOrder: (product: ProductResponse, quantity: number) => AuthResult;
  updateOrderNotes: (notes: string) => AuthResult;
  submitOrder: () => Promise<CommerceResult<OrderPr27>>;
  listBuyerOrders: (page: number) => Promise<CommerceResult<ApiPage<OrderSummaryPr27>>>;
  buyerOrder: (orderId: string) => Promise<CommerceResult<OrderPr27>>;
  orderRevision: number;
  listSellerOrders: (page: number, status?: OrderStatus) => Promise<CommerceResult<ApiPage<OrderSummaryPr27>>>;
  sellerOrder: (id: string) => Promise<CommerceResult<OrderPr27>>;
  cancelBuyerOrder: (id: string) => Promise<CommerceResult<OrderPr27>>;
  changeSellerOrder: (id: string, status: SellerOrderTarget) => Promise<CommerceResult<OrderPr27>>;
  issueDeliveryToken: (id: string) => Promise<CommerceResult<DeliveryCredential>>;
  confirmOrderDelivery: (id: string, token: string) => Promise<CommerceResult<OrderPr27>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
type SellerSessionPort = Pick<ReturnType<typeof createAuthSession>, 'sellerOperation' | 'sellerSubmissionState'>;
const sellerSessionReloadMessage = 'El módulo vendedor está desactualizado o es incompatible. Recarga completamente la app para restaurar la sesión y vuelve a validar.';

/** Fast Refresh can retain an instance created before a mandatory class method was introduced. */
function requireSellerSession(session: unknown): asserts session is SellerSessionPort {
  if (typeof session !== 'object' || !session) throw new ApiError('configuration', sellerSessionReloadMessage);
  const candidate = session as Record<string, unknown>;
  if (typeof candidate.sellerOperation !== 'function' || typeof candidate.sellerSubmissionState !== 'function') {
    throw new ApiError('configuration', sellerSessionReloadMessage);
  }
}
function readSellerSubmissionState(session: unknown): SellerSubmissionState {
  requireSellerSession(session);
  let value: unknown;
  try { value = session.sellerSubmissionState(); }
  catch { throw new ApiError('configuration', sellerSessionReloadMessage); }
  if (typeof value !== 'object' || !value) throw new ApiError('configuration', sellerSessionReloadMessage);
  const state = value as Record<string, unknown>;
  if (typeof state.received !== 'boolean' || typeof state.uncertain !== 'boolean') throw new ApiError('configuration', sellerSessionReloadMessage);
  // Only boolean metadata leaves the coordinator; never spread arbitrary runtime fields.
  return { received: state.received, uncertain: state.uncertain };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session] = useState(createAuthSession);
  const [deletionView, setDeletionView] = useState<DeletionView>({ kind: 'idle' });
  const deletionRestricted = !['idle', 'conflict', 'Completed'].includes(deletionView.kind);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<SessionStatus>('restoring');
  const [sessionError, setSessionError] = useState<string>();
  const [invalidationRevision, setInvalidationRevision] = useState(0);
  const [logoutRetryRequired, setLogoutRetryRequired] = useState(false);
  const [orderPushStatus, setOrderPushStatus] = useState<PushStatus>('unsupported');
  const revision = useRef(0);
  const loginSubmitting = useRef(false);
  const [sessionProducts, setSessionProducts] = useState<ProductResponse[]>([]);
  const [orderPreparation, setOrderPreparation] = useState<OrderPreparation | null>(null);
  const [lastOrder, setLastOrder] = useState<OrderPr27 | null>(null);
  const [orderRevision, setOrderRevision] = useState(0);
  const [businessRevision, setBusinessRevision] = useState(0);
  const preparationRef = useRef<OrderPreparation | null>(null);
  const preparationSequence = useRef(0);
  const orderSubmitting = useRef(false);
  const resetCommerce = useCallback(() => {
    setSessionProducts([]); setOrderPreparation(null); preparationRef.current = null; setLastOrder(null);
  }, []);

  const restoreSession = useCallback(async () => {
    const current = ++revision.current;
    resetCommerce();
    setUser(null);
    setStatus('restoring');
    setSessionError(undefined);
    try {
      const restored = await session.restore();
      if (current !== revision.current) return;
      setUser(restored);
      setStatus(restored ? 'authenticated' : 'anonymous');
    } catch (error) {
      if (current !== revision.current) return;
      setStatus('blocked');
      setSessionError(errorMessage(error));
    }
  }, [session, resetCommerce]);

  useEffect(() => {
    const revisionCounter = revision;
    const current = ++revisionCounter.current;
    const unsubscribe = session.subscribeInvalidation?.((reason) => {
      ++revisionCounter.current;
      resetCommerce(); setUser(null); setStatus('blocked'); setOrderPushStatus('unsupported');
      setInvalidationRevision((value) => value + 1);
      setSessionError(reason === 'replaced' ? sessionReplacedMessage : 'Tu sesión dejó de ser válida. Inicia sesión nuevamente.');
    });
    const unsubscribeDeletion = session.deletion?.subscribe((view) => {
      setDeletionView(view);
      if (view.kind === 'Completed') {
        ++revisionCounter.current; resetCommerce(); setUser(null); setStatus('anonymous'); setSessionError(undefined);
      }
    });
    let previousAppState = AppState.currentState;
    const lifecycle = AppState.addEventListener('change', (next) => {
      const resumed = next === 'active' && (previousAppState === 'background' || previousAppState === 'inactive');
      previousAppState = next;
      if (resumed && typeof session.revalidateOnForeground === 'function') void session.revalidateOnForeground().catch(() => undefined);
    });
    let mounted = true;
    let cancelPending: (() => void) | undefined;
    const initialize = async () => {
      if (typeof session.restore !== 'function' || typeof session.cancelPendingOperations !== 'function') {
        throw new ApiError('configuration', sellerSessionReloadMessage);
      }
      cancelPending = session.cancelPendingOperations.bind(session);
      return session.restore();
    };
    void initialize().then((restored) => {
      if (!mounted || current !== revision.current) return;
      setUser(restored);
      setStatus(restored ? 'authenticated' : 'anonymous');
    }).catch((error: unknown) => {
      if (!mounted || current !== revision.current) return;
      setStatus('blocked');
      setSessionError(errorMessage(error));
    });
    return () => {
      mounted = false; ++revisionCounter.current;
      unsubscribe?.();
      unsubscribeDeletion?.();
      lifecycle.remove();
      // No session work started if initialization rejected its mandatory lifecycle contract.
      if (cancelPending !== undefined) cancelPending();
    };
  }, [session, resetCommerce]);

  const syncOrderPushToken = useCallback(async (nativeToken?: string): Promise<PushStatus> => {
    if (status !== 'authenticated' || !user) return 'unsupported';
    const current = revision.current;
    const result = await session.syncOrderPush(false, nativeToken);
    if (current !== revision.current) return 'unsupported';
    setOrderPushStatus(result);
    return result;
  }, [session, status, user]);
  const enableOrderPush = useCallback(async (): Promise<PushStatus> => {
    if (status !== 'authenticated' || !user) return 'unsupported';
    const current = revision.current;
    const result = await session.syncOrderPush(true);
    if (current !== revision.current) return 'unsupported';
    setOrderPushStatus(result);
    return result;
  }, [session, status, user]);
  useEffect(() => {
    if (status !== 'authenticated' || !user || typeof session.syncOrderPush !== 'function') return;
    void syncOrderPushToken();
    let previous = AppState.currentState;
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active' && (previous === 'background' || previous === 'inactive')) void syncOrderPushToken();
      previous = next;
    });
    return () => listener.remove();
  }, [session, status, user, syncOrderPushToken]);

  const login = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (session.deletion?.busy) return { success: false, error: 'Espera a que termine la operación de cierre.' };
    if (loginSubmitting.current) return { success: false, error: 'Ya hay un intento de inicio de sesión.' };
    loginSubmitting.current = true;
    const current = ++revision.current;
    resetCommerce();
    setUser(null);
    setStatus('anonymous');
    setSessionError(undefined);
    try {
      const loggedIn = await session.login(email, password);
      if (current !== revision.current) return { success: false };
      setUser(loggedIn);
      setLogoutRetryRequired(false);
      setStatus('authenticated');
      return { success: true };
    } catch (error) {
      if (current === revision.current) {
        setStatus('blocked');
        setSessionError(errorMessage(error));
      }
      return { success: false, error: errorMessage(error) };
    } finally { loginSubmitting.current = false; }
  }, [session, resetCommerce]);

  const register = useCallback(async (fullName: string, email: string, password: string): Promise<AuthResult> => {
    try {
      await session.register(fullName, email, password);
      return { success: true };
    } catch (error) {
      return { success: false, error: errorMessage(error) };
    }
  }, [session]);

  const loadProfile = useCallback(async (patch?: UserPatch): Promise<AuthResult> => {
    const current = ++revision.current;
    setUser(null);
    setStatus('restoring');
    setSessionError(undefined);
    try {
      const updated = await session.refreshProfile(patch);
      if (current !== revision.current) return { success: false };
      setUser(updated);
      setStatus('authenticated');
      return { success: true };
    } catch (error) {
      if (current === revision.current) {
        if (error instanceof ApiError && error.status === 401) resetCommerce();
        setUser(null);
        setStatus('blocked');
        setSessionError(errorMessage(error));
      }
      return { success: false, error: errorMessage(error) };
    }
  }, [session, resetCommerce]);

  const logout = useCallback(async (): Promise<AuthResult> => {
    if (session.deletion?.restricted || session.deletion?.busy) return { success: false, error: 'Primero revisa el cierre de cuenta.' };
    const current = ++revision.current;
    resetCommerce();
    setUser(null);
    setStatus('anonymous');
    setSessionError(undefined);
    setOrderPushStatus('unsupported');
    try {
      const result = await session.logout();
      if (current !== revision.current) return { success: false, error: 'La operación de sesión fue cancelada.' };
      setLogoutRetryRequired(false);
      if (result?.revocationPending) return { success: true, warning: 'Cerraste la sesión en este teléfono. La desvinculación de notificaciones o el cierre en el servidor siguen pendientes.' };
      return { success: true };
    } catch (error) {
      if (current === revision.current) {
        setStatus('blocked');
        setSessionError(errorMessage(error));
        setLogoutRetryRequired(true);
      }
      return { success: false, error: errorMessage(error) };
    }
  }, [session, resetCommerce]);

  const refreshProfile = useCallback(() => loadProfile(), [loadProfile]);
  const runSeller = useCallback(async (input?: SellerActivationRequest): Promise<SellerOperationResult> => {
    const current = revision.current;
    if (status !== 'authenticated') return { success: false, error: 'Se requiere una sesión validada.' };
    let submission: SellerSubmissionState = { received: false, uncertain: false };
    let contractChecked = false;
    let operationStarted = false;
    try {
      submission = readSellerSubmissionState(session);
      contractChecked = true;
      operationStarted = true;
      const response = await session.sellerOperation(input);
      if (current !== revision.current) return { success: false, error: 'La operación de sesión fue cancelada.' };
      submission = readSellerSubmissionState(session);
      if (!response || (response.kind !== 'missing' && response.kind !== 'active') || typeof response.roleSynced !== 'boolean') {
        throw new ApiError('configuration', sellerSessionReloadMessage);
      }
      if (response.user) setUser(response.user);
      return { success: true, ...response, ...submission };
    } catch (error) {
      if (current !== revision.current) return { success: false, error: 'La operación de sesión fue cancelada.' };
      if (error instanceof ApiError && error.status === 401) {
        ++revision.current; resetCommerce(); setUser(null); setStatus('blocked'); setSessionError(errorMessage(error));
      }
      if (contractChecked) {
        try { submission = readSellerSubmissionState(session); }
        catch {
          // Never throw from the error handler or declare an attempted activation safe to repeat.
          submission = { ...submission, uncertain: submission.uncertain || !!(input && operationStarted) };
        }
      }
      if (input && operationStarted && error instanceof ApiError && error.kind === 'configuration') {
        submission = { ...submission, uncertain: true };
      }
      return { success: false, error: errorMessage(error), status: error instanceof ApiError ? error.status : undefined, ...submission,
        ...(error instanceof ApiError && error.code ? { code: error.code } : {}),
        ...(error instanceof ApiError && error.rejectedFields ? { rejectedFields: error.rejectedFields } : {}) };
    }
  }, [session, status, resetCommerce]);
  const requestSellerActivation = useCallback((input: SellerActivationRequest) => runSeller(input), [runSeller]);
  const consultSeller = useCallback(() => runSeller(), [runSeller]);
  const runCommerce = useCallback(async <T,>(operation: () => Promise<T>, review = false): Promise<CommerceResult<T> & { reviewIssue?: ReturnType<typeof reviewFailure> }> => {
    const current = revision.current;
    if (status !== 'authenticated') return { success: false, error: 'Se requiere una sesión validada.' };
    try {
      const data = await operation();
      if (current !== revision.current) return { success: false, error: 'La operación de sesión fue cancelada.' };
      return { success: true, data };
    } catch (error) {
      if (current === revision.current && error instanceof ApiError && error.status === 401 && error.code !== 'S3_UPLOAD_FAILED') {
        ++revision.current; resetCommerce(); setUser(null); setStatus('blocked'); setSessionError(errorMessage(error));
      }
      const reason = error instanceof ApiError && (error.outcomeUncertain || error.code === 'ORDER_OUTCOME_UNCERTAIN' || error.code === 'PRODUCT_OUTCOME_UNCERTAIN') ? 'uncertain' :
        error instanceof ApiError && error.code === 'ORDER_ALREADY_CONFIRMED' ? 'confirmed' :
        error instanceof ApiError && (error.status === 409 || error.code === 'ORDER_STATE_CONFLICT') ? 'conflict' : undefined;
      return { success: false, error: errorMessage(error), ...(reason ? { reason } : {}), ...(review && current === revision.current ? { reviewIssue: reviewFailure(error) } : {}),
        ...(error instanceof ApiError ? { status: error.status, code: error.code, retryAfterMs: error.retryAfterMs, kind: error.kind } : {}),
        ...(error instanceof ApiError && error.rejectedFields ? { rejectedFields: error.rejectedFields } : {}) };
    }
  }, [status, resetCommerce]);
  const editOwnProfile = useCallback(async (account: string, patch?: UserPatch) => {
    const current = revision.current;
    const result = await runCommerce(() => session.editOwnProfile(account, patch));
    if (current !== revision.current) return { success: false as const, error: 'La sesión cambió. Abre nuevamente tu perfil.' };
    if (result.success && patch) setUser(result.data);
    return result;
  }, [runCommerce, session]);
  const updateProfile = useCallback((patch: UserPatch): Promise<AuthResult> => user ? editOwnProfile(user.id, patch) : Promise.resolve({ success: false, error: 'Inicia sesión para editar tu perfil.' }), [editOwnProfile, user]);
  const editOwnBusiness = useCallback(async (account: string, patch?: SellerPatch, seller?: string) => {
    const current = revision.current;
    const result = await runCommerce(() => session.editOwnBusiness(account, patch, seller));
    if (current !== revision.current) return { success: false as const, error: 'La sesión cambió. Abre nuevamente tu negocio.' };
    if (result.success && patch) setBusinessRevision((revision) => revision + 1);
    return result;
  }, [runCommerce, session]);
  const rememberProduct = useCallback((product: ProductResponse) => {
    setSessionProducts((items) => [product, ...items.filter((item) => item.id !== product.id)]);
  }, []);
  const createProduct = useCallback(async (input: CreateProductRequest, scope?: ProductPhotoScope) => {
    const current = revision.current;
    const result = await runCommerce(() => session.createProduct(input, scope));
    if (current !== revision.current) return { success: false as const, error: 'La operación de sesión fue cancelada.' };
    if (result.success) rememberProduct(result.data);
    return result;
  }, [session, runCommerce, rememberProduct]);
  const consultProduct = useCallback(async (id: string, patch?: ProductPatch, scope?: ProductPhotoScope) => {
    const current = revision.current;
    const result = await runCommerce(() => session.ownProduct(id, patch, scope));
    if (current !== revision.current) return { success: false as const, error: 'La operación de sesión fue cancelada.' };
    if (result.success) rememberProduct(result.data);
    return result;
  }, [session, runCommerce, rememberProduct]);
  const visibleSellerProducts = useCallback(() => runCommerce(() => session.visibleSellerProducts()), [runCommerce, session]);
  const productPhotoOperation = useCallback((operation: 'upload' | 'confirm' | 'status', scope: ProductPhotoScope, photo?: LocalProductPhoto, onUploadStart?: () => void, signal?: AbortSignal) => runCommerce(() => session.productPhotoOperation(operation, scope, photo, onUploadStart, signal)), [runCommerce, session]);
  const updateProductStatus = useCallback(async (id: string, input: ProductAvailabilityRequest) => {
    const current = revision.current;
    const result = await runCommerce(() => session.updateProductStatus(id, input));
    if (current !== revision.current) return { success: false as const, error: 'La operación de sesión fue cancelada.' };
    if (result.success) rememberProduct(result.data);
    return result;
  }, [session, runCommerce, rememberProduct]);
  const prepareOrder = useCallback((product: ProductResponse, quantity: number): AuthResult => {
    if (orderSubmitting.current) return { success: false, error: 'Espera el resultado del pedido en curso.' };
    if (status !== 'authenticated' || !user) return { success: false, error: 'Inicia sesión para preparar tu pedido.' };
    if (!product.isAvailable || product.status !== 'Active' || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50 || quantity > product.stock) return { success: false, error: 'Elige una cantidad disponible, hasta 50 unidades.' };
    // One preparation is one product. Reopening the same preparation keeps its duplicate-protection key.
    const previous = preparationRef.current;
    const prepared = previous?.product.id === product.id && previous.quantity === quantity ? { ...previous, product } :
      { product, quantity, key: String(++preparationSequence.current), notes: '' };
    preparationRef.current = prepared; setOrderPreparation(prepared); setLastOrder(null);
    return { success: true };
  }, [status, user]);
  const updateOrderNotes = useCallback((notes: string): AuthResult => {
    if (status !== 'authenticated' || !preparationRef.current) return { success: false, error: 'Prepara un producto en tu sesión antes de añadir notas.' };
    if (orderSubmitting.current) return { success: false, error: 'Espera el resultado del pedido en curso.' };
    try {
      const updated = { ...preparationRef.current, notes: orderNotes(notes) };
      preparationRef.current = updated; setOrderPreparation(updated);
      return { success: true };
    } catch (error) { return { success: false, error: errorMessage(error) }; }
  }, [status]);
  const submitOrder = useCallback(async () => {
    if (orderSubmitting.current) return { success: false as const, error: 'Ya hay un pedido en curso.' };
    const prepared = preparationRef.current;
    if (!prepared) return { success: false as const, error: 'Prepara un producto antes de confirmar.' };
    const current = revision.current;
    orderSubmitting.current = true;
    try {
      const result = await runCommerce(() => session.createOrder({ productId: prepared.product.id, quantity: prepared.quantity,
        ...(prepared.notes ? { notes: prepared.notes } : {}) }, prepared.key));
      if (current !== revision.current) return { success: false as const, error: 'La operación de sesión fue cancelada.' };
      if (result.success) {
        setLastOrder(result.data);
        setOrderRevision((value) => value + 1);
        if (preparationRef.current?.key === prepared.key) { preparationRef.current = null; setOrderPreparation(null); }
      }
      return result;
    } finally { orderSubmitting.current = false; }
  }, [session, runCommerce]);
  const listBuyerOrders = useCallback((page: number) => runCommerce(() => session.listBuyerOrders(page)), [runCommerce, session]);
  const buyerOrder = useCallback((orderId: string) => runCommerce(() => session.buyerOrder(orderId)), [runCommerce, session]);
  const ownReviews = useCallback((page: number, signal: AbortSignal) => runCommerce(() => session.ownReviews(page, signal)), [session, runCommerce]);
  const publishReview = useCallback(async (orderId: string, input: ReviewInput, signal: AbortSignal) => {
    const current = revision.current;
    const result = await runCommerce(() => session.publishReview(orderId, input, signal), true);
    if (current === revision.current && (result.success || result.reviewIssue?.duplicate)) setOrderRevision((value) => value + 1);
    return result;
  }, [session, runCommerce]);
  const listSellerOrders = useCallback((page: number, filter?: OrderStatus) => runCommerce(() => session.listSellerOrders(page, filter)), [runCommerce, session]);
  const sellerOrder = useCallback((id: string) => runCommerce(() => session.sellerOrder(id)), [runCommerce, session]);
  const runOrderMutation = useCallback(async (operation: () => Promise<OrderPr27>) => {
    const result = await runCommerce(operation);
    if (result.success) setOrderRevision((value) => value + 1);
    return result;
  }, [runCommerce]);
  const cancelBuyerOrder = useCallback((id: string) => runOrderMutation(() => session.cancelBuyerOrder(id)), [session, runOrderMutation]);
  const changeSellerOrder = useCallback((id: string, target: SellerOrderTarget) => runOrderMutation(() => session.changeSellerOrder(id, target)), [session, runOrderMutation]);
  const issueDeliveryToken = useCallback((id: string) => runCommerce(() => session.issueDeliveryToken(id)), [session, runCommerce]);
  const confirmOrderDelivery = useCallback((id: string, token: string) => runOrderMutation(() => session.confirmOrderDelivery(id, token)), [session, runOrderMutation]);
  const validatePushOrder = useCallback((orderId: string, audience: 'buyer' | 'seller') => session.validatePushOrder(orderId, audience), [session]);
  const listNotifications = useCallback((page: number, unread?: boolean, signal?: AbortSignal) => runCommerce(() => session.listNotifications(page, unread, signal)), [session, runCommerce]);
  const notificationUnreadCount = useCallback((signal?: AbortSignal) => runCommerce(() => session.notificationUnreadCount(signal)), [session, runCommerce]);
  const markAllNotificationsRead = useCallback(() => runCommerce(() => session.markAllNotificationsRead()), [session, runCommerce]);
  const suggestProductDescription = useCallback((input: DescriptionInput, signal: AbortSignal) => runCommerce(() => session.suggestProductDescription(input, signal)), [session, runCommerce]);
  const markNotificationRead = useCallback((id: string) => runCommerce(() => session.markNotificationRead(id)), [session, runCommerce]);
  const reauthenticateDeletion = useCallback((account: string, email: string, password: string) => session.reauthenticateDeletion(account, email, password), [session]);
  const cancelDeletionReauth = useCallback(() => session.cancelDeletionReauth(), [session]);
  const submitDeletion = useCallback((account: string) => session.submitDeletion(account), [session]);
  const refreshDeletion = useCallback(() => session.refreshDeletion(), [session]);
  const dismissDeletionReceipt = useCallback(() => session.deletion?.dismissReceipt(), [session]);
  const leaveDeletionTracking = useCallback(() => {
    if (session.deletion?.busy) return;
    ++revision.current;
    session.cancelPendingOperations();
    resetCommerce(); setUser(null); setStatus('anonymous'); setSessionError(undefined);
    session.deletion?.leaveTracking();
  }, [session, resetCommerce]);
  const deletionEnabled = status === 'authenticated' && !deletionRestricted && !!user && session.deletion?.canStart(user.id) === true;
  const visibleDeletionView = deletionView.kind === 'conflict' && deletionView.account && deletionView.account !== user?.id
    ? undefined : deletionView;
  const productPhotoSessionRevision = session.productPhotoSessionRevision;
  const value = useMemo<AuthContextValue>(() => ({
    publishReview, ownReviews,
    productPhotoSessionRevision,
    user, role: user?.role ?? null, status, sessionError, invalidationRevision, logoutRetryRequired,
    isAuthenticated: status === 'authenticated' && user !== null && !deletionRestricted,
    deletionView: visibleDeletionView ?? { kind: 'idle' }, deletionRestricted, deletionEnabled,
    deletionTrackingAvailable: session.deletion?.enabled === true, leaveDeletionTracking,
    orderPushStatus, enableOrderPush, syncOrderPushToken, validatePushOrder, listNotifications, markNotificationRead, notificationUnreadCount, markAllNotificationsRead,
    reauthenticateDeletion, cancelDeletionReauth, submitDeletion, refreshDeletion, dismissDeletionReceipt,
    login, register, restoreSession, refreshProfile, updateProfile, editOwnProfile, editOwnBusiness, businessRevision, logout, requestSellerActivation, consultSeller,
    sessionProducts, createProduct, suggestProductDescription, consultProduct, visibleSellerProducts, productPhotoOperation, updateProductStatus, orderPreparation, lastOrder, prepareOrder, updateOrderNotes, submitOrder, listBuyerOrders, buyerOrder,
    orderRevision, listSellerOrders, sellerOrder, cancelBuyerOrder, changeSellerOrder, issueDeliveryToken, confirmOrderDelivery,
  }), [user, status, sessionError, invalidationRevision, logoutRetryRequired, visibleDeletionView, deletionRestricted, deletionEnabled, orderPushStatus, enableOrderPush, syncOrderPushToken, validatePushOrder, listNotifications, markNotificationRead, session, reauthenticateDeletion, cancelDeletionReauth, submitDeletion, refreshDeletion, leaveDeletionTracking, dismissDeletionReceipt, login, register, restoreSession, refreshProfile, updateProfile, editOwnProfile, editOwnBusiness, businessRevision, logout, requestSellerActivation, consultSeller,
    sessionProducts, createProduct, suggestProductDescription, consultProduct, visibleSellerProducts, productPhotoOperation, updateProductStatus, orderPreparation, lastOrder, prepareOrder, updateOrderNotes, submitOrder, listBuyerOrders, buyerOrder,
    orderRevision, listSellerOrders, sellerOrder, cancelBuyerOrder, changeSellerOrder, issueDeliveryToken, confirmOrderDelivery, productPhotoSessionRevision, notificationUnreadCount, markAllNotificationsRead, publishReview, ownReviews]);

  // Las pantallas pueden renderizar errores o explorar como invitado durante restauración.
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
}
