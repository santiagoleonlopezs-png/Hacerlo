import hashlib
import json
import os
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from public_practice import run_public_practice

TICKET='a'*64
CONTEXT={'scenario':{'title':'Nexo','role':'Colega','situation':'Ayuda','opening':'Hola','criteria':['Explica el paso','Confirma resultado'],'techniques':['practice']},
         'history':[{'role':'character','text':'Hola'},{'role':'participant','text':'Busca el usuario'}], 'operation':'turn','difficulty':'media'}

class PublicPracticeTests(unittest.TestCase):
    @patch.dict(os.environ,{'OPENROUTER_API_KEY':'test-only'})
    def test_consumes_ticket_before_model_and_free_only(self):
        calls=[]
        def mock(url, payload, headers, timeout):
            calls.append((url,payload,headers))
            if len(calls)==1:return CONTEXT
            return {'choices':[{'message':{'content':'{"reply":"Gracias, ¿qué sigue?"}'}}]}
        self.assertEqual(run_public_practice(TICKET,'publishable',mock),{'reply':'Gracias, ¿qué sigue?'})
        self.assertEqual(calls[0][1],{'p_ticket_hash':hashlib.sha256(TICKET.encode()).hexdigest()})
        self.assertEqual(calls[1][1]['model'],'openrouter/free')
        self.assertEqual(json.loads(calls[1][1]['messages'][1]['content'])['historial'][1]['text'],'Busca el usuario')
    @patch.dict(os.environ,{'OPENROUTER_API_KEY':'test-only'})
    def test_invalid_or_replayed_ticket_does_not_call_ai(self):
        calls=[]
        def mock(url,*args,**kwargs):
            calls.append(url);return None
        with self.assertRaises(HTTPException) as failure:run_public_practice(TICKET,'publishable',mock)
        self.assertEqual(failure.exception.status_code,403)
        self.assertEqual(len(calls),1)
        self.assertIn('hla_consume_ticket',calls[0])
    @patch.dict(os.environ,{'OPENROUTER_API_KEY':'test-only'})
    def test_evaluation_requires_real_evidence(self):
        def mock(url,payload,*args,**kwargs):
            if 'hla_consume_ticket' in url:return {**CONTEXT,'operation':'evaluate'}
            return {'choices':[{'message':{'content':json.dumps({'assessments':[{'score':4,'evidence':'Busca el usuario','feedback':'Bien'},{'score':4,'evidence':'Inexistente','feedback':'Mal'}],'next_step':'Practica'})}}]}
        result=run_public_practice(TICKET,'publishable',mock)['evaluation']
        self.assertEqual(result['assessed'],1)
        self.assertIsNone(result['assessments'][1]['score'])
if __name__=='__main__':unittest.main()



class ParticipantStartsTests(unittest.TestCase):
    @patch.dict(os.environ,{'OPENROUTER_API_KEY':'test-only'})
    def test_participant_opens_without_fake_character_turn(self):
        def mock(url, payload, headers, timeout):
            if 'hla_consume_ticket' in url:
                return {**CONTEXT,'scenario':{**CONTEXT['scenario'],'starter':'participant','role':'Cliente','participantRole':'Asesor','rolesExplicit':True,'emotion':'Frustrado','intensity':8},
                        'history':[{'role':'participant','text':'¿En qué puedo ayudarle?'}]}
            sc=json.loads(payload['messages'][1]['content'])['escenario']
            self.assertEqual(sc['role'],'Cliente')
            self.assertEqual(sc['participantRole'],'Asesor')
            self.assertEqual(sc['intensity'],8)
            return {'choices':[{'message':{'content':'{"speaker":"character","reply":"Mi pedido no ha llegado."}'}}]}
        self.assertEqual(run_public_practice(TICKET,'publishable',mock),{'reply':'Mi pedido no ha llegado.'})


class EvaluationRetryTests(unittest.TestCase):
    @patch.dict(os.environ,{'OPENROUTER_API_KEY':'test-only'})
    def test_retries_invalid_evaluation_without_consuming_ticket_again(self):
        calls=[]
        def mock(url,payload,*args,**kwargs):
            calls.append((url,payload))
            if 'hla_consume_ticket' in url:
                return {**CONTEXT,'operation':'evaluate','scenario':{**CONTEXT['scenario'],'weights':[60,40]}}
            self.assertEqual(payload['model'],'openrouter/free')
            self.assertIn('evaluador formativo',payload['messages'][0]['content'])
            if len(calls)==2:return {'choices':[{'message':{'content':'{"reply":"Sigo en personaje"}'}}]}
            return {'choices':[{'message':{'content':json.dumps({'assessments':[{'score':4,'evidence':'Busca el usuario','feedback':'Bien'},{'score':None,'evidence':'','feedback':'Sin evidencia'}],'next_step':'Practica'})}}]}
        result=run_public_practice(TICKET,'publishable',mock)['evaluation']
        self.assertEqual(len(calls),3)
        self.assertEqual(result['assessments'][0]['weight'],60)
        self.assertEqual(result['score'],100)
