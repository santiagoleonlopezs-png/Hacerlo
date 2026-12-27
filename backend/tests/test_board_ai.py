import json
import time
import unittest
from board_ai import decode_board, request_board

def answer(nodes=None, edges=None, finish='stop'):
    return {'choices':[{'finish_reason':finish,'message':{'content':json.dumps({
        'analysis':'Hipótesis para validar','nodes':nodes or [],'edges':edges or []})}}]}

def node(ident='p1',name='Confianza',source='',kind='Variable'):
    return {'id':ident,'name':name,'source':source,'type':kind,'reason':'Registro ficticio'}

def edge(origin='e0',target='p1',sign='+',relation='Influye en'):
    return {'from':origin,'to':target,'relation':relation,'sign':sign,'delay':'','reason':'Por contrastar'}

class BoardAI(unittest.TestCase):
    def setUp(self):
        self.board={'kind':'system','mode':'generate',
                    'existing':[{'ref':'e0','name':'Uso'}],'links':[],
                    'catalog':[{'ref':'c0','name':'Equipo registrado','type':'Equipo'}]}

    def test_valid_causal_loop(self):
        output=decode_board(answer([node()],[edge(),edge('p1','e0','-')]),self.board)['board_proposal']
        self.assertEqual([e['sign'] for e in output['edges']],['+','-'])
        self.assertEqual(output['edges'][0]['relation'],'')
        self.assertEqual(output['nodes'][0]['type'],'Variable')

    def test_invalid_reference_sign_and_incomplete(self):
        for reply in (answer([node()],[edge(target='no')]),answer([node()],[edge(sign='x')]),answer(finish='length')):
            with self.assertRaises(ValueError):decode_board(reply,self.board)

    def test_graph_preserves_catalog_and_never_invents_people(self):
        self.board['kind']='graph'
        result=decode_board(answer([node(source='c0',kind='Persona')],[edge()]),self.board)['board_proposal']
        self.assertEqual(result['nodes'][0]['name'],'Equipo registrado')
        self.assertEqual(result['nodes'][0]['type'],'Equipo')
        with self.assertRaises(ValueError):decode_board(answer([node(kind='Persona')]),self.board)

    def test_analyze_is_read_only(self):
        self.board['mode']='analyze'
        result=decode_board(answer([node()],[edge()]),self.board)['board_proposal']
        self.assertEqual(result['nodes'],[])
        self.assertEqual(result['edges'],[])

    def test_provider_receives_schema_scope_and_retries_invalid(self):
        calls=[]
        def post(url,body,headers,timeout):
            calls.append(body)
            return answer(finish='length') if len(calls)==1 else answer([node()],[edge()])
        result=request_board({'initiative':{'name':'Ejemplo'}},self.board,{},post,time.monotonic()+55)
        self.assertEqual(len(calls),2)
        self.assertNotEqual(calls[0]['model'],calls[1]['model'])
        self.assertEqual(calls[0]['response_format']['type'],'json_schema')
        self.assertEqual(calls[1]['response_format']['type'],'json_object')
        self.assertEqual(calls[1]['model'],'openrouter/free')
        self.assertEqual(json.loads(calls[1]['messages'][1]['content'])['board']['kind'],'system')
        self.assertIn('board_proposal',result)

    def test_analysis_and_catalog_alias(self):
        short = answer()
        short['choices'][0]['message']['content']='{"analysis":"Revisar el alcance"}'
        output=decode_board(short,dict(self.board, mode='analyze'))
        self.assertEqual(output['board_proposal']['edges'],[])
        self.board['kind']='graph'
        link=edge(target='c0')
        link.pop('delay')
        proposal=decode_board(answer([node(source='c0')],[link]), self.board)['board_proposal']
        self.assertEqual(proposal['edges'][0]['to'],'p1')
        with self.assertRaises(ValueError):
            decode_board(answer([], [link]), self.board)

    def test_unsupported_schema_and_bad_fallback(self):
        from urllib.error import HTTPError
        calls=[]
        def post(url,body,headers,timeout):
            calls.append(body)
            if len(calls)==1:
                raise HTTPError(url,400,'unsupported',{},None)
            return answer([node()],[edge(target='p999')])
        with self.assertRaises(ValueError):
            request_board({}, self.board, {}, post, time.monotonic()+60)
        self.assertEqual(len(calls),2)

if __name__=='__main__':
    unittest.main()
