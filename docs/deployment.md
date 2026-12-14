# Deployment Guide

## Environments

| Environment | Branch | URL |
|-------------|--------|-----|
| Development | `main` | dev.example.com |
| Staging | `staging` | staging.example.com |
| Production | `main` (tagged) | example.com |

## Infrastructure

### Kubernetes (Production)

```bash
# Apply manifests
kubectl apply -f k8s/

# Check status
kubectl get pods -n portfolio
kubectl get svc -n portfolio
```

#### Key Resources

- **Deployment**: api-gateway, workers, websocket servers
- **StatefulSet**: postgres, timescaledb, redis
- **Service**: ClusterIP for internal, LoadBalancer for ingress
- **ConfigMap**: Application config
- **Secret**: API keys, database passwords
- **Ingress**: TLS termination, routing
- **HPA**: CPU/memory based scaling

### Docker Compose (Staging/Dev)

```bash
# Staging
docker-compose -f docker-compose.yml -f docker-compose.staging.yml up -d

# Development
docker-compose up -d
```

## CI/CD Pipeline

### GitHub Actions

```yaml
# .github/workflows/ci.yml
on: [push, pull_request]
jobs:
  lint-and-typecheck:
  test:
  docker:
    needs: [lint-and-typecheck, test]
    if: github.event_name == 'push'
  deploy-staging:
    needs: docker
    if: github.ref == 'refs/heads/staging'
  deploy-production:
    needs: docker
    if: startsWith(github.ref, 'refs/tags/v')
```

### Deployment Triggers

- **Staging**: Push to `staging` branch
- **Production**: Push version tag (`v1.0.0`)

## Secrets Management

### GitHub Actions Secrets

| Secret | Description |
|--------|-------------|
| `DATABASE_URL` | Production PostgreSQL connection |
| `TIMESCALEDB_URL` | Production TimescaleDB connection |
| `REDIS_URL` | Production Redis connection |
| `SECRET_KEY` | JWT signing key |
| `GITHUB_APP_PRIVATE_KEY` | CodeSense GitHub App |
| `LLM_API_KEY` | Anthropic/OpenAI API key |
| `MARKET_DATA_API_KEY` | Twelve Data / other provider |
| `KUBECONFIG` | Kubernetes cluster access |

### Kubernetes Secrets

```bash
# Create from literal
kubectl create secret generic portfolio-secrets \
  --from-literal=DATABASE_URL=... \
  --from-literal=SECRET_KEY=... \
  -n portfolio

# Or from file
kubectl create secret generic portfolio-secrets \
  --from-file=.env.production \
  -n portfolio
```

## Database Migrations

### Production

```bash
# Run as Kubernetes Job
kubectl apply -f k8s/jobs/migrate.yaml

# Or manually
kubectl exec -it deployment/api-gateway -n portfolio -- alembic upgrade head
```

### Rollback

```bash
# Check history
kubectl exec -it deployment/api-gateway -n portfolio -- alembic history

# Downgrade
kubectl exec -it deployment/api-gateway -n portfolio -- alembic downgrade -1
```

## Scaling

### Horizontal Pod Autoscaler

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api-gateway-hpa
  namespace: portfolio
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: api-gateway
  minReplicas: 3
  maxReplicas: 20
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

### Celery Workers

```bash
# Scale deployment
kubectl scale deployment codesense-worker --replicas=10 -n portfolio
kubectl scale deployment marketpulse-worker --replicas=5 -n portfolio

# Or use KEDA for queue-based scaling
```

## Monitoring

### Health Checks

```bash
# API Gateway
curl https://api.example.com/health
curl https://api.example.com/ready

# Workers (via Flower)
kubectl port-forward svc/flower 5555:5555 -n portfolio
```

### Logs

```bash
# Structured JSON logs
kubectl logs -f deployment/api-gateway -n portfolio | jq .

# Filter by level
kubectl logs -f deployment/api-gateway -n portfolio | jq 'select(.level=="error")'
```

### Metrics

- **Grafana**: https://grafana.example.com
- **Prometheus**: https://prometheus.example.com

## Rollback Procedure

```bash
# 1. Check current deployment
kubectl rollout history deployment/api-gateway -n portfolio

# 2. Rollback to previous revision
kubectl rollout undo deployment/api-gateway -n portfolio

# 3. Verify
kubectl rollout status deployment/api-gateway -n portfolio

# 4. If needed, rollback database
kubectl exec -it deployment/api-gateway -n portfolio -- alembic downgrade -1
```

## Disaster Recovery

### Database Backup

```bash
# Automated (cronjob in cluster)
# Manual
kubectl exec postgres-0 -n portfolio -- pg_dump -U postgres portfolio > backup.sql

# Restore
kubectl exec -i postgres-0 -n portfolio -- psql -U postgres portfolio < backup.sql
```

### Point-in-Time Recovery

TimescaleDB supports PITR via WAL archiving. Configure in `postgresql.conf`:

```conf
wal_level = replica
archive_mode = on
archive_command = 'cp %p /archive/%f'
```

## Security

### Network Policies

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-gateway-policy
  namespace: portfolio
spec:
  podSelector:
    matchLabels:
      app: api-gateway
  policyTypes: [Ingress, Egress]
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          name: ingress-nginx
    ports:
    - protocol: TCP
      port: 8000
  egress:
  - to:
    - podSelector:
        matchLabels:
          app: postgres
    ports:
    - protocol: TCP
      port: 5432
  - to:
    - podSelector:
        matchLabels:
          app: redis
    ports:
    - protocol: TCP
      port: 6379
```

### TLS

- Ingress handles TLS termination (cert-manager + Let's Encrypt)
- Internal communication: mTLS via service mesh (Istio/Linkerd) or plain HTTP in trusted VPC

## Checklist

### Pre-deploy
- [ ] All CI checks pass
- [ ] Database migrations tested on staging
- [ ] Secrets updated
- [ ] Capacity planning reviewed
- [ ] Rollback plan documented

### Post-deploy
- [ ] Health checks passing
- [ ] Metrics normal
- [ ] Error rate < 0.1%
- [ ] Latency p99 < 500ms
- [ ] Smoke tests pass