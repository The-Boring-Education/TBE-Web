---
status: accepted
---

# Workshop Seats live on the webinar and are capped when checkout starts

A learner's Seat in a paid Workshop or Cohort is an entry in that webinar's `enrolledUsersList`, added by one atomic update whose filter refuses a second entry for the same learner. Capacity is checked only when checkout starts, never when a paid order is fulfilled. Joining and community links are attendee-only and are returned only by the signed-in learner's dashboard API.

We chose this for three reasons:

- The attendee list already lives on the webinar, and the certificate check and admin views read it there. A workshop holds at most a few hundred Seats, far below MongoDB's document size limit.
- A learner who has paid must always get their seat. Refusing after payment means a refund and a let-down learner, which costs more than one extra seat in a live session.
- Links shown only behind login, to the people who hold a seat, stay out of public pages, search results and the public API.

## Considered options

- **A separate Seats collection** with a unique `{ webinarId, userId }` index: the database enforces uniqueness and it scales further, but attendees would be split across two places that certificates and admin views both read, and the ~900 legacy registrations would need moving. Not now; it's easy to adopt later.
- **Holding a seat when checkout starts**, as a reservation that expires: an exact cap, but it needs expiry and cleanup, and abandoned checkouts would block real buyers for the length of the hold.
- **Refusing at fulfillment when full:** never oversells, but takes money without giving a seat.
- **Emailing the joining link:** simplest for learners, but links in inboxes get forwarded and there is no record of who was sent what. Left out for now.

## Consequences

- A workshop can end a few seats over capacity: an order created before it filled can still be paid. Admins see seats taken against capacity.
- Every new Seat must go through the guarded update. A bare `$addToSet` doesn't deduplicate subdocuments, because each attempt carries its own `_id`, timestamp and order id.
- Every public response with webinar data must use the public webinar shape, including future ones such as Site Search entries.
- Anyone holding a joining link can share it. We accept that; the attendee list shows who paid.
