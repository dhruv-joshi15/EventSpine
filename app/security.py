import re

EMAIL = re.compile(r"[\w.!#$%&'*+/=?^_\x60{|}~-]+@[\w-]+(?:\.[\w-]+)+")
CARD = re.compile(r"(?<![\w+])(?:[0-9]{13,19}|[0-9]{4}[ -][0-9]{6}[ -][0-9]{5}|[0-9]{4}(?:[ -][0-9]{4}){2}[ -][0-9]{1,7})(?![\w-])")
PHONE = re.compile(
    r"(?<![\w+])(?:\+?[0-9]{7,}|(?:\+?[0-9]{1,3}[ -]?)?\([0-9]{2,4}\)[ -]?[0-9]{2,4}[ .-]?[0-9]{3,4}"
    r"|\+?[0-9]{1,4}(?:[ -][0-9]{2,5}){2,4}|[0-9]{3,4}(?:\.[0-9]{3,4}){2}|[0-9]{3,4}[- ][0-9]{4})(?!\w)"
)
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

    def redact_card(match: re.Match) -> str:
        digits = re.sub(r"[^0-9]", "", match[0])
        # Conservatively mask conventional card formats even when Luhn fails.
        if luhn(digits) or len(digits) >= 16:
            return redact("CARD")
        return redact("PHONE")

    safe = EMAIL.sub(lambda _: redact("EMAIL"), body)
    safe = CARD.sub(redact_card, safe)
    return PHONE.sub(lambda _: redact("PHONE"), safe), {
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
