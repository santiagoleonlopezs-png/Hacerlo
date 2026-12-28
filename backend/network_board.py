"""Contract for adoption networks, distinct from causal-loop diagrams.

A graph represents actors and operational objects. Diagnosis factors are
annotations on a relationship, not additional actors. A proposal is a
hypothesis, even when its source is a concrete initiative record.
"""
import re
import unicodedata

ACTORS = {'Persona', 'Equipo'}
RESOURCES = {'Tecnología', 'Plataforma', 'Base de datos', 'Repositorio', 'Documento',
             'Herramienta', 'Conocimiento', 'Proceso'}
NETWORK_TYPES = ACTORS | RESOURCES
# Verbs reflect the operations supported by the existing graph editor. The
# evidence check is conservative: co-occurrence alone is not a relationship.
RELATION_CUES = {
    'Consulta a': r'consult|pregunt|solicit.{0,24}(asesor|orient|apoyo)',
    'Informa a': r'inform|comunic|notific|report|env[ií]|compart|entreg',
    'Colabora con': r'colabor|coordin|trabaj.{0,16}(con|junt)|conjunt',
    'Apoya a': r'apoy|acompa|ayud|soport|asesor|capacit|asist',
    'Comparte conocimiento con': r'compart.{0,30}(conoc|inform)|ense[nñ]|capacit|transmit',
    'Utiliza': r'us[aoe]|usar|utiliz|emple|acced|acces|registr|oper|trabaj.{0,15}(con|en)',
    'Depende de': r'depend|requier|requer|necesit|condicion|esper',
    'Influye en': r'influ|incid|condicion|impact|favorec|dificult|facilit',
    'Supervisa a': r'supervis|revis|verific|valid|control|segui',
    'Reporta a': r'report|rind.{0,15}cuent',
    'Pertenece a': r'pertenec|miembr|integra|forma parte',
    'Entrega a': r'entreg|proporcion|suministr|env[ií]|remit',
    'Recibe de': r'recib|obtien|recepci',
    'Coordina con': r'coordin|colabor|trabaj.{0,15}con',
    'Integra con': r'integr|interoper|conect|sincron',
    'Solicita a': r'solicit|pid|pedir|requier',
    'Valida': r'valid|verific|revis|aprob',
    'Gestiona': r'gestion|administr|coordi|responsabl',
    'Alimenta': r'aliment|carg|ingres|actualiz|registr',
    'Implementa': r'implement|configur|despleg|instal',
    'Capacita a': r'capacit|formaci|formar|entren',
}
RELATIONS = tuple(RELATION_CUES)


def normalized(text):
    value = unicodedata.normalize('NFD', str(text or '').lower())
    return ' '.join(re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in value if not unicodedata.combining(c))).split())


def mentions(text, name):
    return bool(normalized(name)) and (' ' + normalized(name) + ' ') in (' ' + normalized(text) + ' ')


def concrete_name(name):
    words = normalized(name).split()
    return (0 < len(words) <= 8 and len(name) <= 65
            and not re.match(r'^(proporcionar|apropiar|usar|utilizar|implementar|garantizar|fortalecer|'
                             r'mejorar|aumentar|reducir|disminuir|identificar|realizar|'
                             r'demora|retraso|falta|nivel|grado|tasa|frecuencia|resistencia|'
                             r'actitud|percepcion|confianza|motivacion|adopcion|capacidad|dificultad)\b',
                             normalized(name)))


def is_legacy_network(board):
    # Before network-v2 the browser sent no version or evidence records.
    # Only support those known formats; never downgrade an unknown release.
    return (board.get('kind') == 'graph' and board.get('mode') != 'analyze' and
            ('networkVersion' not in board or type(board['networkVersion']) is int and board['networkVersion'] == 1))


def upgrade_legacy_network(context, board):
    """Adapt a cached pre-v2 browser to the SAME strict network contract.

    Preserve original c/e refs; the browser maps them back to its records.
    Use only the detailed examples actually submitted by the old browser.
    Do not infer interactions from summary counts, and never add factors as
    nodes. The old UI cannot persist alerts, so report them as text as well.
    """
    def obj(v):
        return v if isinstance(v, dict) else {}

    def examples(section):
        return [r for r in obj(section).get('examples', []) if isinstance(r, dict)] if isinstance(obj(section).get('examples'), list) else []

    def field(r, *keys):
        return ' · '.join(r[k].strip() for k in keys if isinstance(r.get(k), str) and r[k].strip())

    initiative = obj(obj(context).get('initiative'))
    design, diagnosis, implementation = (obj(initiative.get(k)) for k in ('design','diagnosis','implementation'))
    audience_records = examples(design.get('audiences'))
    actor_names = {str(r['id']): r.get('name') for r in audience_records if 'id' in r and isinstance(r.get('name'),str)}
    actors = [r for r in board['catalog'] if r.get('type') in ACTORS]
    factors, factor_names = [], set()

    def add_factor(name, role):
        name = str(name or '').strip()[:160]
        key = normalized(name)
        if not key or key in factor_names or len(factors)>=60:
            return
        factor_names.add(key)
        factors.append({'ref':'f'+str(len(factors)),'name':name,
                        'type':role if role in ('Barrera','Facilitador') else 'Factor conductual'})

    for r in board['catalog']:
        if r.get('type') in ('Barrera','Facilitador','Factor conductual'):
            add_factor(r['name'],r['type'])
    for r in examples(diagnosis.get('factors')):
        if isinstance(r.get('factor'),str):
            add_factor(r['factor'], r.get('role'))

    evidence, seen = [], set()
    def add(label, kind, statement, extra=''):
        statement = statement.strip()[:380]
        text = ' · '.join(filter(None, (statement,extra)))[:500]
        if not statement or text in seen or len(evidence)>=36:
            return
        seen.add(text)
        evidence.append({'ref':'r'+str(len(evidence)), 'label':label, 'kind':kind, 'statement':statement,
                         'text':text,'factors':[f['ref'] for f in factors if mentions(text,f['name'])]})

    def audience_extra(r):
        ids = r.get('audienceIds', [])
        ids = ids if isinstance(ids,list) else []
        if isinstance(r.get('audienceId'),(str,int)):
            ids = [*ids,r['audienceId']]
        names = [actor_names[str(key)] for key in ids if str(key) in actor_names]
        return 'Audiencias vinculadas: '+', '.join(names) if names else ''

    for r in examples(diagnosis.get('findings')):
        add('Diagnóstico · Hallazgo','finding',field(r,'text','description'))
    for r in examples(design.get('behaviors')):
        add('Diseño · Comportamiento objetivo','behavior',field(r,'name','description','adoptionCriteria'),audience_extra(r))
    for r in examples(implementation.get('actions')):
        add('Implementación · Acción','action',field(r,'name','title','description','hypothesis'),audience_extra(r))
    for r in examples(diagnosis.get('possibleCauses')):
        add('Diagnóstico · Posible causa','cause',field(r,'statement','validationNote'))
    for r in audience_records:
        profile = field(r,'changeRole','team','specificImpact','barriers','changeHistory','classificationEvidence')
        if profile:
            add('Diseño · Audiencia','audience',field(r,'name')+' · '+profile)
    for r in examples(diagnosis.get('hypotheses')):
        add('Diagnóstico · Hipótesis','hypothesis',field(r,'text','statement'))
    for k,label in [('description','Descripción'),('objective','Objetivo'),('expected','Resultado esperado'),('scope','Alcance')]:
        add('Iniciativa · '+label,'initiative',field(initiative,k))
    return {**board,'networkVersion':2,'catalog':actors,'evidence':evidence,'factors':factors,'_legacyClient':True}


def validate_network(board):
    if board.get('networkVersion') != 2:
        raise ValueError('Actualiza HACERLO para usar el nuevo generador de redes.')
    for key, limit, prefix in [('evidence', 80, 'r'), ('factors', 100, 'f')]:
        rows = board.get(key)
        if not isinstance(rows, list) or len(rows) > limit:
            raise ValueError('Contexto de red no válido.')
        ids = set()
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get('ref'), str) or not re.fullmatch(prefix+r'\d+', row['ref']) or row['ref'] in ids:
                raise ValueError('Referencias del contexto no válidas.')
            ids.add(row['ref'])
            if key == 'evidence':
                if not isinstance(row.get('text'), str) or not isinstance(row.get('label'), str):
                    raise ValueError('Registro de sustento no válido.')
            elif not isinstance(row.get('name'), str) or row.get('type') not in ('Barrera', 'Facilitador', 'Factor conductual'):
                raise ValueError('Factor no válido.')
    return board


def network_schema(props, board):
    # Add the grounding fields to the existing response structure, without
    # changing the causal-loop schema.
    refs = [r['ref'] for r in board['evidence']]
    for section in ('nodes', 'edges'):
        spec = props[section]['items']
        spec['properties']['basis'] = {'type': 'string', 'enum': [''] + refs}
        spec['required'].append('basis')
    props['edges']['items']['properties']['relation']['enum'] = list(RELATIONS)
    alert_fields = ('from', 'to', 'relation', 'factor', 'basis', 'reason')
    alert_props = {k: {'type': 'string'} for k in alert_fields}
    alert_props['factor']['enum'] = [r['ref'] for r in board['factors']] or ['']
    alert_props['basis']['enum'] = refs or ['']
    props['alerts'] = {'type': 'array', 'items': {'type': 'object', 'properties': alert_props,
                            'required': list(alert_fields), 'additionalProperties': False}}


def decode_network(result, board):
    validate_network(board)
    nodes, edges, alerts = result.get('nodes'), result.get('edges'), result.get('alerts', [])
    if not isinstance(nodes, list) or len(nodes) > 15 or not isinstance(edges, list) or len(edges) > 25 or not isinstance(alerts, list) or len(alerts) > 25:
        raise ValueError('Propuesta de red no válida.')
    catalog = {r['ref']: r for r in board['catalog']}
    evidence = {r['ref']: r for r in board['evidence']}
    factors = {r['ref']: r for r in board['factors']}
    allowed = {r['ref']: {'name': r['name'], 'type': r.get('type', '')} for r in board['existing']}
    all_refs = set(allowed)
    aliases = {}
    used_sources = set()
    names = {normalized(n['name']): k for k, n in allowed.items()}
    out_nodes, out_edges, out_alerts = [], [], []
    discarded = 0

    def value(row, key, limit=600):
        return str(row.get(key) or '').strip()[:limit]

    def citation(record):
        return 'Fuente: ' + record['label'] + ' — ' + record['text'][:400]

    for row in nodes:
        if not isinstance(row, dict):
            raise ValueError('Nodo no válido.')
        ref, source = value(row, 'id', 40), value(row, 'source', 40)
        if not re.fullmatch(r'p[\w-]{1,38}', ref, re.ASCII) or ref in all_refs:
            raise ValueError('Referencia de nodo no válida.')
        all_refs.add(ref)
        reason, basis = value(row,'reason'), value(row,'basis',40)
        name, kind = value(row,'name',120), value(row,'type',60)
        if source:
            candidate = catalog.get(source)
            if not candidate or source in used_sources or candidate.get('type') not in ACTORS:
                discarded += 1
                continue
            name, kind = candidate['name'], candidate['type']
            used_sources.add(source)
            origin_note = 'Fuente: audiencia registrada — ' + name
        else:
            record = evidence.get(basis)
            if kind not in RESOURCES or not concrete_name(name) or not record or not mentions(record['text'], name):
                discarded += 1
                continue
            origin_note = citation(record)
        if not reason or not name:
            discarded += 1
            continue
        duplicate = names.get(normalized(name))
        if duplicate:
            aliases[ref] = duplicate
            if source:
                aliases[source] = duplicate
            continue
        row = {'id':ref,'source':source,'name':name,'type':kind,
               'basis':basis,'reason':reason[:250] + ' · ' + origin_note}
        out_nodes.append(row)
        allowed[ref]=row
        names[normalized(name)] = ref
        if source:
            aliases[source] = ref

    def endpoints(row):
        a,b = value(row,'from',40),value(row,'to',40)
        return aliases.get(a,a), aliases.get(b,b)

    def valid_endpoints(a,b):
        return (a != b and a in allowed and b in allowed and
                allowed[a]['type'] in NETWORK_TYPES and allowed[b]['type'] in NETWORK_TYPES)

    def supports(record,a,b):
        if not record:
            return False
        text = record['text']
        # Two actors sharing an assigned behavior/action is not evidence of
        # collaboration. The actual statement must name both of them.
        if allowed[a]['type'] in ACTORS and allowed[b]['type'] in ACTORS:
            text = record.get('statement') or text
        return mentions(text, allowed[a]['name']) and mentions(text, allowed[b]['name'])

    def interaction(record,a,b,relation):
        if not supports(record,a,b):
            return False
        origin, target = normalized(allowed[a]['name']), normalized(allowed[b]['name'])
        cue = RELATION_CUES[relation]
        statement = record.get('statement') or record['text']
        # Keep the connecting verb between the named participants, within one
        # clause. This rejects backwards links and many accidental pairings
        # across sentences. Allow symmetric relations in either direction.
        symmetric = relation in ('Colabora con','Coordina con','Integra con')
        for clause in re.split(r'[.;!?\n]', statement):
            clause = normalized(clause)
            for pattern in ((origin,target),(target,origin)):
                first, second = pattern
                match = re.search(r'(?<!\w)'+re.escape(first)+r'(?!\w)(.{1,100}?)(?<!\w)'+re.escape(second)+r'(?!\w)',clause)
                if not match or not re.search(cue,match.group(1)):
                    continue
                if first==origin or symmetric or re.search(r'\bpor\b',match.group(1)):
                    return True
        # Objective/implementation records can explicitly assign a target
        # behavior to a registered audience even if it is not repeated in
        # the sentence. This supports an intended actor-to-resource link.
        return (record.get('kind') in ('behavior','action') and
                allowed[a]['type'] in ACTORS and allowed[b]['type'] in RESOURCES and
                not mentions(statement,allowed[a]['name']) and mentions(statement,allowed[b]['name']) and
                mentions(record['text'],allowed[a]['name']) and
                re.search(cue,normalized(statement)) is not None)

    # Existing links are never overwritten and can independently receive a
    # factor annotation. Match exact endpoint order and relation.
    existing_edges = {(r.get('from'),r.get('to'),r.get('relation')) for r in board['links'] if isinstance(r,dict)}
    known_edges = set(existing_edges)
    for row in edges:
        if not isinstance(row,dict):
            raise ValueError('Relación no válida.')
        a,b = endpoints(row)
        relation,basis,reason = value(row,'relation',80),value(row,'basis',40),value(row,'reason')
        key = (a,b,relation)
        if key in known_edges:
            continue
        record = evidence.get(basis)
        if (not valid_endpoints(a,b) or relation not in RELATION_CUES or not reason or
                not interaction(record,a,b,relation) or
                (relation in ('Pertenece a','Reporta a','Capacita a') and
                 (allowed[a]['type'] not in ACTORS or allowed[b]['type'] not in ACTORS))):
            discarded += 1
            continue
        known_edges.add(key)
        out_edges.append({'from':a,'to':b,'relation':relation,'sign':'','delay':'','basis':basis,
                          'reason':reason[:250]+' · '+citation(record)})

    known_alerts = set()
    for row in alerts:
        if not isinstance(row,dict):
            raise ValueError('Alerta no válida.')
        a,b = endpoints(row)
        relation, factor, basis = value(row,'relation',80),value(row,'factor',40),value(row,'basis',40)
        reason = value(row,'reason')
        record, condition = evidence.get(basis), factors.get(factor)
        key = (a,b,relation,factor)
        if key in known_alerts:
            continue
        if (not valid_endpoints(a,b) or (a,b,relation) not in known_edges or not condition or not reason or
                not supports(record,a,b) or
                not (factor in (record.get('factors') or []) or mentions(record['text'],condition['name']))):
            discarded += 1
            continue
        known_alerts.add(key)
        out_alerts.append({'from':a,'to':b,'relation':relation,'factor':factor,'basis':basis,
                           'reason':reason[:250]+' · '+citation(record)})

    # Isolated registered actors are useful as a starting point; isolated
    # inferred resources are not. Do not manufacture a hub or extra links.
    connected = {end for e in out_edges for end in (e['from'],e['to'])}
    before = len(out_nodes)
    out_nodes = [n for n in out_nodes if n['source'] or n['id'] in connected]
    discarded += before-len(out_nodes)
    if not out_edges and not out_alerts:
        analysis = 'No se encontraron relaciones con suficiente sustento entre dos elementos concretos. Se pueden registrar los actores identificados, pero falta validar quién se conecta con quién y cómo.'
    elif discarded:
        analysis = ('Se conservaron las relaciones y alertas respaldadas por registros de la iniciativa. '
                    'Las relaciones nuevas son hipótesis por contrastar; revisa sus fuentes antes de incorporarlas.')
    else:
        analysis = result['analysis'].strip()[:1800] + ' Las relaciones nuevas deben contrastarse.'
    if discarded:
        analysis += f' Se descartaron {discarded} propuestas sin sustento suficiente o que no correspondían a una red de adopción.'
    if board.get('_legacyClient'):
        # Cached clients understand nodes and links, but not native alerts.
        # Give an actionable, non-blocking explanation and report any alerts
        # in text; do not misrepresent them as applied graph annotations.
        note = ' Esta pestaña usa una versión anterior. Recarga HACERLO para incorporar las alertas del diagnóstico con su símbolo original.'
        if out_alerts:
            details = '; '.join(f"{allowed[a['from']]['name']} → {allowed[a['to']]['name']}: {factors[a['factor']]['name']}" for a in out_alerts[:5])
            note += ' Alertas por revisar: '+details[:600]+'.'
        analysis = analysis[:max(0,2150-len(note))]+note
    return {'board_proposal': {'analysis':analysis,'nodes':out_nodes,'edges':out_edges,'alerts':out_alerts}}
