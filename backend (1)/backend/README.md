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
