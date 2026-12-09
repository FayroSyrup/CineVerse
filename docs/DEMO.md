# Demo script (about 7 minutes)

Before you start: reset the database, then start the API and the GUI (see docs/SETUP.md).

## 1. The idea (30 seconds)
CineVerse records who changed what, when and why, in an audit log filled by database triggers.
The app tells the database who is acting, so the log shows the real user.

## 2. A user changes data
1. Log in as ayan@example.com / Demo@1234.
2. Open The Hangover. It shows an average of 7.3 with 2 ratings.
3. Rate it 9, write the reason "Loved the ending", and click Save rating.
4. The average becomes 7.8 with 3 ratings. Point out: the user changed only one row, the average changed by itself.

## 3. The admin follows the change (WHY and HOW)
1. Log out, then log in as admin@cineverse.com / Admin@1234.
2. Open The Hangover. The table "How the average rating changed" shows 7.3 to 7.8, caused by the rating of 9 from ayan.
3. Open Audit log. Filter Table = RATINGS and User = ayan. Open the newest record.
4. Show the before and after values, the reason, and under "This change caused" the automatic update of the movie (origin CASCADE).

## 4. A derived value (HOW)
1. Open Inception. Set Box office earning to 850000000 with the reason "Studio report correction". Save.
2. Total earning becomes 890,000,000 (a trigger adds stream and box office).
3. In the Audit log, the new MOVIE_EARNINGS row lists box_office_earning and total_earning as changed.

## 5. A whole transaction (WHERE)
1. Open Provenance, then "Why: deleted records".
2. Open the USERS record deleted by admin@cineverse.com ("Account closed on request").
3. Click the transaction number. It shows 3 changes saved together: the rating deleted, the movie average fixed automatically, and the user deleted.

## 6. Who did what (WHERE)
Open the "Where: activity by user" tab.

## 7. The database protects its own history
Open DBeaver and run these two commands:
    DELETE FROM audit_log;
Expected: ORA-20001: audit_log is append only
    UPDATE movies SET subtitle = 'Edited directly in the database' WHERE movie_id = 2;
Then refresh the Audit log. The change appears with actor DB:CINEVERSE and no reason. A change made outside the app is still recorded.

## After the demo
Run the reset script to remove the demo changes.