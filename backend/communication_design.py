"""Borradores de comunicación conductual: propuesta editable, no envío."""
from activation_drafting import compact
from adaptive_lab import decode

BIASES = {
    "status_quo": "Sesgo de statu quo: transición gradual y paso viable desde la práctica actual.",
    "loss_aversion": "Aversión a la pérdida: consecuencias comprobables, nunca amenazas ni exageración.",
    "present_bias": "Sesgo del presente: beneficio cercano y acción realizable hoy.",
    "social_norms": "Normas sociales: usar solo referentes o prácticas verificadas, no inventar prevalencias.",
    "framing": "Efecto de encuadre: perspectiva relevante para la audiencia, sin alterar hechos.",
    "salience": "Saliencia: destacar la acción prioritaria y facilitar su recuerdo.",
    "confirmation": "Sesgo de confirmación: reconocer dudas e invitar a contrastar evidencia.",
    "overconfidence": "Exceso de confianza: invitar a comprobar y pedir apoyo.",
    "none": "Sin sesgo específico: mensaje directo, claro y concreto.",
}

def communication_context(state, audience_id, behavior_id, topic, bias):
    if bias not in BIASES:
        raise ValueError("Selecciona un sesgo o mecanismo válido.")
    def find(key, id):
        return next((r for r in state.get(key, []) if isinstance(r, dict) and str(r.get("id")) == id), None)
    audience = find("audiences", audience_id)
    behavior = find("behaviors", behavior_id)
    if audience is None or behavior is None:
        raise ValueError("La audiencia o el comportamiento no existen en esta iniciativa.")
    if behavior.get("scope") == "specific" and audience_id not in [str(v) for v in (behavior.get("audienceIds") or [])]:
        raise ValueError("El comportamiento seleccionado no aplica a esta audiencia.")
    selected_topic = compact(topic, 600)
    objective = compact(behavior.get("name") or behavior.get("behavior"), 360)
    group = compact(audience.get("name"), 130)
    if not selected_topic or not objective or not group:
        raise ValueError("Completa la audiencia, comportamiento y tema de comunicación.")
    return {
        "audiencia":group,
        "comportamiento_observable":objective,
        "criterio":compact(behavior.get("adoptionCriteria"), 200),
        "tema":selected_topic,
        "sesgo_o_mecanismo":BIASES[bias],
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
