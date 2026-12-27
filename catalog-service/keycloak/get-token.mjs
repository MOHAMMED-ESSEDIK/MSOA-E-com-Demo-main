// Authorization Code + PKCE, driving the Keycloak login and consent pages (for tests).
// Usage: node keycloak/get-token.mjs <user> <client> [scopes]
import { randomBytes, createHash } from "node:crypto";

export async function getToken(user, clientId, scope = "openid", password = "demo123") {
  const KC = process.env.KC_URL ?? "http://localhost:8090";
  const base = `${KC}/realms/msoa/protocol/openid-connect`;
  const redirect = "http://localhost:8765/callback";
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const jar = new Map();

  async function call(url, form) {
    const res = await fetch(url, {
      method: form ? "POST" : "GET",
      body: form && new URLSearchParams(form),
      redirect: "manual",
      headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    return res;
  }

  let res = await call(`${base}/auth?` + new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, response_type: "code", scope,
    code_challenge: challenge, code_challenge_method: "S256"
  }));

  for (let step = 0; step < 8; step++) {
    const location = res.headers.get("location");
    if (location?.startsWith(redirect)) {
      const code = new URL(location).searchParams.get("code");
      if (!code) throw new Error(`Authorization refused: ${location}`);
      const token = await fetch(`${base}/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code", client_id: clientId, code,
          redirect_uri: redirect, code_verifier: verifier
        })
      });
      const data = await token.json();
      if (!token.ok) throw new Error(JSON.stringify(data));
      return data.access_token;
    }
    if (location) { res = await call(new URL(location, KC)); continue; }

    const html = await res.text();
    const action = /<form[^>]*action="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&");
    if (!action) throw new Error(`Unexpected page (HTTP ${res.status})`);
    const consentCode = /name="code" value="([^"]+)"/.exec(html)?.[1];
    res = await call(new URL(action, KC),
      consentCode ? { code: consentCode, accept: "Yes" } : { username: user, password });
  }
  throw new Error("Login did not complete.");
}

if (process.argv[1]?.endsWith("get-token.mjs")) {
  const [user, clientId, ...scopes] = process.argv.slice(2);
  console.log(await getToken(user, clientId, ["openid", ...scopes].join(" ")));
}
