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
