"""Low-cardinality Prometheus metrics for HTTP and host health."""

from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, Counter, Gauge, Histogram, generate_latest

REGISTRY = CollectorRegistry()
HTTP_REQUESTS = Counter(
    "catchy_http_requests_total", "Completed HTTP requests",
    ("method", "route", "status"), registry=REGISTRY,
)
HTTP_DURATION = Histogram(
    "catchy_http_request_duration_seconds", "HTTP request latency",
    ("method", "route"),
    buckets=(.01, .025, .05, .1, .25, .5, 1, 2.5, 5, 10), registry=REGISTRY,
)
CPU_PERCENT = Gauge("catchy_host_cpu_percent", "Host CPU usage percent", registry=REGISTRY)
MEMORY_PERCENT = Gauge("catchy_host_memory_percent", "Host memory usage percent", registry=REGISTRY)
DISK_PERCENT = Gauge("catchy_host_disk_percent", "Host disk usage percent", registry=REGISTRY)
PROCESS_THREADS = Gauge("catchy_process_threads", "Application process thread count", registry=REGISTRY)
PROCESS_UPTIME = Gauge("catchy_process_uptime_seconds", "Application process uptime", registry=REGISTRY)
CELERY_QUEUE_DEPTH = Gauge("catchy_celery_queue_depth", "Queued Celery tasks", registry=REGISTRY)
NETWORK_RX_BYTES = Gauge("catchy_host_network_receive_bytes_total", "Host received bytes", registry=REGISTRY)
NETWORK_TX_BYTES = Gauge("catchy_host_network_transmit_bytes_total", "Host transmitted bytes", registry=REGISTRY)


def observe_request(method: str, route: str, status: int, duration_seconds: float) -> None:
    # Route templates keep cardinality bounded; never use the raw URL or IDs.
    labels = (method, route, str(status))
    HTTP_REQUESTS.labels(*labels).inc()
    HTTP_DURATION.labels(method, route).observe(max(0, duration_seconds))


def scrape_metrics():
    import os
    from core.system_metrics import get_host_metrics

    stats = get_host_metrics(os.getenv("CELERY_BROKER_URL"))
    for key, gauge in (
        ("cpu_percent", CPU_PERCENT),
        ("memory_percent", MEMORY_PERCENT),
        ("disk_percent", DISK_PERCENT),
        ("process_threads", PROCESS_THREADS),
        ("uptime_seconds", PROCESS_UPTIME),
        ("network_rx_bytes", NETWORK_RX_BYTES),
        ("network_tx_bytes", NETWORK_TX_BYTES),
        ("queue_depth", CELERY_QUEUE_DEPTH),
    ):
        if stats.get(key) is not None:
            gauge.set(stats[key])
    return generate_latest(REGISTRY), CONTENT_TYPE_LATEST
