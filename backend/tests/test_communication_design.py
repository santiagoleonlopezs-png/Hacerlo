import json
import unittest
from communication_design import communication_context, messages_from_response

class CommunicationDesignTests(unittest.TestCase):
    def setUp(self):
        self.state={"audiences":[{"id":"a","name":"Líderes"},{"id":"b","name":"Operaciones"}],"behaviors":[{"id":"beh","name":"Acompañar","scope":"specific","audienceIds":["a"]}],"audiencePeople":[{"name":"Nombre privado"}]}
    def test_context_selected_and_minimized(self):
        c=communication_context(self.state,"a","beh","Consulta a prueba@mail.com","social_norms")
        self.assertEqual(c["audiencia"],"Líderes")
        self.assertNotIn("Nombre privado",str(c))
        self.assertNotIn("prueba@mail.com",str(c))
        self.assertIn("no inventar",c["sesgo_o_mecanismo"])
        c2=communication_context(self.state,"b","beh","Tema",["framing","reciprocity"])
        self.assertIn("Relación explícita",c2["vinculo_previo"])
        self.assertIn("Reciprocidad",c2["sesgo_o_mecanismo"])
        with self.assertRaises(ValueError):communication_context(self.state,"b","missing","Tema",["framing"])
        with self.assertRaises(ValueError):communication_context(self.state,"a","beh","Tema",["none","framing"])
        with self.assertRaises(ValueError):communication_context(self.state,"a","beh","Tema","unknown")
    def test_validates_structured_messages(self):
        raw=json.dumps({"messages":[{"message":"Conoce el paso que debes realizar","reason":"Claridad"},{"message":"Conoce el paso que debes realizar"},{"message":"Pregunta qué apoyo necesita tu equipo","reason":"Escucha"}]})
        self.assertEqual(len(messages_from_response(raw)),2)
        with self.assertRaises(ValueError):messages_from_response('{"messages":[]}')
    def test_learning_optional_gap(self):
        from communication_design import learning_context, learning_topics
        c=learning_context(self.state,"a","beh","")
        self.assertEqual(c["brecha_opcional"],"")
        self.assertNotIn("narrativa",c)
        self.assertEqual(len(learning_topics('{"topics":[{"topic":"Escucha"},{"topic":"escucha"}]}')),1)



    def test_multiple_behavior_context(self):
        from communication_design import learning_context
        from adaptive_lab import context_for
        self.state["behaviors"].append({"id":"beh2","name":"Registrar avances","adoptionCriteria":"Registro semanal","scope":"all"})
        self.state["actions"]=[{"name":"Acción uno","behaviorId":"beh"},{"name":"Acción dos","behaviorIds":["beh2"]}]
        for data in (
            communication_context(self.state,"a","beh","Tema","framing",["a","b"],["beh","beh2"]),
            learning_context(self.state,"a","beh","Brecha",["a"],["beh","beh2"]),
            context_for(self.state,"beh","a",["a"],"learning","Práctica",["beh","beh2"]),
        ):
            self.assertEqual([b["nombre"] for b in data["comportamientos"]],["Acompañar","Registrar avances"])
            self.assertEqual(data["comportamientos"][1]["criterio"],"Registro semanal")
            self.assertEqual(data["numero_comportamientos"],2)
            self.assertNotIn("Nombre privado",str(data))
        lab=context_for(self.state,"beh","a",behavior_ids=["beh","beh2"])
        self.assertEqual(lab["intervenciones"],["Acción uno","Acción dos"])
        for bad in ([],["beh","other"],["beh","__transversal__"]):
            with self.assertRaises(ValueError):
                communication_context(self.state,"a","beh","Tema","framing",behavior_ids=bad)
            with self.assertRaises(ValueError):
                context_for(self.state,"beh","a",behavior_ids=bad)
        trans=communication_context(self.state,"a","__transversal__","Tema","framing",behavior_ids=["__transversal__"])
        self.assertEqual(trans["numero_comportamientos"],2)
        self.assertEqual(trans["alcance_comportamientos"],"transversal")
