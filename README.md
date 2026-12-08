# TEX CHAT

TEX CHAT is a responsive messaging application built with React, TypeScript, Vite and Firebase.

## Current functionality
- Google sign-in using Firebase Authentication
- User profile records and online presence on sign-in
- Real-time one-to-one conversations using Cloud Firestore
- Live message updates and message history
- Group conversation creation with selected registered members
- Image and document uploads using Firebase Storage (20 MB limit)
- Responsive desktop and mobile layout
- Dark interface with a light-mode toggle
- Firestore and Storage security-rule starting points

## Run locally
1. Install Node.js 20 or later.
2. Run \`npm install\`.
3. Copy \`.env.example\` to \`.env.local\` and add your Firebase Web App configuration.
4. In Firebase Console, enable Google under Authentication > Sign-in method.
5. Create a Cloud Firestore database and enable Firebase Storage.
6. Add \`localhost\` and your deployed domain to Authentication > Settings > Authorized domains.
7. Run \`npm run dev\`.

## Firebase configuration
Register a Web App in [Firebase Console](https://console.firebase.google.com/). Copy its browser configuration values into \`.env.local\`:

\`\`\`env
VITE_FIREBASE_API_KEY=your-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
\`\`\`

These are Firebase browser-app configuration values, not service-account credentials. Never commit private service-account keys.

## Deploy Firebase rules
Install the Firebase CLI and link your Firebase project:

\`\`\`bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,storage
\`\`\`

## Build
\`\`\`bash
npm run build
\`\`\`

## Important implementation notes
This repository currently provides one-to-one and group text conversations, plus image/document attachments. Group administration, message editing/deletion/reactions, read receipts, typing indicators, push notifications, WebRTC voice/video calls, end-to-end encryption and server-side abuse prevention are not implemented. Do not describe this build as end-to-end encrypted or production-hardened. Test and review the Firebase rules for your exact deployment before inviting real users.
