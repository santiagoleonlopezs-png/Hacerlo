"""Borradores de comunicación conductual: propuesta editable, no envío."""
from activation_drafting import compact
from adaptive_lab import decode, resolve_behaviors, behavior_details

BIASES = {
    "status_quo": "Sesgo de statu quo: transición gradual y paso viable desde la práctica actual.",
    "loss_aversion": "Aversión a la pérdida: consecuencias comprobables, nunca amenazas ni exageración.",
    "present_bias": "Sesgo del presente: beneficio cercano y acción realizable hoy.",
    "social_norms": "Normas sociales: usar solo referentes o prácticas verificadas, no inventar prevalencias.",
    "framing": "Efecto de encuadre: perspectiva relevante para la audiencia, sin alterar hechos.",
    "salience": "Saliencia: destacar la acción prioritaria y facilitar su recuerdo.",
    "confirmation": "Sesgo de confirmación: reconocer dudas e invitar a contrastar evidencia.",
    "overconfidence": "Exceso de confianza: invitar a comprobar y pedir apoyo.",
    "anchoring": "Anclaje: punto de referencia real y contextualizado.",
    "availability": "Disponibilidad: ejemplos cercanos y representativos, no casos extremos.",
    "default": "Opción por defecto: sugerencia transparente con alternativas claras.",
    "authority": "Autoridad: fuentes pertinentes y comprobables; no obediencia ciega.",
    "reciprocity": "Reciprocidad: apoyo disponible sin generar deuda personal.",
    "commitment": "Compromiso y coherencia: compromiso voluntario, concreto y revisable.",
    "optimism": "Optimismo: riesgos reales y preparación sin alarmar.",
    "ambiguity": "Aversión a la ambigüedad: explicar qué se sabe, incertidumbre y ayuda.",
    "endowment": "Dotación: reconocer prácticas actuales y lo que se conserva.",
    "sunk_cost": "Coste hundido: decidir según costes y beneficios futuros.",
    "choice_overload": "Sobrecarga de elección: organizar opciones y criterios claros.",
    "planning_fallacy": "Falacia de planificación: pasos realistas y obstáculos habituales.",
    "identifiable_example": "Ejemplo identificado: caso verificado, con permiso y sin datos personales.",
    "goal_gradient": "Gradiente de meta: avances reales y próximo paso alcanzable.",
    "implementation_intentions": "Intenciones de implementación: si ocurre X, haré Y.",
    "messenger": "Mensajero: voz confiable y transparente sobre su rol.",
    "feedback": "Retroalimentación: cómo conocer resultados y ajustar la práctica.",
    "simplicity": "Simplicidad y fluidez cognitiva: reducir esfuerzo de comprensión.",
    "none": "Sin sesgo específico: mensaje directo, claro y concreto.",
}

def communication_context(state, audience_id, behavior_id, topic, bias, audience_ids=None, behavior_ids=None):
    choices = [bias] if isinstance(bias, str) else bias
    if not isinstance(choices, list) or not choices or len(choices) > len(BIASES) or any(not isinstance(v, str) or v not in BIASES for v in choices):
        raise ValueError("Selecciona uno o varios sesgos o mecanismos válidos.")
    choices = list(dict.fromkeys(choices))
    if "none" in choices and len(choices) > 1:
        raise ValueError("Sin sesgo específico no puede combinarse con otros mecanismos.")
    def find(key, id):
        return next((r for r in state.get(key, []) if isinstance(r, dict) and str(r.get("id")) == id), None)
    available = {str(a["id"]): a for a in state.get("audiences", []) if isinstance(a, dict) and a.get("id") is not None}
    ids = list(dict.fromkeys(audience_ids if audience_ids is not None else [audience_id]))
    transversal = ids == ["__transversal__"]
    if transversal:
        ids = list(available)
    if not ids or any(a not in available for a in ids):
        raise ValueError("La selección contiene una audiencia que no existe en esta iniciativa.")
    groups = [available[a] for a in ids]
    behaviors, behavior_transversal = resolve_behaviors(state, behavior_id, behavior_ids)
    details = behavior_details(behaviors)
    linked = behavior_transversal or all(b.get("scope") != "specific" or all(a in [str(v) for v in (b.get("audienceIds") or [])] for a in ids) for b in behaviors)
    selected_topic = compact(topic, 600)
    objective = compact(("Transversal. Movilizar todos los comportamientos de esta iniciativa. " if behavior_transversal else "") +
                        " / ".join(b["nombre"] for b in details if b["nombre"]), 1200)
    group = ("Audiencias transversales (todas): " if transversal else "") + compact(" / ".join(compact(a.get("name"), 130) for a in groups), 1200)
    if not selected_topic or not objective or not group:
        raise ValueError("Completa la audiencia, comportamiento y tema de comunicación.")
    return {
        "audiencia":group,
        "comportamiento_observable":objective,
        "criterio":compact(" / ".join(b["criterio"] for b in details if b["criterio"]), 1200),
        "comportamientos": details,
        "numero_comportamientos": len(behaviors),
        "alcance_comportamientos": "transversal" if behavior_transversal else "seleccionados",
        "contexto_comportamientos_truncado": len(behaviors) > len(details),
        "tema":selected_topic,
        "sesgo_o_mecanismo": " | ".join(BIASES[v] for v in choices),
        "vinculo_previo": "Sí" if linked else "Relación explícita para este diseño; no inferir que la audiencia ya estaba vinculada.",
        "narrativa": {k: compact((state.get("planPresentation") or {}).get(k), 280)
                      for k in ("title", "metaphor", "message")},
    }

def messages_from_response(raw):
    obj = decode(raw)
    choices = obj.get("messages")
    if not isinstance(choices, list):
        raise ValueError("Propuestas inválidas")
    result = []
    seen = set()
    for item in choices[:3]:
        if not isinstance(item, dict) or not isinstance(item.get("message"), str):
            continue
        message = item["message"].strip()[:1500]
        if len(message) < 15 or message.casefold() in seen:
            continue
        seen.add(message.casefold())
        result.append({"message":message,"reason":compact(item.get("reason"), 280)})
    if not result:
        raise ValueError("No se generaron mensajes válidos.")
    return result

def learning_context(state, audience_id, behavior_id, gap, audience_ids=None, behavior_ids=None):
    data = communication_context(state, audience_id, behavior_id, "Aprendizaje", "none", audience_ids, behavior_ids)
    return {**{k:data[k] for k in ("audiencia","comportamiento_observable","criterio","vinculo_previo","comportamientos","numero_comportamientos","alcance_comportamientos","contexto_comportamientos_truncado")},
            "brecha_opcional": compact(gap, 600)}

def learning_topics(raw):
    topics = decode(raw).get("topics")
    result, seen = [], set()
    if isinstance(topics, list):
        for item in topics[:5]:
            if not isinstance(item,dict) or not isinstance(item.get("topic"),str):
                continue
            topic = compact(item["topic"],180)
            if not topic or topic.casefold() in seen:
                continue
            seen.add(topic.casefold())
            result.append({"message":topic,"reason":compact(item.get("practice"),260)})
    if not result:
        raise ValueError("Sin temas válidos")
    return result
