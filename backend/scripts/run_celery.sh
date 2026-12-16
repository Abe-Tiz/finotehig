#!/usr/bin/env bash
# =============================================================
# Catchy Finote-hig — Celery orchestration script
# =============================================================

set -euo pipefail

# ---------- Resolve paths ----------
BACKEND_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$BACKEND_ROOT"

LOG_DIR="$BACKEND_ROOT/logs/celery"
PID_DIR="$BACKEND_ROOT/logs/celery/pids"
SCHEDULE_FILE="$BACKEND_ROOT/logs/celery/celerybeat-schedule"
VENV_ACTIVATE="$BACKEND_ROOT/venv/bin/activate"

mkdir -p "$LOG_DIR" "$PID_DIR"

WORKER_PID="$PID_DIR/worker.pid"
BEAT_PID="$PID_DIR/beat.pid"
FLOWER_PID="$PID_DIR/flower.pid"

WORKER_LOG="$LOG_DIR/worker.log"
BEAT_LOG="$LOG_DIR/beat.log"
FLOWER_LOG="$LOG_DIR/flower.log"

# ---------- Colors ----------
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info()  { echo -e "${BLUE}[INFO]${NC}  $*"; }
log_ok()    { echo -e "${GREEN}[OK]${NC}    $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
log_error() { echo -e "${RED}[ERR]${NC}   $*"; }

# ---------- Activate venv ----------
if [ -f "$VENV_ACTIVATE" ]; then
    source "$VENV_ACTIVATE"
    log_info "Virtualenv activated: $VENV_ACTIVATE"
fi

# ---------- Ensure Redis is reachable ----------
check_redis() {
    if command -v redis-cli >/dev/null 2>&1; then
        if redis-cli -n 2 ping >/dev/null 2>&1; then
            log_ok "Redis is reachable"
            return 0
        else
            log_warn "Redis not reachable — worker may fail to connect"
            return 1
        fi
    fi
}

# ---------- Ensure Mongo is reachable ----------
check_mongo() {
    python - <<'PYEOF' 2>/dev/null
import os, sys
try:
    from pymongo import MongoClient
    uri = os.getenv("MONGO_URI", "mongodb://localhost:27017/catchy_finote_hig")
    c = MongoClient(uri, serverSelectionTimeoutMS=2000)
    c.admin.command("ping")
    sys.exit(0)
except Exception:
    sys.exit(1)
PYEOF
}

# ---------- Pre-flight: verify tasks register ----------
preflight() {
    log_info "Running pre-flight check..."
    python - <<'PYEOF'
import sys
try:
    from jobs.celery_app import celery
    tasks = sorted(t for t in celery.tasks if t.startswith("jobs."))
    print(f"[preflight] {len(tasks)} jobs tasks registered")
    if len(tasks) < 8:
        print(f"[preflight] ⚠️  Only {len(tasks)} tasks — expected >= 8")
        sys.exit(1)
except Exception as e:
    print(f"[preflight] ❌ Failed: {e}")
    sys.exit(1)
PYEOF
    if [ $? -eq 0 ]; then
        log_ok "Pre-flight passed"
    else
        log_error "Pre-flight failed — fix task registration before starting"
        exit 1
    fi
}

# ---------- Start worker ----------
start_worker() {
    if [ -f "$WORKER_PID" ] && kill -0 "$(cat "$WORKER_PID")" 2>/dev/null; then
        log_warn "Worker already running (PID $(cat "$WORKER_PID"))"
        return
    fi

    log_info "Starting Celery worker..."
    celery -A jobs.celery_app worker \
        --loglevel=info \
        --concurrency=4 \
        --queues=celery,notifications,finance,ai,media \
        > "$WORKER_LOG" 2>&1 &
        
    echo $! > "$WORKER_PID"
    sleep 2
    
    if kill -0 "$(cat "$WORKER_PID")" 2>/dev/null; then
        log_ok "Worker started (PID $(cat "$WORKER_PID"))"
    else
        log_error "Worker failed to start!"
        tail -n 15 "$WORKER_LOG" || true
        return 1
    fi
}

# ---------- Start beat ----------
start_beat() {
    if [ -f "$BEAT_PID" ] && kill -0 "$(cat "$BEAT_PID")" 2>/dev/null; then
        log_warn "Beat already running (PID $(cat "$BEAT_PID"))"
        return
    fi

    log_info "Starting Celery beat..."
    celery -A jobs.celery_app beat \
        --loglevel=info \
        --schedule="$SCHEDULE_FILE" \
        > "$BEAT_LOG" 2>&1 &

    echo $! > "$BEAT_PID"
    sleep 2
    
    if kill -0 "$(cat "$BEAT_PID")" 2>/dev/null; then
        log_ok "Beat started (PID $(cat "$BEAT_PID"))"
    else
        log_error "Beat failed to start!"
        tail -n 10 "$BEAT_LOG" || true
        return 1
    fi
}

# ---------- Start flower (RESTORED) ----------
start_flower() {
    if [ -f "$FLOWER_PID" ] && kill -0 "$(cat "$FLOWER_PID")" 2>/dev/null; then
        log_warn "Flower already running (PID $(cat "$FLOWER_PID"))"
        return
    fi

    log_info "Starting Flower (monitoring UI)..."
    celery -A jobs.celery_app flower \
        --port=5555 \
        > "$FLOWER_LOG" 2>&1 &

    echo $! > "$FLOWER_PID"
    sleep 2
    
    if kill -0 "$(cat "$FLOWER_PID")" 2>/dev/null; then
        log_ok "Flower started (PID $(cat "$FLOWER_PID"))"
        log_info "    URL: http://localhost:5555"
    else
        log_error "Flower failed to start!"
        tail -n 10 "$FLOWER_LOG" || true
        return 1
    fi
}

# ---------- Stop services ----------
stop_all() {
    log_info "Stopping all Celery services..."
    for name in worker beat flower; do
        case "$name" in
            worker) pidfile="$WORKER_PID" ;;
            beat)   pidfile="$BEAT_PID" ;;
            flower) pidfile="$FLOWER_PID" ;;
        esac

        if [ -f "$pidfile" ]; then
            pid=$(cat "$pidfile")
            if kill -0 "$pid" 2>/dev/null; then
                kill -TERM "$pid" 2>/dev/null || true
            fi
            rm -f "$pidfile"
        fi
    done
    pkill -f "jobs.celery_app worker" 2>/dev/null || true
    pkill -f "jobs.celery_app beat" 2>/dev/null || true
    pkill -f "jobs.celery_app flower" 2>/dev/null || true
    log_ok "All services stopped"
}

# ---------- Status ----------
show_status() {
    echo -e "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  Celery Service Status"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    for name in worker beat flower; do
        case "$name" in
            worker) pidfile="$WORKER_PID" ;;
            beat)   pidfile="$BEAT_PID" ;;
            flower) pidfile="$FLOWER_PID" ;;
        esac
        printf "  %-8s " "$name"
        if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
            echo -e "${GREEN}● RUNNING${NC}"
        else
            echo -e "${RED}● STOPPED${NC}"
        fi
    done
    echo -e "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"
}

# ---------- Tail logs ----------
tail_logs() {
    log_info "Watching for CRITICAL events (Ctrl+C to stop)..."
    tail -f "$WORKER_LOG" "$BEAT_LOG" 2>/dev/null | grep --line-buffered --color=always -E "WARNING|ERROR|CRITICAL|Traceback|SMS|AfroMessage" || true
}

# ---------- Start everything ----------
start_all() {
    echo -e "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  🚀 Starting Catchy Celery Stack"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n"

    check_redis || true
    check_mongo && log_ok "MongoDB reachable" || log_warn "MongoDB not reachable"
    echo ""

    preflight
    echo ""

    start_worker || exit 1
    start_beat || exit 1
    start_flower || exit 1

    show_status
}

# ---------- Dispatch ----------
case "${1:-all}" in
    all|start|"")
        start_all
        ;;
    worker)
        start_worker
        ;;
    stop)
        stop_all
        ;;
    status)
        show_status
        ;;
    logs)
        tail_logs
        ;;
    purge)
        log_warn "Purging all Celery queues..."
        celery -A jobs.celery_app purge -f
        ;;
    *)
        echo "Usage: $0 {all|worker|stop|status|logs|purge}"
        exit 1
        ;;
esac