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



class ExplicitRolesTests(unittest.TestCase):
    def setUp(self):
        self.base = {"title":"Reclamo","role":"Cliente","participantRole":"Asesor","rolesExplicit":True,
                     "situation":"Pedido atrasado","opening":"Mi pedido no llegó","criteria":["Escucha","Acuerdo"],"weights":[70,30]}

    def test_configuration_survives_generation_and_refinement(self):
        from adaptive_lab import generated_scenario
        config = {"role":"Cliente","participantRole":"Asesor","starter":"participant","emotion":"Frustrado","intensity":8,"adaptiveEmotion":False,"brief":"Pedido no entregado"}
        sc = generated_scenario({**self.base,"role":"Otro","participantRole":"Otra","intention":"Resolver","boundaries":"No resolver por la empresa"},config)
        for k,v in config.items(): self.assertEqual(sc[k],v)
        self.assertEqual(refine_scenario(sc,{"role":"Asesor","opening":"Hola"})["role"],"Cliente")
        self.assertEqual(sc["intention"],"Resolver")
        with self.assertRaises(ValueError): scenario({**self.base,"participantRole":"cliente"})
        with self.assertRaises(ValueError): scenario({**self.base,"weights":[70,40]})
        self.assertEqual(scenario({**self.base,"starter":"participant","opening":""})["opening"],"")

    def test_either_role_can_start_but_turns_cannot_swap(self):
        from adaptive_lab import validate_history, character_reply
        sc=scenario({**self.base,"starter":"participant"})
        h=transcript([{"role":"participant","text":"Hola, ¿cómo puedo ayudar?"}],"participant")
        validate_history(h,"turn")
        validate_history(h,"evaluate")
        with self.assertRaises(ValueError): transcript(h,"character")
        h.append({"role":"character","text":"Mi pedido no llegó"})
        with self.assertRaises(ValueError): validate_history(h,"turn")
        self.assertEqual(character_reply({"reply":"Mi pedido no llegó","speaker":"character"},sc),"Mi pedido no llegó")
        with self.assertRaises(ValueError): character_reply({"reply":"Dime tu pedido","speaker":"participant"},sc)
        with self.assertRaises(ValueError): character_reply({"reply":"Asesor: con gusto te ayudo"},sc)
        with self.assertRaises(ValueError): character_reply({"reply":"Mi pedido no llegó.\nAsesor: voy a resolverlo."},sc)

    def test_weighted_score_excludes_missing_evidence(self):
        h=transcript([{"role":"participant","text":"Entiendo su preocupación, lo revisaré."}],"participant")
        data={"assessments":[{"score":4,"evidence":"Entiendo su preocupación","feedback":"Bien"},{"score":0,"evidence":"lo revisaré","feedback":"Practica el cierre"}]}
        result=evaluation(data,self.base["criteria"],h,[70,30])
        self.assertEqual(result["score"],70)
        self.assertEqual(result["assessments"][0]["weight"],70)
        data["assessments"][1]["evidence"]="No dicho"
        self.assertEqual(evaluation(data,self.base["criteria"],h,[70,30])["score"],100)
