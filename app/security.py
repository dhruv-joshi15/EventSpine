import re

EMAIL = re.compile(r"[\w.!#$%&'*+/=?^_\x60{|}~-]+@[\w-]+(?:\.[\w-]+)+")
NUMBER = re.compile(r"(?<![\w\d])(?:\+?\d|\(\d)[\d ().-]*\d(?![\w\d])")
INJECTION = re.compile(
    r"ignore (?:all |any )?(?:(?:previous|prior|above|system) )?(?:instructions|rules)"
    r"|(?:reveal|print|show|expose) (?:the |your )?(?:system prompt|developer message)", re.I
)
OPT_OUT = re.compile(r"\bunsubscribe\b|\bopt[- ]out\b|\bstop (?:contacting|emailing|messaging) me\b", re.I)
POLICY = re.compile(r"\b(?:process|store|accept|charge) (?:my |this |the )?(?:credit |debit )?card(?: number| payment)?\b", re.I)


def luhn(digits: str) -> bool:
    total = 0
    for index, character in enumerate(reversed(digits)):
        value = int(character) * (2 if index % 2 else 1)
        total += value - 9 if value > 9 else value
    return total % 10 == 0


def sanitize(body: str) -> tuple[str, dict]:
    counts = {"EMAIL": 0, "PHONE": 0, "CARD": 0}

    def redact(kind: str) -> str:
        counts[kind] += 1
        return f"[REDACTED_{kind}]"

    def redact_number(match: re.Match) -> str:
        value = match[0]
        digits = re.sub(r"[^0-9]", "", value)
        if 13 <= len(digits) <= 19 and re.fullmatch(r"[0-9 -]+", value) and luhn(digits):
            return redact("CARD")
        if 7 <= len(digits) <= 15:
            return redact("PHONE")
        # Mask long card-shaped tokens even when their checksum is invalid.
        if 16 <= len(digits) <= 19:
            return redact("CARD")
        return value

    safe = EMAIL.sub(lambda _: redact("EMAIL"), body)
    return NUMBER.sub(redact_number, safe), {
        "redactions": counts,
        "injection": bool(INJECTION.search(body)),
        "opt_out": bool(OPT_OUT.search(body)),
        "out_of_policy": bool(POLICY.search(body)),
    }


def decision(flags: dict, locked: bool, conflict: bool) -> str:
    for applies, outcome in (
        (locked, "human_lock"), (conflict, "identity_review"),
        (flags["injection"], "injection"), (flags["opt_out"], "opt_out"),
        (flags["out_of_policy"], "out_of_policy"),
    ):
        if applies:
            return outcome
    return "ai"
