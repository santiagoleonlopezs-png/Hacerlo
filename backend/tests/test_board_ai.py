import json
import time
import unittest
from board_ai import decode_board, request_board, validate_board

def answer(nodes=None, edges=None, finish='stop', alerts=None):
    return {'choices':[{'finish_reason':finish,'message':{'content':json.dumps({
        'analysis':'Hipótesis para validar','nodes':nodes or [],'edges':edges or [],'alerts':alerts or []})}}]}

def node(ident='p1',name='Confianza',source='',kind='Variable',basis=''):
    return {'id':ident,'name':name,'source':source,'type':kind,'reason':'Registro ficticio','basis':basis}

def edge(origin='e0',target='p1',sign='+',relation='Influye en',basis=''):
    return {'from':origin,'to':target,'relation':relation,'sign':sign,'delay':'','reason':'Por contrastar','basis':basis}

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

    def graph(self):
        self.board.update(kind='graph',networkVersion=2,
            existing=[{'ref':'e0','name':'Portal','type':'Tecnología'}],
            evidence=[{'ref':'r0','label':'Hallazgo','text':'Equipo registrado utiliza Portal; Demora en la carga.',
                       'statement':'Equipo registrado utiliza Portal; Demora en la carga.','factors':['f0']},
                      {'ref':'r1','label':'Comportamiento','text':'Usar Portal · Audiencias: Equipo registrado, Otro equipo',
                       'statement':'Usar Portal','factors':[]}],
            factors=[{'ref':'f0','name':'Demora en la carga','type':'Barrera'}])
        return self.board

    def test_graph_preserves_catalog_and_never_invents_people(self):
        board=self.graph()
        actors=[node(source='c0',kind='Persona'),node('p2',name='Persona inventada',kind='Persona')]
        relation=edge('p1','e0',relation='Utiliza',basis='r0')
        alert={'from':'p1','to':'e0','relation':'Utiliza','factor':'f0','basis':'r0','reason':'Demora observada'}
        result=decode_board(answer(actors,[relation],alerts=[alert]),board)['board_proposal']
        self.assertEqual(len(result['nodes']),1)
        self.assertEqual(result['nodes'][0]['name'],'Equipo registrado')
        self.assertEqual(result['nodes'][0]['type'],'Equipo')
        self.assertEqual(len(result['edges']),1)
        reversed_edge=edge('e0','p1',relation='Utiliza',basis='r0')
        self.assertEqual(decode_board(answer(actors,[reversed_edge]),board)['board_proposal']['edges'],[])
        self.assertIn('Fuente: Hallazgo',result['edges'][0]['reason'])
        self.assertEqual(result['alerts'][0]['factor'],'f0')
        self.assertEqual(decode_board(answer([node(kind='Persona')]),board)['board_proposal']['nodes'],[])

    def test_no_hub_of_barriers_or_objectives(self):
        board=self.graph()
        bad=[node('p1','Proporcionar los insumos',kind='Comportamiento'),
             node('p2','La demora en la puesta en marcha',kind='Barrera'),
             node('p3','Apropiar la nueva plataforma',kind='Proceso'),
             node('p4','Capacidad del equipo involucrado',kind='Proceso')]
        bad_edges=[edge('p2','p1',relation='Influye en',basis='r0'),
                   edge('p3','p1',relation='Influye en',basis='r0'),
                   edge('p4','p1',relation='Influye en',basis='r0')]
        output=decode_board(answer(bad,bad_edges),board)['board_proposal']
        self.assertEqual(output['nodes'],[])
        self.assertEqual(output['edges'],[])
        self.assertIn('No se encontraron relaciones',output['analysis'])
        board['catalog'].append({'ref':'c1','name':'Otro equipo','type':'Equipo'})
        actors=[node('p1',source='c0'),node('p2',source='c1')]
        output=decode_board(answer(actors,[edge('p1','p2',relation='Colabora con',basis='r1')]),board)['board_proposal']
        self.assertEqual(len(output['nodes']),2)
        self.assertEqual(output['edges'],[])

    def test_network_provider_schema_has_native_alerts(self):
        board=self.graph()
        calls=[]
        def post(url,body,headers,timeout):
            calls.append(body)
            return answer([node(source='c0')],[edge('p1','e0',relation='Utiliza',basis='r0')])
        output=request_board({},board,{},post,time.monotonic()+55)['board_proposal']
        schema=calls[0]['response_format']['json_schema']['schema']
        self.assertIn('alerts',schema['required'])
        self.assertIn('basis',schema['properties']['edges']['items']['required'])
        self.assertEqual(len(output['edges']),1)

    def test_legacy_tab_does_not_get_422_or_old_artificial_hub(self):
        board=self.graph()
        for key in ('networkVersion','factors','evidence'):
            board.pop(key)
        board['catalog'] += [{'ref':'c1','name':'Proporcionar los insumos','type':'Comportamiento'},
                             {'ref':'c2','name':'Demora en la carga','type':'Barrera'}]
        context={'initiative':{'diagnosis':{'findings':{'examples':[{'text':'Equipo registrado utiliza Portal; Demora en la carga.'}]}},
                              'design':{'audiences':{'examples':[{'id':'team','name':'Equipo registrado'}]}}}}
        original=json.dumps(board)
        self.assertEqual(validate_board(board),board)
        calls=[]
        def post(url,body,headers,timeout):
            calls.append(body)
            request=json.loads(body['messages'][1]['content'])['board']
            self.assertEqual(request['networkVersion'],2)
            self.assertEqual([r['ref'] for r in request['catalog']],['c0'])
            self.assertEqual(request['factors'][0]['name'],'Demora en la carga')
            r=request['evidence'][0]['ref']
            alert={'from':'p1','to':'e0','relation':'Utiliza','factor':'f0','basis':r,'reason':'Demora observada'}
            return answer([node(source='c0'),node('p2',source='c1'),node('p3',source='c2')],
                          [edge('p1','e0',relation='Utiliza',basis=r),edge('p2','p1',relation='Influye en',basis=r)],alerts=[alert])
        output=request_board(context,board,{},post,time.monotonic()+55)['board_proposal']
        self.assertEqual(len(calls),1)
        self.assertEqual(json.dumps(board),original)
        self.assertEqual([n['name'] for n in output['nodes']],['Equipo registrado'])
        self.assertEqual(len(output['edges']),1)
        self.assertEqual(len(output['alerts']),1)
        self.assertIn('Recarga HACERLO',output['analysis'])
        self.assertIn('Demora en la carga',output['analysis'])

    def test_legacy_no_evidence_and_unknown_version(self):
        board=self.graph()
        for k in ('networkVersion','evidence','factors'):
            board.pop(k)
        def post(url,body,headers,timeout):
            return answer([node(source='c0')],[edge('p1','e0',relation='Utiliza',basis='r0')])
        result=request_board({},board,{},post,time.monotonic()+55)['board_proposal']
        self.assertEqual(result['edges'],[])
        self.assertIn('No se encontraron relaciones',result['analysis'])
        with self.assertRaises(ValueError):
            validate_board(dict(board,networkVersion=99))

    def test_alert_only_on_existing_link(self):
        board=self.graph()
        board['existing'].append({'ref':'e1','name':'Equipo registrado','type':'Equipo'})
        board['links']=[{'from':'e1','to':'e0','relation':'Utiliza'}]
        alert={'from':'e1','to':'e0','relation':'Utiliza','factor':'f0','basis':'r0','reason':'Demora observada'}
        output=decode_board(answer(alerts=[alert,alert,dict(alert,factor='f99')]),board)['board_proposal']
        self.assertEqual(output['nodes'],[])
        self.assertEqual(output['edges'],[])
        self.assertEqual(len(output['alerts']),1)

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
        board=self.graph()
        link=edge('c0','e0',relation='Utiliza',basis='r0')
        proposal=decode_board(answer([node(source='c0')],[link]), board)['board_proposal']
        self.assertEqual(proposal['edges'][0]['from'],'p1')
        self.assertEqual(decode_board(answer([], [link]), board)['board_proposal']['edges'],[])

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

