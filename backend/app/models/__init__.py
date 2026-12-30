"""Export all ORM models so Alembic and metadata inspection discover every table."""

from app.models.catalog import Brand, Category, Product, ProductVariant, SizeChart
from app.models.customers import Customer, CustomerMeasurement
from app.models.intelligence import (
    BusinessAlert,
    BusinessIntervention,
    CostAssumption,
    Prediction,
)
from app.models.orders import (
    Order,
    OrderItem,
    ReturnReason,
    ReturnRecord,
    Review,
    Shipment,
    Warehouse,
)
from app.models.users import AuditLog, User

__all__ = [
    "AuditLog",
    "Brand",
    "BusinessAlert",
    "BusinessIntervention",
    "Category",
    "CostAssumption",
    "Customer",
    "CustomerMeasurement",
    "Order",
    "OrderItem",
    "Prediction",
    "Product",
    "ProductVariant",
    "ReturnReason",
    "ReturnRecord",
    "Review",
    "Shipment",
    "SizeChart",
    "User",
    "Warehouse",
]
