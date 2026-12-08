// =====================================================================
// Firebase settings
//
// Leave apiKey empty to run in LOCAL DEMO MODE: accounts and progress are
// saved only on this phone/browser (good for testing and for your demo).
//
// To use a real online database (Firebase Auth + Cloud Firestore):
//   1. Go to https://console.firebase.google.com → Add project
//   2. Build → Authentication → Get started → enable "Email/Password"
//      (and "Anonymous" if you want the Guest button to sync too)
//   3. Build → Firestore Database → Create database
//   4. Project settings → Your apps → Web app (</>) → copy the config here
//   5. Authentication → Settings → Authorized domains → add
//      <your-github-username>.github.io
// See README.md for the Firestore security rules to paste in.
// =====================================================================
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};
