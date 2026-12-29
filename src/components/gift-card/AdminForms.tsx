'use client';

import { useActionState } from 'react';
import {
  adminLogin,
  adminLogout,
  confirmGiftCardPayment,
  redeemGiftCard,
  unredeemGiftCard,
  type AdminLoginState,
  type VoucherActionState,
} from '@/app/actions/gift-card-admin';
import styles from './AdminPage.module.css';

/** Marco's password: the page reloads by itself after login. */
export function AdminLoginForm() {
  const [state, action, pending] = useActionState<AdminLoginState, FormData>(adminLogin, { status: 'idle' });
  return (
    <form action={action} className={styles.form}>
      <div className="field">
        <label htmlFor="admin-password">Password</label>
        <input id="admin-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn" type="submit" disabled={pending}>
        Entra
      </button>
      <p className="status" role="status">
        {state.status === 'wrong' && 'Password errata.'}
        {state.status === 'blocked' && 'Troppi tentativi con la password sbagliata: riprova tra un’ora.'}
        {state.status === 'unavailable' && 'Pagina non configurata: mancano GIFT_CARD_SECRET o GIFT_CARD_ADMIN_PASSWORD.'}
      </p>
    </form>
  );
}

/** Logs out of this device. */
export function AdminLogoutForm() {
  return (
    <form action={adminLogout}>
      <button className={styles.linkButton} type="submit">
        Esci da questo dispositivo
      </button>
    </form>
  );
}

const failures: Partial<Record<VoucherActionState['status'], string>> = {
  denied: 'Accesso scaduto: ricarica la pagina e inserisci di nuovo la password.',
  missing: 'Gift card non trovata.',
  error: 'Operazione non riuscita. Riprova tra poco.',
};

interface VoucherActionProps {
  code: string;
  label: string;
  /** Confirmation question before submitting. */
  confirm: string;
  action: (state: VoucherActionState, formData: FormData) => Promise<VoucherActionState>;
  /** Message after a successful operation. */
  done?: (state: VoucherActionState) => string;
  variant?: 'primary' | 'outline';
}

/**
 * Button for an action on the gift card, with confirmation: the page updates with the new status.
 */
function VoucherAction({ code, label, confirm, action, done, variant = 'primary' }: Readonly<VoucherActionProps>) {
  const [state, formAction, pending] = useActionState<VoucherActionState, FormData>(action, { status: 'idle' });
  return (
    <form
      action={formAction}
      className={styles.form}
      onSubmit={(event) => {
        if (!window.confirm(confirm)) event.preventDefault();
      }}
    >
      <input type="hidden" name="codice" value={code} />
      <button className={variant === 'primary' ? 'btn' : 'btn btn-outline-dark'} type="submit" disabled={pending}>
        {pending ? 'Attendi…' : label}
      </button>
      <p className="status" role="status">
        {state.status === 'done' && done?.(state)}
        {failures[state.status]}
      </p>
    </form>
  );
}

/** "Payment received" (or missing emails): sends the gift card, each email only once. */
export function ConfirmPaymentForm({ code, resend }: Readonly<{ code: string; resend: boolean }>) {
  return (
    <VoucherAction
      code={code}
      label={resend ? 'Invia le e-mail mancanti' : 'Pagamento ricevuto: invia la gift card'}
      confirm={
        resend
          ? 'Inviare le e-mail della gift card non ancora partite?'
          : 'Confermi di aver ricevuto il pagamento? La gift card verrà inviata via e-mail.'
      }
      action={confirmGiftCardPayment}
      done={(state) => `Gift card inviata a ${state.sentTo?.join(', ')}.`}
    />
  );
}

/** "Mark as used", with an extra warning if the gift card has expired. */
export function RedeemForm({ code, expired }: Readonly<{ code: string; expired: boolean }>) {
  return (
    <VoucherAction
      code={code}
      label="Segna come usata"
      confirm={
        expired
          ? `La gift card ${code} è scaduta. Segnarla comunque come usata?`
          : `Segnare la gift card ${code} come usata? Non sarà più valida.`
      }
      action={redeemGiftCard}
    />
  );
}

/** Undoes a "used" mark set by mistake. */
export function UnredeemForm({ code }: Readonly<{ code: string }>) {
  return (
    <VoucherAction
      code={code}
      label="Annulla «usata»"
      confirm={`Rendere di nuovo valida la gift card ${code}?`}
      action={unredeemGiftCard}
      variant="outline"
    />
  );
}
