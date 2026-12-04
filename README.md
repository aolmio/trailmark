# Trailmark

Habit tracker PWA. Google sign-in, data stored in your own Google Drive (hidden app folder), cross-device sync, offline support, and a Cloudflare Worker that keeps the long-lived Google refresh token.

## Files

- index.html, styles.css, app.js, config.js, version.js: the app (static, no build step)
- sw.js, manifest.webmanifest, icons: PWA
- worker/worker.js: Cloudflare Worker (paste into the dashboard)

## 1. GitHub Pages

1. Create a public repository, for example `trailmark`.
2. Upload every file in this folder except the `worker` folder (keep `.nojekyll`). Upload `worker/worker.js` too if you want it versioned.
3. Settings, Pages, Source: Deploy from a branch, Branch: main, folder: / (root).
4. Your app URL is `https://USERNAME.github.io/trailmark/`. Your ALLOWED_ORIGIN is `https://USERNAME.github.io` (no path, no trailing slash).

## 2. Cloudflare Worker

1. dash.cloudflare.com, Workers & Pages, Create, Start with Hello World, name it `trailmark-auth`, Deploy.
2. Edit code, replace everything with `worker/worker.js`, Deploy.
3. Settings, Variables and Secrets, add:
   - GOOGLE_CLIENT_ID (text)
   - GOOGLE_CLIENT_SECRET (secret)
   - SESSION_SECRET (secret, 40+ random characters; changing it signs everyone out)
   - ALLOWED_ORIGIN (text, `https://USERNAME.github.io`)
4. Deploy again. Open `https://trailmark-auth.SUBDOMAIN.workers.dev/health`; it should return `{"ok":true,...}`.

## 3. Google Cloud

1. console.cloud.google.com, create a project.
2. APIs and Services, Library, enable Google Drive API.
3. Google Auth Platform, Branding: app name, support email, developer email.
4. Audience: External. Data Access: add scopes `openid`, `email`, `profile`, `https://www.googleapis.com/auth/drive.appdata`.
5. Clients, Create client, Web application. Authorized redirect URI: `https://trailmark-auth.SUBDOMAIN.workers.dev/auth/callback`. Copy the Client ID and Client secret into the Worker.
6. Audience, Publish app (In production). While the app is in Testing, Google expires refresh tokens after 7 days.

## 4. Connect the app

Edit `config.js`:

    window.TRAILMARK_CONFIG = {
      workerUrl: 'https://trailmark-auth.SUBDOMAIN.workers.dev'
    };

Commit. Open the app, Continue with Google.

## Releasing updates

Edit files on GitHub, then bump the number in `version.js` (for example 2.0.1) and commit. In the app: Settings, Check for updates, Update. The app also checks by itself every 30 minutes and shows an Update banner. Files are always fetched fresh from the network when online; the cache is only an offline fallback. "Reload fresh copy" clears the cache if anything looks stale.

## Moving from the Supabase version

Old app: Settings, Download Backup. New app: Settings, Restore backup.

## Notes

- Sync merges per habit, newest edit wins; deletes are tracked so they do not come back.
- Reminders fire while the app is open or in the background. True push when fully closed needs a push server, which is not included.
- iOS: install with Share, Add to Home Screen, then sign in inside the installed app (it has its own storage).
- Settings, Revoke access everywhere, cuts Google access for the app; may sign out other devices.
