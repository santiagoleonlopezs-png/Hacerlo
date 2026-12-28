import json
import time
import unittest
from unittest.mock import patch
from fastapi import HTTPException
from adaptive_lab import scenario, guarded_turn, turn_messages, model_candidates
from public_practice import run_public_practice

BASE = dict(title="Cliente nuevo",role="Cliente nuevo",participantRole="Asesor del servicio",
            starter="character",situation="Cliente no sabe qué producto pedir",opening="Hola, tengo dudas",
            criteria=["Pregunta", "Orienta"],emotion="Confundido",intensity=6,rolesExplicit=True,
            brief="El asesor debe guiar al cliente",weights=[50,50])
HISTORY = [{"role":"character","text":"Hola, tengo dudas"},{"role":"participant","text":"¿Qué estás buscando?"},
           {"role":"character","text":"Algo para mi negocio."},{"role":"participant","text":"¿Qué presupuesto tienes?"},
           {"role":"character","text":"Todavía no lo sé."},{"role":"participant","text":"Te explico las opciones."}]
def result(reply, reason=None):
    return {"choices":[{"message":{"content":json.dumps(reply)},"finish_reason":reason}]}
def candidate(text,role="Cliente nuevo"):
    return {"role":role,"speaker":"character","reply":text}
class RoleGuardTests(unittest.TestCase):
    def run_turn(self,replies,sc=BASE,history=HISTORY):
        calls=[]
        def mock(url,body,headers,timeout):
            calls.append(body)
            return replies[len(calls)-1]
        value=guarded_turn(scenario(sc),history,"media",mock,{},time.monotonic()+62)
        return value,calls
    def test_late_turn_wrong_role_rejected_even_with_correct_identity_label(self):
        value,calls=self.run_turn([result(candidate("¿En qué le puedo ayudar?")),result(candidate("¿Cuál me conviene?")),result({"valid":True})])
        self.assertEqual(value,{"reply":"¿Cuál me conviene?"})
        self.assertEqual([m["role"] for m in calls[0]["messages"]],["system","user","assistant","user","assistant","user"])
        self.assertEqual(calls[0]["messages"][-1]["content"],HISTORY[-1]["text"])
        self.assertEqual(calls[0]["messages"][1:],calls[1]["messages"][1:])
        self.assertIn("ROL FIJO DE LA IA",calls[1]["messages"][0]["content"])
        self.assertEqual(calls[0]["model"],model_candidates()[0])
        self.assertEqual(calls[1]["model"],model_candidates()[1])
    def test_semantic_verifier_rejects_unlabelled_role_swap(self):
        value,calls=self.run_turn([result(candidate("Voy a hacer la cotización a tu nombre.")),result({"valid":False}),
                                  result(candidate("¿Cuánto costaría para mí?")),result({"valid":True})])
        self.assertEqual(value["reply"],"¿Cuánto costaría para mí?")
        self.assertEqual(len(calls),4)
        self.assertNotIn("Voy a hacer la cotización",str(calls[2]["messages"]))
    def test_public_invalid_completion_retries_without_claiming_again(self):
        calls=[]
        def mock(url,body,headers,timeout):
            calls.append((url,body))
            if "hla_consume_ticket" in url:
                return {"operation":"turn","scenario":BASE,"history":HISTORY,"difficulty":"media"}
            return [result({}, "length"),result(candidate("¿Me explicas un poco más?")),result({"valid":True})][len(calls)-2]
        with patch.dict("os.environ",{"OPENROUTER_API_KEY":"test-only"}):
            self.assertEqual(run_public_practice("a"*64,"publishable",mock),{"reply":"¿Me explicas un poco más?"})
        self.assertEqual(sum("hla_consume_ticket" in url for url,_ in calls),1)
        self.assertEqual(calls[1][1]["messages"][1:],calls[2][1]["messages"][1:])
        self.assertFalse(calls[1][1]["reasoning"]["enabled"])
    def test_public_never_returns_unverified_turn(self):
        calls=[]
        def mock(url,body,headers,timeout):
            calls.append((url,body))
            if "hla_consume_ticket" in url:
                return {"operation":"turn","scenario":BASE,"history":HISTORY,"difficulty":"media"}
            return result({"valid":False}) if "verificador" in body["messages"][0]["content"] else result(candidate("Voy a hacer la cotización a tu nombre."))
        with patch.dict("os.environ",{"OPENROUTER_API_KEY":"test-only"}),self.assertRaises(HTTPException) as e:
            run_public_practice("a"*64,"publishable",mock)
        self.assertEqual(e.exception.status_code,502)
        self.assertEqual(len(calls),5)
    def test_reverse_roles_are_supported(self):
        sc={**BASE,"role":"Asesor del servicio","participantRole":"Cliente nuevo","starter":"participant"}
        h=[{"role":"participant","text":"Quisiera comprar un producto."}]
        value,calls=self.run_turn([result(candidate("¿Qué tipo de producto necesitas?",sc["role"])),result({"valid":True})],sc,h)
        self.assertEqual(value["reply"],"¿Qué tipo de producto necesitas?")
        self.assertIn("TÚ atiendes",calls[0]["messages"][0]["content"])

if __name__=="__main__":
    unittest.main()
