"""Pilot role-play: fictional scenarios and formative assessment, not adoption evidence."""
import json
from activation_drafting import compact

TECHNIQUES = {
    "practice": "8.1 · Ensayo y práctica del comportamiento",
    "feedback": "2.2 · Retroalimentación sobre el comportamiento",
    "demonstration": "6.1 · Demostración del comportamiento",
    "planning": "1.4 · Planificación de la acción",
    "problem_solving": "1.2 · Resolución de problemas",
    "prompts": "7.1 · Señales y recordatorios",
}


def rows(value):
    return [r for r in value if isinstance(r, dict)] if isinstance(value, list) else []


def context_for(state, behavior_id, audience_id):
    behavior = next((b for b in rows(state.get("behaviors")) if str(b.get("id")) == behavior_id), None)
    audience = next((a for a in rows(state.get("audiences")) if str(a.get("id")) == audience_id), None)
    if behavior_id == "__transversal__":
        names = [compact(b.get("name") or b.get("behavior"), 140) for b in (state.get("behaviors") or []) if isinstance(b, dict)]
        behavior = {"name": "Transversal. Movilizar todos los comportamientos de esta iniciativa. " + " / ".join(names)}
    if behavior is None or audience is None:
        raise ValueError("Selecciona un comportamiento y una audiencia de esta iniciativa.")
    factors = state.get("behaviorDiagnosis") or {}
    factors = list(factors.values()) if isinstance(factors, dict) else factors
    return {
        "comportamiento": compact(behavior.get("name") or behavior.get("behavior"), 360),
        "criterio_adopcion": compact(behavior.get("adoptionCriteria"), 220),
        "audiencia": compact(audience.get("name"), 130),
        "barreras_audiencia": compact(audience.get("barriers"), 300),
        "factores": [{"factor": compact(f.get("factor"), 140), "rol": compact(f.get("role"), 60),
                      "dimension": compact(f.get("dimension"), 80)} for f in rows(factors)[:8]],
        "hallazgos_generales": [compact(f.get("text") or f.get("title"), 240)
                                for f in rows(state.get("diagnosisFindings"))[:5]],
        "intervenciones": [compact(a.get("name") or a.get("title"), 140)
                           for a in rows(state.get("actions")) if behavior_id == "__transversal__" or "__transversal__" in (a.get("behaviorIds") or []) or str(a.get("behaviorId")) == behavior_id or
                           behavior_id in [str(i) for i in (a.get("behaviorIds") or [])]][:5],
        "tecnicas_disponibles": TECHNIQUES,
    }


def decode(raw):
    if not isinstance(raw, str):
        raise ValueError("La IA no devolvió texto.")
    raw = raw.strip()
    if raw.startswith("```") and raw.endswith("```"):
        raw = raw.split("\n", 1)[-1][:-3].strip()
    value = json.loads(raw)
    if not isinstance(value, dict):
        raise ValueError("Formato inválido.")
    return value


def scenario(value):
    if not isinstance(value, dict):
        raise ValueError("Escenario inválido.")
    out = {k: compact(value.get(k), n) for k, n in
           (("title", 120), ("role", 120), ("situation", 900), ("opening", 600))}
    criteria = value.get("criteria")
    if not isinstance(criteria, list):
        raise ValueError("Define criterios observables.")
    out["criteria"] = list(dict.fromkeys(compact(c, 200) for c in criteria[:5] if isinstance(c, str) and c.strip()))
    techniques = value.get("techniques")
    out["techniques"] = list(dict.fromkeys(k for k in techniques if isinstance(k, str) and k in TECHNIQUES))[:3] if isinstance(techniques, list) else []
    if not all(out[k] for k in ("title", "role", "situation", "opening")) or not 2 <= len(out["criteria"]) <= 5:
        raise ValueError("El escenario debe tener un título, personaje, situación, apertura y 2–5 criterios.")
    return out


def transcript(value):
    if not isinstance(value, list) or len(value) > 21:
        raise ValueError("Máximo 10 turnos de práctica.")
    out = []
    for i, item in enumerate(value):
        role = "character" if i % 2 == 0 else "participant"
        if not isinstance(item, dict) or item.get("role") != role:
            raise ValueError("Secuencia de conversación inválida.")
        message = compact(item.get("text"), 1200)
        if not message:
            raise ValueError("Respuesta vacía.")
        out.append({"role": role, "text": message})
    return out


def evaluation(value, criteria, history):
    """Require a literal supporting participant quote before assigning any score."""
    messages = [m["text"] for m in history if m["role"] == "participant"]
    assessments = value.get("assessments")
    if not isinstance(assessments, list) or len(assessments) != len(criteria):
        raise ValueError("Evaluación incompleta.")
    result = []
    for criterion, item in zip(criteria, assessments):
        if not isinstance(item, dict):
            raise ValueError("Evaluación inválida.")
        quote = compact(item.get("evidence"), 220)
        score = item.get("score")
        valid = type(score) is int and 0 <= score <= 4 and bool(quote) and any(quote in m for m in messages)
        result.append({"criterion": criterion, "score": score if valid else None,
                       "evidence": quote if valid else "",
                       "feedback": compact(item.get("feedback"), 280) if valid else "Evidencia insuficiente en la conversación."})
    observed = [r["score"] for r in result if r["score"] is not None]
    return {"assessments": result, "score": round(sum(observed) * 25 / len(observed)) if observed else None,
            "assessed": len(observed), "next_step": compact(value.get("next_step"), 350),
            "note": "Evaluación formativa automatizada de una práctica ficticia; no mide adopción real ni aptitud laboral."}
