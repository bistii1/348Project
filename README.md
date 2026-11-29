# CS348 Project — Fridge Claim

Shared-apartment fridge tracker built with the **MERN** stack (MongoDB, Express.js, React, Node.js).

Roommates log food they put in the fridge, when it expires, and whether it was eaten, expired, or thrown out.

## Database design

MongoDB database: `cs348`

### roommates
| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `name` | string | |
| `email` | string | Unique |

### categories
| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `name` | string | Unique (Dairy, Produce, Leftovers, …) |

### fridges
| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `name` | string | Unique |
| `location` | string | |

### items (main collection — Requirement 1)
| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `name` | string | Food name |
| `roommateId` | ObjectId | Foreign key → `roommates._id` |
| `categoryId` | ObjectId | Foreign key → `categories._id` |
| `fridgeId` | ObjectId | Foreign key → `fridges._id` |
| `quantity` | number | |
| `addedDate` | string | `YYYY-MM-DD` |
| `expiresOn` | string | `YYYY-MM-DD` |
| `status` | string | `in-fridge`, `eaten`, `expired`, `trashed` |
| `notes` | string | |

### activityLogs (written inside snapshot transactions)
| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `action` | string | `create`, `update`, `delete`, `consume` |
| `itemId` | ObjectId | Item that changed |
| `detail` | string | Human-readable summary |
| `isolation` | string | Always `snapshot` |
| `createdAt` | Date | |

Indexes (see `backend/indexes.js`):
- `roommates_by_name`, `categories_by_name`, `fridges_by_name` — dropdown queries
- `items_report_filters` — waste report filters
- `items_list_by_expiry` — Fridge table sort
- `activity_recent` — Stage 3 activity log

`roommates`, `categories`, and `fridges` are seeded and used to build dropdowns. They are not hardcoded in the UI.

## Run

```bash
npm install
npm run install:all
npm run dev
```

Open **http://localhost:5173**

- **Fridge** — create, edit, and delete food claims. **Ate 1** decrements quantity in a snapshot transaction. Roommate, category, and fridge dropdowns load from MongoDB.
- **Report** — filter by expiry window, roommate, category, fridge, and status. Shows matching items plus percent eaten, percent wasted (expired + trashed), and average shelf life.
- **Stage 3** — indexes, injection notes, and the activity log from transactions.

## Code

GitHub: https://github.com/bistii1/348Project

## Stage 3 demo (5–10 minutes)

1. **Injection protection** — open `backend/sanitize.js`. The MongoDB Node driver sends values as BSON (like prepared statements: no string-concatenated queries). Show `rejectOperators` blocking `{ "$gt": "" }`, ObjectId checks, the status allow-list, and that `parseReportQuery` builds `$match` from validated fields only. In Chrome DevTools, a normal `/api/report` request is enough to show typed query params.
2. **Indexes** — open `backend/indexes.js` and the Stage 3 tab. For each index, name the query:
   - `roommates_by_name`, `categories_by_name`, `fridges_by_name` → dropdowns (`GET /api/roommates` etc.)
   - `items_report_filters` → waste report (`GET /api/report`)
   - `items_list_by_expiry` → Fridge table (`GET /api/items`)
   - `activity_recent` → Stage 3 activity log
   Optional: open `/api/explain/report?from=2026-11-01&to=2026-11-30` and point at the winning plan.
3. **Transactions** — open `backend/transactions.js` (`readConcern: snapshot`, `writeConcern: majority`). On Fridge, click **Ate 1** on string cheese. Quantity drops by 1; if it hits 0, status becomes eaten. Show the matching row on the Stage 3 activity log. Create/update/delete also write the item and the log in one transaction, so a failed log would roll back the item change.
4. **AI usage** — read the section below on the recording.
5. Re-run the report after eating an item so stats change (Stage 2 behavior still works).

## AI Usage

- **Tools:** Cursor (Grok) for scaffolding the MERN app, REST routes, React pages, Stage 3 sanitization/indexes/transactions, and this README.
- **Assisted with:** project structure, MongoDB aggregation for the report, snapshot transactions around consume/create, and UI layout.
- **Verified by:** running the API locally, checking create/update/delete/consume against Atlas, confirming dropdowns and report stats come from the database, and reading MongoDB docs for snapshot isolation and parameterized (BSON) queries.
- **Modified:** index names and justifications, consume conflict handling, and input checks in `sanitize.js` were reviewed so the demo matches what the driver actually does.
