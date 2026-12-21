import io
import os
import unittest
import wave
from unittest.mock import patch
from uuid import UUID
from fastapi import FastAPI
from fastapi.testclient import TestClient
import media_providers as m

ORG = "11111111-1111-4111-8111-111111111111"
USER = "22222222-2222-4222-8222-222222222222"
INIT = "33333333-3333-4333-8333-333333333333"
ID = "44444444-4444-4444-8444-444444444444"
SECRET = "test-secret-only-" * 4

def wav(seconds=1):
    b = io.BytesIO()
    with wave.open(b, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(8000)
        f.writeframes(b"\0\0" * 8000 * seconds)
    return b.getvalue()

class MediaTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(m.router)
        self.client = TestClient(app)
        self.auth = patch.object(m, "auth_context", return_value=(USER, ORG, {"Authorization":"Bearer t"}))
        self.auth.start()
        self.addCleanup(self.auth.stop)
        m._limits.clear()
        self.payload = {"initiative_id": INIT}
        self.env = {"MEDIA_AI_ALLOWED_ORGS":ORG,"AZURE_SPEECH_REGION":"eastus","AZURE_SPEECH_KEY":"fake-test-key",
                    "HEYGEN_API_KEY":"fake-test-key","MEDIA_JOB_SECRET":SECRET}
    def test_off_by_default_and_consent(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(m,"synthesize") as synth:
            r = self.client.post("/api/media/status",json=self.payload)
            self.assertEqual(r.json()["voice_ready"],False)
            r = self.client.post("/api/media/speech",json={**self.payload,"voice_id":"es-CO-SalomeNeural","text":"Hola","consent":True})
            self.assertEqual(r.status_code,503)
            synth.assert_not_called()
        with patch.dict(os.environ,self.env,clear=True), patch.object(m,"synthesize",return_value=wav()) as synth:
            self.assertTrue(self.client.post("/api/media/status",json=self.payload).json()["voice_ready"])
            req = {**self.payload,"voice_id":"es-CO-GonzaloNeural","text":"Hola"}
            self.assertEqual(self.client.post("/api/media/speech",json=req).status_code,422)
            synth.assert_not_called()
            r = self.client.post("/api/media/speech",json={**req,"consent":True})
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.headers["content-type"],"audio/wav")
            self.assertTrue(r.content.startswith(b"RIFF"))
            synth.assert_called_once_with("eastus","fake-test-key","es-CO-GonzaloNeural","Hola")
    def test_other_org_blocked_and_asset_scope(self):
        with patch.dict(os.environ,{**self.env,"MEDIA_AI_ALLOWED_ORGS":USER},clear=True), patch.object(m,"synthesize") as synth:
            self.assertFalse(self.client.post("/api/media/status",json=self.payload).json()["voice_ready"])
            self.assertEqual(self.client.post("/api/media/speech",json={**self.payload,"voice_id":"es-CO-GonzaloNeural","text":"Hola","consent":True}).status_code,503)
            synth.assert_not_called()
        with self.assertRaises(m.HTTPException) as err:
            m.asset_bytes(ORG,USER+"/avatars/"+ID+"--photo.png","avatars",{})
        self.assertEqual(err.exception.status_code,403)
    def test_avatar_ticket_scoped_and_duration(self):
        with self.assertRaises(m.HTTPException):
            m.wav_duration(wav(121))
        req = {**self.payload,"image_path":ORG+"/avatars/"+ID+"--avatar.png",
                "audio_path":ORG+"/audio/"+ID+"--speech.wav","request_id":ID,"consent":True}
        with patch.dict(os.environ,self.env,clear=True), patch.object(m,"asset_bytes",side_effect=[b"\x89PNG\r\n\x1a\nfoo",wav()]), patch.object(m,"upload_asset",side_effect=["image_asset","audio_asset"]) as upload, patch.object(m,"avatar_create",return_value="video_1"):
            res = self.client.post("/api/media/avatar",json=req)
            self.assertEqual(res.status_code,200,res.text)
            self.assertEqual(upload.call_count,2)
            self.assertEqual(res.json()["seconds"],1)
            token = res.json()["token"]
            self.assertEqual(m.read_ticket(SECRET,token,ORG,UUID(INIT),USER),"video_1")
            with self.assertRaises(m.HTTPException):
                m.read_ticket(SECRET,token,ORG,UUID(INIT),ORG)
            with self.assertRaises(m.HTTPException):
                m.read_ticket(SECRET,token+"x",ORG,UUID(INIT),USER)
            with patch.object(m,"avatar_status",return_value={"status":"completed","video_url":"https://files.heygen.ai/video/test.mp4"}), patch.object(m,"download_video",return_value=b"fixture"):
                status = self.client.post("/api/media/avatar-status",json={**self.payload,"token":token})
                self.assertEqual(status.json(),{"status":"completed"})
                res = self.client.post("/api/media/avatar-download",json={**self.payload,"token":token})
                self.assertEqual(res.content,b"fixture")
    def test_no_ssrf_and_no_excessive_retries(self):
        with self.assertRaises(ValueError):
            m.download_video("https://127.0.0.1/secret")
        with self.assertRaises(ValueError):
            m.download_video("https://files.heygen.ai.evil.example/x")
        m.pilot_limit(ORG,avatar=3)
        with self.assertRaises(m.HTTPException):
            m.pilot_limit(ORG,avatar=1)
    def test_documented_provider_payload(self):
        response = type("R",(),{"raise_for_status":lambda self:None,"json":lambda self:{"data":{"video_id":"abc"}}})()
        with patch.object(m.httpx,"post",return_value=response) as post:
            self.assertEqual(m.avatar_create("fake","image","audio","test-key"),"abc")
            args,kwargs=post.call_args
            self.assertEqual(args[0],m.HEYGEN+"/models/avatars")
            self.assertEqual(kwargs["json"]["model"],"heygen-avatar-6-turbo")
            self.assertEqual(kwargs["json"]["audio"],{"type":"asset_id","asset_id":"audio"})
            self.assertEqual(kwargs["headers"]["Idempotency-Key"],"test-key")

if __name__ == "__main__":
    unittest.main()
