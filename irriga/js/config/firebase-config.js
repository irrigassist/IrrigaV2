/* Firebase web-app configuration for the Irriga test project. These values are public identifiers, not secrets: they are meant to
   be shipped inside the app. Access is controlled by sign-in and by the Firestore security rules, never by hiding these. */
(function (g) {
  var I = g.Irriga = g.Irriga || {};
  I.firebaseConfig = {
    apiKey: 'AIzaSyCe0CZfy-txfk5nZBn08fovw4Q4g1QWkMI',
    authDomain: 'irriga-assist.firebaseapp.com',
    projectId: 'irriga-assist',
    storageBucket: 'irriga-assist.firebasestorage.app',
    messagingSenderId: '80900742163',
    appId: '1:80900742163:web:3d30ff19700b6ce42673e6'
  };
  I.subdivisionId = 'duliajan';     // the one Sub-Division of version 1: Firestore path subdivisions/duliajan/...
})(window);
