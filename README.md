# TEX CHAT

A responsive messaging app built with React, TypeScript, Vite and Supabase.

## Features in this build
- Email/password sign-up and sign-in
- User profiles
- Real-time one-to-one and group conversations
- Live message updates
- Image and document attachments (20 MB limit)
- Responsive dark UI with light-mode toggle

Voice/video calling, message editing/deletion, reactions, read receipts, typing indicators, push notifications and end-to-end encryption are not implemented.

## Setup
1. Install Node.js 20 or later.
2. Create a project at https://supabase.com/dashboard.
3. In Project Settings -> API, copy the Project URL and anon/public key.
4. Copy `.env.example` to `.env.local` and fill in the two values.
5. Open SQL Editor in Supabase and run the complete `supabase/schema.sql` file.
6. In Authentication -> URL Configuration, add your local and deployed app URLs.
7. In Authentication -> Providers -> Email, keep Email enabled. For testing, email confirmation can be configured in the Supabase Auth settings.
8. Run `npm install` and `npm run dev`.

## Environment
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

Only use the anon/public key in the browser. Never expose the service_role key or database password.

## Build
```bash
npm run build
```

Review database policies before inviting users. This is a starter implementation, not an end-to-end encrypted or production-hardened messaging service.
