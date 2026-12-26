import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AdminLoginForm,
  AdminLogoutForm,
  ConfirmPaymentForm,
  RedeemForm,
  UnredeemForm,
} from '@/components/gift-card/AdminForms';
import styles from '@/components/gift-card/AdminPage.module.css';
import {
  ADMIN_COOKIE,
  adminPagePath,
  CODE_PARAM,
  isAdminCookie,
  orderSecret,
  pdfPath,
} from '@/lib/gift-card-admin-auth';
import { orderSummaryLines } from '@/lib/gift-card-manual';
import {
  allEmailsSent,
  getVoucher,
  isVoucherExpired,
  listVouchers,
  normalizeVoucherCode,
  VOUCHER_EMAILS,
  voucherStore,
  type VoucherEmail,
  type VoucherRecord,
} from '@/lib/gift-card-vouchers';
import { formatPrice } from '@/lib/gift-cards';

/** Pagina riservata: fuori dai motori di ricerca. */
export const metadata: Metadata = {
  title: 'Gestione gift card',
  robots: { index: false, follow: false },
};

type AdminParams = Promise<{ lang: string }>;
type AdminSearchParams = Promise<Record<string, string | string[] | undefined>>;

const dateTime = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Zurich' });
const date = new Intl.DateTimeFormat('it-IT', { dateStyle: 'short', timeZone: 'Europe/Zurich' });
const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

const emailLabels: Record<VoucherEmail, string> = {
  recipient: 'A chi la riceve',
  buyer: 'A chi l’ha acquistata',
  chef: 'Copia a te',
};

function statusLabel(record: VoucherRecord, now: Date): string {
  if (record.status === 'pending') return 'In attesa di pagamento';
  if (record.status === 'redeemed') return `Usata il ${formatDateTime(record.redeemedAt ?? record.createdAt)}`;
  return isVoucherExpired(record, now) ? 'Pagata, ma scaduta' : 'Pagata, valida';
}

function emailState(record: VoucherRecord, kind: VoucherEmail): string {
  const state = record.emails[kind];
  if (!state) return 'non inviata';
  if (state.startsWith('sending:')) return 'invio in corso o interrotto';
  return `inviata il ${formatDateTime(state)}`;
}

/** Scheda di una gift card: stato, dati dell'ordine, e-mail e azioni possibili. */
function VoucherDetails({ record, now }: Readonly<{ record: VoucherRecord; now: Date }>) {
  const expired = isVoucherExpired(record, now);
  const emails = VOUCHER_EMAILS.filter((kind) => kind !== 'recipient' || record.order.deliverTo === 'recipient');
  return (
    <article className={styles.card}>
      <h2 className={styles.code}>{record.code}</h2>
      <p className={styles.badge} data-status={expired && record.status === 'paid' ? 'expired' : record.status}>
        {statusLabel(record, now)}
      </p>
      <ul className={styles.summary}>
        {orderSummaryLines(record).map((line) => (
          <li key={line}>{line}</li>
        ))}
        <li>Pagamento: {record.source === 'stripe' ? 'carta (Stripe)' : 'bonifico / TWINT'}</li>
        <li>Ordinata il: {formatDateTime(record.createdAt)}</li>
        {record.paidAt && <li>Pagata il: {formatDateTime(record.paidAt)}</li>}
        {record.status !== 'pending' &&
          emails.map((kind) => (
            <li key={kind}>
              E-mail {emailLabels[kind].toLowerCase()}: {emailState(record, kind)}
            </li>
          ))}
      </ul>

      {record.status === 'pending' && (
        <p className="lede">Controlla che sia arrivato il pagamento con causale {record.code}.</p>
      )}
      <div className={styles.actions}>
        {record.status === 'pending' && <ConfirmPaymentForm code={record.code} resend={false} />}
        {record.status !== 'pending' && !allEmailsSent(record) && <ConfirmPaymentForm code={record.code} resend />}
        {record.status === 'paid' && <RedeemForm code={record.code} expired={expired} />}
        {record.status === 'redeemed' && <UnredeemForm code={record.code} />}
        {record.status !== 'pending' && (
          <a className="btn btn-outline-dark" href={pdfPath(record.code)}>
            Scarica PDF
          </a>
        )}
      </div>
      <p className={styles.note}>
        Ogni e-mail parte una volta sola: premere di nuovo un pulsante o riaprire il link non la ripete.
        «Scarica PDF» non invia nulla.
      </p>
    </article>
  );
}

/** Elenco di tutte le gift card, quelle in attesa di pagamento per prime. */
function VoucherList({ records, now }: Readonly<{ records: VoucherRecord[]; now: Date }>) {
  if (records.length === 0) return <p>Ancora nessuna gift card.</p>;
  const sorted = [...records.filter((r) => r.status === 'pending'), ...records.filter((r) => r.status !== 'pending')];
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Codice</th>
            <th scope="col">Stato</th>
            <th scope="col">Acquirente</th>
            <th scope="col">Importo</th>
            <th scope="col">Ordinata</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((record) => (
            <tr key={record.code}>
              <td>
                <Link href={adminPagePath(record.code)}>{record.code}</Link>
              </td>
              <td>{statusLabel(record, now)}</td>
              <td>{record.order.buyerName}</td>
              <td>{formatPrice(record.order.amount, record.order.currency, 'it')}</td>
              <td>{date.format(new Date(record.createdAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Pagina di Marco per le gift card: cerca un codice (es. alla cena), conferma i pagamenti con
 * bonifico / TWINT, segna le gift card usate e scarica i PDF. Si apre anche dal link nell'e-mail
 * di un nuovo ordine. Serve la password (una volta per dispositivo). Solo in italiano.
 */
export default async function AdminGiftCardPage({
  params,
  searchParams,
}: {
  params: AdminParams;
  searchParams: AdminSearchParams;
}) {
  if ((await params).lang !== 'it') notFound();
  const value = (await searchParams)[CODE_PARAM];
  const code = typeof value === 'string' && value.trim() !== '' ? normalizeVoucherCode(value) : null;
  const secret = orderSecret();

  let body;
  if (!secret || !process.env.GIFT_CARD_ADMIN_PASSWORD) {
    body = <p>Pagina non configurata: mancano GIFT_CARD_SECRET o GIFT_CARD_ADMIN_PASSWORD.</p>;
  } else if (!isAdminCookie((await cookies()).get(ADMIN_COOKIE)?.value, secret)) {
    body = (
      <>
        <p className="lede">Pagina riservata a Marco: inserisci la password.</p>
        <AdminLoginForm />
      </>
    );
  } else {
    const now = new Date();
    let records: VoucherRecord[] = [];
    let record: VoucherRecord | null = null;
    let failed = false;
    try {
      const store = await voucherStore();
      [records, record] = await Promise.all([listVouchers(store), code ? getVoucher(store, code) : null]);
    } catch (error) {
      console.error('[gift card] elenco delle gift card non leggibile', error);
      failed = true;
    }

    body = (
      <>
        <div className={styles.toolbar}>
          <form className={styles.search} action={adminPagePath()}>
            <div className="field">
              <label htmlFor="admin-code">Codice gift card</label>
              <input
                id="admin-code"
                name={CODE_PARAM}
                defaultValue={code ?? ''}
                placeholder="MR-XXXX-XXXX"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </div>
            <button className="btn" type="submit">
              Cerca
            </button>
          </form>
          <AdminLogoutForm />
        </div>

        {failed && <p>Elenco delle gift card non disponibile in questo momento: riprova tra poco.</p>}
        {!failed && code && !record && <p>Nessuna gift card con il codice {code}.</p>}
        {record && <VoucherDetails record={record} now={now} />}

        {!failed && (
          <section className={styles.list}>
            <h2>Tutte le gift card</h2>
            <VoucherList records={records} now={now} />
          </section>
        )}
      </>
    );
  }

  return (
    <main className="page-main">
      <section className={`band ${styles.page}`}>
        <div className="wrap">
          <span className="eyebrow">Gift card</span>
          <h1 className={styles.title}>Gestione gift card</h1>
          {body}
        </div>
      </section>
    </main>
  );
}
