import { useCallback, useRef } from 'react';

const MIN_SUBMIT_MS = 2000;

export type SpamCheckResult = 'ok' | 'honeypot' | 'too_fast';

/**
 * Lightweight client-side spam protection combining a hidden honeypot field
 * and a minimum elapsed time before submission.
 */
export function useSpamGuard() {
  const mountedAtRef = useRef<number>(Date.now());

  const resetTimer = useCallback(() => {
    mountedAtRef.current = Date.now();
  }, []);

  const checkSpam = useCallback((honeypotValue?: string | null): SpamCheckResult => {
    if (honeypotValue && honeypotValue.trim().length > 0) {
      return 'honeypot';
    }
    if (Date.now() - mountedAtRef.current < MIN_SUBMIT_MS) {
      return 'too_fast';
    }
    return 'ok';
  }, []);

  return { checkSpam, resetTimer };
}
