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


def context_for(state, behavior_id, audience_id=None, audience_ids=None, training="behavior", topic=""):
    behavior = next((b for b in rows(state.get("behaviors")) if str(b.get("id")) == behavior_id), None)
    all_audiences = {str(a["id"]): a for a in rows(state.get("audiences")) if a.get("id") is not None}
    selected = audience_ids if audience_ids is not None else [audience_id]
    if not isinstance(selected, list) or not selected or any(not isinstance(a, str) or not a for a in selected):
        raise ValueError("Selecciona una o varias audiencias de esta iniciativa.")
    selected = list(dict.fromkeys(selected))
    transversal = selected == ["__transversal__"]
    if not transversal and any(a not in all_audiences for a in selected):
        raise ValueError("La selección contiene una audiencia que no pertenece a esta iniciativa.")
    if transversal:
        selected = list(all_audiences)
    if not selected:
        raise ValueError("Registra al menos una audiencia de esta iniciativa.")
    if behavior_id == "__transversal__":
        names = [compact(b.get("name") or b.get("behavior"), 140) for b in rows(state.get("behaviors"))]
        behavior = {"name": "Transversal. Comportamientos de la iniciativa. " + " / ".join(names)}
    if behavior is None:
        raise ValueError("Selecciona un comportamiento de esta iniciativa.")
    audiences = [all_audiences[a] for a in selected]
    topic = compact(topic, 600)
    if training == "learning" and not topic:
        raise ValueError("Escribe el tema o habilidad que deseas entrenar.")
    factors = state.get("behaviorDiagnosis") or {}
    factors = list(factors.values()) if isinstance(factors, dict) else factors
    # Keep contexts bounded, no individual person records; transversal remains explicitly all groups.
    audience_context = [{"nombre": compact(a.get("name"), 100),
                         "barreras": compact(a.get("barriers"), 220),
                         "comportamiento_aplica": behavior.get("scope") != "specific" or
                         str(a.get("id")) in [str(i) for i in (behavior.get("audienceIds") or [])]}
                        for a in audiences[:50]]
    label = "Audiencias transversales (todas)" if transversal else " / ".join(r["nombre"] for r in audience_context)
    return {
        "comportamiento": compact(behavior.get("name") or behavior.get("behavior"), 360),
        "criterio_adopcion": compact(behavior.get("adoptionCriteria"), 220),
        "audiencia": compact(label, 1200),
        "alcance_audiencias": "transversal" if transversal else "seleccionadas",
        "numero_audiencias": len(audiences),
        "audiencias": audience_context,
        "contexto_audiencias_truncado": len(audiences) > len(audience_context),
        "tipo_practica": training,
        "tema_entrenamiento": topic,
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
