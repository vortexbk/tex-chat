# TEX CHAT

A responsive real-time messaging app built with React, TypeScript, Vite and Firebase.

## Included in this starter
- Google sign-in with Firebase Authentication
- User profile records and online presence
- Live one-to-one conversations backed by Cloud Firestore
- Message history, live updates, unread-friendly conversation list
- Responsive dark/light interface
- Firestore and Storage security-rule starting points

## Run locally
1. Install Node.js 20 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and fill in your Firebase web app settings.
4. In Firebase Console, create a project, enable Google in Authentication, create a Cloud Firestore database and enable Storage.
5. Add your local development origin to Firebase Authentication authorized domains.
6. Run `npm run dev`.

## Firebase setup
Create a Firebase project at https://console.firebase.google.com/ and register a Web App. Copy its configuration values into `.env.local`. Never commit real service-account keys or private credentials. The `VITE_` values are browser configuration, not server secrets.

Deploy the rules with the Firebase CLI:
```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,storage
```

## Build
```bash
npm run build
```

## Security note
Review and test rules before production. This starter does not claim end-to-end encryption. Voice/video calling, push notifications, advanced group administration, moderation workflows and server-side abuse controls are not yet implemented.
