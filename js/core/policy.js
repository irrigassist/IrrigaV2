/* Irriga.Policy - the single place that answers "is this user allowed to do X".
   Today the app has one user per device, so everything is allowed. When sign-in arrives (Phase 5) these
   functions read the verified role from the account, and Firestore rules enforce the same thing on the server.
   UI hiding is never security; this only keeps the screens honest. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  I.Policy = {
    /* Division and sub-division names printed on every report belong to the Sub-Division, not to a person.
       Later: only the AEE may change them. */
    canEditOrg: function (profile) { return true; }
  };
})(window);
