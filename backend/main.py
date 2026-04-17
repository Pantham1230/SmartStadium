from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from simulation import sim_engine

app = FastAPI(title="SmartStadium API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RouteRequest(BaseModel):
    start_node: str
    end_node: str

@app.post("/start-simulation")
async def start_sim(num_users: int = 100):
    sim_engine.start(num_users)
    return {"status": "started", "users": num_users}

@app.post("/stop-simulation")
async def stop_sim():
    sim_engine.stop()
    return {"status": "stopped"}

@app.get("/state")
async def get_state():
    return sim_engine.get_state()

@app.post("/route")
async def get_route(req: RouteRequest):
    try:
        comparison = sim_engine.get_comparison_paths(req.start_node, req.end_node)
        shortest = comparison["shortest"]
        smart = comparison["smart"]

        shortest_eta = shortest.get("eta_minutes", 0)
        smart_eta = smart.get("eta_minutes", 0)
        faster_percent = 0
        if shortest_eta > 0:
            faster_percent = round(max(shortest_eta - smart_eta, 0) / shortest_eta * 100)

        return {
            "shortest": shortest["path"],
            "smart": smart["path"],
            "shortest_minutes": shortest_eta,
            "smart_minutes": smart_eta,
            "faster_percent": faster_percent
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/insights")
async def get_insights():
    return sim_engine.get_insights()

@app.get("/suggestions")
async def get_suggestions():
    state = sim_engine.get_state()
    suggestions = []
    
    # Check stalls
    stalls = [n for n in state["nodes"] if n["type"] == "stall"]
    heaviest = max(stalls, key=lambda x: x["density"]) if stalls else None
    lightest = min(stalls, key=lambda x: x["density"]) if stalls else None
    
    if heaviest and heaviest["density"] > 0.7:
        suggestions.append({
            "title": f"Stall {heaviest['id']} is crowded",
            "text": f"Try {lightest['id']} for shorter wait time.",
            "type": "warning"
        })
    
    # Check gates
    gates = [n for n in state["nodes"] if n["type"] == "gate"]
    for g in gates:
        if g["density"] > 0.8:
            other_gate = [og for og in gates if og["id"] != g["id"]][0]
            suggestions.append({
                "title": f"Gate {g['id'].split('_')[1].upper()} is congested",
                "text": f"Use Gate {other_gate['id'].split('_')[1].upper()} for faster exit.",
                "type": "info"
            })

    if not suggestions:
        suggestions.append({
            "title": "All systems optimal",
            "text": "Crowd flow is balanced across the stadium.",
            "type": "success"
        })

    return suggestions

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
