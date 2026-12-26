import unittest
import json
import io
from urllib.error import HTTPError
from communication_design import communication_context, messages_from_response
from interpretation import request_structured, InterpretationError


class MessageFlow(unittest.TestCase):
    def test_context(self):
        state = dict(audiences=[dict(id='a', name='Equipo')],
                     audienceGroupsV1=[dict(id='g', name='Supervisión', members=['privado'])],
                     behaviors=[dict(id='b', name='Probar', adoptionCriteria='Registrar hallazgos')],
                     planPresentation=dict(message='Aprender en equipo'))
        args = (state, 'a', 'b', 'Iniciar pruebas', ['salience', 'simplicity'])
        result = communication_context(*args, group_ids=['g','g'])
        self.assertEqual(result['grupos_seleccionados'], ['Supervisión'])
        self.assertNotIn('privado', str(result))
        self.assertIn('Registrar hallazgos', str(result))
        self.assertIn('Aprender en equipo', str(result))
        self.assertIn(' | ', result['sesgo_o_mecanismo'])
        self.assertRaises(ValueError, communication_context, *args, group_ids=['otro'])

    def test_recovery(self):
        calls = []
        def send(url, body, headers, timeout):
            calls.append(body['model'])
            content = '' if len(calls)==1 else json.dumps({'messages':[{'message':'Prueba el flujo y registra lo que encuentres.'}]})
            return {'choices':[{'message':{'content':content}}]}
        result = request_structured({}, {}, messages_from_response, 60, send, lambda:0)
        self.assertEqual(len(calls),2)
        self.assertTrue(all(m.endswith(':free') or m=='openrouter/free' for m in calls))
        self.assertIn('Prueba',result[0]['message'])

    def test_no_retry_on_refusal_or_auth(self):
        for error in (True, False):
            calls = []
            def send(*args, **kwargs):
                calls.append(True)
                if error:
                    raise HTTPError('',401,'',{},io.BytesIO(b'{}'))
                return {'choices':[{'message':{'refusal':'rejected'}}]}
            with self.assertRaises(HTTPError if error else InterpretationError):
                request_structured({}, {}, messages_from_response, 60, send, lambda:0)
            self.assertEqual(len(calls),1)

    def test_narrative(self):
        from communication_design import narrative_context, narrative_response, design_content
        self.assertRaises(ValueError, narrative_context, {}, " ", "", "")
        ctx = narrative_context({}, "Trazos", "", "")
        self.assertEqual(ctx["nombre_provisional"], "Trazos")
        proposal = dict(metaphor="Un lienzo colectivo", message="Cada trazo cuenta.", theme="ambar")
        self.assertNotIn("identidades_disponibles",ctx)
        second = dict(metaphor="Un mapa",message="Dibuja el siguiente paso.")
        third = dict(metaphor="Un mural",message="Sumemos nuestros trazos.")
        def parse(*items):
            return narrative_response(json.dumps({"options":items}))
        self.assertEqual(parse(proposal, second, third, second), [
            dict(metaphor=proposal["metaphor"],message=proposal["message"]),second,third])
        self.assertEqual(len(parse(second, second, third)), 2)
        self.assertRaises(ValueError, parse, second, dict(second, message=second["message"].upper()))
        self.assertRaises(ValueError, parse, third, dict(message="Sin metáfora"))
        self.assertRaises(ValueError, narrative_response, '{"theme":"verde"}')
        state = dict(audiences=[dict(id='a', name='Equipo')],behaviors=[dict(id='b', name='Probar')])
        def context():
            return communication_context(state, "a", "b", "Pruebas", "none")
        self.assertNotIn("narrativa", context())
        state["planPresentation"] = {**proposal, "image":"data:image/webp;base64,"+"A"*60}
        self.assertIn("Cálida", context()["narrativa"]["identidad_visual"])
        self.assertNotIn("base64", design_content(context(), state, False))
        self.assertEqual(design_content(context(), state, True)[1]["type"],"image_url")
