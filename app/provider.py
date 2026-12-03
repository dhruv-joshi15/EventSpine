from dataclasses import dataclass

MAX_ATTEMPTS = 3


class ProviderError(Exception):
    pass


@dataclass(frozen=True)
class Draft:
    text: str
    microdollars: int


class MockLLMProvider:
    def __init__(self):
        self.invocations = 0
        self.last_input = None

    def draft(self, track: str, safe_text: str, *, fail: bool = False) -> Draft:
        self.invocations += 1
        self.last_input = safe_text
        if fail:
            raise ProviderError("Mock provider unavailable")
        inquiry = safe_text.lower()
        if track == "sales_c2a":
            reply = ("Thanks for getting in touch. I can share a pricing breakdown and arrange a short walkthrough. "
                     "How many teammates would use the workspace, and when are you hoping to get started?")
        elif track == "talent_intake":
            reply = ("Thanks for your interest in the role. We’ve received your details for the hiring team to review. "
                     "If you have a preferred start date or a portfolio to share, please include it in your next reply.")
        elif "invoice reference is" in inquiry:
            reply = ("Thanks for sharing the invoice reference. I’ll check which receipt matches the charge "
                     "and follow up with the correct download link.")
        elif any(word in inquiry for word in ("invoice", "receipt", "billing", "duplicate charge")):
            reply = ("Thanks for flagging this. I can help check the billing activity and locate the correct invoice. "
                     "Could you share the invoice reference and the dates of the charges you see?")
        else:
            reply = ("Thanks for reaching out. I can help look into this. Could you share when the issue began and "
                     "which workspace is affected? That will help us narrow down the next step.")
        return Draft(reply, 420 + min(len(safe_text), 8000) * 2)
