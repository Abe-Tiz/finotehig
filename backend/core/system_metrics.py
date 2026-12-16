"""Host and process metrics, with a Linux procfs fallback when psutil is absent."""

from __future__ import annotations

import os
import shutil
import threading
import time

_cpu_lock = threading.Lock()
_previous_cpu: tuple[int, int] | None = None


def _cpu_percent_procfs() -> float | None:
    global _previous_cpu
    try:
        with open("/proc/stat", encoding="ascii") as stat_file:
            values = [int(value) for value in stat_file.readline().split()[1:]]
        idle = values[3] + (values[4] if len(values) > 4 else 0)
        total = sum(values)
        with _cpu_lock:
            previous = _previous_cpu
            _previous_cpu = (total, idle)
        if previous is None:
            return None
        total_delta = total - previous[0]
        idle_delta = idle - previous[1]
        return round(100 * (total_delta - idle_delta) / total_delta, 1) if total_delta > 0 else None
    except (OSError, ValueError, IndexError):
        return None


def _proc_memory_percent() -> float | None:
    try:
        values = {}
        with open("/proc/meminfo", encoding="ascii") as meminfo:
            for line in meminfo:
                key, raw = line.split(":", 1)
                if key in {"MemTotal", "MemAvailable"}:
                    values[key] = int(raw.strip().split()[0])
        total, available = values["MemTotal"], values["MemAvailable"]
        return round(100 * (total - available) / total, 1) if total else None
    except (OSError, ValueError, KeyError, IndexError):
        return None


def _proc_network_bytes() -> tuple[int | None, int | None]:
    try:
        received = sent = 0
        with open("/proc/net/dev", encoding="ascii") as netdev:
            for line in list(netdev)[2:]:
                interface, counters = line.split(":", 1)
                if interface.strip() == "lo":
                    continue
                values = [int(value) for value in counters.split()]
                received += values[0]
                sent += values[8]
        return received, sent
    except (OSError, ValueError, IndexError):
        return None, None


def _proc_rss_mb() -> float | None:
    try:
        with open("/proc/self/status", encoding="ascii") as status:
            for line in status:
                if line.startswith("VmRSS:"):
                    return round(int(line.split()[1]) / 1024, 1)
    except (OSError, ValueError, IndexError):
        pass
    return None


def _proc_threads() -> int | None:
    try:
        with open("/proc/self/status", encoding="ascii") as status:
            for line in status:
                if line.startswith("Threads:"):
                    return int(line.split()[1])
    except (OSError, ValueError, IndexError):
        pass
    return None


def _proc_uptime_seconds() -> int:
    try:
        with open("/proc/self/stat", encoding="ascii") as stat_file:
            fields = stat_file.read().rsplit(")", 1)[1].split()
        start_ticks = int(fields[19])
        with open("/proc/uptime", encoding="ascii") as uptime_file:
            system_uptime = float(uptime_file.readline().split()[0])
        return max(0, int(system_uptime - start_ticks / os.sysconf("SC_CLK_TCK")))
    except (OSError, ValueError, IndexError, TypeError):
        return int(time.monotonic())


def get_host_metrics(celery_broker_url: str | None = None) -> dict:
    """Collect host/process signals without making host metrics depend on psutil."""
    values = {
        "cpu_percent": None,
        "memory_percent": None,
        "disk_percent": None,
        "network_rx_bytes": None,
        "network_tx_bytes": None,
        "process_threads": None,
        "process_rss_mb": None,
        "uptime_seconds": None,
        "queue_depth": None,
    }

    try:
        import psutil

        process = psutil.Process(os.getpid())
        values.update({
            "cpu_percent": psutil.cpu_percent(),
            "memory_percent": psutil.virtual_memory().percent,
            "disk_percent": psutil.disk_usage("/").percent,
            "network_rx_bytes": psutil.net_io_counters().bytes_recv,
            "network_tx_bytes": psutil.net_io_counters().bytes_sent,
            "process_threads": process.num_threads(),
            "process_rss_mb": round(process.memory_info().rss / 1024 / 1024, 1),
            "uptime_seconds": int(time.time() - process.create_time()),
        })
    except Exception:
        try:
            values["disk_percent"] = round(100 * (1 - shutil.disk_usage("/").free / shutil.disk_usage("/").total), 1)
        except (OSError, ZeroDivisionError):
            pass
        values.update({
            "cpu_percent": _cpu_percent_procfs(),
            "memory_percent": _proc_memory_percent(),
            "process_threads": _proc_threads(),
            "process_rss_mb": _proc_rss_mb(),
        })
        values["network_rx_bytes"], values["network_tx_bytes"] = _proc_network_bytes()
        values["uptime_seconds"] = _proc_uptime_seconds()

    if celery_broker_url:
        try:
            import redis

            client = redis.Redis.from_url(
                celery_broker_url,
                socket_connect_timeout=0.3,
                socket_timeout=0.3,
            )
            values["queue_depth"] = client.llen("celery")
            client.close()
        except Exception:
            pass
    return values
