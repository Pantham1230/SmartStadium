# SmartStadium AI – Real-Time Crowd Optimization System

SmartStadium AI is a full-stack stadium intelligence platform that simulates live crowd movement, predicts congestion, and recommends smarter routes in real time. It is designed to feel like a production AI product for stadium operations, fan guidance, and crowd-flow analysis.

## Problem Statement

Large venues such as stadiums and arenas often suffer from congestion at gates, food stalls, washrooms, and seating corridors. Visitors lose time, crowd density becomes difficult to manage, and organizers lack a clear, real-time visual model of flow conditions. Static maps and manual guidance are not enough during busy match days.

## Proposed Solution

SmartStadium AI combines a graph-based digital twin, live simulation, congestion-aware routing, and predictive wait-time analysis to help users and organizers make faster, safer movement decisions. The platform visualizes density, highlights bottlenecks, compares routes, and surfaces actionable alerts through an interactive dashboard.

## Features

- Real-time crowd simulation on a stadium graph
- Live heatmap-style density visualization
- Congestion-aware smart routing
- Shortest path vs smart path comparison
- Estimated wait-time prediction
- Intelligent congestion alerts
- Animated dashboard with a dark futuristic UI
- Interactive stadium map with node selection
- Auto-refreshing live state updates

## Tech Stack

- Frontend: React, Vite, Framer Motion, Axios, Tailwind CSS
- Backend: FastAPI, Uvicorn, Pydantic
- Graph engine: NetworkX
- Simulation: Python threading and custom crowd movement logic
- Deployment: Docker, Google Cloud Run, Vercel, Netlify

## System Architecture

The system is split into three layers:

1. Frontend dashboard
	- Renders the stadium map, KPI cards, alerts, and route comparison UI.
	- Polls backend APIs for live state updates.

2. Backend API
	- Exposes simulation, routing, and insights endpoints.
	- Calculates congestion, wait time, and route recommendations.

3. Simulation engine
	- Maintains the graph, moving users, node density, and path scoring.
	- Continuously updates the digital twin of the stadium.

## How It Works

1. A stadium graph is initialized with gates, stalls, washrooms, seating zones, and path nodes.
2. Virtual users move through the network in the background.
3. Node density is continuously updated from user positions.
4. Smart routing penalizes congested nodes and suggests lower-wait alternatives.
5. The frontend refreshes every few seconds to show live crowd status, alerts, and path comparisons.

## Installation Guide

### Backend Setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r ..\requirements.txt
python main.py
```

Backend API will run at `http://localhost:8000`.

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend will run at `http://localhost:5173`.

## Running Locally

1. Start the backend first.
2. Start the frontend in a separate terminal.
3. Open the dashboard in your browser and press Start Simulation.

Recommended local URLs:

- Backend: `http://localhost:8000`
- Backend docs: `http://localhost:8000/docs`
- Frontend: `http://localhost:5173`

## API Endpoints

- `POST /start-simulation` - Start the crowd simulation
- `POST /stop-simulation` - Stop the simulation
- `GET /state` - Get live stadium state, users, nodes, and stats
- `POST /route` - Compare shortest path and smart path between two nodes
- `GET /insights` - Get busiest node, average wait time, alerts, and system status
- `GET /suggestions` - Get congestion-aware suggestions

## Future Enhancements

- WebSocket-based real-time updates instead of polling
- Historical crowd analytics and trend charts
- Custom stadium zones and configurable venue layouts
- Multi-event support for concerts and tournaments
- Role-based views for organizers, security teams, and attendees
- Mobile-first companion view

## License

This project is intended for hackathon and demo use unless a license is added later.
