"""Phase 12: Tool-calling AI Business Analyst Copilot with strict DB-backed grounding."""

from __future__ import annotations

import os
from datetime import date
from typing import Any

import httpx
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.agents.sql_guard import validate_readonly_sql
from app.analytics.cost_simulator import simulate_scenarios
from app.analytics.rca_engine import analyze_root_causes
from app.models import BusinessIntervention


def execute_safe_sql(db: Session, raw_sql: str) -> dict[str, Any]:
    """Validate and execute a read-only SQL query against curated analytical views."""
    safe_sql = validate_readonly_sql(raw_sql)
    result = db.execute(text(safe_sql))
    columns = list(result.keys())
    rows = [dict(zip(columns, r, strict=False)) for r in result.fetchall()]
    return {
        "validated_sql": safe_sql,
        "row_count": len(rows),
        "columns": columns,
        "rows": rows,
    }


def _optional_llm_polish(question: str, draft: dict[str, Any]) -> tuple[str, str]:
    """Optionally polish narrative via Groq or Gemini strictly grounded in tool data."""
    provider = os.getenv("LLM_PROVIDER", "none").lower().strip()
    if provider == "groq" and os.getenv("GROQ_API_KEY"):
        try:
            resp = httpx.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {os.getenv('GROQ_API_KEY')}"},
                json={
                    "model": os.getenv("LLM_MODEL") or "llama-3.1-8b-instant",
                    "temperature": 0.1,
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are FitGuard AI Analyst Copilot. Rewrite the direct answer "
                                "concisely using ONLY the exact numbers provided. Never invent "
                                "any metric."
                            ),
                        },
                        {
                            "role": "user",
                            "content": (
                                f"Question: {question}\nVerified Draft: {draft['direct_answer']}"
                            ),
                        },
                    ],
                },
                timeout=8.0,
            )
            if resp.status_code == 200:
                msg = resp.json()["choices"][0]["message"]["content"].strip()
                if msg:
                    return msg, "groq"
        except Exception:
            pass
    return draft["direct_answer"], "deterministic_tools"


def answer_business_question(db: Session, question: str) -> dict[str, Any]:
    """Route natural-language questions to structured, DB-backed analytical tools."""
    q = question.lower().strip()
    conn = db.connection()

    if any(w in q for w in ("why", "increase", "spike", "rose", "jump", "reason")):
        rca = analyze_root_causes(
            conn,
            baseline_start=date(2026, 7, 1),
            baseline_end=date(2026, 9, 30),
            current_start=date(2026, 10, 1),
            current_end=date(2026, 12, 28),
            dimension="style_code",
            min_sample=30,
        )
        top = rca["contributors"][:4]
        ov = rca["overall"]
        top_names = ", ".join(f"{c['segment_key']} (+{c['delta_pp']} pp)" for c in top[:3])
        draft = {
            "tool_used": "rca_analyze(dimension=style_code)",
            "direct_answer": (
                f"Overall return rate rose from {ov['baseline_rate_pct']}% to "
                f"{ov['current_rate_pct']}% ({ov['delta_pp']:+.2f} pp, "
                f"+{ov['excess_returns']} excess returns, z={ov['z_score']}). "
                f"Largest style contributors: {top_names}."
            ),
            "supporting_data": [
                {
                    "style": c["segment_key"],
                    "baseline_pct": c["baseline_rate_pct"],
                    "current_pct": c["current_rate_pct"],
                    "excess_returns": c["excess_returns"],
                    "z_score": c["z_score"],
                }
                for c in top
            ],
            "period": f"Baseline {rca['baseline_window']} vs. Current {rca['current_window']}",
            "evidence_source": "vw_order_unit_economics (SQL two-proportion z-test, n >= 30)",
            "recommended_action": (
                "Prioritize measurement verification on top UrbanSutra slim-fit styles (SC-01) "
                "and inspect warehouse SLA delays on WH-MUM (SC-02)."
            ),
            "limitations": [
                "Observed statistical associations do not prove causation alone.",
                "Synthetic demonstration dataset (seed=42).",
            ],
        }
    elif any(w in q for w in ("brand", "highest return")):
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        brand_name,
                        COUNT(*) AS delivered_items,
                        SUM(is_returned) AS returned_items,
                        ROUND(100.0 * SUM(is_returned) / COUNT(*), 2) AS return_rate_pct,
                        ROUND(SUM(net_return_economic_loss), 2) AS net_loss_inr
                    FROM vw_copilot_orders
                    WHERE order_status = 'delivered'
                    GROUP BY brand_name
                    ORDER BY return_rate_pct DESC
                    """
                )
            )
            .mappings()
            .all()
        )
        lead = rows[0]
        draft = {
            "tool_used": "sql_brand_return_ranking",
            "direct_answer": (
                f"{lead['brand_name']} has the highest overall return rate at "
                f"{lead['return_rate_pct']}% ({lead['returned_items']:,} / "
                f"{lead['delivered_items']:,} delivered items, net loss "
                f"INR {float(lead['net_loss_inr']):,.0f})."
            ),
            "supporting_data": [dict(r) for r in rows],
            "period": "Full 18-month dataset (2025-07-02 to 2026-12-28)",
            "evidence_source": "vw_copilot_orders (read-only analytical view)",
            "recommended_action": (
                f"Open Root Cause Analysis filtered to {lead['brand_name']} to isolate "
                "specific batch/size spikes vs. COD payment mix shift."
            ),
            "limitations": ["Synthetic demonstration dataset (seed=42)."],
        }
    elif any(w in q for w in ("warehouse", "delay", "hub", "carrier", "investigate first")):
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        warehouse_code,
                        COUNT(*) AS delivered_items,
                        ROUND(AVG(delay_days), 2) AS avg_delay_days,
                        ROUND(100.0 * SUM(is_returned) / COUNT(*), 2) AS return_rate_pct,
                        ROUND(SUM(net_return_economic_loss), 2) AS net_loss_inr
                    FROM vw_copilot_orders
                    WHERE order_status = 'delivered'
                      AND order_date >= '2026-10-15'
                    GROUP BY warehouse_code
                    ORDER BY avg_delay_days DESC
                    """
                )
            )
            .mappings()
            .all()
        )
        lead = rows[0]
        draft = {
            "tool_used": "sql_warehouse_priority",
            "direct_answer": (
                f"Investigate {lead['warehouse_code']} first: it has the highest recent average "
                f"delay ({lead['avg_delay_days']} days) and a {lead['return_rate_pct']}% return "
                f"rate across {lead['delivered_items']:,} delivered items."
            ),
            "supporting_data": [dict(r) for r in rows],
            "period": "Recent operational window (2026-10-15 to 2026-12-28)",
            "evidence_source": "vw_copilot_orders (warehouse SLA rollup)",
            "recommended_action": (
                f"Audit carrier lane performance at {lead['warehouse_code']} and rebalance "
                "COD orders away from delayed carriers."
            ),
            "limitations": ["Synthetic demonstration dataset (seed=42)."],
        }
    elif any(w in q for w in ("size", "fit", "complaint")):
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        selected_size,
                        COUNT(*) AS size_returns,
                        ROUND(SUM(net_return_economic_loss), 2) AS net_loss_inr
                    FROM vw_copilot_orders
                    WHERE order_status = 'delivered'
                      AND is_returned = 1
                      AND reason_group = 'size_fit'
                    GROUP BY selected_size
                    ORDER BY size_returns DESC
                    """
                )
            )
            .mappings()
            .all()
        )
        lead = rows[0]
        draft = {
            "tool_used": "sql_size_complaint_breakdown",
            "direct_answer": (
                f"Size {lead['selected_size']} drives the largest volume of size/fit returns "
                f"({lead['size_returns']:,} items, "
                f"net loss INR {float(lead['net_loss_inr']):,.0f})."
            ),
            "supporting_data": [dict(r) for r in rows],
            "period": "Full 18-month dataset (2025-07-02 to 2026-12-28)",
            "evidence_source": "vw_copilot_orders (reason_group = 'size_fit')",
            "recommended_action": (
                "Enable FitGuard empirical size-up guidance on high-skew slim-fit styles "
                "and audit supplier chest/waist tolerances."
            ),
            "limitations": ["Synthetic demonstration dataset (seed=42)."],
        }
    elif any(w in q for w in ("roi", "best", "intervention", "save", "simulat")):
        sim = simulate_scenarios(
            db,
            {
                "size_recommendation": 100,
                "size_chart_fix": 100,
                "listing_clarity": 100,
                "delivery_sla": 100,
                "quality_inspection": 100,
                "packaging_upgrade": 100,
            },
        )
        levers = sorted(sim["levers"], key=lambda x: x["expected_gross_savings_inr"], reverse=True)
        top = levers[0]
        draft = {
            "tool_used": "simulate_scenarios(all_levers=100%)",
            "direct_answer": (
                f"{top['label']} has the largest expected gross savings at "
                f"INR {top['expected_gross_savings_inr']:,.0f} "
                f"(~{round(top['expected_avoided_returns'])} avoided returns at 100% rollout)."
            ),
            "supporting_data": [
                {
                    "lever": lv["label"],
                    "target_returns": lv["target_returns"],
                    "expected_avoided": lv["expected_avoided_returns"],
                    "expected_savings_inr": lv["expected_gross_savings_inr"],
                }
                for lv in levers
            ],
            "period": "Modeled on full 18-month historical return volume",
            "evidence_source": "Phase 10 What-If Simulator (transparent reduction assumptions)",
            "recommended_action": (
                f"Pilot {top['label']} on top-loss SKUs first to validate real-world lift."
            ),
            "limitations": [
                "Scenario projections are modeled estimates, NOT guaranteed real-world outcomes."
            ],
        }
    elif any(w in q for w in ("action", "tracker", "progress", "after")):
        actions = db.execute(select(BusinessIntervention)).scalars().all()
        rows = [
            {
                "issue_code": a.issue_code,
                "title": a.title,
                "status": a.status,
                "baseline_pct": a.baseline_return_rate,
                "post_pct": a.post_return_rate,
            }
            for a in actions
        ]
        draft = {
            "tool_used": "action_tracker_summary",
            "direct_answer": (
                f"There are currently {len(rows)} tracked business interventions across "
                "open, active, monitoring, and resolved states."
            ),
            "supporting_data": rows,
            "period": "Current Action Tracker state",
            "evidence_source": "business_interventions table",
            "recommended_action": (
                "Close monitoring loops by logging measured post-intervention return rates."
            ),
            "limitations": ["Demo entries include illustrative post-fix tracking records."],
        }
    else:
        rows = (
            conn.execute(
                text(
                    """
                    SELECT
                        return_reason_name,
                        reason_group,
                        COUNT(*) AS returned_items,
                        ROUND(SUM(net_return_economic_loss), 2) AS net_loss_inr
                    FROM vw_copilot_orders
                    WHERE order_status = 'delivered' AND is_returned = 1 AND is_avoidable = TRUE
                    GROUP BY return_reason_name, reason_group
                    ORDER BY returned_items DESC
                    LIMIT 5
                    """
                )
            )
            .mappings()
            .all()
        )
        lead = rows[0]
        draft = {
            "tool_used": "sql_top_avoidable_drivers",
            "direct_answer": (
                f"The #1 avoidable return driver is '{lead['return_reason_name']}' with "
                f"{lead['returned_items']:,} returns "
                f"(net loss INR {float(lead['net_loss_inr']):,.0f})."
            ),
            "supporting_data": [dict(r) for r in rows],
            "period": "Full 18-month dataset (2025-07-02 to 2026-12-28)",
            "evidence_source": "vw_copilot_orders (is_avoidable = TRUE)",
            "recommended_action": (
                "Combine FitGuard size recommendations (size/fit drivers) with carrier SLA "
                "rebalancing and listing imagery audits."
            ),
            "limitations": ["Synthetic demonstration dataset (seed=42)."],
        }

    polished, mode = _optional_llm_polish(question, draft)
    return {
        "question": question,
        "mode": mode,
        "direct_answer": polished,
        "tool_used": draft["tool_used"],
        "supporting_data": draft["supporting_data"],
        "period": draft["period"],
        "evidence_source": draft["evidence_source"],
        "recommended_action": draft["recommended_action"],
        "limitations": draft["limitations"],
    }
