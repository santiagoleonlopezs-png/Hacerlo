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
        with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',side_effect=[True,{"choices":[{"message":{"content":json.dumps(response)}}]}]),patch('app.request_structured',create=True,side_effect=lambda body,headers,parse,deadline:parse(json.dumps(response))),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
            result=self.client.post('/api/ai/adaptive-lab',json=self.data,headers=self.headers)
            self.assertEqual(result.status_code,200,result.text)
            self.assertEqual(result.json()["scenario"]["title"],"Escucha")
        with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',return_value=False):
            self.assertEqual(self.client.post('/api/ai/adaptive-lab',json=self.data,headers=self.headers).status_code,403)
    def test_turn_and_evaluation(self):
        import json
        scenario={"title":"Escucha","role":"Colaborador","situation":"Una conversación","opening":"Tengo dudas","criteria":["Pregunta por dudas","Acuerdo concreto"],"techniques":["practice"]}
        history=[{"role":"character","text":"Tengo dudas"},{"role":"participant","text":"¿Qué dudas tienes?"}]
        for operation,reply in [('turn',{"speaker":"character","role":"Colaborador","reply":"Me preocupa la carga"}),('evaluate',{"assessments":[{"score":4,"evidence":"¿Qué dudas tienes?","feedback":"Pregunta"},{"score":4,"evidence":"No lo dijo","feedback":"Sin evidencia"}],"next_step":"Acuerda"})]:
            with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',side_effect=[{"choices":[{"message":{"content":json.dumps(v)}}]} for v in ([reply,{"valid":True}] if operation=='turn' else [reply])]),patch('app.request_structured',create=True,side_effect=lambda body,headers,parse,deadline:parse(json.dumps(reply))),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
                result=self.client.post('/api/ai/adaptive-lab',json={**self.data,"operation":operation,"scenario":scenario,"history":history},headers=self.headers)
                self.assertEqual(result.status_code,200,result.text)
                if operation=='evaluate': self.assertIsNone(result.json()["evaluation"]["assessments"][1]["score"])



    def test_explicit_role_generation_and_participant_first(self):
        import json
        config={"role":"Cliente","participantRole":"Asesor","starter":"participant","emotion":"Frustrado","intensity":8,"adaptiveEmotion":False,"brief":"Pedido atrasado"}
        response={"title":"Reclamo","role":"Otro","participantRole":"Otro","situation":"Pedido tardío","opening":"","intention":"Recibir solución","criteria":["Escucha","Acuerdo"]}
        def completion(result):
            return {"choices":[{"message":{"content":json.dumps(result)}}]}
        for operation,result in [("generate",response),("turn",{"speaker":"character","role":"Cliente","reply":"No llegó mi pedido"})]:
            sc={**response,**config,"rolesExplicit":True,"weights":[70,30]}
            history=[] if operation=="generate" else [{"role":"participant","text":"¿En qué puedo ayudarle?"}]
            calls=[]
            def structured(body,headers,parse,deadline):
                calls.append(json.loads(body["messages"][1]["content"]))
                return parse(json.dumps(result))
            with patch('app.get_json',side_effect=[{"id":"user"},[{"organization_id":"org","app_state":self.state}]]),patch('app.post_json',side_effect=[True,completion(result)] if operation=="generate" else [completion(result),completion({"valid":True})]),patch('app.request_structured',create=True,side_effect=structured),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
                r=self.client.post('/api/ai/adaptive-lab',json={**self.data,"operation":operation,"scenario":sc,"history":history},headers=self.headers)
                self.assertEqual(r.status_code,200,r.text)
                if operation=="generate":
                    for k,v in config.items(): self.assertEqual(r.json()["scenario"][k],v)
                else: self.assertEqual(r.json()["reply"],"No llegó mi pedido")
