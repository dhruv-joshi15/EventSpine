import json
import re

from .database import identifier
from .models import Identity


def aliases(identity: Identity):
    if identity.email:
        value = identity.email.lower()
        local, domain = value.rsplit("@", 1)
        key = f"{local.split('+', 1)[0]}@{domain}"
        yield "email", value, key
    if identity.phone:
        digits = re.sub(r"[^0-9]", "", identity.phone)
        value = ("+" if identity.phone.startswith("+") else "") + digits
        yield "phone", value, value
    if identity.crm_id:
        value = json.dumps([identity.crm_source.lower(), identity.crm_id], separators=(",", ":"))
        yield "crm", value, value


def reconcile(db, identity: Identity, timestamp: str, plus_aliases: bool):
    candidates = list(aliases(identity))
    match_column = 'match_key' if plus_aliases else 'value'
    owners = {
        row["contact_id"]
        for kind, value, key in candidates
        for row in db.execute(f"SELECT contact_id FROM contact_aliases WHERE kind=? AND {match_column}=?",
                              (kind, key if plus_aliases else value))
    }
    audit = []
    if len(owners) == 1:
        contact_id = next(iter(owners))
        previous = db.execute("SELECT name FROM contacts WHERE id=?", (contact_id,)).fetchone()["name"]
        if previous == "Unknown contact" and identity.name:
            db.execute("UPDATE contacts SET name=? WHERE id=?", (identity.name, contact_id))
            audit.append(("name_enriched", previous, identity.name, "Previously missing name", 0))
        elif identity.name and previous.casefold() != identity.name.casefold():
            audit.append(("attribute_conflict", previous, identity.name, "Canonical name preserved", 1))
    else:
        contact_id = identifier("ct")
        db.execute("INSERT INTO contacts VALUES (?,?,?)", (contact_id, identity.name or "Unknown contact", timestamp))
    if len(owners) > 1:
        audit.append(("identity_conflict", json.dumps(sorted(owners)), json.dumps(candidates),
                      "Identifiers resolve to different contacts. Event isolated for review.", 1))
        return contact_id, audit, True
    for kind, value, key in candidates:
        inserted = db.execute("INSERT OR IGNORE INTO contact_aliases VALUES (?,?,?,?)", (contact_id, kind, value, key))
        if inserted.rowcount:
            audit.append(("alias_linked", None, value, f"Linked {kind} alias", 0))
    return contact_id, audit, False
