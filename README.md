# Saurashtra Circle

A hostable Rajkot community app for neighbours and the Marwadi University community. It includes email/password sign-in and signup, live campus discussions for students, faculty, and alumni, a Firestore feed, member directory, realtime chat, events, and a persistent light/dark theme.

## Connect a Firebase project

The application code is ready to connect, but a Firebase project must be created in your Google account. Firebase credentials are not included in this repository.

1. In the [Firebase Console](https://console.firebase.google.com/), create a project and add a **Web app**. Copy its web configuration.
2. Open **Authentication → Sign-in method** and enable **Email/Password**. In **Settings → Authorized domains**, add the HTTPS domain where you will host the app.
3. Open **Firestore Database** and create a database in a region close to your community. Use production mode and publish this project's security rules.
4. Copy `.env.local.example` to `.env.local` and replace each placeholder with the matching Firebase web app value.
5. Publish [firestore.rules](./firestore.rules) in **Firestore Database → Rules** and [storage.rules](./storage.rules) in **Storage → Rules**. Enable Firebase Storage before testing photo uploads. Firestore rules allow signed-in members to read the member directory, feed, and campus discussions; create discussions with bounded content; and read or send messages only in conversations they belong to. Only member profiles with the `faculty` role can create events.
6. Install and start the app:

   ```bash
   pnpm install
   pnpm dev
   ```

   If VS Code says `pnpm` is not recognized on this machine, start the prepared local setup from its terminal with `.\start-dev.cmd`.

   Restart the development server after editing `.env.local`.

Firebase web configuration is intended to be used by a browser app. Firestore rules provide access control; do not replace them with public test rules. Email/password accounts should use strong, unique passwords. Add an email recovery flow before opening the app to a wider audience.

## Host the app

The app is a standard Next.js project and can be deployed to Vercel or another Next.js host. Import the GitHub repository, set all six `NEXT_PUBLIC_FIREBASE_*` variables from `.env.local.example` in Vercel project settings, then deploy the `main` branch. For a local production check, run `pnpm build` and `pnpm start`. Add the deployed hostname to Firebase Authentication's **Authorized domains** and publish both Firestore and Storage rules before inviting members. Never commit `.env.local`; Git ignores it.

## Features

- Sign-up and sign-in with email and password.
- Member profiles stored in Firestore with Rajkot and Gujarat community details.
- Live Firestore post feed with sample posts, member publishing, image uploads, and likes.
- Member directory and real-time one-to-one chat using Firestore listeners.
- Marwadi University campus discussion board with live Student, Faculty, and Alumni filters and audience selection when posting.
- Persistent light/dark theme toggle.
- Responsive community feed, Marwadi University discussion posts and comments, faculty-created events, and group discovery.

Firebase Authentication creates an account on the first successful sign-up. Chat members appear after they have registered and their profile has been saved.
