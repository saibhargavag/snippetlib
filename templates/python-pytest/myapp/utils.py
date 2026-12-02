"""Code under test. The two functions below match the Testing snippet; replace or extend them."""
import os
from dataclasses import dataclass


@dataclass
class ResourceId:
    subscription: str
    resource_group: str
    name: str


def parse_resource_id(rid: str) -> ResourceId:
    parts = rid.strip("/").split("/")
    if len(parts) < 4 or parts[0].lower() != "subscriptions" or parts[2].lower() != "resourcegroups":
        raise ValueError(f"invalid resource id: {rid}")
    return ResourceId(subscription=parts[1], resource_group=parts[3], name=parts[-1])


def get_region(default: str = "westeurope") -> str:
    return os.getenv("AZURE_REGION", default)

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
