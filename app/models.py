from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing_extensions import Annotated

Track = Literal["contact_center", "sales_c2a", "talent_intake"]
Channel = Literal["email", "web_chat", "crm_lead"]
Token = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]


class Identity(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Token | None = None
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")] | None = None
    phone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=32, pattern=r"^\+?[0-9(][0-9 ().-]{5,30}[0-9)]$")] | None = None
    crm_id: Token | None = None
    crm_source: Token = "demo-crm"


class Inbound(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: Token
    idempotency_key: Token
    track: Track
    channel: Channel
    conversation_id: Token | None = None
    identity: Identity
    text: Body


class Reply(BaseModel):
    text: Body


class ScenarioInput(BaseModel):
    thread_id: Token | None = None
    event_id: Token | None = None
