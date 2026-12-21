import unittest
from adaptive_lab import context_for, scenario, transcript, evaluation, decode, refine_scenario, LAB_PROMPTS

class AdaptiveLabTests(unittest.TestCase):
    def test_context_uses_selected_behavior_and_group(self):
        state={"behaviors":[{"id":"b1","name":"Escuchar"},{"id":"b2","name":"Otra"}],"audiences":[{"id":"a","name":"Líderes","barriers":"Dudas correo@empresa.com"},{"id":"b","name":"Otro"}],"audiencePeople":[{"name":"Persona privada"}],"actions":[{"name":"Práctica","behaviorId":"b1"},{"name":"Otra acción","behaviorId":"b2"}]}
        ctx=context_for(state,"b1","a")
        self.assertEqual(ctx["comportamiento"],"Escuchar")
        self.assertEqual(ctx["intervenciones"],["Práctica"])
        self.assertNotIn("Persona privada",str(ctx))
        self.assertNotIn("correo@empresa.com",str(ctx))
        with self.assertRaises(ValueError):context_for(state,"b2","desconocida")

    def test_scenario_validation(self):
        sc=scenario({"title":"Ensayo","role":"Colaborador ficticio","situation":"Cambio de herramienta","opening":"Tengo dudas","criteria":["Pregunta por las dudas","Acuerda una acción"],"techniques":["practice","inventada"]})
        self.assertEqual(sc["techniques"],["practice"])
        self.assertEqual(len(sc["criteria"]),2)
        with self.assertRaises(ValueError):scenario({"criteria":[]})
        self.assertEqual(decode('```json\n{"reply":"hola"}\n```')["reply"],"hola")

    def test_evidence_and_missing_scores(self):
        history=transcript([{"role":"character","text":"Estoy molesto"},{"role":"participant","text":"¿Qué barrera encontraste?"}])
        result=evaluation({"assessments":[{"score":4,"evidence":"¿Qué barrera encontraste?","feedback":"Pregunta concreta"},{"score":4,"evidence":"Estoy molesto","feedback":"Inventada"}],"next_step":"Acuerda una acción"},["Pregunta","Acuerdo"],history)
        self.assertEqual(result["assessed"],1)
        self.assertEqual(result["score"],100)
        self.assertIsNone(result["assessments"][1]["score"])
        self.assertEqual(result["assessments"][1]["evidence"],"")
        with self.assertRaises(ValueError):transcript([{"role":"participant","text":"hola"}])
        with self.assertRaises(ValueError):evaluation({"assessments":[]},["Uno"],history)

    def test_multiple_transversal_and_learning(self):
        state={"behaviors":[{"id":"b","name":"Aplicar"}],"audiences":[{"id":"a","name":"Uno"},{"id":"b","name":"Dos"}],"audiencePeople":[{"name":"Persona privada"}]}
        multi=context_for(state,"b",audience_ids=["a","b"],training="learning",topic="Uso del módulo")
        self.assertEqual(multi["numero_audiencias"],2)
        self.assertEqual(multi["tema_entrenamiento"],"Uso del módulo")
        self.assertNotIn("Persona privada",str(multi))
        all_groups=context_for(state,"__transversal__",audience_ids=["__transversal__"])
        self.assertEqual(all_groups["alcance_audiencias"],"transversal")
        self.assertEqual(all_groups["numero_audiencias"],2)
        with self.assertRaises(ValueError):context_for(state,"b",audience_ids=["a","otra"])
        with self.assertRaises(ValueError):context_for(state,"b",audience_ids=["a"],training="learning")


    def test_refine_preserves_the_learning_task_and_assessment(self):
        original=scenario({"title":"Crear Nexo","role":"Facilitador de sesión","situation":"Ayudar a crear un Nexo","opening":"Bienvenido, describa el procedimiento.","criteria":["Identifica el primer paso","Explica cómo confirmar"],"techniques":["practice"]})
        revised=refine_scenario(original,{"role":"Compañero de equipo","opening":"Hola, hoy necesito crear un Nexo. ¿Me ayudas a saber por dónde empezar?","criteria":["No debe reemplazar criterios"],"situation":"Otro escenario","title":"Otro título"})
        self.assertEqual(revised["opening"],"Hola, hoy necesito crear un Nexo. ¿Me ayudas a saber por dónde empezar?")
        self.assertEqual(revised["role"],"Compañero de equipo")
        for field in ("title","situation","criteria","techniques"):
            self.assertEqual(revised[field],original[field])
        with self.assertRaises(ValueError):
            refine_scenario(original,{"role":"Compañero"})

    def test_prompts_use_realistic_first_person_and_follow_up(self):
        self.assertIn("primera persona",LAB_PROMPTS["generate"])
        self.assertIn("Adapta siempre el ejemplo",LAB_PROMPTS["generate"])
        self.assertIn("no introduzcas Nexo si no aparece",LAB_PROMPTS["generate"])
        self.assertIn("Reacciona específicamente",LAB_PROMPTS["turn"])
        self.assertIn("una sola pregunta",LAB_PROMPTS["turn"])
        self.assertIn("No inventes pasos oficiales",LAB_PROMPTS["turn"])
        self.assertIn("No des calificaciones",LAB_PROMPTS["turn"])
        self.assertIn("Conserva el objetivo",LAB_PROMPTS["refine"])
