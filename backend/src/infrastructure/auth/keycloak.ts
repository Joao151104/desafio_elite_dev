import jwksClient from "jwks-rsa";
import jwt, { JwtHeader, SigningKeyCallback } from "jsonwebtoken";

const issuer = process.env.KEYCLOAK_ISSUER as string;

const client = jwksClient({
  jwksUri: `${issuer}/protocol/openid-connect/certs`,
  cache: true,
  rateLimit: true,
});

function getSigningKey(header: JwtHeader, callback: SigningKeyCallback): void {
  client.getSigningKey(header.kid, (err, key) => {
    if (err || !key) {
      callback(err);
      return;
    }
    callback(null, key.getPublicKey());
  });
}

export interface KeycloakTokenPayload {
  sub: string;
  email?: string;
  preferred_username?: string;
  realm_access?: { roles: string[] };
}

export function verifyKeycloakToken(token: string): Promise<KeycloakTokenPayload> {
  return new Promise((resolve, reject) => {
    jwt.verify(token, getSigningKey, { issuer, algorithms: ["RS256"] }, (err, decoded) => {
      if (err || !decoded) {
        reject(err ?? new Error("Token inválido"));
        return;
      }
      resolve(decoded as KeycloakTokenPayload);
    });
  });
}
