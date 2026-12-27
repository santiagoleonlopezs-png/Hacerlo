import time
import unittest
from pulse_ai import request_pulse


class PulseTest(unittest.TestCase):
    def test_fallback(self):
        calls = []

        def send(url, body, headers, timeout):
            calls.append(body['model'])
            content = '{}' if len(calls) == 1 else '{"lectura":"Sin reacción registrada","siguiente":"Consultar al equipo"}'
            return {'choices': [{'message': {'content': content}}]}

        self.assertEqual(request_pulse({'dias': [{}]}, {}, send, time.monotonic()+64)['siguiente'], 'Consultar al equipo')
        self.assertEqual(len(calls), 2)

    def test_deadline(self):
        with self.assertRaises(TimeoutError):
            request_pulse({}, {}, None, 0)
