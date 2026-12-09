"""Contracts shared by the HTTP API, agents and plan validator."""

from datetime import date
from typing import Annotated, Literal, NotRequired, TypedDict

from pydantic import BaseModel, Field, StrictBool, StringConstraints, field_validator

Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
Clock = Annotated[str, StringConstraints(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")]


class EventBrief(BaseModel):
    title: Short
    kind: Short
    date: date
    budget: int = Field(ge=1, le=100_000_000)
    guests: int = Field(ge=1, le=100_000)
    location: str = Field(default="", max_length=300)
    guest_arrival: Clock | None = None


class UserProfile(BaseModel):
    display_name: str = Field(default="", max_length=120)


class RunRequest(BaseModel):
    answers: list[Annotated[str, StringConstraints(min_length=1, max_length=1200)]] | None = Field(
        default=None, max_length=5
    )
    confirmed: StrictBool = False


class GuestImportRequest(BaseModel):
    emails: str = Field(min_length=1, max_length=26_000)


class RsvpRequest(BaseModel):
    token: str = Field(min_length=1, max_length=128)
    reply: Literal["Going", "Maybe", "Can't go"] | None = None

    @field_validator("reply")
    @classmethod
    def provided_reply_is_not_null(cls, value):
        if value is None:
            raise ValueError("Choose one of the three RSVP options.")
        return value


class FeedbackFinding(TypedDict):
    id: str
    issue: str
    status: Literal["resolved", "open", "needs_input"]
    reason: str
    action: str
    raised_round: int
    reviewed_round: NotRequired[int]


class Question(BaseModel):
    prompt: Short
    hint: str = Field(max_length=200)


class Interview(BaseModel):
    questions: list[Question] = Field(min_length=4, max_length=5)


class Assignment(BaseModel):
    tasks: list[str] = Field(min_length=3, max_length=6)


class Slot(BaseModel):
    start: Clock
    end: Clock
    activity: Short
    owner: Short


class Expense(BaseModel):
    item: Short
    quantity: int = Field(ge=1, le=1_000_000)
    unit_price: float = Field(ge=0, le=100_000_000, allow_inf_nan=False)
    essential: bool
    basis: Literal["Confirmed", "Estimated"]


class Task(BaseModel):
    action: Short
    owner: Short
    when: Short


class FeedbackResponse(BaseModel):
    finding_id: Short
    action: str = Field(min_length=1, max_length=800)


class FindingReview(BaseModel):
    finding_id: Short
    status: Literal["resolved", "open", "needs_input"]
    reason: str = Field(min_length=1, max_length=800)


class Plan(BaseModel):
    summary: str = Field(max_length=800)
    guest_arrival: Clock | None = Field(
        default=None,
        description="Guest-facing arrival time, excluding staff setup. Use the host's specified time when available.",
    )
    schedule: list[Slot] = Field(min_length=1, max_length=24)
    expenses: list[Expense] = Field(min_length=1, max_length=30)
    checklist: list[Task] = Field(min_length=1, max_length=30)
    assumptions: list[str] = Field(max_length=12)
    feedback_responses: list[FeedbackResponse] = Field(default_factory=list, max_length=256)


class Review(BaseModel):
    issues: list[str] = Field(max_length=10)
    summary: str = Field(max_length=650)
    finding_reviews: list[FindingReview] = Field(default_factory=list, max_length=256)
