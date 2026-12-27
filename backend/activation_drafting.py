"""Contexto mínimo y seguro para redactar activaciones en HACERLO.

No transporta nombres/correos de personas, tablas de audiencia, respuestas
individuales ni claves privadas a proveedores de IA.
"""
import json
import re
from typing import Any


def compact(value: Any, limit: int = 240) -> str:
    value = "" if value is None else str(value)
    # Eliminar correos, URLs y números extensos en los textos diagnósticos.
    value = re.sub(r"\b[^\s@]+@[^\s@]+\.[^\s@]+\b", "[correo omitido]", value)
    value = re.sub(r"https?://\S+", "[enlace omitido]", value)
    value = re.sub(r"\b\d{7,}\b", "[identificador omitido]", value)
    return " ".join(value.split())[:limit]


def production_scope(state, index, open_id, kind):
    """Resolver solo sobre el estado autorizado. Nunca añadir producciones al plan."""
    if not open_id:
        if index is None:
            raise ValueError("Selecciona una acción o producción.")
        return state, index
    rows = state.get("openProductionsV1") or []
    if index is not None or not isinstance(rows, list):
        raise ValueError("Origen de producción inválido.")
    matches = [r for r in rows if isinstance(r, dict) and r.get("id") == str(open_id)]
    if len(matches) != 1 or matches[0].get("openKind") != kind:
        raise ValueError("La producción no está disponible. Vuelve a seleccionarla.")
    return {**state, "actions": matches}, 0


def activation_context(state: dict, action_index: int, kind: str,
                       stage: str, audience_ids: list, draft: dict) -> dict:
    """Arma un resumen sin personas identificables para un mensaje editado por un humano."""
    actions = state.get("actions") or []
    if not isinstance(actions, list) or not 0 <= action_index < len(actions):
        raise ValueError("La intervención no existe o cambió.")
    action = actions[action_index]
    if not isinstance(action, dict):
        raise ValueError("Intervención no válida.")
    available_audiences = state.get("audiences") or []
    selected = []
    selected_ids = set(map(str, audience_ids[:20]))
    for aud in available_audiences if isinstance(available_audiences, list) else []:
        if not isinstance(aud, dict) or str(aud.get("id")) not in selected_ids:
            continue
        selected.append({
            "grupo": compact(aud.get("name"), 90),
            "barreras": compact(aud.get("barriers") or aud.get("specificImpact"), 200),
            "rol": compact(aud.get("changeRole"), 75),
            "impacto": compact(aud.get("impact"), 65),
        })
        if len(selected) >= 5:
            break

    behaviors = state.get("behaviors") or []
    action_behavior_ids = set(map(str, [
        action.get("behaviorId"), *(action.get("behaviorIds") or [])
    ]))
    linked = [
        {"id": compact(b.get("id"), 70), "objetivo": compact(b.get("name"), 240),
         "criterio": compact(b.get("adoptionCriteria"), 190)}
        for b in behaviors if isinstance(b, dict)
        and str(b.get("id")) in action_behavior_ids
    ][:3]
    if "__transversal__" in action_behavior_ids:
        linked = [{"id": "__transversal__", "objetivo": "Movilizar todos los comportamientos de la iniciativa", "criterio": compact(" / ".join(str(b.get("name") or "") for b in behaviors if isinstance(b, dict)), 600)}]
    # Si no hay enlace, mostrar solamente el comportamiento global:
    # no inventar una asociación a otro comportamiento distinto.
    result = state.get("objective") or state.get("expected") or ""
    if isinstance(result, dict):
        result = result.get("text") or result.get("name") or result.get("description") or ""
    findings = []
    for item in state.get("diagnosisFindings") or []:
        if not isinstance(item, dict):
            continue
        role = compact(item.get("role"), 60)
        body = compact(item.get("text") or item.get("title"), 240)
        if body:
            findings.append({"tipo": role, "hallazgo": body})
        if len(findings) >= 4:
            break
    barriers = []
    raw_factors = state.get("behaviorDiagnosis") or {}
    for factor in (raw_factors.values() if isinstance(raw_factors, dict) else raw_factors):
        if not isinstance(factor, dict):
            continue
        label = compact(factor.get("factor"), 140)
        if label:
            barriers.append({
                "factor": label, "rol": compact(factor.get("role"), 60),
                "dimension": compact(factor.get("dimension"), 75)
            })
        if len(barriers) >= 4:
            break

    result = {
        "intervencion": {
            "nombre": compact(action.get("name") or action.get("title"), 160),
            "descripcion": compact(action.get("description"), 360),
            "hipotesis": compact(action.get("hypothesis"), 280),
        },
        "resultado_esperado": compact(result, 180),
        "comportamientos_vinculados": linked,
        "audiencias_seleccionadas": selected,
        "hallazgos_relevantes": findings,
        "factores": barriers,
        "momento": stage,
        "mecanismo": kind,
        "borrador_existente": {
            "asunto": compact(draft.get("subject"), 120),
            "mensaje": compact(draft.get("message"), 950),
            "accion": compact(draft.get("cta"), 220),
        },
    }
    return result


def activation_sources(context: dict) -> dict:
    return {
        "audiencias": len(context["audiencias_seleccionadas"]),
        "comportamientos": len(context["comportamientos_vinculados"]),
        "hallazgos": len(context["hallazgos_relevantes"]),
        "factores": len(context["factores"]),
    }


def decode_activation_reply(reply: Any) -> dict:
    """Interpreta solo un objeto JSON con tres campos editables y su justificación."""
    if isinstance(reply, list):
        reply = "\n".join(str(p.get("text") or p.get("content") or "")
                          if isinstance(p, dict) else str(p)
                          for p in reply)
    if not isinstance(reply, str):
        raise ValueError("La IA no entregó texto.")
    cleaned = reply.strip()
    match = re.fullmatch(r"\`\`\`(?:json)?\s*(.*?)\s*\`\`\`", cleaned, flags=re.I | re.S)
    if match:
        cleaned = match.group(1).strip()
    try:
        parsed = json.loads(cleaned)
    except (json.JSONDecodeError, ValueError):
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            raise ValueError("La IA no entregó una propuesta estructurada.")
        try:
            parsed = json.loads(match.group(0))
        except json.JSONDecodeError as exc:
            raise ValueError("La IA no entregó un objeto JSON válido.") from exc

    if not isinstance(parsed, dict):
        raise ValueError("La IA no entregó un objeto de propuesta.")
    subject = compact(parsed.get("subject"), 140)
    message = str(parsed.get("message") or "").strip()[:2400]
    cta = compact(parsed.get("cta"), 450)
    reason = compact(parsed.get("reason"), 230)
    if not subject or not message or not cta:
        raise ValueError("La propuesta de IA está incompleta.")
    if len(message) < 30:
        raise ValueError("La IA entregó una propuesta demasiado corta.")
    return {"subject": subject, "message": message, "cta": cta, "reason": reason}


def operational_context(state, index, step_id, kind, catalog):
    """Usa únicamente campos estratégicos autorizados del paso sincronizado."""
    action = state["actions"][index]
    step = next((v for v in action.get("activationSequence") or []
                 if isinstance(v, dict) and v.get("id") == step_id and v.get("kind") == kind), None)
    if not step or step.get("status") != "draft":
        raise ValueError("Actualiza el borrador antes de solicitar una propuesta.")
    plan = state.get("planPresentation") or {}
    context = {"narrativa": {k: compact(plan.get(k), 280) for k in ("title", "metaphor", "message")}
               if isinstance(plan, dict) else {}}
    groups = step.get("audienceGroupIds", action.get("audienceGroupIds")) or []
    context["grupos"] = [compact(g.get("name"), 120) for g in state.get("audienceGroupsV1") or []
                         if isinstance(g, dict) and str(g.get("id")) in groups][:20]
    if kind != "comunicacion":
        design = action.get("communicationDesign") or {}
        if isinstance(design, dict) and design.get("type") == "reconocimiento":
            context["reconocimiento"] = {
                "aporte": compact(design.get("topic"), 500),
                "proposito": compact(design.get("purpose"), 160),
                "insumo": compact(design.get("message"), 500),
            }
        return context
    origin = action.get("designOrigin") or {}
    source = next((v for v in state.get("communicationDesignV1") or []
                   if isinstance(v, dict) and origin.get("kind") == "communication"
                   and v.get("id") and str(v["id"]) == str(origin.get("id"))), {})
    design = action.get("communicationDesign") or {}
    ids = step.get("biases", design.get("biases", source.get("biases", [])))
    if not isinstance(ids, list) or any(not isinstance(k, str) or k not in catalog for k in ids):
        raise ValueError("Revisa los mecanismos conductuales del mensaje.")
    if source or design or ids:
        context["estrategia"] = {
            "tema": compact(design.get("topic", source.get("topic")), 500),
            "mensaje_macro": compact(design.get("message", source.get("message")), 1500),
            "proposito": compact(design.get("purpose", source.get("purpose")), 220),
            "momento": compact(source.get("momentLabel"), 120),
            "mecanismos": [catalog[k] for k in dict.fromkeys(ids) if k != "none"],
        }
    return context
