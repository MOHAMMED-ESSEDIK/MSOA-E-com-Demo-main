# Lab 9 — Catalog runbook

Assumes minikube (your StatefulSet uses the `standard` storage class). Run from `catalog-service/`.

## 0. Prepare
```bash
minikube start --cpus=4 --memory=6g
minikube addons enable metrics-server
npm install
docker build -t redlerty/catalog-service:1.2 .
minikube image load redlerty/catalog-service:1.2
./certs/generate.sh
```

## 1. Deploy
```bash
set -a; source .env.mongo; set +a
kubectl create secret generic catalog-mongodb-secret \
  --from-literal=MONGO_ROOT_USERNAME="$MONGO_ROOT_USERNAME" \
  --from-literal=MONGO_ROOT_PASSWORD="$MONGO_ROOT_PASSWORD" \
  --from-literal=MONGO_CATALOG_USERNAME="$MONGO_CATALOG_USERNAME" \
  --from-literal=MONGO_CATALOG_PASSWORD="$MONGO_CATALOG_PASSWORD"
kubectl create configmap catalog-mongodb-init --from-file=mongo-init/01-create-catalog-user.sh
kubectl create secret generic catalog-tls --from-file=certs/server/
read -rsp "Choose a Keycloak admin password: " KC_ADMIN_PASSWORD; echo; export KC_ADMIN_PASSWORD
kubectl create secret generic keycloak-admin \
  --from-literal=username=admin --from-literal=password="$KC_ADMIN_PASSWORD"
kubectl apply -f k8s/mongodb.yaml -f k8s/keycloak.yaml
kubectl apply -f deployment.yaml -f service.yaml
kubectl rollout status deployment/keycloak
kubectl rollout status deployment/catalog-deployment
```
If a secret or configmap already exists, keep it (or delete it and create it again).

## 2. Keycloak (skip if the Auth owner already provides the realm)
```bash
kubectl port-forward svc/keycloak 8090:8080      # keep open in its own terminal
node keycloak/setup.mjs                          # needs KC_ADMIN_PASSWORD
```

## 3. JWT and OAuth tests (Q7, Q12)
```bash
kubectl port-forward svc/catalog-service 8082:8082 8443:8443   # own terminal
node test/security-test.mjs | tee results-jwt-oauth.txt
```

## 4. mTLS tests (Q10)
```bash
./certs/test-mtls.sh 2>&1 | tee results-mtls.txt
```

## 5. HPA (Q2, Q3)
Calibrate with a fixed 3 Pods first (no HPA):
```bash
kubectl delete hpa catalog-hpa --ignore-not-found
kubectl scale deployment catalog-deployment --replicas=3
kubectl apply -f k8s/loadgen.yaml
kubectl top pods -l app=catalog        # wait ~1-2 min
```
Change `RPS` until the average is about 40m (regular), note it, then repeat for about 180m (flash).
To change the rate: `kubectl delete job catalog-load`, edit the file, apply again.

Then measure each scenario, starting from 3 Pods:
```bash
kubectl delete job catalog-load --ignore-not-found
kubectl scale deployment catalog-deployment --replicas=3
kubectl apply -f k8s/loadgen.yaml      # with that scenario's RPS
kubectl apply -f hpa.yaml
kubectl get hpa catalog-hpa -w         # screenshot
kubectl top pods -l app=catalog        # screenshot
kubectl describe hpa catalog-hpa       # scaling events
```
Scale-down waits about 5 minutes (default stabilization window).

## For the teammates
- **Frontend (msoa-frontend):** log in with Authorization Code + PKCE and send `Authorization: Bearer <token>`.
- **Gateway:** forward the `Authorization` header unchanged.
- **Orders, mTLS call to Catalog:** create a secret from `certs/orders.crt`, `orders.key`, `ca.crt`, mount it at `/etc/orders/tls`,
  call `https://catalog-service:8443`, and configure (check against your Spring Boot version):
```properties
spring.ssl.bundle.pem.catalog-client.keystore.certificate=file:/etc/orders/tls/orders.crt
spring.ssl.bundle.pem.catalog-client.keystore.private-key=file:/etc/orders/tls/orders.key
spring.ssl.bundle.pem.catalog-client.truststore.certificate=file:/etc/orders/tls/ca.crt
```
  then apply the `catalog-client` SSL bundle to the RestClient that calls Catalog.

## Do not share or commit
`.env.mongo`, `certs/*.key`, `ca.key`. Demo passwords in `keycloak/setup.mjs` are for the lab only.
