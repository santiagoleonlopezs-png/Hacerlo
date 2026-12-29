import json
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app import app, _communication_design_requests
from interpretation import request_structured

class CommunicationDesignApiTests(unittest.TestCase):
    def setUp(self):
        _communication_design_requests.clear()
        self.client=TestClient(app)
        self.data={"initiative_id":"93779f2b-2cdb-4f37-87e6-981f528b71ab","audience_id":"a","behavior_id":"b","topic":"Conocer el proceso","biases":["framing","reciprocity"]}
        self.headers={"Authorization":"Bearer test","X-Supabase-Apikey":"test"}
        self.state={"audiences":[{"id":"a","name":"Equipo"}],"behaviors":[{"id":"b","name":"Solicitar apoyo"}]}
        self.rows=[{"organization_id":"org","app_state":self.state}]
    def test_session_and_organization(self):
        self.assertEqual(self.client.post('/api/ai/communication-design',json=self.data).status_code,401)
        with patch('app.get_json',side_effect=[{"id":"user"},[]]):
            self.assertEqual(self.client.post('/api/ai/communication-design',json=self.data,headers=self.headers).status_code,403)
        with patch('app.get_json',side_effect=[{"id":"user"},self.rows]),patch('app.post_json',return_value=False):
            self.assertEqual(self.client.post('/api/ai/communication-design',json=self.data,headers=self.headers).status_code,403)
    def test_returns_draft_and_never_sends(self):
        response={"messages":[{"message":"Si tienes dudas, solicita apoyo en tu equipo.","reason":"Reduce fricción"}]}
        from unittest.mock import Mock
        send = Mock(return_value={"choices":[{"message":{"content":json.dumps(response)}}]})
        def structured(body, headers, parser, deadline):
            return request_structured(body, headers, parser, deadline, send=send)
        with patch('app.get_json',side_effect=[{"id":"user"},self.rows]),patch('app.post_json',return_value=True) as post,patch('app.request_structured',side_effect=structured),patch.dict('os.environ',{"OPENROUTER_API_KEY":"test"}):
            r=self.client.post('/api/ai/communication-design',json=self.data,headers=self.headers)
            self.assertEqual(r.status_code,200,r.text)
            self.assertEqual(r.json()["messages"],response["messages"])
            post.assert_called_once()
            send.assert_called_once()
            self.assertIn('openrouter.ai',send.call_args.args[0])
            self.assertIn('Reciprocidad',send.call_args.args[1]['messages'][1]['content'])

