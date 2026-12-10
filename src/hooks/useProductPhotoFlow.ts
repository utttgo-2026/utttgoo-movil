import { useLayoutEffect, useRef, useState } from 'react';
import { selectProductPhoto, type LocalProductPhoto } from '@/services/productPhoto';
import { pr33Demo } from '@/services/pr33Demo';
import type { Pr33MediaSimulation, Pr33MediaStatus } from '@/services/api/mediaPr33Simulation';
import type { ProductPhotoScope } from '@/services/api/mediaPr33Client';
import { isRealProductMediaEnabled, usesProductMediaDemo } from '@/config/productMedia';
import { useAuth } from '@/context/AuthContext';
import { photoUserMessage } from '@/utils/productPresentation';

type Asset = { mediaAssetId: string; status: Pr33MediaStatus };
type Activity = 'selecting' | 'preparing' | 'uploading' | 'reviewing';
type IsCurrent = () => boolean;
const pending = (status: Pr33MediaStatus) => status === 'PendingUpload' || status === 'PendingModeration';
const reviewError = 'No se pudo completar la revisión. Consulta la fotografía de nuevo o elige otra imagen.';
const badImageCodes = ['INVALID_OBJECT', 'MEDIA_SIZE_MISMATCH', 'MEDIA_MIME_MISMATCH', 'MEDIA_CONTENT_INVALID'];

export function useProductPhotoFlow(productId?: string) {
  const { productPhotoOperation, productPhotoSessionRevision, user } = useAuth();
  const demo = usesProductMediaDemo();
  const [selection, setSelection] = useState<{ photo: LocalProductPhoto; scope: ProductPhotoScope }>();
  const [state, setState] = useState<Pr33MediaStatus>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [activity, setActivity] = useState<Activity>('selecting');
  const [outcome, setOutcome] = useState<Pr33MediaStatus>('Approved');
  const [flow, setFlow] = useState<Pr33MediaSimulation>();
  const [attempt, setAttempt] = useState<'none' | 'uncertain' | 'uploaded'>('none');
  const [asset, setAsset] = useState<Asset>();
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [canRetryConfirmation, setCanRetryConfirmation] = useState(false);
  const lock = useRef<symbol | null>(null);
  const review = useRef<AbortController | undefined>(undefined);
  const reviewStopped = useRef(false);
  const readNotBefore = useRef(0);
  const mounted = useRef(false);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; review.current?.abort(); }; }, []);

  const scope = selection?.scope;
  const currentSelection = scope && scope.productId === productId && scope.account === (user?.id ?? '') && scope.sessionRevision === productPhotoSessionRevision;
  const photo = currentSelection ? selection.photo : undefined;
  const clearAttempt = () => {
    setAttempt('none'); setState(undefined); setError(undefined); setAsset(undefined); setFlow(undefined);
    setNeedsConfirmation(false); setCanRetryConfirmation(false);
  };
  const action = async (kind: Activity, operation: (current: IsCurrent) => Promise<void>) => {
    if (!mounted.current || lock.current) return;
    const ticket = Symbol();
    const current = () => mounted.current && lock.current === ticket;
    lock.current = ticket; reviewStopped.current = false; setBusy(true); setActivity(kind); setError(undefined);
    try { await operation(current); }
    catch (cause) { if (current()) setError(kind === 'selecting' ? photoUserMessage(cause instanceof Error ? cause.message : '') : reviewError); }
    finally { if (current()) { lock.current = null; setBusy(false); } }
  };
  const choose = (source: 'camera' | 'gallery') => action('selecting', async (current) => {
    const selected = await selectProductPhoto(source);
    if (!current() || !selected) return;
    clearAttempt();
    setSelection({ photo: selected, scope: Object.freeze({ account: user?.id ?? '', sessionRevision: productPhotoSessionRevision, productId }) });
  });
  const read = async (operation: 'status' | 'confirm', key: ProductPhotoScope, current: IsCurrent, expectedId?: string) => {
    if (reviewStopped.current) return;
    if (Date.now() < readNotBefore.current) {
      setError('Espera antes de volver a consultar la fotografía.');
      return;
    }
    const controller = new AbortController();
    review.current = controller;
    const result = await productPhotoOperation(operation, key, undefined, undefined, controller.signal).finally(() => {
      if (review.current === controller) review.current = undefined;
    });
    if (!current() || controller.signal.aborted) return;
    if (!result.success) {
      if (badImageCodes.includes(result.code ?? '')) {
        setError('El formato, tamaño o contenido del archivo no pudo verificarse. Elige otra imagen.');
      } else if (result.status === 400) {
        // The published guide does not identify a dedicated moderation rejection code for HTTP 400.
        setError('El servidor no pudo validar la fotografía. Consulta su estado o elige otra imagen.');
      } else if (result.status === 429) {
        readNotBefore.current = Date.now() + (result.retryAfterMs ?? 60000);
        setError('Hay demasiadas consultas. Espera antes de revisar la fotografía de nuevo.');
      } else setError(reviewError);
      return;
    }
    if (!/^[a-f\d]{24}$/i.test(result.data.mediaAssetId) || (expectedId !== undefined && result.data.mediaAssetId !== expectedId)) throw new Error(reviewError);
    setAsset(result.data); setState(result.data.status);
    return result.data;
  };
  const pollStatus = async (key: ProductPhotoScope, initial: Asset, current: IsCurrent) => {
    let latest: Asset | undefined = initial;
    for (let index = 0; index < 3 && latest && pending(latest.status); index++) {
      await new Promise<void>((resolve) => setTimeout(resolve, 1000 * (index + 1)));
      if (!current() || reviewStopped.current) return;
      latest = await read('status', key, current, initial.mediaAssetId);
    }
  };
  const confirm = async (key: ProductPhotoScope, id: string, current: IsCurrent) => {
    setCanRetryConfirmation(false);
    const confirmed = await read('confirm', key, current, id);
    if (!confirmed) return;
    setNeedsConfirmation(confirmed.status === 'PendingUpload');
    await pollStatus(key, confirmed, current);
  };
  const upload = () => action('preparing', async (current) => {
    if (!photo || !scope || attempt !== 'none') return;
    if (demo) {
      const value = await pr33Demo.photo(photo, outcome);
      if (current()) { setFlow(value); setAttempt('uploaded'); setState('PendingModeration'); }
      return;
    }
    if (!isRealProductMediaEnabled()) return;
    const uploaded = await productPhotoOperation('upload', scope, photo, () => { if (current()) setActivity('uploading'); });
    if (!current()) return;
    if (!uploaded.success) {
      if (uploaded.reason === 'uncertain') {
        setAttempt('uncertain'); setError('No pudimos confirmar si se subió la fotografía. Consulta su estado antes de continuar.');
      } else {
        setError(uploaded.status === 400 || badImageCodes.includes(uploaded.code ?? '')
          ? 'No se pudo validar el archivo. Elige otra fotografía JPEG, PNG o WebP de hasta 4 MB.'
          : 'No se inició el envío de la fotografía. Revisa la conexión o el archivo y vuelve a intentar.');
      }
      return;
    }
    // The upload response is a local acknowledgement of PUT 200, never a moderation decision.
    setAttempt('uploaded'); setActivity('reviewing'); setNeedsConfirmation(true);
    if (!/^[a-f\d]{24}$/i.test(uploaded.data.mediaAssetId)) throw new Error(reviewError);
    setAsset({ mediaAssetId: uploaded.data.mediaAssetId, status: 'PendingUpload' }); setState('PendingUpload');
    await confirm(scope, uploaded.data.mediaAssetId, current);
  });
  const check = () => action('reviewing', async (current) => {
    if (!photo || !scope || attempt === 'none') return;
    if (flow) { const result = await flow.checkStatus(); if (current()) setState(result); return; }
    if (!isRealProductMediaEnabled()) return;
    setCanRetryConfirmation(false);
    const result = await read('status', scope, current, asset?.mediaAssetId);
    if (!result) return;
    if (attempt === 'uncertain') return; // Read-only reconciliation when there was no PUT acknowledgement.
    if (needsConfirmation) {
      setCanRetryConfirmation(result.status === 'PendingUpload');
      if (result.status === 'PendingUpload') return;
      setNeedsConfirmation(false);
    }
    await pollStatus(scope, result, current);
  });
  const retry = () => action('reviewing', async (current) => {
    if (scope && photo && asset && canRetryConfirmation && isRealProductMediaEnabled()) await confirm(scope, asset.mediaAssetId, current);
  });
  const cancelReview = () => {
    if (activity !== 'reviewing' || !lock.current) return;
    reviewStopped.current = true;
    review.current?.abort();
    setError('Consulta cancelada. Puedes revisar el estado de la fotografía más tarde.');
  };
  const reset = () => { review.current?.abort(); lock.current = null; setBusy(false); setSelection(undefined); clearAttempt(); };
  const approvedMediaAssetId = photo && state === 'Approved' ? demo ? flow?.approvedAssetId() : asset?.mediaAssetId : undefined;
  return { photo, scope: photo ? scope : undefined, state: photo ? state : undefined, error, busy, activity, outcome, setOutcome, flow, choose, upload, check, retry, reset, cancelReview,
    approvedMediaAssetId, canUpload: !!photo && attempt === 'none', canCheck: !!photo && attempt !== 'none' && state !== 'Approved' && state !== 'Rejected' && state !== 'Deleted',
    canRetryConfirmation, uploadUncertain: attempt === 'uncertain' && (!state || state === 'PendingUpload') };
}
