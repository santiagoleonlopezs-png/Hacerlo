import base64
import copy
import io
import json
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from fastapi.testclient import TestClient

from app import app, _communication_design_requests
from narrative_design import guide_image, narrative_context, narratives_from_response, request_narrative

PROPOSALS = [
    {"metaphor": "Una red que se fortalece con cada nuevo enlace.", "message": "Comparte conocimiento para construir acuerdos comunes."},
    {"metaphor": "Un puente que une capacidades antes separadas.", "message": "Conecta tu experiencia con la del equipo y facilita el cambio."},
    {"metaphor": "Un tejido que crece al cruzar sus hilos.", "message": "Haz visible lo que aprendes para avanzar juntos."},
]
DRAFT = {"title": "Una plataforma que crece con cada conexión",
         "metaphor": "Cada conexión nos fortalece.", "message": ""}
IMAGE = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"test" * 10).decode()


def provider_response(proposals=PROPOSALS):
    return {"choices": [{"finish_reason": "stop", "message": {"content": json.dumps({"narratives": proposals})}}]}


class NarrativeDesignTests(unittest.TestCase):
    def setUp(self):
        _communication_design_requests.clear()
        self.client = TestClient(app)
        self.headers = {"Authorization": "Bearer test", "X-Supabase-Apikey": "test"}
        self.data = {"initiative_id": "93779f2b-2cdb-4f37-87e6-981f528b71ab",
                     "narrative": DRAFT, "include_guide_image": False}
        self.state = {
            "globalResult": {"verb": "Fortalecer", "complement": "la cooperación"},
            "objectiveBehavior": {"actor": "Equipos", "action": "comparten conocimiento"},
            "behaviors": [{"id": "b", "name": "Compartir conocimiento", "adoptionCriteria": "Aportar acuerdos"}],
            "audiences": [{"id": "a", "name": "Equipo", "members": ["PRIVATE_PERSON"]}],
            "people": [{"name": "PRIVATE_PERSON", "email": "test@example.com"}],
            "diagnosisFindings": [{"role": "Barrera", "text": "PRIVATE_FREE_TEXT"}],
            "behaviorDiagnosis": {"a": {"dimension": "Motivación", "factor": "PRIVATE_FREE_TEXT"}},
            "experiments": [{"id": "e", "version": "bia1"}],
            "observations": [{"experimentId": "e", "version": "bia1", "outcome": "progress", "source": "PRIVATE_SOURCE"}],
            "planPresentation": {"title": "Concepto guardado", "image": IMAGE},
        }
        self.rows = [{"organization_id": "org", "name": "Conectados para crecer", "app_state": self.state}]

    def test_real_frontend_contract_and_context_without_mutating(self):
        before = copy.deepcopy(self.state)
        with patch("app.get_json", side_effect=[{"id":"user"}, self.rows]), \
             patch("app.post_json", return_value=True) as permission, \
             patch("app.post_interpretation_json", return_value=provider_response()) as provider, \
             patch.dict("os.environ", {"OPENROUTER_API_KEY": "test", "HACERLO_ACTIVATION_MODEL": "paid/model"}):
            response = self.client.post("/api/ai/communication-design", json=self.data, headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["narratives"], PROPOSALS)
        permission.assert_called_once()
        content = provider.call_args.args[1]["messages"][1]["content"]
        context = json.loads(content)
        self.assertEqual(context["concepto_actual"]["title"], DRAFT["title"])
        self.assertEqual(context["iniciativa"], "Conectados para crecer")
        self.assertIn("Compartir conocimiento", content)
        self.assertEqual(context["memoria_adaptativa"]["experimentos_con_contraste_registrado"], 1)
        self.assertNotIn("PRIVATE_", content)
        self.assertNotIn(IMAGE, content)
        self.assertTrue(provider.call_args.args[1]["model"].endswith(":free"))
        self.assertEqual(self.state, before)

    def test_image_only_after_opt_in(self):
        with patch("app.get_json", side_effect=[{"id":"user"}, self.rows]), \
             patch("app.post_json", return_value=True), \
             patch("app.post_interpretation_json", return_value=provider_response()) as provider, \
             patch.dict("os.environ", {"OPENROUTER_API_KEY": "test"}):
            response = self.client.post("/api/ai/communication-design", json={**self.data, "include_guide_image": True}, headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        content = provider.call_args.args[1]["messages"][1]["content"]
        self.assertEqual(content[1]["image_url"]["url"], IMAGE)
        with self.assertRaises(ValueError):
            guide_image({"planPresentation": {"image": "data:image/png;base64," + "a"*100}})

    def test_permissions_and_empty_title(self):
        self.assertEqual(self.client.post("/api/ai/communication-design", json=self.data).status_code, 401)
        with patch("app.get_json", side_effect=[{"id":"user"}, self.rows]), patch("app.post_json", return_value=False):
            self.assertEqual(self.client.post("/api/ai/communication-design", json=self.data, headers=self.headers).status_code, 403)
        with patch("app.get_json", side_effect=[{"id":"user"}, self.rows]), patch("app.post_json", return_value=True):
            response = self.client.post("/api/ai/communication-design", json={**self.data, "narrative": {"title":" "}}, headers=self.headers)
            self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.post("/api/ai/communication-design", json={**self.data,"learning":True}, headers=self.headers).status_code, 422)

    def test_invalid_provider_response_retries_and_validates_alternatives(self):
        from unittest.mock import Mock
        send = Mock(side_effect=[provider_response([PROPOSALS[0], PROPOSALS[0]]), provider_response()])
        result = request_narrative(narrative_context(self.state, DRAFT), None, {}, send, time.monotonic()+62)
        self.assertEqual(result, PROPOSALS)
        self.assertEqual(send.call_count, 2)
        self.assertNotEqual(send.call_args_list[0].args[1]["model"], send.call_args_list[1].args[1]["model"])
        with self.assertRaises(ValueError):
            narratives_from_response(json.dumps({"narratives": [PROPOSALS[0], {"metaphor":"x"*261,"message":"A sufficiently long message"}]}))

    def test_quota_is_not_retried_and_reports_precise_error(self):
        exc = HTTPError("https://openrouter.ai", 429, "quota", {}, io.BytesIO(b'{"error":{"message":"free-models-per-day"}}'))
        with patch("app.get_json", side_effect=[{"id":"user"}, self.rows]), \
             patch("app.post_json", return_value=True), \
             patch("app.post_interpretation_json", side_effect=exc) as provider, \
             patch.dict("os.environ", {"OPENROUTER_API_KEY": "test"}):
            response = self.client.post("/api/ai/communication-design", json=self.data, headers=self.headers)
        self.assertEqual(response.status_code, 429, response.text)
        self.assertIn("cuota gratuita", response.json()["detail"])
        provider.assert_called_once()


if __name__ == "__main__":
    unittest.main()
