# What only you can do for Phase 5 (about 30 minutes, free, no card needed)

Do NOT enable billing at any point. If a screen asks you to "upgrade" or add a card, stop and tell me.

1. Sign in to https://console.firebase.google.com with a Google account the department controls (not a personal one that one person owns alone).
2. **Add project** -> name it e.g. `irriga-duliajan` -> turn Google Analytics OFF -> Create.
3. Make sure the plan says **Spark (no cost)**. (Bottom-left of the console.)
4. **Build > Authentication > Get started > Sign-in method > Email/Password > Enable**. Leave "Email link" off.
   Then look under Authentication > Settings > **User actions**: if you see "Enable create (sign-up)", tell me what it says (I will explain what to choose).
5. **Build > Firestore Database > Create database** -> choose **Production mode** -> location: the closest Asia region (e.g. `asia-south1`, Mumbai). The location cannot be changed later.
6. **Build > Hosting > Get started** (just click through; we deploy later).
7. **Project settings (gear) > General > Your apps > Web app (</>)** -> nickname `irriga-web` -> do NOT tick "Firebase Hosting" here -> Register.
   Copy the config block it shows (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId) and send it to me. These values are
   identifiers, not passwords: they are meant to be inside the app. Security comes from sign-in and the rules.
8. **Authentication > Users > Add user**: create the AEE's account (email + a temporary password). Send me only the email, never the password.
9. Tell me: who will be the first test SA, SO and AEE (names and email addresses), so we can create 3 test accounts. Use test accounts first, not real staff.

Quota note (verify on the current Firebase pricing page before relying on it, limits change): the Spark plan has daily limits on Firestore reads
and writes. For 10-15 staff active 3-4 days a month this should be comfortable, but the app is designed to read and write as little as possible.
