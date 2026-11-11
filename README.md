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

Indexes on `items`:
- `{ expiresOn: 1, roommateId: 1, categoryId: 1 }` for the report filters
- `{ fridgeId: 1 }` and `{ status: 1 }` for lookups

`roommates`, `categories`, and `fridges` are seeded and used to build dropdowns. They are not hardcoded in the UI.

## Run

```bash
npm install
npm run install:all
npm run dev
```

Open **http://localhost:5173**

- **Fridge** — create, edit, and delete food claims. Roommate, category, and fridge dropdowns load from MongoDB.
- **Report** — filter by expiry window, roommate, category, fridge, and status. Shows matching items plus percent eaten, percent wasted (expired + trashed), and average shelf life.

## Stage 2 demo (5–15 minutes)

1. Show this README (collections, primary keys, foreign keys, indexes).
2. Show `backend/db.js` (indexes) and `backend/seed.js` (sample roommates/categories/fridges/items).
3. **Requirement 1:** On Fridge, add an item, edit its status (for example in-fridge → eaten), then delete an item.
4. **Requirement 2:** Open Report, set an expiry range and a roommate or category, run the report. Change an item's status on the Fridge tab, run the report again, and show eaten/wasted percents change.
5. **Dynamic UI:** Show `GET /api/roommates`, `GET /api/categories`, and `GET /api/fridges` populating the `<select>` options in `ItemsPage.jsx` and `ReportPage.jsx`.

## AI Usage

- **Tools:** Cursor (Grok) for scaffolding the MERN app, REST routes, and React pages.
- **Assisted with:** project structure, MongoDB aggregation for the report, and UI layout.
- **Verified by:** running the API locally, checking create/update/delete against Atlas, and confirming dropdowns and report stats come from the database rather than hardcoded lists.
