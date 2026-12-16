# Central monitoring stack

The application emits JSON logs to stdout and rotated JSON files. Grafana Alloy tails the files and ships them to Loki. Prometheus scrapes the token-protected `/metrics` endpoint and host exporter. Grafana provisions both data sources and the Catchy Backend dashboard. Prometheus evaluates rate-based error and latency alerts.

## Start

1. Copy `.env.example` to `.env` and set unique random values for `METRICS_TOKEN` and `GRAFANA_ADMIN_PASSWORD`.
2. Set the same `METRICS_TOKEN` in the backend environment, then restart the backend.
3. Start the stack from the repository root:

   ```sh
   docker compose --env-file observability/.env -f observability/compose.yaml up -d
   ```

4. Open Grafana at `http://localhost:3000` and select **Services → Catchy Backend**. Prometheus and Loki are bound to localhost only.

The backend exposes `/metrics` only when `METRICS_TOKEN` is set and the matching `Authorization: Bearer …` header is supplied. Prometheus receives that token from the stack environment. Keep the token secret and restrict network access to the metrics endpoint.

## Multiple application hosts

Run an Alloy agent beside each backend host and set its `LOKI_WRITE_URL` to the centrally hosted Loki push endpoint. Mount that host's `backend/logs` directory at `/var/log/catchy`. In the central Prometheus configuration, add every private backend address to the `catchy-backend` scrape target list and provision each host's node exporter target. Do not expose Loki, Prometheus, Grafana, or `/metrics` to the public internet.

The alert rules evaluate more than 100 HTTP 5xx responses in one minute and sustained P95 latency above one second. Configure a Grafana contact point with your team's notification destination to deliver alert notifications.

Application request metrics use route templates to keep label cardinality bounded. JSON log entries carry a generated request ID and never include request or response bodies; use that ID in the admin trace log search to investigate a request.
