import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app import app, _lab_requests

class AdaptiveLabApiTests(unittest.TestCase):
    def setUp(self):
        _lab_requests.clear()
        self.client=TestClient(app)
        self.data={"initiative_id":"93779f2b-2cdb-4f37-87e6-981f528b71ab","operation":"generate","behavior_id":"b","audience_id":"a"}
        self.headers={"Authorization":"Bearer test","X-Supabase-Apikey":"test"}
        self.state={"behaviors":[{"id":"b","name":"Practica escucha"}],"audiences":[{"id":"a","name":"Líderes"}]}
    def test_rejects_missing_auth(self):
        self.assertEqual(self.client.post('/api/ai/adaptive-lab',json=self.data).status_code,401)
    def test_rejects_other_organization(self):
        with patch('app.get_json',side_effect=[{"id":"user"},[]]):
            self.assertEqual(self.client.post('/api/ai/adaptive-lab',json=self.data,headers=self.headers).status_code,403)
    def test_generation_and_permissions(self):
        import json
        response={"title":"Escucha","role":"Colaborador","situation":"Una conversación","opening":"Tengo dudas","criteria":["Pregunta por dudas","Acuerdo concreto"],"techniques":["practice"]}
        with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',side_effect=[True,{"choices":[{"message":{"content":json.dumps(response)}}]}]),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
            result=self.client.post('/api/ai/adaptive-lab',json=self.data,headers=self.headers)
            self.assertEqual(result.status_code,200,result.text)
            self.assertEqual(result.json()["scenario"]["title"],"Escucha")
        with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',return_value=False):
            self.assertEqual(self.client.post('/api/ai/adaptive-lab',json=self.data,headers=self.headers).status_code,403)
    def test_turn_and_evaluation(self):
        import json
        scenario={"title":"Escucha","role":"Colaborador","situation":"Una conversación","opening":"Tengo dudas","criteria":["Pregunta por dudas","Acuerdo concreto"],"techniques":["practice"]}
        history=[{"role":"character","text":"Tengo dudas"},{"role":"participant","text":"¿Qué dudas tienes?"}]
        for operation,reply in [('turn',{"reply":"Me preocupa la carga"}),('evaluate',{"assessments":[{"score":4,"evidence":"¿Qué dudas tienes?","feedback":"Pregunta"},{"score":4,"evidence":"No lo dijo","feedback":"Sin evidencia"}],"next_step":"Acuerda"})]:
            with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',return_value={"choices":[{"message":{"content":json.dumps(reply)}}]}),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
                result=self.client.post('/api/ai/adaptive-lab',json={**self.data,"operation":operation,"scenario":scenario,"history":history},headers=self.headers)
                self.assertEqual(result.status_code,200,result.text)
                if operation=='evaluate': self.assertIsNone(result.json()["evaluation"]["assessments"][1]["score"])
