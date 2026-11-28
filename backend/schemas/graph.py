from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class GraphNode(BaseModel):
    id: str
    entity_id: str
    type: str
    title: str
    category: str
    date: str
    location: Optional[str] = None
    summary: Optional[str] = None
    image_url: Optional[str] = None
    metadata: Dict[str, Any] = {}


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    relation: str


class GraphStats(BaseModel):
    total_nodes: int
    total_edges: int


class GraphResponse(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]
    stats: GraphStats
