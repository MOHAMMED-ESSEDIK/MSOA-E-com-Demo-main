// Creates the lab realm, roles, scopes, clients and demo users. LAB USE ONLY.
// Usage: KC_URL=http://localhost:8090 KC_ADMIN=admin KC_ADMIN_PASSWORD=... node keycloak/setup.mjs
const KC = process.env.KC_URL ?? "http://localhost:8090";
const REALM = "msoa";
const password = process.env.KC_ADMIN_PASSWORD;
if (!password) throw new Error("Set KC_ADMIN_PASSWORD.");

const login = await fetch(`${KC}/realms/master/protocol/openid-connect/token`, {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "password", client_id: "admin-cli",
    username: process.env.KC_ADMIN ?? "admin", password
  })
});
if (!login.ok) throw new Error(`Admin login failed: ${login.status}`);
const { access_token } = await login.json();

async function api(method, path, body) {
  const res = await fetch(`${KC}/admin/realms${path}`, {
    method,
    headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json" },
    body: body && JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

await api("POST", "", { realm: REALM, enabled: true, accessTokenLifespan: 900 }); // 15 min
const r = `/${REALM}`;

for (const name of ["ADMIN", "SUPPLIER", "CUSTOMER"]) await api("POST", `${r}/roles`, { name });
const role = name => api("GET", `${r}/roles/${name}`);

for (const name of ["products.read", "products.write", "catalog-audience"]) {
  await api("POST", `${r}/client-scopes`, {
    name, protocol: "openid-connect",
    attributes: {
      "include.in.token.scope": String(name !== "catalog-audience"),
      "display.on.consent.screen": String(name !== "catalog-audience")
    },
    protocolMappers: name !== "catalog-audience" ? [] : [{
      name: "aud-catalog", protocol: "openid-connect", protocolMapper: "oidc-audience-mapper",
      config: { "included.custom.audience": "catalog-service", "access.token.claim": "true" }
    }]
  });
}
const scopes = await api("GET", `${r}/client-scopes`);
const scopeId = name => scopes.find(s => s.name === name).id;

async function client(clientId, extra, { defaults = [], optional = [] } = {}) {
  await api("POST", `${r}/clients`, {
    clientId, protocol: "openid-connect", publicClient: true,
    standardFlowEnabled: true, directAccessGrantsEnabled: false, implicitFlowEnabled: false,
    ...extra,
    attributes: { "pkce.code.challenge.method": "S256", ...extra.attributes }
  });
  const [{ id }] = await api("GET", `${r}/clients?clientId=${clientId}`);
  for (const s of defaults) await api("PUT", `${r}/clients/${id}/default-client-scopes/${scopeId(s)}`);
  for (const s of optional) await api("PUT", `${r}/clients/${id}/optional-client-scopes/${scopeId(s)}`);
  return id;
}

const web = { redirectUris: ["http://localhost:5173/*", "http://localhost:8765/callback"], webOrigins: ["http://localhost:5173"] };
await client("msoa-frontend", web, { defaults: ["catalog-audience"] });

// The partner: consent required, and only the SUPPLIER role can enter its tokens.
const portal = await client("supplier-portal",
  { redirectUris: ["http://localhost:8765/callback"], consentRequired: true, fullScopeAllowed: false },
  { defaults: ["catalog-audience"], optional: ["products.read", "products.write"] });
await api("POST", `${r}/clients/${portal}/scope-mappings/realm`, [await role("SUPPLIER")]);

// Only used to test expiry: its tokens live 2 seconds.
await client("expiry-test",
  { redirectUris: ["http://localhost:8765/callback"], attributes: { "access.token.lifespan": "2" } },
  { defaults: ["catalog-audience"] });

for (const [username, roleName] of [
  ["admin1", "ADMIN"], ["supplier-a", "SUPPLIER"], ["supplier-b", "SUPPLIER"], ["customer1", "CUSTOMER"]
]) {
  await api("POST", `${r}/users`, {
    username, enabled: true, emailVerified: true, email: `${username}@msoa.test`,
    firstName: username, lastName: "Demo",
    credentials: [{ type: "password", value: "demo123", temporary: false }]
  });
  const [{ id }] = await api("GET", `${r}/users?username=${username}&exact=true`);
  await api("POST", `${r}/users/${id}/role-mappings/realm`, [await role(roleName)]);
}
console.log("Realm 'msoa' ready. Demo users use the password demo123.");
