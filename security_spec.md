# FreelanceHub Firestore Security Specification

## 1. Data Invariants

1. **Strict Tenant Isolation**: Every document lives under `/users/{userId}/...` where `{userId}` MUST equal `request.auth.uid` and `request.auth.token.email_verified == true`.
2. **Identity Integrity**: Every document MUST carry `userId == request.auth.uid` (and `uid == request.auth.uid` on `/users/{userId}`), immutable after creation.
3. **Referential Integrity**:
   - A `Project`, `Proposal`, or `Invoice` cannot be created unless the referenced `clientId` exists in `/users/{userId}/clients/{clientId}` (in DB or same batch).
   - A `Task` cannot be created unless the referenced `projectId` exists in `/users/{userId}/projects/{projectId}`.
   - A `ProposalItem` cannot be created unless its parent `/users/{userId}/proposals/{proposalId}` exists.
   - An `InvoiceItem` cannot be created unless its parent `/users/{userId}/invoices/{invoiceId}` exists.
   - A `Payment` cannot be created unless both the referenced `invoiceId` and `clientId` exist.
4. **Temporal & Financial Integrity**:
   - `createdAt == request.time` on creation and immutable on update.
   - `updatedAt == request.time` on creation and update.
   - Monetary amounts (`budget`, `totalAmount`, `subtotal`, `taxAmount`, `unitPrice`, `lineTotal`) are non-negative numbers; `Payment.amount > 0`; `Invoice.amountPaid >= 0 && Invoice.amountPaid <= Invoice.totalAmount + 0.01`.
5. **Bounded Arrays & String Limits**: Every string field enforces strict `.size()` bounds; `Proposal.deliverables` is capped at `<= 25` elements.
6. **List Query Enforcement**: All `allow list` rules check `resource.data.userId == request.auth.uid` directly without `get()` lookups.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. **Cross-Tenant Read**: User B attempts `get` on `/users/userA/clients/client1`.
2. **Cross-Tenant List**: User B attempts `list` on `/users/userA/invoices` without matching `userId`.
3. **Unverified Email Write**: User A with `email_verified: false` attempts `create` on `/users/userA/clients/c1`.
4. **UID Spoofing on Create**: User A attempts `create` on `/users/userA/clients/c1` with `userId: "userB"`.
5. **Ghost / Shadow Field Injection**: User A sends `{ ..., isAdmin: true }` on `/users/userA`.
6. **ID Poisoning**: User A attempts `create` on `/users/userA/clients/${"a".repeat(200)}` or invalid characters `bad/id`.
7. **Orphan Project Create**: User A attempts `create` on `/users/userA/projects/p1` referencing nonexistent `clientId: "missing"`.
8. **Orphan Payment Create**: User A attempts `create` on `/users/userA/payments/pay1` referencing nonexistent `invoiceId`.
9. **Client-Forged Timestamp**: User A sends a backdated `createdAt` timestamp instead of `request.time`.
10. **Immutable Field Tampering**: User A attempts `update` on `/users/userA/clients/c1` changing `createdAt` or `userId`.
11. **Value Poisoning on Update**: User A attempts `update` on `/users/userA/projects/p1` setting `progress: 500` or `budget: -100`.
12. **Unbounded Array / Payload Exhaustion**: User A attempts `create` on `/users/userA/proposals/prop1` with 100 deliverables or a 1MB `scopeOfWork` string.
