"""Request and response shapes. FastAPI builds the API contract at /docs from them."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    model_validator,
)

Kind = Literal["diagnostic", "practice", "recheck"]
Confidence = Literal["guess", "likely", "sure"]
SkillStatus = Literal["met", "needs_practice", "unknown"]
Email = Annotated[EmailStr, AfterValidator(str.lower)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RegisterIn(Input):
    email: Email
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    password: str = Field(min_length=8, max_length=128)


class LoginIn(Input):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: str
    name: str
    role: str


class AttemptIn(Input):
    kind: Kind
    activity_id: str | None = None

    @model_validator(mode="after")
    def activity_matches_kind(self):
        if (self.kind == "diagnostic") != (self.activity_id is None):
            raise ValueError("Practice and recheck need activity_id, diagnostic must not have it")
        return self


class AnswerIn(Input):
    scene_id: uuid.UUID
    skipped: bool = False
    decision: Literal["use", "reject"] | None = None
    evidence: str | None = Field(default=None, max_length=32)
    confidence: Confidence | None = None

    @model_validator(mode="after")
    def complete_or_skipped(self):
        given = [self.decision, self.evidence, self.confidence]
        if self.skipped and any(given):
            raise ValueError("A skipped scene has no decision, evidence or confidence")
        if not self.skipped and not all(given):
            raise ValueError("An answered scene needs a decision, evidence and confidence")
        return self


class SubmitIn(Input):
    answers: list[AnswerIn] = Field(max_length=100)


class SceneResult(BaseModel):
    decision: str | None
    evidence: str | None
    confidence: str | None
    skipped: bool
    is_correct: bool | None
    blind_spot: bool
    correct_decision: str
    correct_evidence: list[str]
    explanation: str
    check_tip: str


class SceneOut(BaseModel):
    id: uuid.UUID
    skill_id: str
    body: dict[str, Any]
    result: SceneResult | None  # null until the attempt is submitted


class SkillScore(BaseModel):
    skill_id: str
    correct: int
    scored: int


class AttemptOut(BaseModel):
    id: uuid.UUID
    kind: Kind
    activity_id: str | None
    created_at: datetime
    submitted_at: datetime | None
    correct: int
    scored: int  # 0 after submission means "insufficient evidence", not a score of zero
    skills: list[SkillScore]


class AttemptDetail(AttemptOut):
    scenes: list[SceneOut]


class MapScene(BaseModel):
    attempt_id: uuid.UUID
    scene_id: uuid.UUID
    title: str
    confidence: Confidence
    is_correct: bool
    blind_spot: bool


class MasteryStep(BaseModel):
    kind: Kind
    probability: float
    scenes: int


class MasteryOut(BaseModel):
    """Bayesian Knowledge Tracing estimate. It does not affect the status."""

    model_version: str
    start: float
    probability: float
    steps: list[MasteryStep]


class SkillOut(BaseModel):
    id: str
    title: str
    area: str
    description: str
    status: SkillStatus
    correct: int | None
    scored: int | None
    evidence_at: datetime | None
    scenes: list[MapScene]  # scenes behind the current status
    mastery: MasteryOut | None  # null: no scored scenes yet


class ActivitySummary(BaseModel):
    id: str
    version: int
    skill_id: str
    title: str
    objective: str
    minutes: int
    difficulty: int
    prerequisites: list[str]
    completed: bool


class ActivityOut(ActivitySummary):
    steps: list[dict[str, str]]
    practised: bool


class RecommendationOut(BaseModel):
    decision_id: uuid.UUID
    status: Literal["RECOMMENDED", "ASSESSMENT_REQUIRED", "NO_ELIGIBLE_CONTENT", "TARGETS_MET"]
    activity: ActivitySummary | None
    is_review: bool
    explanation: str
    gaps: list[str]
    unknown: list[str]
    blockers: list[str]
