#!/usr/bin/env bash
# One-shot Gemini setup for Catchy Finote-hig RAG.
set -e

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✨ Catchy Finote-hig — Gemini Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

BACKEND_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$BACKEND_ROOT"
source venv/bin/activate

# 1. Install SDK
echo "📦 Installing google-genai..."
pip install google-genai==2.6.0 httpx==0.27.2

# 2. Prompt for API key
echo ""
if grep -q "^GEMINI_API_KEY=" .env 2>/dev/null; then
  echo "✅ GEMINI_API_KEY already in .env"
  API_KEY=$(grep "^GEMINI_API_KEY=" .env | cut -d= -f2)
else
  echo "🔑 Enter your Gemini API key"
  echo "    Get one free at: https://aistudio.google.com/app/apikey"
  read -p "    API key: " API_KEY
  if [ -z "$API_KEY" ]; then
    echo "❌ No API key provided. Aborting."
    exit 1
  fi

  # Remove old vars
  sed -i '/^GEMINI_/d' .env 2>/dev/null || true
  sed -i '/^EMBEDDING_PROVIDER=/d' .env 2>/dev/null || true
  sed -i '/^LLM_PROVIDER=/d' .env 2>/dev/null || true
  sed -i '/^OLLAMA_/d' .env 2>/dev/null || true
  sed -i '/^EMBEDDING_MODEL=/d' .env 2>/dev/null || true
  sed -i '/^LLM_DEFAULT_MODEL=/d' .env 2>/dev/null || true

  cat >> .env <<EOF

# ---------- Gemini AI (Phase 5B) ----------
GEMINI_API_KEY=$API_KEY
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_EMBED_MODEL=gemini-embedding-2
GEMINI_EMBED_DIM=768
GEMINI_TEMPERATURE=0.1
GEMINI_TOP_P=0.9
GEMINI_MAX_OUTPUT_TOKENS=2048
GEMINI_TIMEOUT=60
EOF
  echo "✅ .env updated with GEMINI_* vars"
fi

# 3. Test
echo ""
echo "🧪 Testing Gemini API..."
export GEMINI_API_KEY="$API_KEY"

python - <<'PYEOF'
import os
os.environ["GEMINI_API_KEY"] = os.getenv("GEMINI_API_KEY", "")

try:
    from services.rag.gemini_client import chat, embed_query_one, health

    print("  → Chat test:")
    answer = chat(system="Reply briefly.", user="Say OK.", max_tokens=10)
    print(f"     Response: {answer[:80]}")

    print("  → Embedding test:")
    vec = embed_query_one("test")
    print(f"     Dimensions: {len(vec)}")

    print("  → Health:")
    for k, v in health().items():
        print(f"     {k}: {v}")

    print("")
    print("✅ Gemini setup complete")
except Exception as e:
    print(f"❌ Test failed: {e}")
    print("   Check your API key and internet connection.")
    import sys
    sys.exit(1)
PYEOF

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Setup complete"
echo ""
echo "  Restart backend:"
echo "    pkill -f 'python app.py' ; python app.py"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"