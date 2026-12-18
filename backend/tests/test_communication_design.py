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

class LearningSuggestionTests(unittest.TestCase):
    def test_context_includes_topic_and_existing_subtopics(self):
        from communication_design import learning_context
        state={"audiences":[{"id":"a","name":"Equipo"}],"behaviors":[{"id":"b","name":"Entrenar","scope":"all"}]}
        c=learning_context(state,"a","b","Brecha",learning_topic="Práctica real",learning_subtopics=["Caso uno","Escucha a test@example.com","Caso uno"])
        self.assertEqual(c["tema_principal"],"Práctica real")
        self.assertEqual(c["subtemas_ya_registrados"],["Caso uno","Escucha a [correo omitido]"])
        self.assertNotIn("test@example.com",str(c))

    def test_learning_retries_invalid_model_response(self):
        from communication_design import request_learning_topics
        calls=[]
        ctx={"tema_principal":"Práctica","subtemas_ya_registrados":["Conocimiento previo"]}
        def send(url,body,headers,timeout):
            calls.append((body,timeout))
            if len(calls)==1:
                return {"choices":[{"finish_reason":"length","message":{"content":""}}]}
            return {"choices":[{"finish_reason":"stop","message":{"content":json.dumps({"topics":[{"topic":"Conocimiento previo"},{"topic":"Practicar casos","practice":"Resolver un caso"}]})}}]}
        result=request_learning_topics(ctx,{},send,100,configured_model="paid/model",clock=lambda:0)
        self.assertEqual(result,[{"message":"Practicar casos","reason":"Resolver un caso"}])
        self.assertEqual(len(calls),2)
        self.assertTrue(all(body["model"].endswith(":free") for body,_ in calls))
        self.assertNotEqual(calls[0][0]["model"],calls[1][0]["model"])
        self.assertTrue(all(timeout<=28 for _,timeout in calls))
        self.assertTrue(all(body["reasoning"]["enabled"] is False for body,_ in calls))

    def test_learning_retries_failed_provider_and_stops_on_account_quota(self):
        from communication_design import request_learning_topics
        from urllib.error import HTTPError
        import io
        calls=[]
        def unavailable(url,body,headers,timeout):
            calls.append(body["model"])
            if len(calls)==1:
                raise HTTPError(url,502,"bad gateway",{},io.BytesIO(b"{}"))
            return {"choices":[{"message":{"content":'{"topics":[{"topic":"Caso guiado","practice":"Practicar"}]}'}}]}
        self.assertEqual(request_learning_topics({}, {}, unavailable, 100, clock=lambda:0)[0]["message"],"Caso guiado")
        self.assertEqual(len(calls),2)
        calls.clear()
        def quota(url,body,headers,timeout):
            calls.append(body["model"])
            raise HTTPError(url,429,"daily limit",{"x-ratelimit-limit":"50"},io.BytesIO(b'{"error":{"message":"daily limit"}}'))
        with self.assertRaises(HTTPError):
            request_learning_topics({}, {}, quota, 100, clock=lambda:0)
        self.assertEqual(len(calls),1)
        with self.assertRaises(TimeoutError):
            request_learning_topics({}, {}, unavailable, 1, clock=lambda:0)


class InstructionalDesignTests(unittest.TestCase):
    def test_context_excludes_people_and_preserves_declared_method(self):
        from communication_design import learning_context, instructional_context
        state = {"audiences": [{"id": "a", "name": "Equipo"}],
                 "behaviors": [{"id": "b", "name": "Practicar", "scope": "all"}],
                 "audienceGroupsV1": [{"id": "g", "name": "Abastecimiento", "personIds": ["private-person"]}],
                 "audiencePeople": [{"id": "private-person", "name": "Nombre privado"}]}
        base = learning_context(state, "a", "b", "Brecha real", learning_topic="Tema", learning_subtopics=["Subtema"])
        ctx = instructional_context(base, state, "Taller", "Metodología propia", "Objetivo",
                                    [{"title": "Presentación", "activity": "Contactar a test@example.com"}],
                                    "Demostración", ["g"])
        self.assertEqual(ctx["metodologia_o_formato"], "Metodología propia")
        self.assertEqual(ctx["grupos_seleccionados"], ["Abastecimiento"])
        self.assertEqual(ctx["subtemas_ya_registrados"], ["Subtema"])
        self.assertNotIn("private-person", str(ctx))
        self.assertNotIn("Nombre privado", str(ctx))
        self.assertNotIn("test@example.com", str(ctx))
        with self.assertRaises(ValueError):
            instructional_context(base, state, group_ids=["missing"])

    def test_parse_and_retry_instructional_design(self):
        from communication_design import instructional_design_from_response, request_instructional_design
        obj = {"objective": "Practicar", "measurement": "Demostración", "steps": [
            {"title": "Caso", "activity": "Resolver un caso validado", "minutes": 12, "resources": "Guía"},
            {"title": "Caso", "activity": "Duplicado", "minutes": 1},
            {"title": "Reflexión", "activity": "Compartir aprendizajes", "minutes": True},
            {"title": "Sin actividad"},
        ]}
        proposal = instructional_design_from_response(json.dumps(obj))
        self.assertEqual(len(proposal["steps"]), 2)
        self.assertEqual(proposal["steps"][0]["minutes"], 12)
        self.assertIsNone(proposal["steps"][1]["minutes"])
        calls = []
        def send(url, body, headers, timeout):
            calls.append(body)
            return {"choices": [{"message": {"content": '{"topics":[]}' if len(calls) == 1 else json.dumps(obj)}}]}
        self.assertEqual(request_instructional_design({}, {}, send, 100, configured_model="paid/model", clock=lambda: 0), proposal)
        self.assertEqual(len(calls), 2)
        self.assertTrue(all(body["model"].endswith(":free") for body in calls))
        self.assertIn("no inventes contenidos especializados", calls[0]["messages"][0]["content"])
        with self.assertRaises(ValueError):
            instructional_design_from_response('{"objective":"Objetivo","steps":[],"measurement":"Evidencia"}')
