# Evently backend

## Initial Admin account

Set `EVENTLY_INITIAL_ADMIN_EMAIL` and `EVENTLY_INITIAL_ADMIN_PASSWORD` in the
deployment's environment or secret manager before the backend's first startup.
Do not commit either value to source control or place it in a frontend setting.
The password must be at least 12 characters and no more than 72 UTF-8 bytes.

The backend hashes the password with its configured BCrypt encoder. Provisioning
is skipped when both variables are absent; startup fails if only one is supplied.
An existing account at the configured email is left unchanged, including its
password and role. Repeated startups do not insert a duplicate account. Remove the
bootstrap variables after the Admin account has been created.

Public registration continues to create USER accounts only. Admin API routes
continue to require an authenticated ADMIN session.

## Guest registration ownership

Guest registration remains public. A registration created with a valid session is
linked to that account's user ID; email equality alone does not grant access to an
existing guest registration.

To claim an existing guest registration, sign in to a USER account with the same email
as the registration and call `POST /api/registrations/{id}/claim`. Evently sends a
single-use token to the registration email. Submit it while signed in to
`POST /api/registrations/claim/verify` as `{"token":"..."}`. Tokens expire after
15 minutes by default and are stored only as SHA-256 hashes. The expiration may be
changed with `EVENTLY_REGISTRATION_CLAIM_TTL_MINUTES`.

Configure outbound email delivery before enabling claims:

* `EVENTLY_MAIL_ENABLED=true` to enable email verification (disabled by default)
* `EVENTLY_SMTP_HOST` and `EVENTLY_SMTP_PORT`
* `EVENTLY_SMTP_USERNAME` and `EVENTLY_SMTP_PASSWORD` when the relay requires credentials
* `EVENTLY_SMTP_AUTH=true` when the relay requires authentication (STARTTLS is required)
* `EVENTLY_MAIL_FROM` for the sender address

The claim-request endpoint returns 503 when email verification is disabled or no SMTP
host is configured. The backend never returns a claim token in an API response.

The project has no versioned database migration tool and currently uses Hibernate
`ddl-auto=update`. The nullable registration-to-user column and claim-token table are
added by that schema-update behavior. Existing registrations remain unlinked
(`attendee_user_id` is null); they are never assigned to accounts by matching email
addresses. A cancelled guest registration must be claimed before it can be reactivated;
once linked, its account can reactivate it subject to capacity.

## Digital tickets and QR check-in

Confirmed registrations issue one ticket per seat in the same database transaction.
Ticket tokens are hashed with SHA-256 and stored separately as AES-GCM ciphertext so
the owner's My Tickets page can re-display its QR code. Set
`EVENTLY_TICKET_ENCRYPTION_KEY` to a base64-encoded 32-byte key in the backend
environment or secret manager. Keep the key stable and back it up securely; changing
it makes previously issued ticket QR codes unreadable.

Guest tickets are not available through authenticated ticket APIs until the guest
registration is linked using the existing email-verification claim flow. Existing
confirmed registrations are not changed on application startup. An administrator
can deliberately issue missing tickets by calling `POST /api/admin/tickets/backfill`;
the operation is idempotent and skips events whose end time has passed.

Organizers can scan tickets for their own events at
`POST /api/organizer/events/{eventId}/check-in`. Administrator access follows the
existing organizer-or-admin policy. A scan is single-use; event end times are honored
when configured. Events without an end time do not have a stored expiry boundary.

## PayHere online payments (LKR)

Paid checkout uses PayHere hosted Checkout; Evently does not collect card numbers,
CVV values, or expiry details. Checkout is disabled when its required configuration
is missing or invalid, so free registration continues to work. Configure these
backend environment variables or use the ignored local `.env` file:

* `PAYHERE_MERCHANT_ID`
* `PAYHERE_MERCHANT_SECRET` — keep private; never send it to Angular
* `PAYHERE_MODE=sandbox` (the default) or `live`
* `PAYHERE_NOTIFY_URL` — public HTTPS URL ending in `/api/payments/payhere/notify`
* `PAYHERE_RETURN_URL` — frontend `/payment/result`
* `PAYHERE_CANCEL_URL` — frontend `/payment/result`
* `EVENTLY_PAYMENT_RESERVATION_MINUTES` — reservation TTL (default 15)
* `EVENTLY_PAYMENT_CLEANUP_CRON` — unpaid-reservation expiry schedule

The backend builds the hosted-checkout form and hash. The frontend posts those fields
to `https://sandbox.payhere.lk/pay/checkout` in sandbox or
`https://www.payhere.lk/pay/checkout` in live mode. Only a signed server notification
confirms a registration and issues its digital tickets. Browser return parameters
are never treated as proof of payment.

Create a PayHere sandbox merchant account using PayHere's official developer
instructions. Obtain the merchant ID and generate the merchant secret for the exact
registered domain in the merchant dashboard; keep the secret in a deployment secret
manager or ignored local environment file. Set the public HTTPS notification URL in
PayHere and in `PAYHERE_NOTIFY_URL`. Localhost cannot receive gateway notifications:
for local testing, expose the backend with a temporary HTTPS tunnel, then set the
public tunnel URL as the notify URL. Do not use a tunnel URL for production.

Legacy-price compatibility is explicit: the existing `ticket_price` column had no
currency field, while the existing organizer form and UI treated it as USD. A nullable
`ticket_currency` column is added through the existing Hibernate `ddl-auto=update`
schema strategy. Existing rows are not converted or rewritten; a missing currency is
displayed and treated as legacy USD, and paid checkout is refused until the organizer
explicitly edits the event to an LKR price. New events default to LKR. No exchange rate
is applied. Free and unset-price registration continues through the existing flow.
The existing registration-status check constraint is extended idempotently at startup
to allow the new pending-payment and expired reservation states.

Each paid attempt has a unique random order ID and a persistent LKR amount. A pending
registration reserves seats until its configured expiry; a scheduled cleanup releases
expired unpaid holds. Duplicate initiation reuses the active reservation, and verified
callbacks are idempotent. A verified success for an expired or superseded attempt is
stored as `REVIEW_REQUIRED` and does not issue tickets; it needs manual support
resolution. A verified chargeback invalidates the registration and tickets associated
with that successful payment. Payment status is available from the authenticated
owner's `GET /api/payments/{paymentId}/status` and
`GET /api/payments/my-payments`.

### Sandbox verification checklist

Use only the current official PayHere sandbox test cards and instructions; never use
real customer card details. Test each case against a publicly reachable HTTPS notify
URL before considering deployment:

1. Complete a successful sandbox payment and confirm the signed notification changes
   the registration to `CONFIRMED` and issues one ticket per seat.
2. Use PayHere's documented failure card/flow and verify no tickets are issued.
3. Cancel from hosted checkout and verify Evently still waits for the server status.
4. Replay the same signed notification and verify no duplicate ticket or booking.
5. Send an invalid-signature or altered-amount notification and verify state is
   unchanged.
6. Delay notification and confirm the browser return page reports the backend's
   stored `PENDING` state until the callback arrives.
7. Let the reservation expire before delivering a success callback and confirm it is
   recorded for review rather than overbooking or issuing tickets.

Automated backend tests use locally generated callback fixtures and do not call
PayHere. Sandbox callback delivery and hosted-checkout behavior must still be tested
manually with merchant credentials and a public HTTPS notification URL. Keep
`PAYHERE_MODE=sandbox` until that verification is complete; switching to live requires
live merchant credentials and HTTPS return, cancel, and notify URLs.
