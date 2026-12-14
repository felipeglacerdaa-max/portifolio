import { createRemoteJWKSet, jwtVerify } from 'jose';

let cachedIssuer;
let cachedKeySet;

const invalidTokenCodes = new Set([
    'ERR_JWT_CLAIM_VALIDATION_FAILED',
    'ERR_JWT_EXPIRED',
    'ERR_JWT_INVALID',
    'ERR_JWS_INVALID',
    'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
    'ERR_JWKS_NO_MATCHING_KEY',
]);

export async function verifyAccessRequest(request, env) {
    const teamDomain = env.CF_ACCESS_TEAM_DOMAIN?.trim();
    const audience = env.CF_ACCESS_AUD?.trim();
    if (!teamDomain || !audience) {
        return { authorized: false, status: 500, message: 'Cloudflare Access is not configured.' };
    }

    let issuer;
    try {
        issuer = new URL(teamDomain.startsWith('https://') ? teamDomain : `https://${teamDomain}`).origin;
    } catch {
        return { authorized: false, status: 500, message: 'Cloudflare Access team domain is invalid.' };
    }

    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!token) {
        return { authorized: false, status: 401, message: 'Authentication required.' };
    }

    if (cachedIssuer !== issuer) {
        cachedIssuer = issuer;
        cachedKeySet = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer));
    }

    try {
        await jwtVerify(token, cachedKeySet, { issuer, audience });
        return { authorized: true };
    } catch (error) {
        if (invalidTokenCodes.has(error.code)) {
            return { authorized: false, status: 401, message: 'Invalid authentication token.' };
        }

        console.error('Cloudflare Access token verification failed:', error);
        return { authorized: false, status: 503, message: 'Authentication service is unavailable.' };
    }
}
