"""Utilitaires de la demonstration E-Bank (appels REST via la gateway et MCP vers credit-service)."""
import http.client
import json
import os
import urllib.error
import urllib.parse
import urllib.request

KC = "http://localhost:8180/realms/ebank/protocol/openid-connect/token"
GW = "http://localhost:9999"
CREDIT = GW + "/CREDIT-SERVICE"
NOTIF = GW + "/NOTIFICATION-SERVICE"
MCP = "http://localhost:8068/mcp"
# La cle doit etre la meme que celle de credit-service (variable BOT_SERVICE_KEY).
SERVICE_KEY = os.environ.get("BOT_SERVICE_KEY", "")

USERS = {"client1": "client123", "client2": "client123", "conseiller1": "conseiller123"}


def token(user):
    data = urllib.parse.urlencode({"grant_type": "password", "client_id": "ebank-front",
                                   "username": user, "password": USERS[user]}).encode()
    with urllib.request.urlopen(urllib.request.Request(KC, data)) as r:
        return json.load(r)["access_token"]


def call(method, url, tok=None, body=None):
    """Retourne (code HTTP, corps JSON ou texte)."""
    headers = {"Content-Type": "application/json"}
    if tok:
        headers["Authorization"] = "Bearer " + tok
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read().decode()
            try:
                return r.status, (json.loads(raw) if raw else None)
            except ValueError:  # reponse en texte brut (chat)
                return r.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, raw


class Mcp:
    """Client MCP minimal (streamable HTTP) comme le fait ebank-bot."""

    def __init__(self, key=SERVICE_KEY, url=MCP):
        self.url = url
        self.key = key
        self.sid = None
        self.n = 0

    def _post(self, payload):
        headers = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
        if self.key:
            headers["X-Service-Key"] = self.key
        if self.sid:
            headers["Mcp-Session-Id"] = self.sid
        req = urllib.request.Request(self.url, json.dumps(payload).encode(), headers, method="POST")
        try:
            with urllib.request.urlopen(req) as r:
                self.sid = r.headers.get("Mcp-Session-Id", self.sid)
                try:
                    text = r.read().decode()
                except http.client.IncompleteRead as e:  # flux SSE ferme par le serveur
                    text = e.partial.decode()
                return r.status, text
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

    @staticmethod
    def _json(text):
        for line in text.splitlines():
            if line.startswith("data:"):
                return json.loads(line[5:].strip())
        return json.loads(text) if text.strip() else None

    def open(self):
        self.n += 1
        code, text = self._post({"jsonrpc": "2.0", "id": self.n, "method": "initialize",
                                 "params": {"protocolVersion": "2025-03-26", "capabilities": {},
                                            "clientInfo": {"name": "ebank-bot-demo", "version": "1"}}})
        if code != 200:
            return code
        self._post({"jsonrpc": "2.0", "method": "notifications/initialized"})
        return code

    def tools(self):
        self.n += 1
        code, text = self._post({"jsonrpc": "2.0", "id": self.n, "method": "tools/list", "params": {}})
        return [t["name"] for t in self._json(text)["result"]["tools"]] if code == 200 else code

    def tool(self, name, **args):
        self.n += 1
        code, text = self._post({"jsonrpc": "2.0", "id": self.n, "method": "tools/call",
                                 "params": {"name": name, "arguments": args}})
        if code != 200:
            return code, text
        msg = self._json(text)
        result = msg.get("result", {})
        content = result.get("structuredContent")
        if content is None and result.get("content"):
            try:
                content = json.loads(result["content"][0]["text"])
            except ValueError:
                content = result["content"][0]["text"]
        return code, content


def show(title, code=None, body=None):
    print("\n### " + title)
    if code is not None:
        print("HTTP %s" % code)
    if body is not None:
        print(json.dumps(body, indent=2, ensure_ascii=False) if not isinstance(body, str) else body)
