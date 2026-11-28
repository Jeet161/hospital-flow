# Operations Runbook

## Deployments
1. **Migrations**: Run `pnpm db:migrate` prior to rolling out new versions.
2. **Container Build**: Build using the multi-stage Dockerfile:
   ```bash
   docker build -t hospitalflow:latest .
   ```
3. **Rollback**: In case of deployment regression, roll back the container image to the prior digest. Prisma migrations are backwards compatible.

## Incident Management & Common Scenarios

### 1. Database Connection Spikes
- **Cause**: High concurrency under peak hospital hours.
- **Remedy**: Ensure `DATABASE_URL` connects via Neon's pooled connection endpoint (`-pooler`). Prisma connection pool is tuned for serverless workloads.

### 2. Department Queue Congestion
- **Symptom**: Congestion flag raised in Admin Console (`waitingCount >= 3 * openCounters`).
- **Remedy**: Use the **What-If Capacity Simulator** in `/admin` to preview the impact of opening an additional counter, then click **Apply & Open Counter**.

### 3. Account Lockout
- **Symptom**: Staff enters invalid credentials 5 times. Account locks for 15 minutes.
- **Remedy**: An administrator can reset `failedLogins = 0` and `lockedUntil = null` on the user's record in `staff_users`.

### 4. Backup & Disaster Recovery
- Point-in-time recovery (PITR) is natively available in Neon up to 30 days. In the event of catastrophic data corruption, restore the branch to the desired minute directly via the Neon CLI or web console.
