# ManaBill — Supabase Email Templates

All templates match the ManaApps / ManaBill design system (`#0284c7` → `#0369a1` sky-blue gradient, `#f97316` orange accent, `#f8fafc` background, pill buttons, rounded cards).

Go to **Supabase Dashboard → Authentication → Emails → Templates** and paste each template:

| Supabase Template | File | In use by this app? | Suggested Subject |
| --- | --- | --- | --- |
| **Confirm signup** | `confirm-signup.html` | **Yes** (Sign up & Resend confirmation) | `Confirm your ManaBill account` |
| **Reset password** | `reset-password.html` | **Yes** (Forgot password) | `Reset your ManaBill password` |
| **Change email address** | `change-email.html` | Optional (ready if you add email change later) | `Confirm your new ManaBill email` |

Not currently used by the app (you can leave Supabase defaults for now):
- *Invite user*
- *Magic link*
- *Reauthentication*

### Notes
- Logo URLs: header uses `https://www.manaapps.in/ManaBill.png`, footer uses `https://www.manaapps.in/ManaApps.png` (and the compact MA icon is `https://www.manaapps.in/Logo.png`).
- Keep `{{ .ConfirmationURL }}`, `{{ .Email }}`, and `{{ .NewEmail }}` untouched — Supabase replaces these automatically when sending.
- Also make sure **Authentication → URL Configuration → Redirect URLs** includes `http://localhost:3000/reset-password` (and your production `/reset-password` URL) for the password reset flow.
