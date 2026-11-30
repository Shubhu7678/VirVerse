import { OAuth2Client } from 'google-auth-library';

let client;

// Checks a Google ID token (the "credential" the Sign in with Google button returns) and returns who it belongs to.
// Google signs the token; verifyIdToken checks the signature, the expiry and that it was issued for OUR client id.
// Kept on an object so tests can replace it without calling Google.
export const googleVerifier = {
  async verify(credential) {
    const audience = process.env.GOOGLE_CLIENT_ID;
    client ??= new OAuth2Client();
    const ticket = await client.verifyIdToken({ idToken: credential, audience });
    const payload = ticket.getPayload();
    return {
      sub: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      name: payload.name,
    };
  },
};

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID);
