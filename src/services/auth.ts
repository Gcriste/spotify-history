import { createAuthClient } from 'better-auth/react'
import { inferAdditionalFields } from 'better-auth/client/plugins'

/**
 * Browser-side auth client — a typed transport over `/api/auth/*`, which is
 * served by `src/lib/auth.ts` via `src/app/api/auth/[...all]/route.ts`.
 */
export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({
      user: {
        firstName: { type: 'string' },
        lastName: { type: 'string' }
      }
    })
  ]
})

export const { signIn, signUp, signOut, useSession, updateUser } = authClient
