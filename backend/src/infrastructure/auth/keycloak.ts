import jwksClient from "jwks-rsa";
import jwt, { JwtHeader, SigningKeyCallback } from "jsonwebtoken";

// issuer é a URL vista pelo navegador (vai no "iss" do token);
// jwksUri é a URL vista de dentro do container, pra buscar as chaves públicas
const issuer = process.env.KEYCLOAK_ISSUER as string;
const jwksUri = process.env.KEYCLOAK_JWKS_URI as string;

const client = jwksClient({
  jwksUri,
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
  name?: string;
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
