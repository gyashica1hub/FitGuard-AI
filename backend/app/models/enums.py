"""Domain constants shared across ORM models, API schemas, and data pipelines."""

USER_ROLES = (
    "business_analyst",
    "cx_manager",
    "product_manager",
    "supply_chain_manager",
    "brand_manager",
    "admin",
)

PAYMENT_METHODS = ("COD", "UPI", "CARD", "WALLET")

ORDER_STATUSES = ("placed", "shipped", "delivered", "cancelled", "rto")

FIT_TYPES = ("slim", "regular", "oversized")

SIZES = ("XS", "S", "M", "L", "XL", "XXL")

QC_GRADES = ("resaleable", "refurbish", "damaged", "unsellable")

COST_BASIS_VALUES = ("actual_recorded", "estimated_assumption")

RETURN_STATUSES = ("requested", "approved", "picked_up", "qc_completed", "refunded", "rejected")

ALERT_SEVERITIES = ("low", "medium", "high", "critical")

ALERT_STATUSES = ("open", "acknowledged", "investigating", "escalated", "resolved", "dismissed")

INTERVENTION_STATUSES = (
    "open",
    "under_investigation",
    "action_assigned",
    "in_progress",
    "resolved",
    "monitoring",
)

INTERVENTION_PRIORITIES = ("low", "medium", "high", "critical")

DATA_SOURCES = ("synthetic", "real_public")
