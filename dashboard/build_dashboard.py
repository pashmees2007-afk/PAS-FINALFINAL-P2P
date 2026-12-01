"""Inject results/*.json into dashboard/template.html -> dashboard/index.html"""
import json, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
t = (ROOT/"dashboard"/"template.html").read_text()
m = (ROOT/"results"/"meter_results.json").read_text(); i = (ROOT/"results"/"ires_results.json").read_text()
m = json.dumps(json.loads(m), separators=(",", ":")); i = json.dumps(json.loads(i), separators=(",", ":"))
(ROOT/"dashboard"/"index.html").write_text(t.replace("/*METER*/null", m).replace("/*IRES*/null", i))
print("wrote dashboard/index.html")
