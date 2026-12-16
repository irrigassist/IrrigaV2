# First live sign-in test (Phase 5, step 5.2): what to do, in order
Never put passwords in chat or in files. Use the three test accounts only.

## A. Give each test account a staff record (this is what grants a role)
1. Firebase console > **Authentication > Users**: copy the **User UID** of each of the three test accounts.
2. **Firestore Database > Start collection**: Collection ID `subdivisions` > Document ID `duliajan` > add one field `name` (string) = `Duliajan Sub Division` > Save.
3. Open that `duliajan` document > **Start collection** > Collection ID `staff` > Document ID = the **AEE test account's UID** > fields:
   `name` (string) `Test AEE` · `role` (string) `AEE` · `active` (**boolean**, true) · `email` (string) the AEE test email.
4. Add two more documents in `staff` the same way: the SO's UID with `role` = `SO`, and the SA's UID with `role` = `SA`.
   Careful: `role` is capital letters exactly; `active` must be the boolean true, not the text "true". Anything else is refused on purpose.

## B. Publish the minimal rules
**Firestore Database > Rules** tab > replace everything with the contents of `firebase/firestore.rules.stage1` > **Publish**.
(They let a signed-in person read only their own staff record. They are NOT the full rules; those come in step 5.3 and are tested first.)

## C. Put the app on an https address Firebase trusts
Sign-in will not work from a file or an unknown address. Choose one:
- **Firebase Hosting (recommended; the project is ready).** On a computer with Node.js: `npm install -g firebase-tools`, `firebase login`,
  then in the project folder `firebase deploy --only hosting`. The app appears at https://irriga-assist.web.app (already trusted).
- **Another host (GitHub Pages, Netlify...).** Then add its domain in Firebase console > Authentication > Settings > **Authorized domains**.

## D. Try it (on the phone, in Chrome)
1. Open `https://irriga-assist.web.app/index.html?account=1`, unlock with your PIN, open **Settings**, scroll to **Account (test)**.
2. Sign in with each test account. Expected: AEE shows role AEE, SO shows SO, SA shows SA. The app's screens do not change yet.
3. Try a wrong password: you should see "Email or password is not correct."
4. Tell me exactly what you see on each account, and any message that looks wrong.
Open question to watch for: if a role shows "none" with "could not be read", the rules or the staff record are the cause (step A or B).
