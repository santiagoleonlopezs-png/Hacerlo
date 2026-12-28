import json
import unittest
from content_studio import studio_context, studio_parse, studio_prompt
from communication_design import request_content_studio


class StudioTests(unittest.TestCase):
    def setUp(self):
        self.state = {
            "actions": [{"id":"ac", "name":"Práctica", "audienceIds":["a"], "audienceGroupIds":["g"],
                         "behaviorIds":["b"], "learningDesign":{"topic":"Escucha", "gap":"Preguntar",
                         "subtopics":["Preguntas abiertas"],"format":"Metodología propia",
                         "instructionalDesignV1":{"objective":"Practicar", "steps":[{"title":"Caso","activity":"Ensayar"}]}}}],
            "audiences":[{"id":"a","name":"Líderes"}],
            "audienceGroupsV1":[{"id":"g","name":"Abastecimiento","personIds":["private"]}],
            "audiencePeople":[{"id":"private","name":"Persona privada","email":"privado@example.com"}],
            "behaviors":[{"id":"b","name":"Escuchar","adoptionCriteria":"Pregunta antes de responder"},
                         {"id":"other","name":"Comportamiento no seleccionado"}],
        }

    def test_context_and_stale_action(self):
        c=studio_context(self.state,0,"ac","Práctica","guide","Evitar datos de test@example.com")
        self.assertEqual(c["subtemas"],["Preguntas abiertas"])
        self.assertEqual(c["grupos"],["Abastecimiento"])
        self.assertEqual(c["audiencias"],["Líderes"])
        self.assertEqual(c["comportamientos"][0]["nombre"],"Escuchar")
        self.assertNotIn("Comportamiento no seleccionado",str(c))
        self.assertNotIn("Persona privada",str(c))
        self.assertNotIn("test@example.com",str(c))
        self.assertNotIn("private",str(c))
        with self.assertRaises(ValueError):
            studio_context(self.state,0,"otra","Práctica","guide","")
        with self.assertRaises(ValueError):
            studio_context(self.state,0,"ac","Práctica","paid-video","")

    def test_structured_formats_and_free_retry(self):
        good={"title":"Práctica", "summary":"Aprender", "sections":[{"heading":"Caso","body":"Resolver un caso validado","narration":"Practica"}]}
        calls=[]
        def send(url,body,headers,timeout):
            calls.append(body)
            reply='{"sections":[]}' if len(calls)==1 else json.dumps(good)
            return {"choices":[{"message":{"content":reply}}]}
        result=request_content_studio({}, "video", {}, send, 100, configured_model="paid/model", clock=lambda:0)
        self.assertEqual(result["sections"][0]["narration"],"Practica")
        self.assertEqual(len(calls),2)
        self.assertTrue(all(c["model"].endswith(":free") for c in calls))
        self.assertIn("no prometas imágenes filmadas",studio_prompt("video"))
        self.assertEqual(studio_parse(json.dumps(good),"guide")["sections"][0]["narration"],"")

    def test_quiz_index_and_feedback(self):
        q={"title":"Evaluación","summary":"Repaso","questions":[
            {"question":"¿Qué harías?", "options":["A","B","C"],"correctIndex":1,"feedback":"Revisa el criterio"},
            {"question":"Inválida","options":["A","B"],"correctIndex":True,"feedback":"No"},
            {"question":"Duplicada","options":["A","a"],"correctIndex":0,"feedback":"No"}]}
        r=studio_parse(json.dumps(q),"quiz")
        self.assertEqual(len(r["questions"]),1)
        self.assertEqual(r["questions"][0]["correctIndex"],1)
        with self.assertRaises(ValueError):
            studio_parse('{"title":"a","summary":"b","questions":[]}', "quiz")


    def test_question_from_resource_only(self):
        source="En cada ingreso registra la asistencia; verifica el registro antes de cerrar. Contacto privado: prueba@example.com"
        c=studio_context(self.state,0,"ac","Práctica","question","",source)
        self.assertEqual(list(c),["contenido_del_recurso"])
        self.assertIn("registra la asistencia",c["contenido_del_recurso"])
        self.assertNotIn("prueba@example.com",str(c))
        self.assertNotIn("Persona privada",str(c))
        with self.assertRaises(ValueError):
            studio_context(self.state,0,"otra","Práctica","question","",source)
        with self.assertRaises(ValueError):
            studio_context(self.state,0,"ac","Práctica","question","","Hola")
        self.assertIn("exclusivamente",studio_prompt("question"))
        valid={"title":"Comprobación","summary":"Repaso","questions":[{"question":"¿Qué registras?","options":["Asistencia","Color"],"correctIndex":0,"feedback":"Registra asistencia."}]}
        self.assertEqual(len(studio_parse(json.dumps(valid),"question")["questions"]),1)
        for questions in ([],valid["questions"]*2):
            with self.assertRaises(ValueError):
                studio_parse(json.dumps({**valid,"questions":questions}),"question")
