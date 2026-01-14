# Order Flow - QRIS Auto-Approve

## State Machine Diagram

```
                                    ORDER STATE MACHINE
                                    
    ┌─────────────────────────────────────────────────────────────────┐
    │                                                                  │
    │                         ┌─────────────┐                         │
    │                         │  CREATED    │                         │
    │                         └──────┬──────┘                         │
    │                                │                                │
    │                                │ Launcx API Success             │
    │                                ▼                                │
    │                         ┌─────────────┐                         │
    │                         │  PENDING    │                         │
    │                         └──────┬──────┘                         │
    │                                │                                │
    │            ┌─────────────────┼─────────────────┐                │
    │            │                 │                 │                │
    │            ▼                 ▼                 ▼                │
    │     ┌─────────────┐   ┌─────────────┐   ┌─────────────┐        │
    │     │    PAID     │   │   FAILED    │   │   EXPIRED   │        │
    │     └──────┬──────┘   └─────────────┘   └─────────────┘        │
    │            │         Callback FAIL    TTL Exceeded              │
    │            │                                                    │
    │            │ Queue Bot Job                                      │
    │            ▼                                                    │
    │     ┌─────────────┐                                              │
    │     │  APPROVED   │                                              │
    │     └─────────────┘                                              │
    │       Bot Success                                                │
    │                                                                  │
    └─────────────────────────────────────────────────────────────────┘
```

## Complete Order Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          COMPLETE ORDER FLOW                                 │
└─────────────────────────────────────────────────────────────────────────────┘

┌────────────┐     ┌────────────┐     ┌────────────┐     ┌────────────┐
│   Client    │     │   Backend   │     │   Launcx    │     │  Bot Queue  │
│   Website   │     │   API       │     │   API       │     │  + Worker   │
└──────┬─────┘     └──────┬─────┘     └──────┬─────┘     └──────┬─────┘
       │                   │                   │                   │
       │                   │                   │                   │
       │  1. Create Order   │                   │                   │
       │  (inject script)  │                   │                   │
       ├──────────────────▶│                   │                   │
       │                   │                   │                   │
       │                   │  2. Validate      │                   │
       │                   │  - Origin check   │                   │
       │                   │  - Idempotency    │                   │
       │                   │                   │                   │
       │                   │  3. Call Launcx   │                   │
       │                   ├──────────────────▶│                   │
       │                   │                   │                   │
       │                   │  4. QR Response   │                   │
       │                   │◀──────────────────┤                   │
       │                   │                   │                   │
       │                   │  5. Save Order    │                   │
       │                   │  Status: PENDING  │                   │
       │                   │                   │                   │
       │  6. QR Data       │                   │                   │
       │◀──────────────────┤                   │                   │
       │                   │                   │                   │
       │  7. Display QR    │                   │                   │
       │  User scans       │                   │                   │
       │                   │                   │                   │
       │  8. Poll status   │                   │                   │
       ├──────────────────▶│                   │                   │
       │  (every 3s)       │                   │                   │
       │                   │                   │                   │
       │                   │                   │  9. Payment       │
       │                   │                   │  Callback         │
       │                   │◀──────────────────┤                   │
       │                   │                   │                   │
       │                   │  10. Verify sig   │                   │
       │                   │  Update: PAID     │                   │
       │                   │                   │                   │
       │                   │  11. Queue bot    │                   │
       │                   ├─────────────────────────────────────▶│
       │                   │  job             │                   │
       │                   │                   │                   │
       │                   │                   │  12. Bot worker   │
       │                   │                   │  processes job    │
       │                   │                   │                   │
       │                   │                   │  13. Auto-approve │
       │                   │                   │  on panel         │
       │                   │                   │                   │
       │                   │  14. Update       │                   │
       │                   │◀─────────────────────────────────────┤
       │                   │  Status: APPROVED │                   │
       │                   │                   │                   │
       │  15. Poll returns │                   │                   │
       │◀──────────────────┤                   │                   │
       │  SUCCESS          │                   │                   │
       │                   │                   │                   │
       │  16. Show success │                   │                   │
       │  Submit deposit   │                   │                   │
       ▼                   ▼                   ▼                   ▼
```

## Sequence Steps

| Step | Actor | Action | Result |
|------|-------|--------|--------|
| 1 | Client | User enters amount, selects QRIS | Inject script triggers |
| 2 | Backend | Validate origin & idempotency | Pass/Reject |
| 3 | Backend | Call Launcx /payments | Get QR data |
| 4 | Launcx | Return orderId, qrPayload | QR ready |
| 5 | Backend | Save order, status=PENDING | Order created |
| 6 | Backend | Return QR to client | - |
| 7 | Client | Display QR code | User scans |
| 8 | Client | Poll status every 3s | Wait for PAID |
| 9 | Launcx | Send callback on payment | - |
| 10 | Backend | Verify signature, update PAID | Order paid |
| 11 | Backend | Queue bot job | Job queued |
| 12 | Worker | Pick job from queue | Job processing |
| 13 | Worker | Execute approve on panel | Panel updated |
| 14 | Worker | Update order APPROVED | Order complete |
| 15 | Client | Poll returns SUCCESS | - |
| 16 | Client | Show success, auto-submit | Done |
