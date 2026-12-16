"""The single source of truth for every AI module."""

from __future__ import annotations

from typing import Literal, TypedDict


class ConfigField(TypedDict, total=False):
    type: Literal["string", "int", "float", "bool", "list", "enum"]
    default: object
    enum: list[str]
    min: float
    max: float


class ModuleSpec(TypedDict):
    key: str
    label: str
    description: str
    icon: str
    allowed_roles: list[str]        # ["lawyer"], ["customer"], ["lawyer","customer"]
    required_permission: str
    default_config: dict
    config_schema: dict[str, ConfigField]


# ---- shared defaults ------------------------------------------------
_BASE_CONFIG = {
    "model": "gemini-1.5-pro",
    "rate_limit_per_hour": 60,
    "daily_token_budget": 500_000,
    "guardrails_level": "standard",      # strict | standard | relaxed
    "require_verification": False,
    "output_language": "en",             # en | am
    "disclaimer_text": None,             # None → use module default
}

_BASE_SCHEMA = {
    "model": {"type": "enum", "default": "gemini-1.5-pro",
              "enum": ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash"]},
    "rate_limit_per_hour": {"type": "int", "default": 60, "min": 1, "max": 10000},
    "daily_token_budget": {"type": "int", "default": 500_000, "min": 1000},
    "guardrails_level": {"type": "enum", "default": "standard",
                         "enum": ["strict", "standard", "relaxed"]},
    "require_verification": {"type": "bool", "default": False},
    "output_language": {"type": "enum", "default": "en", "enum": ["en", "am"]},
    "disclaimer_text": {"type": "string", "default": None},
}


def _merge(base: dict, extra: dict) -> dict:
    return {**base, **extra}


REGISTRY: dict[str, ModuleSpec] = {
    # ─────────────────────────────────────────────────────────────
    "ask": {
        "key": "ask",
        "label": "Ask",
        "description": "Ask legal questions grounded in your files and Ethiopian law.",
        "icon": "message-circle",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.ask",
        "default_config": _merge(_BASE_CONFIG, {
            "max_top_k": 15,
            "default_top_k": 8,
            "min_similarity": 0.35,
            "allowed_source_types": ["case", "document", "consultation",
                                     "appointment", "proclamation"],
            "include_public_corpus": True,
            "answer_style": "concise",
            "max_context_chars": 6000,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "max_top_k": {"type": "int", "default": 15, "min": 1, "max": 50},
            "default_top_k": {"type": "int", "default": 8, "min": 1, "max": 25},
            "min_similarity": {"type": "float", "default": 0.35, "min": 0.0, "max": 1.0},
            "allowed_source_types": {"type": "list",
                "default": ["case","document","consultation","appointment","proclamation"]},
            "include_public_corpus": {"type": "bool", "default": True},
            "answer_style": {"type": "enum", "default": "concise",
                             "enum": ["concise", "detailed"]},
            "max_context_chars": {"type": "int", "default": 6000, "min": 1000},
        },
    },

    "doc_analysis": {
        "key": "doc_analysis",
        "label": "Analyze document",
        "description": "Extract parties, obligations, risks, and missing clauses.",
        "icon": "file-search",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.analyze",
        "default_config": _merge(_BASE_CONFIG, {
            "analysis_depth": "full",
            "risk_rubric": "default",
            "jurisdiction": "ET",
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "analysis_depth": {"type": "enum", "default": "full",
                               "enum": ["summary", "full"]},
            "risk_rubric": {"type": "string", "default": "default"},
            "jurisdiction": {"type": "string", "default": "ET"},
        },
    },

    "draft": {
        "key": "draft",
        "label": "Draft",
        "description": "Generate legal drafts (letters, contracts, pleadings).",
        "icon": "pen-tool",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.draft",
        "default_config": _merge(_BASE_CONFIG, {
            "require_lawyer_review": True,
            "allowed_templates": ["demand_letter", "contract", "notice", "pleading"],
            "default_tone": "professional",
            "length_limit": 2000,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "require_lawyer_review": {"type": "bool", "default": True},
            "allowed_templates": {"type": "list",
                "default": ["demand_letter","contract","notice","pleading"]},
            "default_tone": {"type": "enum", "default": "professional",
                             "enum": ["professional","plain","assertive"]},
            "length_limit": {"type": "int", "default": 2000, "min": 100, "max": 20000},
        },
    },

    "case_summary": {
        "key": "case_summary",
        "label": "Case brief",
        "description": "Summarize a case from documents, notes, and events.",
        "icon": "scale",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.analyze",
        "default_config": _merge(_BASE_CONFIG, {
            "include_notes": True,
            "include_documents": True,
            "include_events": True,
            "format": "bullet",
            "max_words": 500,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "include_notes": {"type": "bool", "default": True},
            "include_documents": {"type": "bool", "default": True},
            "include_events": {"type": "bool", "default": True},
            "format": {"type": "enum", "default": "bullet", "enum": ["bullet","narrative"]},
            "max_words": {"type": "int", "default": 500, "min": 100, "max": 3000},
        },
    },

    "research": {
        "key": "research",
        "label": "Research law",
        "description": "Search Ethiopian proclamations, regulations, and directives.",
        "icon": "book-open",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.read",
        "default_config": _merge(_BASE_CONFIG, {
            "enabled_sources": ["proclamation", "regulation", "directive"],
            "max_results": 10,
            "include_recent_banner": True,
            "citation_style": "official",
            "customer_view": "summary",
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "enabled_sources": {"type": "list",
                "default": ["proclamation","regulation","directive"]},
            "max_results": {"type": "int", "default": 10, "min": 1, "max": 50},
            "include_recent_banner": {"type": "bool", "default": True},
            "citation_style": {"type": "enum", "default": "official",
                               "enum": ["official","informal"]},
            "customer_view": {"type": "enum", "default": "summary",
                              "enum": ["summary","full"]},
        },
    },

    "contract_review": {
        "key": "contract_review",
        "label": "Review contract",
        "description": "Clause-level risk scoring and redline suggestions.",
        "icon": "shield-check",
        "allowed_roles": ["lawyer"],
        "required_permission": "ai.analyze",
        "default_config": _merge(_BASE_CONFIG, {
            "risk_rubric": "default",
            "jurisdiction": "ET",
            "allow_redline_generation": True,
            "customer_verdict_enabled": False,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "risk_rubric": {"type": "string", "default": "default"},
            "jurisdiction": {"type": "string", "default": "ET"},
            "allow_redline_generation": {"type": "bool", "default": True},
            "customer_verdict_enabled": {"type": "bool", "default": False},
        },
    },

    "consultation_summary": {
        "key": "consultation_summary",
        "label": "Summarize consultation",
        "description": "Turn consultation notes into structured outcomes.",
        "icon": "notebook-pen",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.read",
        "default_config": _merge(_BASE_CONFIG, {
            "include_action_items": True,
            "include_next_meeting": True,
            "format": "bullet",
            "deliver_to_customer": True,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "include_action_items": {"type": "bool", "default": True},
            "include_next_meeting": {"type": "bool", "default": True},
            "format": {"type": "enum", "default": "bullet", "enum": ["bullet","narrative"]},
            "deliver_to_customer": {"type": "bool", "default": True},
        },
    },

    "intake_screening": {
        "key": "intake_screening",
        "label": "Screen requests",
        "description": "Score inbound service requests on fit and urgency.",
        "icon": "filter",
        "allowed_roles": ["lawyer"],
        "required_permission": "ai.verify",
        "default_config": _merge(_BASE_CONFIG, {
            "auto_reject_below": 0,          # 0 = never auto-reject
            "auto_accept_above": 100,        # 100 = never auto-accept
            "fit_rubric": "default",
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "auto_reject_below": {"type": "int", "default": 0, "min": 0, "max": 100},
            "auto_accept_above": {"type": "int", "default": 100, "min": 0, "max": 100},
            "fit_rubric": {"type": "string", "default": "default"},
        },
    },

    "doc_compare": {
        "key": "doc_compare",
        "label": "Compare versions",
        "description": "Diff two contract versions clause by clause.",
        "icon": "git-compare",
        "allowed_roles": ["lawyer"],
        "required_permission": "ai.read",
        "default_config": _merge(_BASE_CONFIG, {
            "diff_granularity": "clause",
            "highlight_risk_changes": True,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "diff_granularity": {"type": "enum", "default": "clause",
                                 "enum": ["word","clause","section"]},
            "highlight_risk_changes": {"type": "bool", "default": True},
        },
    },

    "deadline_prediction": {
        "key": "deadline_prediction",
        "label": "Predict timeline",
        "description": "Estimate case duration and flag risk factors.",
        "icon": "timer",
        "allowed_roles": ["lawyer"],
        "required_permission": "ai.analyze",
        "default_config": _merge(_BASE_CONFIG, {
            "confidence_threshold": 0.55,
            "historical_window_months": 24,
            "explain_reasoning": True,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "confidence_threshold": {"type": "float", "default": 0.55, "min": 0, "max": 1},
            "historical_window_months": {"type": "int", "default": 24, "min": 3, "max": 120},
            "explain_reasoning": {"type": "bool", "default": True},
        },
    },

    "translation": {
        "key": "translation",
        "label": "Translate",
        "description": "Translate documents Amharic ↔ English.",
        "icon": "languages",
        "allowed_roles": ["lawyer", "customer"],
        "required_permission": "ai.read",
        "default_config": _merge(_BASE_CONFIG, {
            "language_pairs": [["en", "am"], ["am", "en"]],
            "formality": "formal",
            "preserve_structure": True,
            "allow_download": True,
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "language_pairs": {"type": "list", "default": [["en","am"],["am","en"]]},
            "formality": {"type": "enum", "default": "formal", "enum": ["formal","plain"]},
            "preserve_structure": {"type": "bool", "default": True},
            "allow_download": {"type": "bool", "default": True},
        },
    },

    "case_strength": {
        "key": "case_strength",
        "label": "Assess case strength",
        "description": "Preliminary viability assessment using evidence and law.",
        "icon": "gavel",
        "allowed_roles": ["lawyer"],
        "required_permission": "ai.analyze",
        "default_config": _merge(_BASE_CONFIG, {
            "include_opposition_analysis": True,
            "confidence_threshold": 0.55,
            "citation_sources": ["document", "proclamation"],
        }),
        "config_schema": {
            **_BASE_SCHEMA,
            "include_opposition_analysis": {"type": "bool", "default": True},
            "confidence_threshold": {"type": "float", "default": 0.55, "min": 0, "max": 1},
            "citation_sources": {"type": "list", "default": ["document","proclamation"]},
        },
    },
}


def get_module(key: str) -> ModuleSpec | None:
    return REGISTRY.get(key)


def modules_for_role(role: str) -> list[ModuleSpec]:
    return [m for m in REGISTRY.values() if role in m["allowed_roles"]]


def validate_config(key: str, cfg: dict) -> dict:
    """Returns cleaned config; raises ValueError on schema violation."""
    spec = REGISTRY.get(key)
    if not spec:
        raise ValueError(f"Unknown module '{key}'")
    cleaned = {}
    for k, field in spec["config_schema"].items():
        if k not in cfg:
            continue
        v = cfg[k]
        t = field["type"]
        if t == "int":
            v = int(v)
            if "min" in field and v < field["min"]:
                raise ValueError(f"{k} below minimum {field['min']}")
            if "max" in field and v > field["max"]:
                raise ValueError(f"{k} above maximum {field['max']}")
        elif t == "float":
            v = float(v)
            if "min" in field and v < field["min"]:
                raise ValueError(f"{k} below minimum {field['min']}")
            if "max" in field and v > field["max"]:
                raise ValueError(f"{k} above maximum {field['max']}")
        elif t == "bool":
            v = bool(v)
        elif t == "enum":
            if v not in field["enum"]:
                raise ValueError(f"{k} must be one of {field['enum']}")
        elif t == "list":
            if not isinstance(v, list):
                raise ValueError(f"{k} must be a list")
        elif t == "string":
            v = str(v) if v is not None else None
        cleaned[k] = v
    return cleaned