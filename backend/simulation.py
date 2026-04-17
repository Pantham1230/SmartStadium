import networkx as nx
import random
import time
import threading
import math
from itertools import islice
from typing import Dict, List, Any

class StadiumSimulation:
    def __init__(self):
        self.graph = nx.Graph()
        self.nodes = {}
        self.users = []
        self.running = False
        self.lock = threading.Lock()
        self._init_map()
        self.simulation_thread = None

    def _init_map(self):
        # Define stadium layout nodes (id, type, x, y, capacity)
        node_data = [
            # Gates
            {"id": "gate_a", "type": "gate", "pos": (100, 500), "capacity": 200},
            {"id": "gate_b", "type": "gate", "pos": (900, 500), "capacity": 200},
            # Stalls
            {"id": "stall_1", "type": "stall", "pos": (300, 300), "capacity": 50},
            {"id": "stall_2", "type": "stall", "pos": (500, 200), "capacity": 50},
            {"id": "stall_3", "type": "stall", "pos": (700, 300), "capacity": 50},
            # Washrooms
            {"id": "washroom_1", "type": "washroom", "pos": (200, 700), "capacity": 30},
            {"id": "washroom_2", "type": "washroom", "pos": (800, 700), "capacity": 30},
            # Seating Areas
            {"id": "sect_a", "type": "seating", "pos": (300, 500), "capacity": 100},
            {"id": "sect_b", "type": "seating", "pos": (500, 500), "capacity": 150},
            {"id": "sect_c", "type": "seating", "pos": (700, 500), "capacity": 100},
            # Intersections / Paths
            {"id": "p1", "type": "path", "pos": (200, 400), "capacity": 1000},
            {"id": "p2", "type": "path", "pos": (500, 350), "capacity": 1000},
            {"id": "p3", "type": "path", "pos": (800, 400), "capacity": 1000},
            {"id": "p4", "type": "path", "pos": (500, 650), "capacity": 1000},
        ]

        for n in node_data:
            self.nodes[n["id"]] = {**n, "current_count": 0}
            self.graph.add_node(n["id"], **n)

        # Define Edges (walkable paths)
        edges = [
            ("gate_a", "p1"), ("p1", "sect_a"), ("p1", "stall_1"), ("p1", "washroom_1"),
            ("sect_a", "sect_b"), ("sect_b", "sect_c"), ("sect_c", "p3"),
            ("p3", "gate_b"), ("p3", "stall_3"), ("p3", "washroom_2"),
            ("stall_1", "stall_2"), ("stall_2", "stall_3"),
            ("stall_2", "p2"), ("p2", "sect_b"),
            ("washroom_1", "p4"), ("p4", "sect_b"), ("p4", "washroom_2")
        ]
        for u, v in edges:
            dist = ((self.nodes[u]["pos"][0] - self.nodes[v]["pos"][0])**2 + 
                    (self.nodes[u]["pos"][1] - self.nodes[v]["pos"][1])**2)**0.5
            self.graph.add_edge(u, v, weight=dist)

    def start(self, num_users=100):
        with self.lock:
            if self.running: return
            self.running = True
            self.users = []
            for i in range(num_users):
                start_node = random.choice(list(self.nodes.keys()))
                dest_node = random.choice(list(self.nodes.keys()))
                while dest_node == start_node:
                    dest_node = random.choice(list(self.nodes.keys()))
                
                self.users.append({
                    "id": i,
                    "current_node": start_node,
                    "target_node": dest_node,
                    "path": [],
                    "progress": 0.0
                })
                self.nodes[start_node]["current_count"] += 1

            self.simulation_thread = threading.Thread(target=self._run_simulation, daemon=True)
            self.simulation_thread.start()

    def stop(self):
        with self.lock:
            self.running = False

    def _run_simulation(self):
        while self.running:
            with self.lock:
                for user in self.users:
                    # If no path, pick one
                    if not user["path"]:
                        user["target_node"] = random.choice(list(self.nodes.keys()))
                        user["path"] = self.get_path(user["current_node"], user["target_node"], smart=True)["path"]
                        if len(user["path"]) > 1:
                            user["path"].pop(0) # Remove current node
                    
                    if user["path"]:
                        next_node = user["path"][0]
                        # Move towards next node
                        user["progress"] += 0.1 # Movement speed
                        if user["progress"] >= 1.0:
                            # Arrived at next node
                            self.nodes[user["current_node"]]["current_count"] -= 1
                            user["current_node"] = next_node
                            self.nodes[user["current_node"]]["current_count"] += 1
                            user["path"].pop(0)
                            user["progress"] = 0.0
                
            time.sleep(0.5)

    def get_path(self, start_id, end_id, smart=True):
        if smart:
            # Smart path: Weights include congestion
            def weight_func(u, v, d):
                node_v = self.nodes[v]
                density = node_v["current_count"] / node_v["capacity"]
                congestion_penalty = density * 1000 # High penalty for Red nodes
                return d.get("weight", 1) + congestion_penalty
            
            try:
                path = nx.shortest_path(self.graph, source=start_id, target=end_id, weight=weight_func)
                return {
                    "path": path,
                    "type": "smart",
                    "eta_minutes": self._estimate_path_minutes(path)
                }
            except:
                path = nx.shortest_path(self.graph, source=start_id, target=end_id, weight="weight")
                return {
                    "path": path,
                    "type": "shortest",
                    "eta_minutes": self._estimate_path_minutes(path)
                }
        else:
            path = nx.shortest_path(self.graph, source=start_id, target=end_id, weight="weight")
            return {
                "path": path,
                "type": "shortest",
                "eta_minutes": self._estimate_path_minutes(path)
            }

    def get_state(self):
        with self.lock:
            nodes_state = []
            for nid, data in self.nodes.items():
                density = data["current_count"] / data["capacity"]
                nodes_state.append({
                    "id": nid,
                    "type": data["type"],
                    "pos": data["pos"],
                    "count": data["current_count"],
                    "density": min(density, 1.0)
                })
            
            users_state = []
            for u in self.users:
                # Calculate display pos
                curr_pos = self.nodes[u["current_node"]]["pos"]
                if u["path"]:
                    next_pos = self.nodes[u["path"][0]]["pos"]
                    display_pos = (
                        curr_pos[0] + (next_pos[0] - curr_pos[0]) * u["progress"],
                        curr_pos[1] + (next_pos[1] - curr_pos[1]) * u["progress"]
                    )
                else:
                    display_pos = curr_pos
                
                users_state.append({
                    "id": u["id"],
                    "pos": display_pos
                })

            # Edges for rendering
            edges = []
            for u, v, d in self.graph.edges(data=True):
                edges.append({"from": u, "to": v})

            return {
                "nodes": nodes_state,
                "users": users_state,
                "edges": edges,
                "stats": {
                    "total_users": len(self.users),
                    "avg_wait": self._calculate_avg_wait(),
                    "most_crowded": self._get_most_crowded()
                }
            }

    def _calculate_avg_wait(self):
        service_nodes = [
            n for n in self.nodes.values()
            if n["type"] in ["stall", "gate", "washroom"]
        ]
        if not service_nodes:
            return 0

        total_wait = 0.0
        for node in service_nodes:
            density = self._node_density(node)
            total_wait += self._node_wait_minutes(node, density)

        return round(total_wait / len(service_nodes), 1)

    def _node_density(self, node):
        return min(node["current_count"] / max(node["capacity"], 1), 1.0)

    def _node_wait_minutes(self, node, density=None):
        if density is None:
            density = self._node_density(node)

        base_wait = {
            "stall": 2.2,
            "gate": 1.6,
            "washroom": 1.3,
            "seating": 0.4,
            "path": 0.2,
        }.get(node["type"], 0.5)

        congestion_wait = math.pow(density, 1.7) * 12.0
        return base_wait + congestion_wait

    def _estimate_path_minutes(self, path):
        if not path or len(path) < 2:
            return 0.0

        total_distance = 0.0
        total_wait = 0.0
        for idx in range(len(path) - 1):
            edge = self.graph.get_edge_data(path[idx], path[idx + 1], default={})
            total_distance += edge.get("weight", 0.0)

        for node_id in path[1:-1]:
            node = self.nodes[node_id]
            total_wait += self._node_wait_minutes(node)

        walking_minutes = total_distance / 190.0
        return round(walking_minutes + total_wait, 1)

    def _path_distance(self, path):
        if not path or len(path) < 2:
            return 0.0

        total = 0.0
        for idx in range(len(path) - 1):
            edge = self.graph.get_edge_data(path[idx], path[idx + 1], default={})
            total += edge.get("weight", 0.0)
        return total

    def _path_risk_score(self, path):
        if not path or len(path) < 3:
            return 0.0

        type_penalty = {
            "stall": 0.28,
            "gate": 0.22,
            "washroom": 0.18,
            "seating": 0.08,
            "path": 0.02,
        }

        score = 0.0
        for node_id in path[1:-1]:
            node = self.nodes[node_id]
            density = self._node_density(node)
            score += (density * 1.6) + type_penalty.get(node["type"], 0.05)

        return score / max(len(path) - 2, 1)

    def _best_visual_alternative_path(self, start_id, end_id, baseline_path, max_candidates=12):
        try:
            candidate_paths = nx.shortest_simple_paths(
                self.graph,
                source=start_id,
                target=end_id,
                weight="weight"
            )
        except Exception:
            return None

        baseline_nodes = set(baseline_path)
        best_path = None
        best_score = float("inf")

        for candidate in islice(candidate_paths, max_candidates):
            if candidate == baseline_path or len(candidate) < 2:
                continue

            overlap = len(set(candidate) & baseline_nodes) / max(len(baseline_nodes), 1)
            distance = self._path_distance(candidate)
            risk = self._path_risk_score(candidate)

            # Keep alternatives realistic while favoring visibly different paths.
            score = (distance * 0.8) + (risk * 220) + (overlap * 120)
            if score < best_score:
                best_score = score
                best_path = candidate

        return best_path

    def get_comparison_paths(self, start_id, end_id):
        shortest = self.get_path(start_id, end_id, smart=False)
        smart = self.get_path(start_id, end_id, smart=True)

        if smart["path"] == shortest["path"]:
            alternative = self._best_visual_alternative_path(start_id, end_id, shortest["path"])
            if alternative:
                smart = {
                    "path": alternative,
                    "type": "smart-alternative",
                    "eta_minutes": self._estimate_path_minutes(alternative)
                }

        return {
            "shortest": shortest,
            "smart": smart,
        }

    def _get_most_crowded(self):
        busiest = self._get_most_crowded_node()
        if not busiest:
            return "None"
        return busiest["id"].replace("_", " ").title()

    def _get_most_crowded_node(self):
        if not self.nodes:
            return None

        max_node = max(self.nodes.values(), key=lambda x: self._node_density(x))
        return {
            "id": max_node["id"],
            "type": max_node["type"],
            "density": round(self._node_density(max_node), 2),
            "count": max_node["current_count"],
            "capacity": max_node["capacity"],
        }

    def _build_alerts(self):
        alerts = []
        busiest = self._get_most_crowded_node()

        if busiest and busiest["density"] >= 0.75:
            friendly = busiest["id"].replace("_", " ").title()
            alerts.append(f"High congestion at {friendly}")

        gates = [n for n in self.nodes.values() if n["type"] == "gate"]
        if len(gates) >= 2:
            sorted_gates = sorted(gates, key=lambda n: self._node_density(n))
            light_gate = sorted_gates[0]
            heavy_gate = sorted_gates[-1]
            if self._node_density(heavy_gate) - self._node_density(light_gate) > 0.25:
                alerts.append(
                    f"Better route available via {light_gate['id'].replace('_', ' ').title()}"
                )

        if self.running and len(self.users) > 0:
            avg_wait = self._calculate_avg_wait()
            if avg_wait >= 4.5:
                alerts.append("Leave now to avoid rush")

        if not alerts:
            alerts.append("Flow is stable across the stadium")

        return alerts

    def get_insights(self):
        with self.lock:
            busiest = self._get_most_crowded_node()
            return {
                "busiest_node": busiest,
                "avg_wait_time": self._calculate_avg_wait(),
                "alerts": self._build_alerts(),
                "system_status": "running" if self.running else "idle",
            }

sim_engine = StadiumSimulation()
