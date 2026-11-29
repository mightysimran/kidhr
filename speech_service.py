"""No-key speech endpoint used by Vercel and the local Docker setup."""

import asyncio
import json
import logging
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

import edge_tts


logger = logging.getLogger(__name__)
VOICE_BY_LANGUAGE = {
    "en": "en-IN-NeerjaNeural",
    "hi": "hi-IN-SwaraNeural",
}
MAX_BODY_BYTES = 8_192
MAX_TEXT_LENGTH = 1_500


async def synthesize(text, voice):
    audio = bytearray()
    communication = edge_tts.Communicate(
        text=text,
        voice=voice,
        connect_timeout=8,
        receive_timeout=12,
    )
    async for chunk in communication.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
    if not audio:
        raise RuntimeError("No speech audio was returned")
    return bytes(audio)


class SpeechHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if urlsplit(self.path).path != "/api/speech":
            self._send_json(404, {"error": "Not found"})
            return

        try:
            body_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"error": "Invalid request"})
            return
        if body_length <= 0 or body_length > MAX_BODY_BYTES:
            self._send_json(413, {"error": "Request is too large"})
            return

        try:
            payload = json.loads(self.rfile.read(body_length))
            text = payload.get("text", "")
            language = payload.get("language", "")
        except (json.JSONDecodeError, AttributeError, UnicodeDecodeError):
            self._send_json(400, {"error": "Invalid request"})
            return
        if not isinstance(text, str) or not text.strip() or len(text) > MAX_TEXT_LENGTH:
            self._send_json(400, {"error": "Invalid speech text"})
            return
        if not isinstance(language, str):
            self._send_json(400, {"error": "Unsupported speech language"})
            return
        voice = VOICE_BY_LANGUAGE.get(language)
        if not voice:
            self._send_json(400, {"error": "Unsupported speech language"})
            return

        try:
            audio = asyncio.run(synthesize(text.strip(), voice))
        except Exception:
            logger.exception("Speech synthesis failed for voice %s", voice)
            self._send_json(502, {"error": "Speech service is unavailable"})
            return

        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(audio)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(audio)

    def do_GET(self):
        self._send_json(405, {"error": "Method not allowed"})

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8000), SpeechHandler).serve_forever()
