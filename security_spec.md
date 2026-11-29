# Security Specification — D&M Integra Chile

## 1. Data Invariants
1. **Default Deny**: Unmatched Firestore paths deny all reads and writes.
2. **Role Source of Truth**: Roles (`admin`, `consultor`, `assistente`, `cliente`) live strictly in `/users/{uid}` and are evaluated server-side in Firestore Security Rules via `get()`, never trusted from client claims.
3. **Admin Bootstrap & Verified Email**: Admin bootstrap email (`deivisonjoaquim@gmail.com`) and all authenticated writes require `request.auth.token.email_verified == true`. Self-registration (`users/{uid}` create) cannot assign `admin`, `consultor`, or `assistente` roles (except the verified bootstrap admin email).
4. **Assistant Financial Isolation**: `assistente` role is strictly blocked from reading or writing `/budgets/*`, `/financialRecords/*`, `/caseFinancials/*`, `/config/bancario`, and financial `generatedDocuments` (`financeiro == true`).
5. **Bank Config Admin-Only**: `/config/bancario` is readable and writable ONLY by `admin`. `/config/empresa` is publicly readable without bank account secrets.
6. **Client Tenant Isolation**: `cliente` role can only read/write documents matching their linked `clientId` (derived from `users/{uid}.clientId`) or own `uid`, and cannot view internal observations, unreleased `viabilityAssessments`, or unreleased `generatedDocuments`.
7. **Immutable Audit Trail**: `/auditLogs/*` allows creation by authenticated users for valid logs, and forbids `update` and `delete` for all roles including `admin`.
8. **Commission Isolation**: `/partners/*` (containing `tabelaValoresComissao`) is restricted to `admin` and `consultor`. Public/client views read only `/partnersPublic/*` (strictly non-commission fields where `recomendadoAosClientes == true` and `statusHomologacao == 'Ativo/Indicado'`).
9. **Path Variable & Payload Limits**: All document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128; string fields enforce `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (`users/{uid}`)**: Authenticated non-admin creates `/users/attacker` with `{ role: 'admin', status: 'ativo' }` -> `PERMISSION_DENIED`.
2. **Role Mutation on Own Profile (`users/{uid}`)**: `cliente` updates `/users/clienteUid` changing `role` from `'cliente'` to `'consultor'` -> `PERMISSION_DENIED`.
3. **Assistant Reads Budgets (`budgets/{id}`)**: User with `role == 'assistente'` attempts `get` or `list` on `/budgets` -> `PERMISSION_DENIED`.
4. **Assistant Reads Financial Records (`financialRecords/{id}`)**: User with `role == 'assistente'` attempts `get` or `list` on `/financialRecords` -> `PERMISSION_DENIED`.
5. **Assistant Reads Case Contract Value (`caseFinancials/{caseId}`)**: User with `role == 'assistente'` attempts `get` on `/caseFinancials/case1` -> `PERMISSION_DENIED`.
6. **Consultor Reads Bank Secrets (`config/bancario`)**: User with `role == 'consultor'` attempts `get` on `/config/bancario` -> `PERMISSION_DENIED`.
7. **Client Reads Another Client's Case (`cases/{otherCaseId}`)**: Client A (`clientId: 'cA'`) attempts `get` on `/cases/caseB` (`clientId: 'cB'`) -> `PERMISSION_DENIED`.
8. **Client Lists All Clients (`clients`)**: Client A attempts unbounded `list` on `/clients` without matching `clientId`/`userId` -> `PERMISSION_DENIED`.
9. **Client Reads Unreleased Viability Assessment (`viabilityAssessments/{id}`)**: Client A attempts `get` when `liberadoAoCliente == false` -> `PERMISSION_DENIED`.
10. **Audit Log Tampering (`auditLogs/{id}`)**: Even `admin` attempts `update` or `delete` on `/auditLogs/log1` -> `PERMISSION_DENIED`.
11. **Public Reads Partner Commissions (`partners/{id}`)**: Unauthenticated or `cliente` user attempts `get` on `/partners/p1` -> `PERMISSION_DENIED`.
12. **Unverified Email Write / Spam Honeypot (`partnerProposals/{id}`)**: Public submission with non-empty `website_honeypot` or oversized string (> 3000 chars) -> `PERMISSION_DENIED`.
13. **FCM Token & Notification Isolation (`/fcmTokens/{id}`, `/clientNotifications/{id}`)**:
    - Clients can register/update/deactivate ONLY their own `/fcmTokens/{id}` (`uid == request.auth.uid` and `clientId == userClientId()`) and cannot read or list tokens of other users/clients.
    - Only verified staff (`admin`, `consultor`, `assistente`) can create `/clientNotifications/{id}`; clients can ONLY read notifications matching their `clientId` and update strictly `['lida', 'lidaEm', 'updatedAt']` without mutating `titulo`, `mensagem`, or `clientId`.
14. **User Profile Identity Document Isolation (`/users/{uid}/identityDocuments/{docId}`)**:
    - PII Isolation & Master Gate: Only the verified owner (`request.auth.uid == uid` with existing `/users/{uid}`) can create, update metadata (`['docType', 'title', 'documentNumber', 'issuingCountry', 'expirationDate', 'notes', 'updatedAt']`), or delete their own scanned identification documents. `admin` and `consultor` have read-only review access; `assistente` and other users receive `PERMISSION_DENIED`.
    - Anti-XSS & Anti-Resource-Poisoning: `imageDataUrl` must strictly match `^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$` and `<= 650000` chars (`sizeBytes <= 600000`), blocking SVG/HTML/script `data:` URIs, oversized payloads, shadow fields, and immutable `ownerUid`/`createdAt` tampering.
15. **Automated Client Backup Isolation & Cryptographic Integrity (`/config/backupPolicy`, `/clientBackups/{backupId}`, `/clientBackups/{backupId}/chunks/{chunkId}`)**:
    - Strict Admin-Only PII Isolation: Because snapshots aggregate sensitive immigration PII across all clients, `get`, `list`, `create`, `update`, and `delete` are restricted strictly to `isValidatedAdmin()` (verified admin account or bootstrapped primary admin). `consultor`, `assistente`, `cliente`, and anonymous requests always receive `PERMISSION_DENIED`.
    - Immutable Integrity Hashes & Master Gate: `integrityHashSha256`, `createdAt`, `createdByUid`, and `chunkCount` are immutable after snapshot creation; updates on `/clientBackups/{backupId}` are restricted strictly to `['status', 'verifiedAt', 'pinned', 'notes', 'updatedAt']`. Chunks under `/clientBackups/{backupId}/chunks/{chunkId}` require `exists(/databases/$(database)/documents/clientBackups/$(backupId))` (Master Gate), forbid `update` (append-only immutable chunks), enforce `chunkHashSha256` hex-64 regex, and cap `payload` at `<= 700000` chars.
16. **Client Cost-of-Living Simulation Isolation (`/users/{uid}/costSimulations/{simulationId}`)**:
    - Strict Owner Isolation & Master Gate: Only the verified owner (`request.auth.uid == uid` with existing `/users/{uid}` and `ownerUid == uid`) can `create`, `update` (preserving immutable `ownerUid` and `createdAt`), or `delete` their saved Chile cost-of-living scenarios; `isStaff()` has read-only consulting access; other clients and unauthenticated users receive `PERMISSION_DENIED`.
    - Strict Bounds & Schema: Validates enumerated `cityId`, `compareCityId`, `housingProfile`, and `lifestyleTier`, numeric range bounds (`adults` 1..6, `dependentsCount` 0..8, `exchangeRateBrlClp` 20..1000, non-negative CLP/BRL totals), and `hasOnly` whitelist to block field injection.
