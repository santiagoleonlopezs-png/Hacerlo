"""Opt-in audiovisual providers for HACERLO. No keys or paid calls by default."""
import base64
import hashlib
import hmac
import io
import json
import os
import re
import time
import wave
from collections import defaultdict
from threading import Lock
from typing import Literal, Optional
from urllib.parse import quote, urlparse
from uuid import UUID
from xml.sax.saxutils import escape

import httpx
from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/media")
SUPABASE = "https://mflakxgdkpuhemgslgsa.supabase.co"
HEYGEN = "https://api.heygen.com/v3"
VOICES = {"es-CO-SalomeNeural": "Salomé", "es-CO-GonzaloNeural": "Gonzalo"}
MAX_BYTES = 20 * 1024 * 1024
MAX_CHARS = 2200
AVATAR_MAX_SECONDS = 120
ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,160}$")
UUID_RE = r"[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
PATH_RE = re.compile(r"^(" + UUID_RE + r")/(avatars|audio)/" + UUID_RE + r"--[a-zA-Z0-9._-]{1,105}$")
_limits = defaultdict(lambda: [0, 0])
_limit_lock = Lock()

class Context(BaseModel):
    initiative_id: UUID

class Speech(Context):
    voice_id: Literal["es-CO-SalomeNeural", "es-CO-GonzaloNeural"]
    text: str = Field(min_length=1, max_length=MAX_CHARS)
    consent: bool = False

class Avatar(Context):
    image_path: str = Field(max_length=240)
    audio_path: str = Field(max_length=240)
    request_id: UUID
    consent: bool = False

class Job(Context):
    token: str = Field(min_length=20, max_length=1500)

def azure_config():
    region = os.getenv("AZURE_SPEECH_REGION", "").strip().lower()
    key = os.getenv("AZURE_SPEECH_KEY", "").strip()
    return (region, key) if key and re.fullmatch(r"[a-z0-9]{2,40}", region) else None

def heygen_config():
    key = os.getenv("HEYGEN_API_KEY", "").strip()
    secret = os.getenv("MEDIA_JOB_SECRET", "").strip()
    return (key, secret) if key and len(secret) >= 32 else None

def allowed(org):
    return org in {x.strip().lower() for x in os.getenv("MEDIA_AI_ALLOWED_ORGS", "").split(",") if x.strip()}

def checked_json(response):
    response.raise_for_status()
    return response.json()

def auth_context(initiative_id, authorization, apikey):
    if not authorization or not authorization.startswith("Bearer ") or not apikey:
        raise HTTPException(401, "Inicia sesión en HACERLO.")
    headers = {"Authorization": authorization, "apikey": apikey}
    try:
        user = checked_json(httpx.get(SUPABASE + "/auth/v1/user", headers=headers, timeout=12))
        uid = str(UUID(user["id"]))
    except Exception:
        raise HTTPException(401, "No se pudo verificar la sesión.")
    try:
        rows = checked_json(httpx.get(SUPABASE + "/rest/v1/initiatives",
            params={"id": "eq." + str(initiative_id), "select": "id,organization_id"}, headers=headers, timeout=12))
        if not isinstance(rows, list) or len(rows) != 1:
            raise ValueError()
        org = str(UUID(rows[0]["organization_id"]))
        permission = checked_json(httpx.post(SUPABASE + "/rest/v1/rpc/can_edit_org",
            headers=headers, json={"p_org": org}, timeout=12))
        if permission is not True:
            raise ValueError()
    except Exception:
        raise HTTPException(403, "Necesitas permiso de edición en esta iniciativa.")
    return uid, org, headers

def pilot_limit(org, chars=0, avatar=0):
    # A pilot guard, not a durable billing system. Provider-side caps remain mandatory.
    with _limit_lock:
        today = int(time.time() // 86400)
        for key in list(_limits):
            if key[0] != today:
                del _limits[key]
        row = _limits[(today, org)]
        if row[0] + chars > 15000 or row[1] + avatar > 3:
            raise HTTPException(429, "Límite diario del piloto alcanzado.")
        row[0] += chars
        row[1] += avatar

def need_enabled(org, config):
    if not allowed(org) or not config:
        raise HTTPException(503, "Integración pendiente de activar para tu empresa.")
    return config

def provider_failure(exc):
    if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 429:
        return HTTPException(429, "El proveedor alcanzó su cuota. Revisa el plan antes de reintentar.")
    return HTTPException(502, "El proveedor no completó la solicitud. Revisa el estado antes de reintentar.")

def validate_text(text):
    text = text.strip()
    if not text or len(text) > MAX_CHARS or any(ord(c) < 32 and c not in "\t\r\n" for c in text):
        raise HTTPException(422, "La locución debe contener entre 1 y 2200 caracteres válidos.")
    return text

def synthesize(region, key, voice_id, text):
    ssml = '<speak version="1.0" xml:lang="es-CO"><voice name="' + voice_id + '">' + escape(text) + "</voice></speak>"
    response = httpx.post("https://" + region + ".tts.speech.microsoft.com/cognitiveservices/v1",
        headers={"Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml",
                 "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm", "User-Agent": "HACERLO"},
        content=ssml.encode("utf-8"), timeout=45)
    response.raise_for_status()
    data = response.content
    if len(data) > MAX_BYTES or not data.startswith(b"RIFF") or data[8:12] != b"WAVE":
        raise ValueError("Invalid WAV")
    return data

def asset_bytes(org, path, kind, headers):
    match = PATH_RE.fullmatch(path)
    if not match or match.group(1).lower() != org or match.group(2) != kind:
        raise HTTPException(403, "Archivo no autorizado.")
    url = SUPABASE + "/storage/v1/object/authenticated/hacerlo-studio-media/" + quote(path, safe="/")
    try:
        with httpx.stream("GET", url, headers=headers, timeout=20, follow_redirects=False) as r:
            r.raise_for_status()
            data = bytearray()
            for chunk in r.iter_bytes():
                data.extend(chunk)
                if len(data) > MAX_BYTES:
                    raise ValueError()
        return bytes(data)
    except Exception:
        raise HTTPException(422, "No fue posible abrir el archivo privado o supera 20 MB.")

def wav_duration(data):
    try:
        with wave.open(io.BytesIO(data), "rb") as f:
            seconds = f.getnframes() / f.getframerate()
        if not 0 < seconds <= AVATAR_MAX_SECONDS:
            raise ValueError()
        return seconds
    except Exception:
        raise HTTPException(422, "Para el avatar IA usa un WAV PCM de hasta 2 minutos.")

def image_type(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "avatar.png", "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "avatar.jpg", "image/jpeg"
    raise HTTPException(422, "Para el avatar IA selecciona una imagen PNG o JPG.")

def upload_asset(key, filename, mime, data):
    response = httpx.post(HEYGEN + "/assets", headers={"x-api-key": key},
                          files={"file": (filename, data, mime)}, timeout=45)
    asset_id = checked_json(response)["data"]["asset_id"]
    if not ID_RE.fullmatch(asset_id):
        raise ValueError("Invalid asset")
    return asset_id

def avatar_create(key, image_id, audio_id, idempotency):
    body = {"model": "heygen-avatar-6-turbo", "reference_images": [{"type": "asset_id", "asset_id": image_id}],
            "audio": {"type": "asset_id", "asset_id": audio_id}, "resolution": "1080p",
            "service_tier": "default", "motion_expressiveness": "default"}
    response = httpx.post(HEYGEN + "/models/avatars",
        headers={"x-api-key": key, "Idempotency-Key": idempotency}, json=body, timeout=45)
    video_id = checked_json(response)["data"]["video_id"]
    if not ID_RE.fullmatch(video_id):
        raise ValueError("Invalid video id")
    return video_id

def make_ticket(secret, org, initiative_id, video_id, uid):
    data = json.dumps({"org": org, "initiative": str(initiative_id), "id": video_id, "user": uid,
                       "exp": int(time.time()) + 7*86400}, separators=(",", ":")).encode()
    body = base64.urlsafe_b64encode(data).decode().rstrip("=")
    sig = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
    return body + "." + sig

def read_ticket(secret, token, org, initiative_id, uid):
    try:
        body, signature = token.split(".")
        target = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(target, signature):
            raise ValueError()
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        if (data["org"] != org or data["initiative"] != str(initiative_id) or data["user"] != uid
                or data["exp"] < time.time() or not ID_RE.fullmatch(data["id"])):
            raise ValueError()
        return data["id"]
    except Exception:
        raise HTTPException(403, "Solicitud audiovisual no válida o vencida.")

def avatar_status(key, video_id):
    response = httpx.get(HEYGEN + "/models/videos/" + video_id, headers={"x-api-key": key}, timeout=20)
    return checked_json(response)["data"]

def download_video(url):
    parsed = urlparse(url)
    host = parsed.hostname or ""
    if parsed.scheme != "https" or parsed.username or parsed.password or parsed.port not in (None,443) or not (
        host.endswith(".heygen.ai") or host.endswith(".heygen.com")):
        raise ValueError("Unexpected video host")
    with httpx.stream("GET", url, timeout=45, follow_redirects=False) as response:
        response.raise_for_status()
        if response.headers.get("content-type","").split(";")[0] not in ("video/mp4","application/octet-stream"):
            raise ValueError("Unexpected video MIME")
        data = bytearray()
        for chunk in response.iter_bytes():
            data.extend(chunk)
            if len(data) > MAX_BYTES:
                raise ValueError("Video too large")
        if len(data) < 12 or data[4:8] != b"ftyp":
            raise ValueError("Invalid video")
        return bytes(data)

@router.post("/status")
def status(payload: Context, authorization: Optional[str] = Header(None), x_supabase_apikey: Optional[str] = Header(None)):
    _, org, _ = auth_context(payload.initiative_id, authorization, x_supabase_apikey)
    enabled = allowed(org)
    return {"voice_ready": bool(enabled and azure_config()), "avatar_ready": bool(enabled and heygen_config()),
            "voices": VOICES, "avatar_max_seconds": AVATAR_MAX_SECONDS, "avatar_model": "heygen-avatar-6-turbo",
            "max_characters": MAX_CHARS}

@router.post("/speech")
def speech(payload: Speech, authorization: Optional[str] = Header(None), x_supabase_apikey: Optional[str] = Header(None)):
    _, org, _ = auth_context(payload.initiative_id, authorization, x_supabase_apikey)
    region, key = need_enabled(org, azure_config())
    if payload.consent is not True:
        raise HTTPException(422, "Autoriza el envío del texto al proveedor.")
    text = validate_text(payload.text)
    pilot_limit(org, chars=len(text))
    try:
        data = synthesize(region, key, payload.voice_id, text)
    except Exception as exc:
        raise provider_failure(exc)
    return Response(content=data, media_type="audio/wav", headers={"Cache-Control": "no-store"})

@router.post("/avatar")
def avatar(payload: Avatar, authorization: Optional[str] = Header(None), x_supabase_apikey: Optional[str] = Header(None)):
    uid, org, headers = auth_context(payload.initiative_id, authorization, x_supabase_apikey)
    key, secret = need_enabled(org, heygen_config())
    if payload.consent is not True:
        raise HTTPException(422, "Autoriza el uso de la imagen y la voz por el proveedor.")
    image = asset_bytes(org, payload.image_path, "avatars", headers)
    audio = asset_bytes(org, payload.audio_path, "audio", headers)
    filename, mime = image_type(image)
    seconds = wav_duration(audio)
    pilot_limit(org, avatar=1)
    try:
        image_id = upload_asset(key, filename, mime, image)
        audio_id = upload_asset(key, "locucion.wav", "audio/wav", audio)
        request_key = hashlib.sha256((org + ":" + uid + ":" + str(payload.request_id)).encode()).hexdigest()
        video_id = avatar_create(key, image_id, audio_id, request_key)
    except Exception as exc:
        raise provider_failure(exc)
    return {"token": make_ticket(secret, org, payload.initiative_id, video_id, uid), "seconds": seconds, "status": "pending"}

def checked_job(payload, auth, apikey):
    uid, org, _ = auth_context(payload.initiative_id, auth, apikey)
    key, secret = need_enabled(org, heygen_config())
    return key, read_ticket(secret, payload.token, org, payload.initiative_id, uid)

@router.post("/avatar-status")
def check_job(payload: Job, authorization: Optional[str] = Header(None), x_supabase_apikey: Optional[str] = Header(None)):
    key, video_id = checked_job(payload, authorization, x_supabase_apikey)
    try:
        result = avatar_status(key, video_id)
        state = result["status"]
        return {"status": state if state in ("pending","processing","completed","failed","cancelled") else "pending"}
    except Exception as exc:
        raise provider_failure(exc)

@router.post("/avatar-download")
def avatar_download(payload: Job, authorization: Optional[str] = Header(None), x_supabase_apikey: Optional[str] = Header(None)):
    key, video_id = checked_job(payload, authorization, x_supabase_apikey)
    try:
        result = avatar_status(key, video_id)
        if result.get("status") != "completed":
            raise HTTPException(409, "El avatar aún no está listo.")
        data = download_video(result["video_url"])
    except HTTPException:
        raise
    except Exception as exc:
        raise provider_failure(exc)
    return Response(content=data, media_type="video/mp4", headers={"Cache-Control":"no-store"})
