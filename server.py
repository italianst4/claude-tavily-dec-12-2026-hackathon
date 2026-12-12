"""White Space Engine web app.  Run:  python server.py  then open http://localhost:5050"""
import json, queue, threading

from flask import Flask, Response, jsonify, request, send_from_directory

import engine

app = Flask(__name__, static_folder="web", static_url_path="")


@app.get("/")
def index():
    return send_from_directory("web", "index.html")


@app.get("/api/persona")
def persona():
    return jsonify(engine.DEMO_PERSONA)


@app.post("/api/ideas")
def ideas():
    try:
        return jsonify({"ideas": engine.propose_ideas(request.json["profile"])})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.post("/api/analyze")
def analyze():
    """Streams NDJSON: {"log": "..."} lines as Tavily/Claude work, then {"result": {...}} or {"error": "..."}."""
    body = request.json
    q: queue.Queue = queue.Queue()

    def work():
        try:
            q.put({"result": engine.analyze(body["profile"], body["idea"], log=lambda m: q.put({"log": m}))})
        except Exception as e:
            q.put({"error": str(e)})
        q.put(None)

    threading.Thread(target=work, daemon=True).start()

    def stream():
        while (item := q.get()) is not None:
            yield json.dumps(item) + "\n"

    return Response(stream(), mimetype="application/x-ndjson")


if __name__ == "__main__":
    app.run(port=5050, debug=False, threaded=True)
